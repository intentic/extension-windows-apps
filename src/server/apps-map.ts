import type { AppRecipe } from "@intentic/sandbox-contract/schemas/app-recipe";
import type { HostClass, Job, LastResult, LocalVerdict, SteamGame, WinappListItem, WinvmDoctor, Where } from "../contract.js";
import { checkOn, needsGpu, windowsOf } from "../verdict.js";
import {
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

// What this source answers the core Apps view, worked out from the app recipes, the CLIs' answers and the jobs, with no I/O:
// each recipe as a listing and its fit in the sandbox, each prefix, Steam, Steam's games and the VM as an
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

// A recipe says its own `dark`. A picture beside it is not read here: every app has a slug, or draws its first letter.
export const recipeMark = ({ mark: { image: _image, ...mark } }: Pick<AppRecipe, "mark">): AppMark => mark;

// Steam itself: in a sandbox Valve's own Linux client (games steam fetches its bootstrap), where everything else here is a
// Windows build.
const STEAM = "steam";
export const isSteamClient = (recipe: Pick<AppRecipe, "id">): boolean => recipe.id === STEAM;

export const listingOf = (recipe: AppRecipe): AppListing => {
    const { id, name, summary, category, publisher, homepage } = recipe;
    const winget = windowsOf(recipe).winget;
    return {
        id,
        name,
        summary,
        category,
        ...(publisher === undefined ? {} : { publisher }),
        ...(homepage === undefined ? {} : { homepage }),
        mark: recipeMark(recipe),
        builds: [isSteamClient(recipe) ? "linux" : "windows"],
        packages: winget === undefined ? {} : { winget },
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
export const howOf = (recipe: AppRecipe): string => {
    if (isSteamClient(recipe)) {
        return "Linux build, Valve's own; games in Proton";
    }
    switch (windowsOf(recipe).runs) {
        case "wine":
            return "Windows build, in Wine";
        case "proton":
            return "Windows build, in Proton";
        case "vm":
            return "Windows build, in the Windows VM";
        case "steam":
            return "Windows build, from Steam, in Proton";
        case undefined:
            return "Windows build";
    }
};

const gigabytes = (mb: number): string => `${Math.max(0.1, Math.round(mb / 102.4) / 10)} GB`;

// The block or the issue in one sentence, as its run noted it; for an untested one, what others saw (sandboxes that share their results, else
// ProtonDB's tier); absent when it works, or nobody has said anything.
export const noteOf = (recipe: AppRecipe, local: LocalVerdict, shared?: { readonly works: number; readonly total: number } | undefined): string | undefined => {
    switch (local.reason) {
        case "anti-cheat":
            return "Its kernel-level anti-cheat runs neither in Proton nor in a VM, only on real Windows.";
        case "no-wine":
            return "This sandbox does not have Wine yet.";
        case "needs-gpu":
            return `${recipe.kind === "game" ? "Games need" : "It needs"} a GPU, and this sandbox has none.`;
        case "needs-kvm":
            return "The Windows VM needs KVM, and this sandbox cannot run virtual machines.";
        case "d3d12":
            return "It needs Direct3D 12, which runs only on your screen with a GPU.";
        case "disk":
            return `Not enough free space: it needs about ${gigabytes((windowsOf(recipe).installer?.sizeMB ?? 0) * 3)} while it installs.`;
        case "broken":
            return checkOn(recipe, local.host)?.note ?? "It did not work when it was tried on this kind of sandbox.";
        case "idle-card":
            return "It would draw on the processor's own graphics, slowly: this computer's graphics card is not lent to this sandbox. Turn on GPU under its Docker capability first.";
        case "issues":
            return checkOn(recipe, local.host)?.note;
        case "works":
            return undefined;
        case "untested": {
            if (shared !== undefined && shared.total > 0) {
                return `Not tried on this kind of sandbox yet. It worked on ${shared.works} of the ${shared.total} sandboxes that shared how it went.`;
            }
            const { protondb } = windowsOf(recipe);
            return protondb === undefined || protondb.reports === 0
                ? undefined
                : `Not tried on this kind of sandbox yet. ProtonDB rates it ${protondb.tier} from ${protondb.reports} reports.`;
        }
    }
};

// The host classes an app can meet, each named as the place a person knows: an app never draws through gpu-run, and a
// game never on the CPU.
const CLASS_LABEL: Readonly<Record<HostClass, string>> = { cpu: "On the sandbox desktop", gpu: "On the desktop with a GPU", screen: "On your screen" };

// The checked behaviours: how it ran on each host class it can meet, as tested, and whether its installer runs without
// clicks.
export const factsOf = (recipe: AppRecipe): AppFact[] => {
    const { runs, installer, checked = [] } = windowsOf(recipe);
    if (runs === "vm") {
        return [];
    }
    const classes: HostClass[] = needsGpu(recipe) ? ["gpu", "screen"] : ["cpu", "screen"];
    const facts: AppFact[] = classes.map((host) => {
        switch (checkOn(recipe, host)?.verdict) {
            case "works":
                return { label: CLASS_LABEL[host], state: "works" };
            case "issues":
                return { label: `${CLASS_LABEL[host]}, with issues`, state: "works" };
            case "broken":
                return { label: CLASS_LABEL[host], state: "broken" };
            case undefined:
                return { label: CLASS_LABEL[host], state: "untested" };
        }
    });
    if (runs === "wine" && installer !== undefined) {
        const ranUnattended = checked.some((run) => run.verdict !== "broken");
        facts.push({
            label: "Installs without clicks",
            state: installer.silentArgs === undefined ? "broken" : ranUnattended ? "works" : "untested",
        });
    }
    return facts;
};

export const fitOf = (recipe: AppRecipe, local: LocalVerdict, shared?: { readonly works: number; readonly total: number } | undefined): AppFit => {
    const note = noteOf(recipe, local, shared);
    const lift = local.level === "blocked" ? liftOf(local.fix) : undefined;
    // The run that set the verdict.
    const check = checkOn(recipe, local.host);
    const sizeMB = windowsOf(recipe).installer?.sizeMB;
    return {
        listing: recipe.id,
        place: SANDBOX,
        source: SOURCE,
        build: isSteamClient(recipe) ? "linux" : "windows",
        how: howOf(recipe),
        verdict: local.level,
        ...(note === undefined ? {} : { note: note.slice(0, 200) }),
        ...(lift === undefined ? {} : { lift }),
        facts: factsOf(recipe),
        ...(sizeMB === undefined ? {} : { downloadBytes: Math.round(sizeMB * 1024 * 1024) }),
        ...(check === undefined ? {} : { checked: { at: check.at, on: check.on } }),
        shots: [],
        recommended: true,
    };
};

// --- The Windows VM: a listing of its own, since no recipe is of one and `winvm create` makes one ---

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

// One Wine prefix as the dock's app: its recipe's name and mark when it has one.
export const installedPrefix = (item: WinappListItem, recipe: AppRecipe | undefined, last: LastResult | undefined, where: Where): InstalledApp => {
    const problem = item.entries.length === 0 && item.running === null ? "Its installer left nothing to open." : problemOf(last);
    return {
        key: keyOf({ kind: "app", name: item.name }),
        place: SANDBOX,
        source: SOURCE,
        ...(recipe === undefined ? {} : { listing: recipe.id }),
        build: "windows",
        name: recipe?.name ?? item.entries[0]?.name ?? item.name,
        mark: recipe === undefined ? fallbackMark(item.name) : recipeMark(recipe),
        running: item.running !== null,
        opens: opensOf(item.running?.where ?? where),
        ...(item.sizeBytes === undefined ? {} : { sizeBytes: Math.round(item.sizeBytes) }),
        ...(problem === undefined ? {} : { problem }),
        removable: true,
    };
};

const STEAM_COLOR = "#1b2838";

// Steam itself: Valve's Linux client in the workspace. Not removable from here: its folder holds every game it installed.
export const installedSteam = (recipe: AppRecipe | undefined, running: boolean, last: LastResult | undefined, where: Where): InstalledApp => {
    const problem = running ? undefined : problemOf(last);
    return {
        key: keyOf({ kind: "steam" }),
        place: SANDBOX,
        source: SOURCE,
        ...(recipe === undefined ? {} : { listing: recipe.id }),
        build: "linux",
        name: "Steam",
        mark: recipe === undefined ? markOf(STEAM_COLOR, "steam") : recipeMark(recipe),
        running,
        opens: opensOf(where),
        ...(problem === undefined ? {} : { problem }),
        removable: false,
    };
};

// A game Steam installed, opened with `games play`. Uninstalled in Steam, which keeps its own library.
// While Steam still downloads it that is a job (apps-source.ts), nothing wrong with it.
export const installedSteamGame = (game: SteamGame, recipe: AppRecipe | undefined, running: boolean, last: LastResult | undefined, where: Where): InstalledApp => {
    const problem = running || game.state === "updating" ? undefined : problemOf(last);
    return {
        key: keyOf({ kind: "steam-game", appId: game.appId }),
        place: SANDBOX,
        source: SOURCE,
        ...(recipe === undefined ? {} : { listing: recipe.id }),
        build: "windows",
        name: game.name || recipe?.name || `Steam game ${game.appId}`,
        mark: recipe === undefined ? markOf(STEAM_COLOR) : recipeMark(recipe),
        running,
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
            return { key: keyOf({ kind: "steam" }), listing: STEAM };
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
export const jobOf = (job: Job, recipe: AppRecipe | undefined, window?: string | undefined): AppJob => {
    const target = jobTarget(job);
    const name = recipe?.name ?? (job.kind === "steam" ? "Steam" : job.kind === "vm-create" ? "Windows VM" : job.name);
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
        mark: recipe === undefined ? markOf(job.color) : recipeMark(recipe),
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
