import { mkdirSync, mkdtempSync, writeFileSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import type { Disposable, ExtensionServerApi, ExtensionServerContext, Problem, ProblemAttempt, ProblemPress, ServerDocument, StoredJson } from "@intentic/extension-api";
import { type AppRecipe, AppRecipeSchema, type RecipeCheck, type WindowsBuild } from "@intentic/sandbox-contract/schemas/app-recipe";
import type { AppsSource } from "./apps-source.js";
import type { BackendIO, ExecFileFn, ExecFileResult, SpawnedProcess, SpawnFn } from "./cli.js";

// The fakes every server test shares: an ExtensionServerApi over a temp workspace (the app source's handlers captured
// from `api.apps.serve`, documents and settings in memory, the daemon's desktop and the desk's answers scripted), and a
// BackendIO whose execFile answers per CLI verb while spawn returns a child that never runs.

export interface FakeDirs {
    readonly root: string;
    readonly workspaceRoot: string;
    readonly extensionDir: string;
    readonly stateDir: string;
    readonly cacheDir: string;
}

export const fakeDirs = (): FakeDirs => {
    const root = mkdtempSync(join(tmpdir(), `windows-apps-server-`));
    const dirs = {
        root,
        workspaceRoot: join(root, `workspace`),
        extensionDir: join(root, `extension`),
        stateDir: join(root, `state`),
        cacheDir: join(root, `cache`),
    };
    for (const dir of [dirs.workspaceRoot, dirs.extensionDir, dirs.stateDir, dirs.cacheDir, join(dirs.extensionDir, "bin"), join(dirs.extensionDir, "app-recipes")]) {
        mkdirSync(dir, { recursive: true });
    }
    return dirs;
};

export const writeRecipes = (dirs: FakeDirs, recipes: readonly AppRecipe[]): void => {
    for (const recipe of recipes) {
        writeFileSync(join(dirs.extensionDir, "app-recipes", `${recipe.id}.json`), JSON.stringify(recipe));
    }
};

export const run = (host: RecipeCheck["host"], verdict: RecipeCheck["verdict"], note?: string): RecipeCheck => ({
    at: `2026-12-10`,
    on: `Wine 11.0`,
    host,
    verdict,
    ...(note === undefined ? {} : { note }),
});

// Notepad++, which works on every host it was tried on. `windows` is laid over its Windows build.
export const appRecipe = ({ windows, ...over }: Partial<AppRecipe> & { readonly windows?: WindowsBuild } = {}): AppRecipe =>
    AppRecipeSchema.parse({
        id: `notepadpp`,
        name: `Notepad++`,
        summary: `Text and code editor`,
        category: `tools`,
        mark: { color: `#7cb342` },
        builds: {
            windows: {
                runs: `wine`,
                installer: { url: `https://example.com/npp.exe`, sha256: `0`.repeat(64), version: `8.8`, type: `exe`, silentArgs: [`/S`], sizeMB: 7 },
                checked: [run(`cpu`, `works`), run(`gpu`, `works`), run(`screen`, `works`)],
                ...windows,
            },
        },
        ...over,
    });

// Steam as its recipe has it: Valve's Linux client in a sandbox, winget's package on a Windows computer.
export const steamRecipe = (): AppRecipe =>
    appRecipe({ id: `steam`, name: `Steam`, category: `games`, kind: `store`, mark: { slug: `steam`, color: `#1b2838` }, builds: { linux: {}, windows: { winget: `Valve.Steam` } } });

// The apps' local dir the CLIs share (results.jsonl, uploads): the doctor's stateDir wins when it answers one.
export const appsDir = (dirs: FakeDirs): string => join(dirs.workspaceRoot, `.intentic`, `local`, `windows-apps`);

export const winappDoctor = (dirs: FakeDirs, over: Record<string, unknown> = {}): Record<string, unknown> => ({
    wine: `wine-11.0`,
    winetricks: `20250102`,
    layer: true,
    screen: { available: false, gpu: false },
    desktop: { running: false },
    ntsync: false,
    stateDir: appsDir(dirs),
    freeMB: 50_000,
    ...over,
});

export const gamesDoctor = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
    umu: `/usr/bin/umu-run`,
    screen: { available: false, gpu: false },
    gpuRun: { available: false, detail: `no gpu-run` },
    steam: { installed: false, running: false, dir: `/nonexistent` },
    ntsync: false,
    ...over,
});

export const winvmDoctor = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
    checks: [{ id: `kvm`, label: `KVM`, ok: true, detail: `/dev/kvm present` }],
    ready: { gpu: true, noGpu: true },
    vms: [],
    ...over,
});

export type CliAnswer = (cli: string, args: readonly string[]) => ExecFileResult | undefined;

export interface ScriptedExec {
    // Answers for `winapp|games|winvm <args>`; undefined falls through to `[]`.
    readonly answer?: CliAnswer;
}

export const jsonResult = (value: unknown, code = 0): ExecFileResult => ({ stdout: JSON.stringify(value), stderr: ``, code });

// A default answer set: the three doctors plus an empty prefix list and Steam library, each overridable per call.
export const doctorExec =
    (dirs: FakeDirs, over: { winapp?: Record<string, unknown>; games?: Record<string, unknown>; winvm?: Record<string, unknown> } = {}): CliAnswer =>
    (cli, args) => {
        if (args[0] !== `doctor`) {
            return jsonResult(cli === `games` && args[0] === `library` ? { steamDir: `/nonexistent`, installed: false, games: [] } : []);
        }
        if (cli === `winapp`) {
            return jsonResult(winappDoctor(dirs, over.winapp));
        }
        if (cli === `games`) {
            return jsonResult(gamesDoctor(over.games));
        }
        if (cli === `winvm`) {
            return jsonResult(winvmDoctor(over.winvm));
        }
        return undefined;
    };

export interface ExecCall {
    readonly file: string;
    readonly args: string[];
}

export const makeIo = (
    scripted: ScriptedExec = {},
    // `exit`: what every spawned process logs and ends with; without it they keep running.
    options: { pid?: number; fetch?: BackendIO["fetch"]; exit?: { says: string; code: number }; playing?: BackendIO["runningGames"] | undefined } = {},
): { io: BackendIO; execCalls: ExecCall[]; spawnCalls: { file: string; args: string[]; env: NodeJS.ProcessEnv | undefined }[] } => {
    const execCalls: ExecCall[] = [];
    const spawnCalls: { file: string; args: string[]; env: NodeJS.ProcessEnv | undefined }[] = [];
    const execFile: ExecFileFn = async (file, args) => {
        execCalls.push({ file, args: [...args] });
        const cli = basename(String(args[0]));
        return scripted.answer?.(cli, args.slice(1)) ?? jsonResult([]);
    };
    const spawn: SpawnFn = (file, args, spawnOptions) => {
        spawnCalls.push({ file, args: [...args], env: spawnOptions.env });
        const child: SpawnedProcess = {
            pid: options.pid ?? 1,
            unref() {},
            on(event, listener) {
                if (event === `exit` && options.exit !== undefined) {
                    writeSync(spawnOptions.stdio[1], options.exit.says);
                    (listener as (code: number) => void)(options.exit.code);
                }
                return this;
            },
        };
        return child;
    };
    return {
        io: { execFile, spawn, fetch: options.fetch ?? (async () => new Response(`{}`, { status: 404 })), runningGames: options.playing ?? (async () => []) },
        execCalls,
        spawnCalls,
    };
};

export interface FakeApi {
    readonly api: ExtensionServerApi;
    readonly context: ExtensionServerContext;
    readonly dirs: FakeDirs;
    readonly documents: Map<string, unknown>;
    // What was put on the sandbox's desk (`api.problems`), and by whose press.
    readonly fixes: { job: string; problem: Problem; press: ProblemPress | undefined }[];
    readonly signCalls: { purpose: string; payload: unknown }[];
    readonly holds: { label: string; disposed: boolean }[];
    settings: Record<string, string | number | boolean>;
    // What `api.apps.serve` was handed, once activation served it.
    readonly apps: () => AppsSource | undefined;
    // Desktop windows the fake daemon lists, changeable mid-test (a window appearing after a launch).
    readonly desktop: { running: boolean; list?: { id: string; app: string; title: string; focused: boolean }[] };
}

const disposable = (): Disposable => ({ dispose() {} });

export const makeApi = (
    options: {
        dirs?: FakeDirs;
        settings?: Record<string, string | number | boolean>;
        desktop?: { running: boolean; list?: { id: string; app: string; title: string; focused: boolean }[] };
        attempt?: ProblemAttempt;
    } = {},
): FakeApi => {
    const dirs = options.dirs ?? fakeDirs();
    const documents = new Map<string, unknown>();
    const fixes: FakeApi["fixes"] = [];
    const signCalls: FakeApi["signCalls"] = [];
    const holds: FakeApi["holds"] = [];
    let served: AppsSource | undefined;
    const desktop = options.desktop ?? { running: false };
    const settings = options.settings ?? {};

    const document = <T>(path: string, opts: { parse: (raw: StoredJson) => T | undefined; fallback: () => T }): ServerDocument<T> => {
        const read = async (): Promise<T> => {
            const raw = documents.get(path);
            if (raw === undefined) {
                return opts.fallback();
            }
            return opts.parse(raw as StoredJson) ?? opts.fallback();
        };
        return {
            read,
            update: async (change) => {
                const next = change(await read());
                documents.set(path, next);
                return next;
            },
        };
    };

    const api = {
        apiVersion: `test`,
        workspaceRoot: dirs.workspaceRoot,
        extensionDir: dirs.extensionDir,
        stateDir: dirs.stateDir,
        cacheDir: dirs.cacheDir,
        log: () => undefined,
        document,
        settings: {
            get: async () => settings,
            onDidChange: () => disposable(),
        },
        work: {
            hold: (label: string) => {
                const hold = { label, disposed: false };
                holds.push(hold);
                return {
                    dispose: () => {
                        hold.disposed = true;
                    },
                };
            },
        },
        apps: {
            serve: (handlers: AppsSource) => {
                served = handlers;
                return {
                    dispose: () => {
                        served = undefined;
                    },
                };
            },
        },
        problems: {
            source: ({ job }: { job: string }) => ({
                start: async (problem: Problem, press?: ProblemPress): Promise<ProblemAttempt> => {
                    fixes.push({ job, problem, press });
                    return options.attempt ?? { kind: "started", conversationId: problem.id, attempt: 1 };
                },
                dispose: () => {},
            }),
        },
        daemon: {
            rpc: {
                system: {
                    desktop: async () => desktop,
                },
            },
        },
        identity: {
            document: async () => ({}),
            sign: async (purpose: string, payload: unknown) => {
                signCalls.push({ purpose, payload });
                return { domain: `test`, sig: {}, fingerprint: `fp`, document: {} };
            },
        },
    } as unknown as ExtensionServerApi;

    return {
        api,
        context: {} as ExtensionServerContext,
        dirs,
        documents,
        fixes,
        signCalls,
        holds,
        settings,
        apps: () => served,
        desktop,
    };
};
