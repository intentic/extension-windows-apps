import type { ExtensionServerApi } from "@intentic/extension-api";
import {
    GamesDoctorSchema,
    GamesLibrarySchema,
    WinappDoctorSchema,
    WinappListSchema,
    WinvmDoctorSchema,
    type HostFacts,
    type Job,
    type LastResult,
    type ResultLine,
    type SteamGame,
    type WinappListItem,
} from "../contract.js";
import { type BackendIO, cliJson } from "./cli.js";
import type { Jobs } from "./jobs.js";
import { localAppsDir, readResultLines } from "./local.js";

// What the Apps view's state read is made from: the three doctors (cached), the daemon's desktop answer (live, every
// call, since it is cheap), the prefix list, Steam's library, the results log and the jobs. Every CLI read degrades on
// its own: a broken tool costs its slice of the answer, never the whole read.

const DOCTOR_TTL_MS = 30_000;
const VM_TTL_MS = 60_000;

const baseName = (path: string): string => {
    const cleaned = path.replaceAll("\\", "/");
    const at = cleaned.lastIndexOf("/");
    return (at === -1 ? cleaned : cleaned.slice(at + 1)).toLowerCase();
};

// The window classes an app's windows may carry: each launcher's wmClass and its program's basename, lowercased —
// what GET /system/desktop's `list[].app` is matched against.
export const windowClassesOf = (entries: readonly { path: string; wmClass?: string | undefined }[]): string[] => {
    const classes = new Set<string>();
    for (const entry of entries) {
        if (entry.wmClass !== undefined && entry.wmClass !== "") {
            classes.add(entry.wmClass.toLowerCase());
        }
        // A Start-menu entry is a shortcut: its windows carry the program's class, which is the shortcut's name as an .exe
        // far more often than not (winapp reads the target when it runs it, but the list names the .lnk).
        const base = baseName(entry.path).replace(/\.lnk$/, ".exe");
        if (base !== "") {
            classes.add(base);
        }
    }
    return [...classes];
};

// Folds the results log per app (a prefix's name, or `steam-<appid>` for a game `games play` started) to its latest
// install or run. `ok` is the exit code; the window-seen half of a run's ok is the compat reports' stricter rule.
export const lastResults = (lines: readonly ResultLine[]): Map<string, LastResult> => {
    const last = new Map<string, LastResult>();
    for (const line of lines) {
        if (line.op !== "install" && line.op !== "run") {
            continue;
        }
        const previous = last.get(line.app);
        if (previous === undefined || line.at > previous.at) {
            last.set(line.app, { op: line.op, ok: line.exitCode === 0, at: line.at, exitCode: line.exitCode });
        }
    }
    return last;
};

// How long a prefix list or Steam library read stands: the daemon asks for the state every second or two while a job
// runs, and two reads that close together would answer the same.
const LIST_TTL_MS = 2_000;

export class StateReader {
    // Each read's answer, or the read still under way, so reads asked for together share one CLI run.
    private readonly cache = new Map<string, { at: number; value: Promise<unknown> }>();

    constructor(
        private readonly api: ExtensionServerApi,
        private readonly io: BackendIO,
        private readonly jobStore: Jobs,
    ) {}

    private cached<T>(key: string, ttl: number, read: () => Promise<T>): Promise<T> {
        const hit = this.cache.get(key);
        if (hit !== undefined && Date.now() - hit.at < ttl) {
            return hit.value as Promise<T>;
        }
        const value = read();
        this.cache.set(key, { at: Date.now(), value });
        // Its age counts from when it answered, so a slow doctor is not read again the moment it lands.
        void value.then(() => {
            if (this.cache.get(key)?.value === value) {
                this.cache.set(key, { at: Date.now(), value });
            }
        });
        return value;
    }

    // Drops what a press changed (the prefixes after an install or a removal, Steam after it starts), so the next
    // read runs the CLI again.
    forget(...keys: readonly ("list" | "library" | "games" | "vm")[]): void {
        for (const key of keys) {
            this.cache.delete(key);
        }
    }

    winapp() {
        return this.cached("winapp", DOCTOR_TTL_MS, () => cliJson(this.io, this.api, "winapp", ["doctor", "--json"], WinappDoctorSchema));
    }

    games() {
        return this.cached("games", DOCTOR_TTL_MS, () => cliJson(this.io, this.api, "games", ["doctor", "--json"], GamesDoctorSchema));
    }

    vmDoctor() {
        return this.cached("vm", VM_TTL_MS, () => cliJson(this.io, this.api, "winvm", ["doctor", "--json"], WinvmDoctorSchema));
    }

    // The local apps dir the results log lives in; the doctor's own answer when it has one.
    async localDir(): Promise<string> {
        return localAppsDir(this.api, await this.winapp());
    }

    async desktopRunning(): Promise<boolean> {
        try {
            const desktop = await this.api.daemon.rpc.system.desktop();
            return desktop.running;
        } catch (error) {
            this.api.log(`system.desktop: ${error instanceof Error ? error.message : String(error)}`);
            return false;
        }
    }

    async hostFacts(): Promise<HostFacts> {
        const [winapp, games, vm, desktopRunning] = await Promise.all([this.winapp(), this.games(), this.vmDoctor(), this.desktopRunning()]);
        return {
            wine: winapp?.wine != null && winapp.layer,
            screen: (winapp?.screen.available ?? false) || (games?.screen.available ?? false),
            screenGpu: winapp?.screen.gpu ?? games?.screen.gpu ?? false,
            ...(games?.screen.idleCard === true ? { idleCard: true } : {}),
            gpuRun: games?.gpuRun.available ?? false,
            desktopRunning,
            vm: vm === undefined ? null : { gpu: vm.ready.gpu, noGpu: vm.ready.noGpu },
            freeMB: winapp?.freeMB ?? 0,
        };
    }

    async listItems(): Promise<readonly WinappListItem[]> {
        return (await this.cached("list", LIST_TTL_MS, () => cliJson(this.io, this.api, "winapp", ["list", "--json"], WinappListSchema, 30_000))) ?? [];
    }

    // Each app's latest install or run, from the results log.
    async lastResults(): Promise<Map<string, LastResult>> {
        return lastResults(readResultLines(await this.localDir()));
    }

    jobList(): Promise<readonly Job[]> {
        return this.jobStore.refresh();
    }

    // What Steam has installed, and whether Steam itself is installed and running.
    async steam(): Promise<{ readonly installed: boolean; readonly running: boolean; readonly games: readonly SteamGame[] }> {
        const [library, doctor] = await Promise.all([
            this.cached("library", LIST_TTL_MS, () => cliJson(this.io, this.api, "games", ["library", "--json"], GamesLibrarySchema, 30_000)),
            this.games(),
        ]);
        return {
            installed: library?.installed ?? doctor?.steam.installed ?? false,
            running: doctor?.steam.running ?? false,
            games: library?.games ?? [],
        };
    }
}
