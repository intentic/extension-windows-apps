import { execFile, spawn } from "node:child_process";
import { closeSync, openSync } from "node:fs";
import { errorMessage } from "@intentic/base/errors";
import type { ExtensionServerApi } from "@intentic/extension-api";
import { join } from "node:path";
import type { z } from "zod";
import { gamesIn, type RunningGame } from "./playing.js";

// The one way this backend talks to bin/winapp, bin/games and bin/winvm. Short reads (`--json`) go through execFile
// with a timeout and are parsed with the contract's schemas; a CLI that fails, times out or prints something else
// answers `undefined` and is logged, so one broken tool degrades its part of the state instead of the whole route.
// Long work and launches are spawned detached (spawnDetached), so they outlive the request and a backend reload.

export type CliTool = "winapp" | "games" | "winvm";

export const cliPath = (extensionDir: string, tool: CliTool): string => join(extensionDir, "bin", tool);

export interface ExecFileOptions {
    readonly cwd: string;
    readonly timeout: number;
    readonly maxBuffer: number;
}

export interface ExecFileResult {
    readonly stdout: string;
    readonly stderr: string;
    // The exit code, or 1 when the process never produced one (a spawn failure, a timeout kill).
    readonly code: number;
    readonly error?: string | undefined;
}

export type ExecFileFn = (file: string, args: readonly string[], options: ExecFileOptions) => Promise<ExecFileResult>;

// The slice of ChildProcess the backend uses; tests substitute their own.
export interface SpawnedProcess {
    readonly pid?: number | undefined;
    unref(): void;
    on(event: "error" | "exit", listener: (...args: never[]) => void): unknown;
}

export type SpawnFn = (
    file: string,
    args: readonly string[],
    options: { readonly cwd: string; readonly detached: boolean; readonly stdio: ["ignore", number, number]; readonly env: NodeJS.ProcessEnv },
) => SpawnedProcess;

export interface BackendIO {
    readonly execFile: ExecFileFn;
    readonly spawn: SpawnFn;
    readonly fetch: typeof fetch;
    // The games running in this sandbox now (playing.ts).
    readonly runningGames: () => Promise<readonly RunningGame[]>;
}

export const nodeExecFile: ExecFileFn = (file, args, options) =>
    new Promise<ExecFileResult>((resolve) => {
        execFile(
            file,
            [...args],
            {
                cwd: options.cwd,
                timeout: options.timeout,
                maxBuffer: options.maxBuffer,
                killSignal: "SIGKILL",
            },
            (error, stdout, stderr) => {
                const code = error === null ? 0 : typeof error.code === "number" ? error.code : 1;
                resolve({ stdout: String(stdout), stderr: String(stderr), code, error: error === null ? undefined : errorMessage(error) });
            },
        );
    });

export const nodeSpawn: SpawnFn = (file, args, options) => spawn(file, [...args], options) as unknown as SpawnedProcess;

export const defaultIO = (): BackendIO => ({ execFile: nodeExecFile, spawn: nodeSpawn, fetch, runningGames: () => gamesIn() });

// Runs one short CLI read and parses its stdout with `schema`. Answers undefined — logged — on a spawn failure, a
// timeout, a non-zero exit with no JSON, or output that does not match the contract.
export const cliJson = async <T>(
    io: BackendIO,
    api: ExtensionServerApi,
    tool: CliTool,
    args: readonly string[],
    schema: z.ZodType<T>,
    timeoutMs = 20_000,
): Promise<T | undefined> => {
    const result = await io.execFile(process.execPath, [cliPath(api.extensionDir, tool), ...args], {
        cwd: api.workspaceRoot,
        timeout: timeoutMs,
        maxBuffer: 16 * 1024 * 1024,
    });
    const text = result.stdout.trim();
    if (text === "") {
        api.log(`${tool} ${args.join(" ")}: no output${result.error === undefined ? "" : ` (${result.error})`}`);
        return undefined;
    }
    // The CLIs answer pure JSON; tolerate a stray banner line by taking the first JSON-looking span.
    const start = text.search(/[[{]/);
    try {
        const parsed = schema.safeParse(JSON.parse(start === -1 ? text : text.slice(start)));
        if (!parsed.success) {
            api.log(`${tool} ${args.join(" ")}: unexpected output: ${parsed.error.issues[0]?.message ?? "invalid"}`);
            return undefined;
        }
        return parsed.data;
    } catch {
        api.log(`${tool} ${args.join(" ")}: output was not JSON`);
        return undefined;
    }
};

// Runs a CLI command to its end without parsing (remove, vm start). Answers its exit code; never throws.
export const cliRun = async (
    io: BackendIO,
    api: ExtensionServerApi,
    tool: CliTool,
    args: readonly string[],
    timeoutMs = 60_000,
): Promise<number> => {
    const result = await io.execFile(process.execPath, [cliPath(api.extensionDir, tool), ...args], {
        cwd: api.workspaceRoot,
        timeout: timeoutMs,
        maxBuffer: 4 * 1024 * 1024,
    });
    if (result.code !== 0) {
        api.log(`${tool} ${args.join(" ")}: exit ${result.code}${result.error === undefined ? "" : ` (${result.error})`}`);
    }
    return result.code;
};

// Spawns a long command detached: its own process group (so cancel can kill the group), stdio into `logPath`,
// unref'd so it outlives this backend. Answers the child's pid when the spawn took.
export const spawnDetached = (
    io: BackendIO,
    api: ExtensionServerApi,
    spec: { readonly file: string; readonly args: readonly string[]; readonly logPath: string; readonly env?: NodeJS.ProcessEnv; readonly onExit?: (code: number | null) => void },
): number | undefined => {
    let fd: number;
    try {
        fd = openSync(spec.logPath, "a");
    } catch (error) {
        api.log(`could not open ${spec.logPath}: ${errorMessage(error)}`);
        return undefined;
    }
    try {
        const child = io.spawn(spec.file, spec.args, {
            cwd: api.workspaceRoot,
            detached: true,
            stdio: ["ignore", fd, fd],
            env: { ...process.env, ...spec.env },
        });
        child.unref();
        child.on("error", (error: unknown) => api.log(`spawn ${spec.file} failed: ${errorMessage(error)}`));
        if (spec.onExit !== undefined) {
            child.on("exit", (code: unknown) => spec.onExit?.(typeof code === "number" ? code : null));
        }
        return child.pid;
    } catch (error) {
        api.log(`spawn ${spec.file} failed: ${errorMessage(error)}`);
        return undefined;
    } finally {
        closeSync(fd);
    }
};
