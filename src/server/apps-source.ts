import { existsSync, realpathSync, statSync } from "node:fs";
import type { AppsHandlers, AppsCallContext, ExtensionServerApi } from "@intentic/extension-api";
import {
    type AppFixInput,
    type AppFixStarted,
    type AppInstall,
    type AppInstallFile,
    type AppJob,
    type AppJobInput,
    type AppKeyInput,
    type AppOpen,
    type AppOpened,
    type AppPlaceInfo,
    type AppSourceAnswer,
    SANDBOX_PLACE as SANDBOX,
} from "@intentic/sandbox-contract/schemas/native-apps";
import { basename, extname, resolve, sep } from "node:path";
import type { Catalog, CatalogEntry, HostFacts, Job, Where } from "../contract.js";
import { localVerdict } from "../verdict.js";
import {
    type AppKeyRef,
    fallbackMark,
    fitOf,
    installedPrefix,
    installedSteam,
    installedSteamGame,
    installedVm,
    isSteamClient,
    jobOf,
    keyOf,
    listingOf,
    markOf,
    noteOf,
    opensOf,
    parseKey,
    SOURCE,
    VM_LISTING,
    VM_NAME,
    vmFit,
    vmListing,
} from "./apps-map.js";
import { sharedResultsNow } from "./catalog.js";
import { type BackendIO, cliRun } from "./cli.js";
import { type FixDesk, type FixSubject, type PressedFix, PREFIX_HOW, startFix } from "./fix.js";
import type { Jobs } from "./jobs.js";
import { spawnLaunch, watchForWindow } from "./launch.js";
import { windowClassesOf, type StateReader } from "./state.js";
import { desktopWindows, findAppWindow, waitForWindow } from "./windows.js";

// THIS SOURCE'S ANSWERS TO THE CORE APPS VIEW (2026-12-21): the handlers `api.apps.serve` takes. The state read joins
// the catalog with this sandbox's verdicts, the prefixes, Steam and the VM; every press starts the CLI the old rail view
// started (installs and the VM's build as detached jobs, opens as detached launches) and answers at once, so the work
// shows in the next state read. A refusal is thrown in the owner's words.

// The file types Install from file hands this source (the manifest's `contributes.appSources.files`).
export const FILE_TYPES: readonly string[] = [".exe", ".msi", ".zip"];

// How long Open waits for the app's window to list before answering without one (the editor then shows the whole
// desktop). Under the daemon's minute for a press.
const WINDOW_WAIT_MS = 15_000;

// How long an install handed to Steam (its install dialog) waits for the game to show in Steam's library before it is
// forgotten, and how long a finished one stays.
const STEAM_ASK_MS = 30 * 60 * 1000;
const STEAM_DONE_MS = 5 * 60 * 1000;

const STEAM_CLASSES = ["steam", "steamwebhelper"];
const FREERDP_CLASSES = ["xfreerdp3", "xfreerdp", "sdl-freerdp3", "sdl-freerdp"];

const refuse = (message: string): never => {
    throw new Error(message);
};

// A file install's default prefix name: a slug of the file's name (its last extension dropped: "setup.exe" installs as
// "setup", not "setup-exe").
export const fileSlug = (file: string): string => {
    const base = basename(file).replace(/\.[a-z0-9]{1,8}$/i, "");
    const slugged = base
        .toLowerCase()
        .replaceAll(/[^a-z0-9._-]+/g, "-")
        .replaceAll(/\.{2,}/g, ".")
        // winapp's names start with a letter or digit (validName): "_Setup.exe" is "setup", not a refused "_setup".
        .replaceAll(/^[^a-z0-9]+|-+$/g, "")
        .slice(0, 60);
    return slugged === "" ? "app" : slugged;
};

// "steam" counts as taken whether or not it is there: winapp keeps that name for Steam itself (games steam).
export const uniqueName = (taken: ReadonlySet<string>, base: string): string => {
    const free = (name: string): boolean => name !== "steam" && !taken.has(name);
    if (free(base)) {
        return base;
    }
    for (let n = 2; ; n++) {
        const candidate = `${base}-${n}`.slice(0, 64);
        if (free(candidate)) {
            return candidate;
        }
    }
};

// A workspace file named by a workspace-relative path, refused unless it is a regular file inside the workspace (a
// symlink out of it included) of a type this source installs.
export const workspaceInstaller = (workspaceRoot: string, path: string): string => {
    const type = extname(path).toLowerCase();
    if (!FILE_TYPES.includes(type)) {
        return refuse(`Only ${FILE_TYPES.join(", ")} files install as Windows apps.`);
    }
    const root = realpathSync(workspaceRoot);
    const named = resolve(root, path);
    if (!existsSync(named)) {
        return refuse(`There is no file at ${path}.`);
    }
    const real = realpathSync(named);
    if (!real.startsWith(`${root}${sep}`)) {
        return refuse(`${path} is outside the workspace.`);
    }
    if (!statSync(real).isFile()) {
        return refuse(`${path} is not a file.`);
    }
    return real;
};

// An install handed to Steam's own install dialog (a catalog game), watched in Steam's library until it lands.
interface SteamAsk {
    readonly id: string;
    readonly appId: number;
    readonly entry: CatalogEntry;
    readonly startedAt: string;
    doneAt?: string;
}

export interface AppsSourceDeps {
    readonly api: ExtensionServerApi;
    readonly io: BackendIO;
    readonly jobs: Jobs;
    readonly reader: StateReader;
    readonly desk: FixDesk;
    readonly catalog: () => Catalog | undefined;
    // Test seams: how long Open waits for a window, and how often it looks.
    readonly windowWaitMs?: number;
    readonly windowPollMs?: number;
}

let seq = 0;
const nextId = (prefix: string): string => `${prefix}-${Date.now().toString(36)}${(seq++).toString(36)}`;

export const createAppsSource = (deps: AppsSourceDeps) => {
    const { api, io, jobs, reader, desk } = deps;
    const steamAsks = new Map<string, SteamAsk>();

    const entries = (): readonly CatalogEntry[] => deps.catalog()?.entries ?? [];
    const entryById = (id: string | undefined): CatalogEntry | undefined => (id === undefined ? undefined : entries().find((entry) => entry.id === id));
    // A prefix `winapp get` made names its catalog entry; one installed from a file by hand (`winapp install discord
    // ./DiscordSetup.exe`) is the catalog's entry when its name is that entry's id.
    const entryOfPrefix = (item: { readonly catalogId?: string | undefined; readonly name: string }): CatalogEntry | undefined =>
        entryById(item.catalogId) ?? entryById(item.name);
    const entryForJob = (job: Job): CatalogEntry | undefined => (job.kind === "steam" ? entryById("steam") : entryById(job.catalogId));
    const whereOf = (host: HostFacts): Where => (host.screen ? "screen" : "desktop");

    const sandboxOnly = (place: string): void => {
        if (place !== SANDBOX) {
            refuse("Windows apps from this source run in the sandbox only. Your own computers install them natively.");
        }
    };

    // Starts a launch where it shows: the place asked for, else the owner's screen when this sandbox may draw there, else
    // the desktop. On the desktop it then waits briefly for the window to list and answers its id; a desktop that is not
    // up yet is started by the Browsers tab the editor opens, and the launch waits for it, so there is no window to wait
    // for now.
    const launch = async (
        tool: "winapp" | "games" | "winvm",
        args: readonly string[],
        asked: AppOpen["where"],
        match: { readonly classes: readonly string[]; readonly title?: string | undefined },
        context: AppsCallContext,
        options: { readonly tail?: readonly string[]; readonly watch?: { readonly runId: string; readonly app: string } } = {},
    ): Promise<AppOpened> => {
        const host = await reader.hostFacts();
        const where: Where = asked ?? whereOf(host);
        if (where === "screen" && !host.screen) {
            return refuse("This sandbox may not draw on your screen now. Open it on the sandbox desktop instead.");
        }
        const before = where === "desktop" && host.desktopRunning ? new Set((await desktopWindows(api)).map((window) => window.id)) : new Set<string>();
        spawnLaunch(io, api, {
            tool,
            args: [...args, where === "screen" ? "--screen" : "--desktop", ...(options.tail ?? [])],
            logName: nextId("launch"),
            where,
            desktopRunning: host.desktopRunning,
        });
        if (where === "desktop" && options.watch !== undefined) {
            watchForWindow(api, { ...options.watch, windowClasses: match.classes, resultsDir: await reader.localDir() });
        }
        if (where === "screen" || !host.desktopRunning) {
            return { opens: opensOf(where) };
        }
        const window = await waitForWindow(api, { ...match, before }, { ms: deps.windowWaitMs ?? WINDOW_WAIT_MS, everyMs: deps.windowPollMs, signal: context.signal });
        return { opens: "browsers", ...(window === undefined ? {} : { window }) };
    };

    // Steam installs still waiting on Steam, as jobs: answered in Steam's window, downloading, or landed.
    const steamAskJobs = (games: readonly { readonly appId: number; readonly state: "installed" | "updating" }[], steamWindow: string | undefined): AppJob[] => {
        const now = Date.now();
        return [...steamAsks.values()].flatMap((ask): AppJob[] => {
            const game = games.find((one) => one.appId === ask.appId);
            if (game?.state === "installed" && ask.doneAt === undefined) {
                ask.doneAt = new Date(now).toISOString();
            }
            const age = now - Date.parse(ask.doneAt ?? ask.startedAt);
            if (age > (ask.doneAt === undefined ? STEAM_ASK_MS : STEAM_DONE_MS)) {
                steamAsks.delete(ask.id);
                return [];
            }
            const base = {
                id: ask.id,
                op: "install" as const,
                place: SANDBOX,
                source: SOURCE,
                listing: ask.entry.id,
                key: keyOf({ kind: "steam-game", appId: ask.appId }),
                name: ask.entry.name,
                mark: markOf(ask.entry.color, ask.entry.icon),
                fixable: false,
                startedAt: ask.startedAt,
                updatedAt: ask.doneAt ?? new Date(now).toISOString(),
            };
            if (ask.doneAt !== undefined) {
                return [{ ...base, phase: "done" }];
            }
            if (game?.state === "updating") {
                return [{ ...base, phase: "download", detail: "Steam is downloading it" }];
            }
            return [{ ...base, phase: "waiting", detail: "Choose Install in Steam's window", ...(steamWindow === undefined ? {} : { window: steamWindow }) }];
        });
    };

    const state = async (places: readonly AppPlaceInfo[]): Promise<AppSourceAnswer> => {
        if (!places.some((place) => place.place === SANDBOX)) {
            return { listings: [], fits: [], installed: [], jobs: [] };
        }
        const [host, items, steam, vmDoctor, jobList, last] = await Promise.all([
            reader.hostFacts(),
            reader.listItems(),
            reader.steam(),
            reader.vmDoctor(),
            jobs.refresh(),
            reader.lastResults(),
        ]);
        const catalog = entries();
        const shared = sharedResultsNow(api, io);
        const byAppId = new Map(catalog.flatMap((entry) => (entry.steamAppId === undefined ? [] : [[entry.steamAppId, entry] as const])));
        const where = whereOf(host);
        const listed = catalog.flatMap((entry) => {
            const listing = listingOf(entry);
            return listing === undefined ? [] : [{ entry, listing }];
        });

        // The desktop's windows only while something waits for a click in one.
        const waiting = jobList.some((job) => job.state === "running" && job.phase === "installer" && job.interactive) || steamAsks.size > 0;
        const windows = waiting && host.desktopRunning ? await desktopWindows(api) : [];
        const installerWindow = (job: Job): string | undefined =>
            job.phase === "installer" && job.interactive && job.windowClass !== undefined
                ? findAppWindow(windows, [job.windowClass], { title: entryForJob(job)?.name })?.id
                : undefined;

        return {
            listings: [...listed.map(({ listing }) => listing), ...(vmDoctor === undefined ? [] : [vmListing()])],
            fits: [
                ...listed.map(({ entry }) => fitOf(entry, localVerdict(entry, host), shared[entry.id])),
                ...(vmDoctor === undefined ? [] : [vmFit(vmDoctor)]),
            ],
            installed: [
                ...items.map((item) => installedPrefix(item, entryOfPrefix(item), last.get(item.name), item.running?.where ?? where)),
                ...(steam.installed ? [installedSteam(entryById("steam"), steam.running, where)] : []),
                ...steam.games.map((game) => installedSteamGame(game, byAppId.get(game.appId), last.get(`steam-${game.appId}`), where)),
                ...(vmDoctor?.vms ?? []).flatMap((vm) => installedVm(vm, where) ?? []),
            ],
            jobs: [
                ...jobList.map((job) => jobOf(job, entryForJob(job), installerWindow(job))),
                ...steamAskJobs(steam.games, findAppWindow(windows, STEAM_CLASSES, { title: "Steam" })?.id),
            ],
        };
    };

    const install = async (input: AppInstall): Promise<AppJob> => {
        sandboxOnly(input.place);
        if (input.listing === VM_LISTING) {
            const doctor = await reader.vmDoctor();
            if (doctor === undefined || (!doctor.ready.gpu && !doctor.ready.noGpu)) {
                return refuse(doctor === undefined ? "The VM's doctor did not answer." : (vmFit(doctor).note ?? "This sandbox cannot run a virtual machine."));
            }
            if (doctor.vms.some((vm) => vm.name === VM_NAME && vm.state !== "missing")) {
                return refuse("The Windows VM is already here.");
            }
            const job = jobs.start({
                kind: "vm-create",
                name: VM_NAME,
                title: "Windows VM",
                color: "#0078d4",
                tool: "winvm",
                args: ["create", ...(doctor.ready.gpu ? [] : ["--no-gpu"])],
            });
            reader.forget("vm");
            return jobOf(job, undefined);
        }
        const entry = entryById(input.listing);
        if (entry === undefined) {
            return refuse(`"${input.listing}" is not in the Windows apps catalog.`);
        }
        const host = await reader.hostFacts();
        const local = localVerdict(entry, host);
        if (local.level === "blocked") {
            return refuse(noteOf(entry, local) ?? `${entry.name} cannot run in this sandbox.`);
        }
        if (isSteamClient(entry)) {
            if ((await reader.steam()).installed) {
                return refuse("Steam is already installed.");
            }
            return jobOf(jobs.start({ kind: "steam", name: "steam", title: "Install Steam", color: entry.color, catalogId: entry.id, tool: "games", args: ["steam", "--install-only"] }), entry);
        }
        if (entry.tier === "steam" && entry.steamAppId !== undefined) {
            return installThroughSteam(entry, entry.steamAppId, host);
        }
        if (entry.tier !== "wine" || entry.install === undefined) {
            return refuse(`${entry.name} has no installer this sandbox can run.`);
        }
        const job = jobs.start({ kind: "install", name: entry.id, title: `Install ${entry.name}`, color: entry.color, catalogId: entry.id, tool: "winapp", args: ["get", entry.id] });
        return jobOf(job, entry);
    };

    // A catalog game installs through Steam: Steam opens its install dialog (steam://install), the person picks Install
    // there, and the game shows in Steam's library, which the state read watches.
    const installThroughSteam = async (entry: CatalogEntry, appId: number, host: HostFacts): Promise<AppJob> => {
        const steam = await reader.steam();
        if (!steam.installed) {
            return refuse(`${entry.name} installs through Steam: install Steam first.`);
        }
        if (steam.games.some((game) => game.appId === appId)) {
            return refuse(`Steam already has ${entry.name}.`);
        }
        const where = whereOf(host);
        spawnLaunch(io, api, {
            tool: "games",
            args: ["steam", where === "screen" ? "--screen" : "--desktop", "--", `steam://install/${appId}`],
            logName: nextId("launch"),
            where,
            desktopRunning: host.desktopRunning,
        });
        reader.forget("games", "library");
        const ask: SteamAsk = { id: nextId(`steam-game-${appId}`), appId, entry, startedAt: new Date().toISOString() };
        steamAsks.set(ask.id, ask);
        return steamAskJobs(steam.games, undefined).find((one) => one.id === ask.id) ?? refuse("Steam did not take the install.");
    };

    const installFile = async (input: AppInstallFile): Promise<AppJob> => {
        sandboxOnly(input.place);
        const file = workspaceInstaller(api.workspaceRoot, input.path);
        const taken = new Set((await reader.listItems()).map((item) => item.name));
        const name = uniqueName(taken, fileSlug(file));
        const job = jobs.start({ kind: "install", name, title: `Install ${name}`, color: fallbackMark(name).color, tool: "winapp", args: ["install", name, file] });
        reader.forget("list");
        return jobOf(job, undefined);
    };

    const refOf = (key: string): AppKeyRef => parseKey(key) ?? refuse("Nothing by that key is installed from this source.");

    const open = async (input: AppOpen, context: AppsCallContext): Promise<AppOpened> => {
        const ref = refOf(input.key);
        switch (ref.kind) {
            case "app": {
                const item = (await reader.listItems()).find((one) => one.name === ref.name);
                if (item === undefined) {
                    return refuse(`No Windows app "${ref.name}" is installed.`);
                }
                if (item.entries.length === 0) {
                    return refuse("Its installer left nothing to open.");
                }
                const runId = nextId("run");
                const title = entryOfPrefix(item)?.name ?? item.entries[0]?.name;
                reader.forget("list");
                // The run id goes to winapp too: its `run` result line and the watcher's `window` line must share it, or no
                // run would ever count as working in the compatibility reports.
                return launch("winapp", ["run", ref.name, "--run-id", runId], input.where, { classes: windowClassesOf(item.entries), title }, context, {
                    watch: { runId, app: ref.name },
                });
            }
            case "steam": {
                if (!(await reader.steam()).installed) {
                    return refuse("Steam is not installed.");
                }
                reader.forget("games");
                return launch("games", ["steam"], input.where, { classes: STEAM_CLASSES, title: "Steam" }, context);
            }
            case "steam-game": {
                const host = await reader.hostFacts();
                // The owner's screen, unless a game would draw on the CPU there and the desktop has a GPU (`games` picks alike).
                const where: Where = input.where ?? (host.gpuRun && !host.screenGpu ? "desktop" : whereOf(host));
                if (where === "screen" ? !host.screenGpu : !host.gpuRun) {
                    return refuse(where === "screen" ? "Games need a GPU, and your screen is not drawn on one here." : "Games need a GPU, and this sandbox has none.");
                }
                const game = (await reader.steam()).games.find((one) => one.appId === ref.appId);
                if (game === undefined) {
                    return refuse("Steam does not have that game installed.");
                }
                return launch("games", ["play", String(ref.appId), "--run-id", nextId("run")], where, { classes: [], title: game.name }, context);
            }
            case "vm": {
                const vm = (await reader.vmDoctor())?.vms.find((one) => one.name === ref.name);
                if (vm === undefined || (vm.state !== "running" && vm.state !== "stopped")) {
                    return refuse("That Windows VM is not here.");
                }
                if (vm.state === "stopped" && (await cliRun(io, api, "winvm", ["start", "--name", ref.name])) !== 0) {
                    return refuse("The Windows VM would not start. Fix looks into why.");
                }
                reader.forget("vm");
                return launch("winvm", ["display", "--name", ref.name], input.where, { classes: FREERDP_CLASSES, title: "FreeRDP" }, context);
            }
        }
    };

    const remove = async (input: AppKeyInput): Promise<AppJob> => {
        const ref = refOf(input.key);
        const startedAt = new Date().toISOString();
        const removed = (name: string, mark: AppJob["mark"], listing: string | undefined): AppJob => ({
            id: nextId("remove"),
            op: "remove",
            place: SANDBOX,
            source: SOURCE,
            ...(listing === undefined ? {} : { listing }),
            key: input.key,
            name,
            mark,
            phase: "done",
            fixable: false,
            startedAt,
            updatedAt: new Date().toISOString(),
        });
        switch (ref.kind) {
            case "app": {
                const item = (await reader.listItems()).find((one) => one.name === ref.name);
                if (item === undefined) {
                    return refuse(`No Windows app "${ref.name}" is installed.`);
                }
                const entry = entryOfPrefix(item);
                if ((await cliRun(io, api, "winapp", ["remove", ref.name, "--yes"])) !== 0) {
                    return refuse(`winapp could not remove "${ref.name}".`);
                }
                reader.forget("list");
                return removed(entry?.name ?? item.entries[0]?.name ?? ref.name, entry === undefined ? fallbackMark(ref.name) : markOf(entry.color, entry.icon), entry?.id);
            }
            case "vm": {
                // The container goes and the disk stays, so installing the VM again brings the same Windows back.
                if ((await cliRun(io, api, "winvm", ["remove", "--name", ref.name])) !== 0) {
                    return refuse("winvm could not remove the VM.");
                }
                reader.forget("vm");
                return removed("Windows VM", markOf("#0078d4"), VM_LISTING);
            }
            case "steam":
                return refuse("Steam stays: its folder holds every game it installed.");
            case "steam-game":
                return refuse("Uninstall Steam games in Steam itself.");
        }
    };

    const cancel = async (input: AppJobInput): Promise<void> => {
        if (steamAsks.delete(input.id)) {
            return;
        }
        if (!jobs.hasId(input.id)) {
            return refuse("No job by that id is here.");
        }
        await jobs.refresh();
        // A running job is stopped (and its half-made prefix removed); an ended one is only forgotten: a failed install's
        // prefix stays, since what it installed may still open, and Remove takes it out.
        if (jobs.find(input.id)?.state === "running") {
            await jobs.cancel(input.id);
        } else {
            await jobs.dismiss(input.id);
        }
        reader.forget("list", "vm");
    };

    const fix = async (input: AppFixInput, { caller }: PressedFix): Promise<AppFixStarted> => {
        const start = (subject: FixSubject): Promise<AppFixStarted> => startFix({ api, io, desk }, subject, caller);
        if ("job" in input) {
            await jobs.refresh();
            const job = jobs.find(input.job.id) ?? refuse("No job by that id is here.");
            const entry = entryForJob(job);
            const subject: FixSubject = {
                what: `The install of ${entry === undefined ? `"${job.name}"` : `the Windows app "${entry.name}"`} (prefix "${job.name}"${entry === undefined ? "" : `, catalog entry ${entry.id}`})`,
                name: job.name,
                title: `Fix ${entry?.name ?? job.name}`,
                how: job.kind === "install" ? PREFIX_HOW : "Use the windows-apps CLIs in this workspace (winapp, games, winvm under the extension's bin/): diagnose with their doctors, then retry what the job ran.",
                entry,
                job,
                logTail: jobs.logTail(job.id),
                last: (await reader.lastResults()).get(job.name),
            };
            return start(subject);
        }
        const ref = refOf(input.key);
        const last = await reader.lastResults();
        switch (ref.kind) {
            case "app": {
                const item = (await reader.listItems()).find((one) => one.name === ref.name) ?? refuse(`No Windows app "${ref.name}" is installed.`);
                const entry = entryOfPrefix(item);
                const latest = (await jobs.refresh())
                    .filter((job) => job.name === ref.name || (entry !== undefined && job.catalogId === entry.id))
                    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
                return start({
                    what: `The Windows app "${entry?.name ?? item.entries[0]?.name ?? ref.name}" (prefix "${ref.name}"${entry === undefined ? "" : `, catalog entry ${entry.id}`})`,
                    name: ref.name,
                    title: `Fix ${entry?.name ?? ref.name}`,
                    how: PREFIX_HOW,
                    entry,
                    job: latest,
                    logTail: latest === undefined ? undefined : jobs.logTail(latest.id),
                    last: last.get(ref.name),
                });
            }
            case "steam":
                return start({
                    what: "Steam",
                    name: "steam",
                    title: "Fix Steam",
                    how: "Use `games doctor`, then `games steam` to open it; Steam's own logs are under .intentic/local/windows-apps/steam.",
                    entry: entryById("steam"),
                });
            case "steam-game": {
                const game = (await reader.steam()).games.find((one) => one.appId === ref.appId);
                const entry = entries().find((one) => one.steamAppId === ref.appId);
                return start({
                    what: `The Steam game "${game?.name ?? entry?.name ?? ref.appId}" (app id ${ref.appId})`,
                    name: `steam-${ref.appId}`,
                    title: `Fix ${game?.name ?? entry?.name ?? `Steam game ${ref.appId}`}`,
                    how: `Use \`games doctor\` and \`games play ${ref.appId}\`; Proton's log for it goes where PROTON_LOG points, and protonfixes take effect through its umu id.`,
                    entry,
                    last: last.get(`steam-${ref.appId}`),
                });
            }
            case "vm":
                return start({
                    what: `The Windows VM "${ref.name}"`,
                    name: `vm-${ref.name}`,
                    title: "Fix the Windows VM",
                    how: `Use \`winvm doctor\`, \`winvm status --name ${ref.name}\` and \`winvm logs --name ${ref.name}\`, then \`winvm display\` to check it shows.`,
                });
        }
    };

    return { state, install, installFile, open, remove, cancel, fix } satisfies AppsHandlers;
};

export type AppsSource = ReturnType<typeof createAppsSource>;
