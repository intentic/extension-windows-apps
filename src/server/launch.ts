import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { errorMessage } from "@intentic/base/errors";
import type { ExtensionServerApi } from "@intentic/extension-api";
import { join } from "node:path";
import type { ResultLine, Where } from "../contract.js";
import { type BackendIO, cliPath, spawnDetached } from "./cli.js";

// Launches (`winapp run`, `games steam`, `games play`, `winvm display`) block until the app exits, so they are spawned
// detached like jobs but tracked nowhere: the CLIs keep their own run files and `winapp list --json` reports `running`.
// Two backend-side helpers live here: the desktop-wait wrapper (a spawned script that polls `winapp doctor` until the
// sandbox desktop is up, then runs the real command, so the wait outlives a backend reload) and the window watcher
// (after a desktop launch, polls GET /system/desktop for the app's window and records a `window` result line).

// `dir` is the apps' local state dir (`<workspace>/.intentic/local/windows-apps`, or the doctor's stateDir): the same
// directory the CLIs keep results.jsonl in, so backend-written lines land beside theirs.
export const resultsPath = (dir: string): string => join(dir, "results.jsonl");

// Appends one results line. Lines are small and written whole, which is what keeps concurrent appends from
// interleaving (the CLIs rely on the same).
export const appendResult = (dir: string, line: ResultLine): void => {
    try {
        appendFileSync(resultsPath(dir), `${JSON.stringify(line)}\n`);
    } catch (error) {
        // The results log is telemetry for the opt-in reports; a failed append never fails the press that caused it.
        void error;
    }
};

// The script the desktop wait runs: polls `winapp doctor --json` for `desktop.running`, then runs the real command with
// inherited stdio (already the job log). Written once under the jobs dir; it is ours, regenerated when missing.
const WAIT_SCRIPT = `// windows-apps desktop wait: poll winapp doctor until the sandbox desktop is up, then run the command.
import { execFile, spawn } from "node:child_process";
const cfg = JSON.parse(process.env.WA_LAUNCH ?? "{}");
const deadline = Date.now() + (cfg.waitMs ?? 120000);
const up = () =>
    new Promise((resolve) => {
        execFile(process.execPath, [cfg.doctor, "doctor", "--json"], { cwd: cfg.cwd, timeout: 15000 }, (error, stdout) => {
            if (error) { resolve(false); return; }
            try { resolve(JSON.parse(stdout).desktop?.running === true); } catch { resolve(false); }
        });
    });
const wait = async () => {
    while (Date.now() < deadline) {
        if (await up()) return true;
        await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    return false;
};
wait().then((ready) => {
    if (!ready) {
        console.error("windows-apps: the sandbox desktop did not come up within two minutes");
        process.exit(1);
    }
    const child = spawn(process.execPath, [cfg.script, ...cfg.args], { cwd: cfg.cwd, stdio: "inherit", env: process.env });
    child.on("error", (error) => { console.error(String(error)); process.exit(1); });
    child.on("exit", (code, signal) => process.exit(code ?? (signal === null ? 0 : 1)));
});
`;

export const waitScriptPath = (stateDir: string): string => join(stateDir, "jobs", "desktop-wait.mjs");

const ensureWaitScript = (api: ExtensionServerApi): string => {
    const path = waitScriptPath(api.stateDir);
    if (!existsSync(path)) {
        mkdirSync(join(api.stateDir, "jobs"), { recursive: true });
        writeFileSync(path, WAIT_SCRIPT);
    }
    return path;
};

export interface LaunchSpec {
    readonly tool: "winapp" | "games" | "winvm";
    readonly args: readonly string[];
    // A stable-ish log name under jobs/ ("launch-<name>-<ts>").
    readonly logName: string;
}

export interface Launched {
    // Waits up to `ms` for the program to end, and answers its last words if it ended with an error (empty when it said
    // nothing). A program still up, or one that handed over to another and left cleanly, answers undefined.
    readonly failedWithin: (ms: number) => Promise<string | undefined>;
}

// The last line a launch logged, without the CLI's own name before it.
const lastWords = (logPath: string, tool: string): string => {
    try {
        const line = readFileSync(logPath, "utf8").trimEnd().split("\n").at(-1)?.trim() ?? "";
        return (line.startsWith(`${tool}: `) ? line.slice(tool.length + 2) : line).slice(0, 300);
    } catch {
        return "";
    }
};

// Spawns a launch. On the desktop with the desktop down, the spawned wrapper waits for it (the view's needsDesktop
// answer is what has the person open the Browsers desktop tab, which starts it).
export const spawnLaunch = (
    io: BackendIO,
    api: ExtensionServerApi,
    spec: LaunchSpec & { readonly where: Where; readonly desktopRunning: boolean; readonly waitMs?: number },
): Launched => {
    const logPath = join(api.stateDir, "jobs", `${spec.logName}.log`);
    let onExit: (code: number | null) => void = () => {};
    const exited = new Promise<number | null>((resolve) => {
        onExit = resolve;
    });
    const launched: Launched = {
        failedWithin: async (ms) => {
            let timer: ReturnType<typeof setTimeout> | undefined;
            const code = await Promise.race([
                exited,
                new Promise<undefined>((resolve) => {
                    timer = setTimeout(() => resolve(undefined), ms);
                }),
            ]);
            clearTimeout(timer);
            return code === undefined || code === null || code === 0 ? undefined : lastWords(logPath, spec.tool);
        },
    };
    if (spec.where === "desktop" && !spec.desktopRunning) {
        spawnDetached(io, api, {
            file: process.execPath,
            args: [ensureWaitScript(api)],
            logPath,
            onExit,
            env: {
                WA_LAUNCH: JSON.stringify({
                    doctor: cliPath(api.extensionDir, "winapp"),
                    script: cliPath(api.extensionDir, spec.tool),
                    args: spec.args,
                    cwd: api.workspaceRoot,
                    waitMs: spec.waitMs ?? 120_000,
                }),
            },
        });
        return launched;
    }
    spawnDetached(io, api, {
        file: process.execPath,
        args: [cliPath(api.extensionDir, spec.tool), ...spec.args],
        logPath,
        onExit,
    });
    return launched;
};

// After a desktop launch, watches GET /system/desktop for up to `ms` for a window whose `app` (lowercased) is one of
// the app's window classes, then appends the `window` result line the compatibility reports count a run's ok by.
export const watchForWindow = (
    api: ExtensionServerApi,
    spec: { readonly runId: string; readonly app: string; readonly windowClasses: readonly string[]; readonly resultsDir: string; readonly ms?: number },
): void => {
    const classes = new Set(spec.windowClasses.map((c) => c.toLowerCase()));
    if (classes.size === 0) {
        return;
    }
    const deadline = Date.now() + (spec.ms ?? 60_000);
    const timer = setInterval(() => {
        void (async () => {
            try {
                const desktop = await api.daemon.rpc.system.desktop();
                const hit = (desktop.list ?? []).some((window) => classes.has(window.app.toLowerCase()));
                if (hit) {
                    clearInterval(timer);
                    appendResult(spec.resultsDir, { op: "window", at: new Date().toISOString(), runId: spec.runId, app: spec.app });
                    return;
                }
            } catch (error) {
                api.log(`window watch for ${spec.app}: ${errorMessage(error)}`);
            }
            if (Date.now() >= deadline) {
                clearInterval(timer);
            }
        })();
    }, 2_000);
    timer.unref?.();
};
