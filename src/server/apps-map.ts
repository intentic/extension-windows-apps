import type { CatalogEntry, HostClass, Job, LastResult, LocalVerdict, SteamGame, WinappListItem, WinvmDoctor, Where } from "../contract.js";
import { needsGpu } from "../verdict.js";
import {
    type AppCategory,
    type AppFact,
    type AppFit,
    type AppJob,
    type AppJobPhase,
    type AppLift,
    type AppListing,
    type AppMark,
    type AppOpens,
    type InstalledApp,
    SANDBOX_PLACE as SANDBOX,
} from "@intentic/sandbox-contract/schemas/native-apps";

// This source's id: the extension's `publisher.name`.
export const SOURCE = "intentic.windows-apps";

// What this source answers the core Apps view, worked out from the catalog, the CLIs' answers and the jobs, with no I/O:
// each catalog entry as a listing and its fit in the sandbox, each prefix, Steam, Steam's games and the VM as an
// installed app, and each job in the core's phases. apps-source.ts gathers the inputs and calls these.

// --- Keys: `intentic.windows-apps:<kind>:<id>`, stable for as long as the thing stays installed ---

export type AppKeyRef =
    | { readonly kind: "app"; readonly name: string } // a Wine prefix (winapp)
    | { readonly kind: "steam" } // Steam itself (games steam)
    | { readonly kind: "steam-game"; readonly appId: number } // a game Steam installed (games play)
    | { readonly kind: "vm"; readonly name: string }; // a Windows VM (winvm)

export const keyOf = (ref: AppKeyRef): string => {
    switch (ref.kind) {
        case "app":
            return `${SOURCE}:app:${ref.name}`;
        case "steam":
            return `${SOURCE}:steam`;
        case "steam-game":
            return `${SOURCE}:steam:${ref.appId}`;
        case "vm":
            return `${SOURCE}:vm:${ref.name}`;
    }
};

const PREFIX_NAME = /^[a-z0-9][a-z0-9._-]{0,63}$/;

// The thing a key names, or undefined for a key this source never made.
export const parseKey = (key: string): AppKeyRef | undefined => {
    if (!key.startsWith(`${SOURCE}:`)) {
        return undefined;
    }
    const rest = key.slice(SOURCE.length + 1);
    if (rest === "steam") {
        return { kind: "steam" };
    }
    const at = rest.indexOf(":");
    const kind = at === -1 ? rest : rest.slice(0, at);
    const id = at === -1 ? "" : rest.slice(at + 1);
    if (kind === "app" && PREFIX_NAME.test(id)) {
        return { kind: "app", name: id };
    }
    if (kind === "vm" && PREFIX_NAME.test(id)) {
        return { kind: "vm", name: id };
    }
    if (kind === "steam" && /^[1-9]\d{0,9}$/.test(id)) {
        return { kind: "steam-game", appId: Number(id) };
    }
    return undefined;
};

// --- Listings ---

const LISTING_ID = /^[a-z0-9][a-z0-9.+-]{0,63}$/;

// The catalog's shelves as the Apps view's categories. Internet is mostly tools here (WinSCP, PuTTY); an entry whose
// shelf differs says so with `shelf` (Discord: chat).
const CATEGORY: Readonly<Record<string, AppCategory>> = {
    Stores: "games",
    Games: "games",
    Development: "tools",
    Utilities: "tools",
    Internet: "tools",
    Media: "media",
    Office: "office",
};

export const categoryOf = (entry: Pick<CatalogEntry, "category" | "shelf">): AppCategory => entry.shelf ?? CATEGORY[entry.category] ?? "other";

// Whether white reads badly on this colour (WCAG relative luminance above 0.45): the mark is then drawn dark.
export const lightColor = (hex: string): boolean => {
    const channel = (at: number): number => {
        const value = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
        return value <= 0.039_28 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5) > 0.45;
};

export const markOf = (color: string, slug?: string | undefined): AppMark => ({
    color,
    ...(slug === undefined ? {} : { slug }),
    ...(lightColor(color) ? { dark: true } : {}),
});

export const entryMark = (entry: Pick<CatalogEntry, "color" | "icon">): AppMark => markOf(entry.color, entry.icon);

// Steam's own client is Valve's Linux one (games steam fetches its bootstrap); everything else here is a Windows build.
export const isSteamClient = (entry: Pick<CatalogEntry, "tier" | "steamAppId">): boolean => entry.tier === "steam" && entry.steamAppId === undefined;

// A catalog entry as a listing, or undefined for an id the core's listing ids cannot carry.
export const listingOf = (entry: CatalogEntry): AppListing | undefined => {
    if (!LISTING_ID.test(entry.id)) {
        return undefined;
    }
    return {
        id: entry.id,
        name: entry.name,
        summary: entry.summary,
        category: categoryOf(entry),
        ...(entry.homepage?.startsWith("https://") === true ? { homepage: entry.homepage } : {}),
        mark: entryMark(entry),
        builds: [isSteamClient(entry) ? "linux" : "windows"],
        packages: entry.winget === undefined ? {} : { winget: entry.winget },
    };
};

// --- Fits ---

// What approving the windows-apps image layer adds (README: the fragment's measured sizes).
export const LAYER_ADDS = "Wine, Proton's launcher and FreeRDP, about 2.5 GB";

export const liftOf = (fix: LocalVerdict["fix"]): AppLift | undefined => {
    if (fix === undefined) {
        return undefined;
    }
    return fix.kind === "environment" ? { kind: "environment", adds: LAYER_ADDS } : { kind: "capability", what: fix.what };
};

// How it would run here, as the place's row says it.
export const howOf = (entry: Pick<CatalogEntry, "tier" | "steamAppId">): string => {
    switch (entry.tier) {
        case "wine":
            return "Windows build, in Wine";
        case "proton":
            return "Windows build, in Proton";
        case "vm":
            return "Windows build, in the Windows VM";
        case "steam":
            return entry.steamAppId === undefined ? "Linux build, Valve's own; games in Proton" : "Windows build, from Steam, in Proton";
    }
};

const gigabytes = (mb: number): string => `${Math.max(0.1, Math.round(mb / 102.4) / 10)} GB`;

// The block or the issue in one sentence; for an untested one, what others saw (sandboxes that share their results, else
// ProtonDB's tier); absent when it works, or nobody has said anything.
export const noteOf = (entry: CatalogEntry, local: LocalVerdict, shared?: { readonly works: number; readonly total: number } | undefined): string | undefined => {
    switch (local.reason) {
        case "anti-cheat":
            return "Its kernel-level anti-cheat runs neither in Proton nor in a VM, only on real Windows.";
        case "no-wine":
            return "This sandbox does not have Wine yet.";
        case "needs-gpu":
            return `${entry.kind === "game" ? "Games need" : "It needs"} a GPU, and this sandbox has none.`;
        case "needs-kvm":
            return "The Windows VM needs KVM, and this sandbox cannot run virtual machines.";
        case "d3d12":
            return "It needs Direct3D 12, which runs only on your screen with a GPU.";
        case "disk":
            return `Not enough free space: it needs about ${gigabytes((entry.install?.sizeMB ?? 0) * 3)} while it installs.`;
        case "broken":
            return entry.note ?? "It did not work when it was tried on this kind of sandbox.";
        case "issues":
            return entry.note;
        case "works":
            return undefined;
        case "untested": {
            if (shared !== undefined && shared.total > 0) {
                return `Not tried on this kind of sandbox yet. It worked on ${shared.works} of the ${shared.total} sandboxes that shared how it went.`;
            }
            const protondb = entry.community?.protondb;
            return protondb === undefined || protondb.reports === 0
                ? undefined
                : `Not tried on this kind of sandbox yet. ProtonDB rates it ${protondb.tier} from ${protondb.reports} reports.`;
        }
    }
};

// The host classes an entry can meet, each named as the place a person knows: an app never draws through gpu-run, and a
// game never on the CPU.
const CLASS_LABEL: Readonly<Record<HostClass, string>> = { cpu: "On the sandbox desktop", gpu: "On the desktop with a GPU", screen: "On your screen" };

// The checked behaviours: how it ran on each host class it can meet, as tested, and whether its installer runs without
// clicks.
export const factsOf = (entry: CatalogEntry): AppFact[] => {
    if (entry.tier === "vm") {
        return [];
    }
    const classes: HostClass[] = needsGpu(entry) ? ["gpu", "screen"] : ["cpu", "screen"];
    const facts: AppFact[] = classes.map((host) => {
        const verdict = entry.verdicts[host];
        switch (verdict) {
            case "works":
                return { label: CLASS_LABEL[host], state: "works" };
            case "issues":
                return { label: `${CLASS_LABEL[host]}, with issues`, state: "works" };
            case "broken":
                return { label: CLASS_LABEL[host], state: "broken" };
            case "untested":
                return { label: CLASS_LABEL[host], state: "untested" };
        }
    });
    if (entry.tier === "wine" && entry.install !== undefined) {
        const ranUnattended = entry.tested.some((run) => run.verdict === "works" || run.verdict === "issues");
        facts.push({
            label: "Installs without clicks",
            state: entry.install.silentArgs === undefined ? "broken" : ranUnattended ? "works" : "untested",
        });
    }
    return facts;
};

// "wine-11.0" as a person says it; a Proton build's name as it is.
const runtimeName = (wine: string): string => {
    const match = /^wine-(.+)$/.exec(wine);
    return match === null ? wine : `Wine ${match[1]}`;
};

// The run that set the verdict: the latest one on the host class this sandbox is.
export const checkedOf = (entry: CatalogEntry, host: HostClass): AppFit["checked"] => {
    const latest = entry.tested.filter((run) => run.host === host).sort((a, b) => b.at.localeCompare(a.at))[0];
    return latest === undefined ? undefined : { at: latest.at, on: runtimeName(latest.wine) };
};

export const fitOf = (entry: CatalogEntry, local: LocalVerdict, shared?: { readonly works: number; readonly total: number } | undefined): AppFit => {
    const note = noteOf(entry, local, shared);
    const lift = local.level === "blocked" ? liftOf(local.fix) : undefined;
    const checked = checkedOf(entry, local.host);
    const sizeMB = entry.install?.sizeMB;
    return {
        listing: entry.id,
        place: SANDBOX,
        source: SOURCE,
        build: isSteamClient(entry) ? "linux" : "windows",
        how: howOf(entry),
        verdict: local.level,
        ...(note === undefined ? {} : { note: note.slice(0, 200) }),
        ...(lift === undefined ? {} : { lift }),
        facts: factsOf(entry),
        ...(sizeMB === undefined ? {} : { downloadBytes: Math.round(sizeMB * 1024 * 1024) }),
        ...(checked === undefined ? {} : { checked }),
        shots: [],
        recommended: true,
    };
};

// --- The Windows VM: a listing of its own, since the catalog names no VM entry and `winvm create` makes one ---

export const VM_LISTING = "windows-vm";
export const VM_NAME = "windows";
const VM_COLOR = "#0078d4";

export const vmListing = (): AppListing => ({
    id: VM_LISTING,
    name: "Windows VM",
    summary: "Windows itself in a virtual machine, Direct3D 11 on the GPU",
    category: "tools",
    homepage: "https://github.com/dockur/windows",
    mark: markOf(VM_COLOR),
    builds: ["windows"],
    packages: {},
});

// Why the VM cannot be made here, from the first failing check a 2D VM needs, with the card that would lift it.
const VM_BLOCKS: Readonly<Record<string, { readonly note: string; readonly lift?: AppLift }>> = {
    "x86-64": { note: "The Windows VM runs only on an x86-64 computer." },
    kvm: { note: "The Windows VM needs KVM, and this sandbox cannot run virtual machines.", lift: { kind: "capability", what: "kvm" } },
    docker: { note: "The Windows VM runs in Docker, which this sandbox is not connected to.", lift: { kind: "capability", what: "docker" } },
};

export const vmFit = (doctor: WinvmDoctor): AppFit => {
    const base = { listing: VM_LISTING, place: SANDBOX, source: SOURCE, build: "windows" as const, facts: [], shots: [], recommended: true };
    if (doctor.ready.gpu) {
        return { ...base, how: "A virtual machine, Direct3D 11 on the GPU", verdict: "untested" };
    }
    if (doctor.ready.noGpu) {
        return { ...base, how: "A virtual machine, 2D only", verdict: "untested", note: "This sandbox cannot give it Direct3D 11, so it draws in 2D." };
    }
    const failing = doctor.checks.find((check) => !check.ok && check.id in VM_BLOCKS);
    const block = failing === undefined ? undefined : VM_BLOCKS[failing.id];
    return {
        ...base,
        how: "A virtual machine",
        verdict: "blocked",
        note: block?.note ?? "This sandbox cannot run a virtual machine.",
        ...(block?.lift === undefined ? {} : { lift: block.lift }),
    };
};

// --- Installed apps ---

export const opensOf = (where: Where): AppOpens => (where === "screen" ? "screen" : "browsers");

// What went wrong the last time, in a sentence: a failed install, or a run that quit with an error. A run stopped by a
// signal (winapp stop, Stop) is not a problem.
export const problemOf = (last: LastResult | undefined): string | undefined => {
    if (last === undefined || last.ok) {
        return undefined;
    }
    if (last.op === "install") {
        return last.exitCode === null ? "Its install was stopped before it finished." : `Its install failed with exit code ${last.exitCode}.`;
    }
    return last.exitCode === null ? undefined : `It quit with exit code ${last.exitCode} the last time it was opened.`;
};

export const fallbackMark = (name: string): AppMark => {
    const palette = ["#4A6FA5", "#3E7C59", "#8A5A44", "#6B5B95", "#9A6B2F", "#2F6E6A", "#7A4A6E", "#506A32"];
    let hash = 0;
    for (const char of name) {
        hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    }
    return markOf(palette[hash % palette.length] ?? "#506A32");
};

// One Wine prefix as the dock's app: the catalog's name and mark when it came from the catalog.
export const installedPrefix = (item: WinappListItem, entry: CatalogEntry | undefined, last: LastResult | undefined, where: Where): InstalledApp => {
    const problem = item.entries.length === 0 && item.running === null ? "Its installer left nothing to open." : problemOf(last);
    return {
        key: keyOf({ kind: "app", name: item.name }),
        place: SANDBOX,
        source: SOURCE,
        ...(entry === undefined || !LISTING_ID.test(entry.id) ? {} : { listing: entry.id }),
        build: "windows",
        name: entry?.name ?? item.entries[0]?.name ?? item.name,
        mark: entry === undefined ? fallbackMark(item.name) : entryMark(entry),
        running: item.running !== null,
        opens: opensOf(item.running?.where ?? where),
        ...(item.sizeBytes === undefined ? {} : { sizeBytes: Math.round(item.sizeBytes) }),
        ...(problem === undefined ? {} : { problem }),
        removable: true,
    };
};

const STEAM_COLOR = "#1b2838";

// Steam itself: Valve's Linux client in the workspace. Not removable from here: its folder holds every game it installed.
export const installedSteam = (entry: CatalogEntry | undefined, running: boolean, where: Where): InstalledApp => ({
    key: keyOf({ kind: "steam" }),
    place: SANDBOX,
    source: SOURCE,
    ...(entry === undefined ? {} : { listing: entry.id }),
    build: "linux",
    name: "Steam",
    mark: entry === undefined ? markOf(STEAM_COLOR, "steam") : entryMark(entry),
    running,
    opens: opensOf(where),
    removable: false,
});

// A game Steam installed, opened with `games play`. Uninstalled in Steam, which keeps its own library.
export const installedSteamGame = (game: SteamGame, entry: CatalogEntry | undefined, last: LastResult | undefined, where: Where): InstalledApp => {
    const problem = game.state === "updating" ? "Steam is still downloading or updating it." : problemOf(last);
    return {
        key: keyOf({ kind: "steam-game", appId: game.appId }),
        place: SANDBOX,
        source: SOURCE,
        ...(entry === undefined ? {} : { listing: entry.id }),
        build: "windows",
        name: game.name || entry?.name || `Steam game ${game.appId}`,
        mark: entry === undefined ? markOf(STEAM_COLOR) : entryMark(entry),
        running: false,
        opens: opensOf(where),
        sizeBytes: Math.round(game.sizeBytes),
        ...(problem === undefined ? {} : { problem }),
        removable: false,
    };
};

// A Windows VM that exists (running or stopped); one being made is its job, and one removed keeps only its disk.
export const installedVm = (vm: WinvmDoctor["vms"][number], where: Where): InstalledApp | undefined => {
    if (vm.state !== "running" && vm.state !== "stopped") {
        return undefined;
    }
    return {
        key: keyOf({ kind: "vm", name: vm.name }),
        place: SANDBOX,
        source: SOURCE,
        listing: VM_LISTING,
        build: "windows",
        name: vm.name === VM_NAME ? "Windows VM" : `Windows VM ${vm.name}`,
        mark: markOf(VM_COLOR),
        running: vm.state === "running",
        opens: opensOf(where),
        removable: true,
    };
};

// --- Jobs ---

// What the job makes, as the dock will know it.
const jobTarget = (job: Job): { readonly key: string; readonly listing?: string | undefined } => {
    switch (job.kind) {
        case "install":
            return { key: keyOf({ kind: "app", name: job.name }), listing: job.catalogId };
        case "steam":
            return { key: keyOf({ kind: "steam" }), listing: "steam" };
        case "vm-create":
            return { key: keyOf({ kind: "vm", name: job.name }), listing: VM_LISTING };
    }
};

// A CLI phase in the core's words: the phase, and what it is doing now when the phase alone does not say.
export const phaseOf = (job: Job, name: string): { readonly phase: AppJobPhase; readonly detail?: string } => {
    switch (job.phase) {
        case "queued":
            return { phase: "queued" };
        case "download":
            return { phase: "download" };
        case "verify":
            return { phase: "download", detail: "Checking the download" };
        case "tricks":
            return { phase: "setup", detail: "Preparing Wine for it" };
        case "installer":
            return job.interactive ? { phase: "waiting", detail: `${name}'s installer is waiting for you` } : { phase: "install", detail: `Running ${name}'s installer` };
        case "menu":
            return { phase: "install", detail: "Finishing the install" };
        case "build":
            return { phase: "setup", detail: "Building the virtual machine" };
        case "boot":
            return { phase: "install", detail: "Windows is installing itself" };
        case "done":
            return { phase: "done" };
        case "failed":
            return { phase: "failed" };
    }
};

// One job as the core's. `window` is the installer's desktop window, found by the caller, while it waits for a click.
export const jobOf = (job: Job, entry: CatalogEntry | undefined, window?: string | undefined): AppJob => {
    const target = jobTarget(job);
    const name = entry?.name ?? (job.kind === "steam" ? "Steam" : job.kind === "vm-create" ? "Windows VM" : job.name);
    const { phase, detail } = phaseOf(job, name);
    const total = job.progress?.total;
    return {
        id: job.id,
        op: "install",
        place: SANDBOX,
        source: SOURCE,
        ...(target.listing === undefined || !LISTING_ID.test(target.listing) ? {} : { listing: target.listing }),
        key: target.key,
        name,
        mark: entry === undefined ? markOf(job.color) : entryMark(entry),
        phase,
        ...(phase === "download" && job.progress !== undefined
            ? { progress: { done: Math.max(0, job.progress.received), ...(total !== undefined && total > 0 ? { total } : {}) } }
            : {}),
        ...(detail === undefined ? {} : { detail: detail.slice(0, 120) }),
        ...(phase === "waiting" && window !== undefined ? { window } : {}),
        ...(job.error === undefined ? {} : { error: job.error.slice(0, 500) }),
        // An agent can look into a failed Wine install: its prefix, its log and the doctors are all here.
        fixable: phase === "failed" && job.kind === "install",
        startedAt: job.startedAt,
        updatedAt: job.updatedAt,
    };
};
