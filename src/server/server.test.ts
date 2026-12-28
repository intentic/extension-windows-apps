import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { AppsCallContext, ExtensionCaller, ProblemAttempt } from "@intentic/extension-api";
import type { AppRecipe } from "@intentic/sandbox-contract/schemas/app-recipe";
import { type AppPlaceInfo, AppSourceAnswerSchema } from "@intentic/sandbox-contract/schemas/native-apps";
import { activateServer } from "./server.js";
import type { AppsSource } from "./apps-source.js";
import { appRecipe, appsDir, doctorExec, fakeDirs, jsonResult, makeApi, makeIo, steamRecipe, writeRecipes, type ExecCall, type FakeApi, type FakeDirs, type ScriptedExec } from "./testkit.js";
import type { BackendIO } from "./cli.js";

// The app source end to end through what `api.apps.serve` was handed: the CLIs are the testkit's scripted
// execFile/spawn, the daemon's answers the fake api's. What matters here is what each press does (which CLI it spawns
// with which arguments, what it refuses before a CLI ever runs) and what the state read assembles.

interface Rig {
    readonly fake: FakeApi;
    readonly dirs: FakeDirs;
    readonly io: BackendIO;
    readonly execCalls: ExecCall[];
    readonly spawnCalls: { file: string; args: string[]; env: NodeJS.ProcessEnv | undefined }[];
    readonly apps: AppsSource;
}

const SANDBOX: AppPlaceInfo = { place: `sandbox`, label: `Sandbox`, os: `linux`, online: true };
const CTX: AppsCallContext = { signal: new AbortController().signal };
const KEY = (rest: string): string => `intentic.windows-apps:${rest}`;

const rig = (
    options: {
        doctors?: Parameters<typeof doctorExec>[1];
        list?: readonly unknown[];
        library?: { installed: boolean; games: unknown[] };
        catalog?: readonly AppRecipe[];
        desktop?: { running: boolean; list?: { id: string; app: string; title: string; focused: boolean }[] };
        pid?: number;
        playing?: BackendIO["runningGames"];
        exit?: { says: string; code: number };
        extra?: ScriptedExec["answer"];
        attempt?: ProblemAttempt;
    } = {},
): Rig => {
    const dirs = fakeDirs();
    const fake = makeApi({ dirs, desktop: options.desktop, attempt: options.attempt });
    if (options.catalog !== undefined) {
        writeRecipes(dirs, options.catalog);
    }
    const base = doctorExec(dirs, options.doctors);
    const answer: ScriptedExec["answer"] = (cli, args) => {
        if (args[0] === `list`) {
            return jsonResult(options.list ?? []);
        }
        if (cli === `games` && args[0] === `library`) {
            return jsonResult({ steamDir: `/nonexistent`, installed: options.library?.installed ?? false, games: options.library?.games ?? [] });
        }
        return options.extra?.(cli, args) ?? base(cli, args);
    };
    const { io, execCalls, spawnCalls } = makeIo({ answer }, { pid: options.pid ?? 1, exit: options.exit, playing: options.playing });
    activateServer(fake.api, fake.context, io);
    const apps = fake.apps();
    if (apps === undefined) {
        throw new Error(`activation did not serve the app source`);
    }
    return { fake, dirs, io, execCalls, spawnCalls, apps };
};

const demoApp = {
    name: `demo`,
    prefix: `/p/demo`,
    catalogId: `notepadpp`,
    entries: [{ id: `demo`, name: `Demo`, kind: `exe`, path: `C:\\apps\\demo\\Demo.exe`, wmClass: `Demo-App` }],
    running: null,
};

describe(`serving`, () => {
    it(`serves the app source`, () => {
        const { apps } = rig();
        expect(Object.keys(apps).sort()).toEqual([`cancel`, `fix`, `install`, `installFile`, `open`, `remove`, `state`]);
    });

    it(`stops serving when the backend deactivates`, () => {
        const fake = makeApi();
        const { io } = makeIo({ answer: doctorExec(fake.dirs) });
        const activation = activateServer(fake.api, fake.context, io);
        expect(fake.apps()).toBeDefined();
        activation?.deactivate?.();
        expect(fake.apps()).toBeUndefined();
    });
});

describe(`state`, () => {
    it(`answers each recipe as a listing with its fit in the sandbox, and nothing for a computer alone`, async () => {
        const { apps } = rig({ catalog: [appRecipe(), appRecipe({ id: `blocked`, name: `Blocked`, kind: `game`, windows: { runs: `proton` } })] });
        const answer = await apps.state([SANDBOX]);
        expect(answer.listings.map((listing) => listing.id)).toEqual([`blocked`, `notepadpp`, `windows-vm`]);
        expect(answer.fits.find((fit) => fit.listing === `notepadpp`)).toMatchObject({ place: `sandbox`, source: `intentic.windows-apps`, verdict: `works`, how: `Windows build, in Wine` });
        expect(answer.fits.find((fit) => fit.listing === `blocked`)).toMatchObject({ verdict: `blocked`, lift: { kind: `capability`, what: `gpu` } });

        const elsewhere = await apps.state([{ place: `device:rog`, label: `rog`, os: `windows`, online: true }]);
        expect(elsewhere).toEqual({ listings: [], fits: [], installed: [], jobs: [] });
    });

    it(`asks for the image layer, with what it adds, where Wine is missing`, async () => {
        const { apps } = rig({ catalog: [appRecipe()], doctors: { winapp: { wine: null, layer: false } } });
        const fit = (await apps.state([SANDBOX])).fits.find((one) => one.listing === `notepadpp`);
        expect(fit?.verdict).toBe(`blocked`);
        expect(fit?.lift).toEqual({ kind: `environment`, adds: expect.stringContaining(`2.5 GB`) as unknown });
    });

    it(`lists the prefixes, Steam, its games and the VM as installed apps`, async () => {
        const { apps } = rig({
            catalog: [appRecipe(), steamRecipe()],
            list: [demoApp],
            library: { installed: true, games: [{ appId: 620, name: `Portal 2`, installDir: `Portal 2`, sizeBytes: 12_000_000_000, state: `installed` }] },
            doctors: { winvm: { vms: [{ name: `windows`, state: `stopped`, gpu: true }] } },
        });
        const { installed } = await apps.state([SANDBOX]);
        expect(installed.map((app) => app.key)).toEqual([KEY(`app:demo`), KEY(`steam`), KEY(`steam:620`), KEY(`vm:windows`)]);
        expect(installed[0]).toMatchObject({ listing: `notepadpp`, name: `Notepad++`, build: `windows`, opens: `browsers`, removable: true, running: false });
        expect(installed[1]).toMatchObject({ listing: `steam`, build: `linux`, removable: false });
        expect(installed[2]).toMatchObject({ name: `Portal 2`, removable: false, sizeBytes: 12_000_000_000 });
        expect(installed[3]).toMatchObject({ listing: `windows-vm`, running: false, removable: true });
    });

    it(`takes a prefix installed from a file by hand as the app its name is, and keeps a stranger's own name`, async () => {
        const { apps } = rig({
            catalog: [appRecipe()],
            list: [
                { ...demoApp, name: `notepadpp`, prefix: `/p/notepadpp`, catalogId: undefined },
                { ...demoApp, name: `tool`, prefix: `/p/tool`, catalogId: undefined, entries: [{ ...demoApp.entries[0], name: `Odd Tool` }] },
            ],
        });
        const { installed } = await apps.state([SANDBOX]);
        expect(installed[0]).toMatchObject({ key: KEY(`app:notepadpp`), listing: `notepadpp`, name: `Notepad++` });
        expect(installed[1]).toMatchObject({ key: KEY(`app:tool`), name: `Odd Tool` });
        expect(installed[1]?.listing).toBeUndefined();
    });

    it(`says an app's last failed run as its problem`, async () => {
        const { apps, dirs } = rig({ list: [demoApp] });
        mkdirSync(appsDir(dirs), { recursive: true });
        writeFileSync(
            join(appsDir(dirs), `results.jsonl`),
            `${JSON.stringify({ op: `run`, at: `2026-12-20T10:00:00Z`, runId: `r1`, app: `demo`, tier: `wine`, host: `cpu`, exitCode: 3, durationMs: 10 })}\n`,
        );
        const [app] = (await apps.state([SANDBOX])).installed;
        expect(app?.problem).toBe(`It quit with exit code 3 the last time it was opened.`);
    });

    // The daemon asks while a job runs and stops once none does, so the answer that says a job is done is the last.
    it(`shows Steam as installed in the same answer that says its install is done`, async () => {
        const library = { installed: false, games: [] };
        const { apps, dirs } = rig({ catalog: [steamRecipe()], library });
        const job = await apps.install({ listing: `steam`, place: `sandbox`, source: `intentic.windows-apps`, build: `linux` });
        expect((await apps.state([SANDBOX])).installed).toEqual([]);
        library.installed = true;
        const at = new Date().toISOString();
        writeFileSync(join(dirs.stateDir, `jobs`, `${job.id}.json`), JSON.stringify({ pid: 1, name: `steam`, phase: `done`, interactive: false, startedAt: at, updatedAt: at, exitCode: 0 }));
        const answer = await apps.state([SANDBOX]);
        expect(answer.jobs).toMatchObject([{ id: job.id, phase: `done` }]);
        expect(answer.installed.map((app) => app.key)).toEqual([KEY(`steam`)]);
    });
});

// The whole state answer, as the daemon parses it.
describe(`state, against the core's own schema`, () => {
    it(`parses with AppSourceAnswerSchema, installed apps and jobs included`, async () => {
        const { apps } = rig({
            catalog: [appRecipe(), steamRecipe()],
            list: [demoApp],
            library: { installed: true, games: [{ appId: 620, name: `Portal 2`, installDir: `Portal 2`, sizeBytes: 1, state: `updating` }] },
            doctors: { winvm: { vms: [{ name: `windows`, state: `running`, gpu: true }] } },
        });
        await apps.install({ listing: `notepadpp`, place: `sandbox`, source: `intentic.windows-apps`, build: `windows` });
        const answer = await apps.state([SANDBOX]);
        expect(answer.jobs).toHaveLength(2);
        expect(() => AppSourceAnswerSchema.parse(answer)).not.toThrow();
    });
});

describe(`install`, () => {
    it(`installs an app of the catalog through winapp get, and refuses an unknown listing or another place`, async () => {
        const { apps, spawnCalls } = rig({ catalog: [appRecipe()] });
        await expect(apps.install({ listing: `nope`, place: `sandbox`, source: `intentic.windows-apps`, build: `windows` })).rejects.toThrow(/not in the Windows apps catalog/);
        await expect(apps.install({ listing: `notepadpp`, place: `device:rog`, source: `intentic.windows-apps`, build: `windows` })).rejects.toThrow(/sandbox only/);
        const job = await apps.install({ listing: `notepadpp`, place: `sandbox`, source: `intentic.windows-apps`, build: `windows` });
        expect(job).toMatchObject({ op: `install`, listing: `notepadpp`, key: KEY(`app:notepadpp`), phase: `queued`, name: `Notepad++` });
        expect(spawnCalls.at(-1)?.args.slice(1, 3)).toEqual([`get`, `notepadpp`]);
    });

    it(`refuses what is blocked here, in the note's words`, async () => {
        const { apps, spawnCalls } = rig({ catalog: [appRecipe({ kind: `game`, windows: { runs: `proton` } })] });
        await expect(apps.install({ listing: `notepadpp`, place: `sandbox`, source: `intentic.windows-apps`, build: `windows` })).rejects.toThrow(`Games need a GPU`);
        expect(spawnCalls).toEqual([]);
    });

    it(`installs Steam as a games job, and makes the Windows VM with winvm create`, async () => {
        const { apps, spawnCalls } = rig({ catalog: [steamRecipe()], doctors: { winvm: { ready: { gpu: false, noGpu: true } } } });
        const steam = await apps.install({ listing: `steam`, place: `sandbox`, source: `intentic.windows-apps`, build: `linux` });
        expect(steam).toMatchObject({ key: KEY(`steam`), listing: `steam` });
        expect(spawnCalls.at(-1)?.args.slice(1, 3)).toEqual([`steam`, `--install-only`]);
        const vm = await apps.install({ listing: `windows-vm`, place: `sandbox`, source: `intentic.windows-apps`, build: `windows` });
        expect(vm).toMatchObject({ key: KEY(`vm:windows`), listing: `windows-vm` });
        // No Direct3D 11 here: the 2D VM.
        expect(spawnCalls.at(-1)?.args.slice(1, 3)).toEqual([`create`, `--no-gpu`]);
    });

    it(`hands a catalog game to Steam's install dialog and follows it in Steam's library`, async () => {
        const game = appRecipe({ id: `portal-2`, name: `Portal 2`, kind: `game`, windows: { runs: `steam`, steamApp: 620, needs: [`gpu`] } });
        const { apps, spawnCalls } = rig({ catalog: [game], library: { installed: true, games: [] }, doctors: { games: { gpuRun: { available: true, detail: `gpu` } } } });
        const job = await apps.install({ listing: `portal-2`, place: `sandbox`, source: `intentic.windows-apps`, build: `windows` });
        expect(job).toMatchObject({ phase: `waiting`, key: KEY(`steam:620`), detail: `Choose Install in Steam's window` });
        const wrapped = JSON.parse(String(spawnCalls.at(-1)?.env?.["WA_LAUNCH"])) as { args: string[] };
        expect(wrapped.args).toEqual([`steam`, `--desktop`, `--`, `steam://install/620`]);
        expect((await apps.state([SANDBOX])).jobs.map((one) => one.id)).toContain(job.id);
        await apps.cancel({ id: job.id, source: `intentic.windows-apps` });
        expect((await apps.state([SANDBOX])).jobs).toEqual([]);
    });
});

describe(`installFile`, () => {
    it(`installs a workspace file as a detached winapp job named for the file`, async () => {
        const { apps, dirs, spawnCalls } = rig();
        mkdirSync(join(dirs.workspaceRoot, `downloads`), { recursive: true });
        writeFileSync(join(dirs.workspaceRoot, `downloads`, `My Setup.exe`), `MZ`);
        const job = await apps.installFile({ place: `sandbox`, path: `downloads/My Setup.exe` });
        expect(job).toMatchObject({ key: KEY(`app:my-setup`), name: `my-setup`, phase: `queued` });
        const args = spawnCalls.at(-1)?.args ?? [];
        expect(args.slice(1, 3)).toEqual([`install`, `my-setup`]);
        expect(args[3]).toMatch(/downloads[\\/]My Setup\.exe$/);
        expect(args.some((arg) => arg.endsWith(`.json`) && arg.includes(`jobs`))).toBe(true); // --status <file>
    });

    it(`refuses another type, a missing file, and a link out of the workspace, before any CLI runs`, async () => {
        const { apps, dirs, spawnCalls } = rig();
        writeFileSync(join(dirs.root, `outside.exe`), `MZ`);
        symlinkSync(join(dirs.root, `outside.exe`), join(dirs.workspaceRoot, `link.exe`));
        writeFileSync(join(dirs.workspaceRoot, `notes.txt`), `hi`);
        await expect(apps.installFile({ place: `sandbox`, path: `notes.txt` })).rejects.toThrow(/Only \.exe, \.msi, \.zip/);
        await expect(apps.installFile({ place: `sandbox`, path: `missing.exe` })).rejects.toThrow(/no file/);
        await expect(apps.installFile({ place: `sandbox`, path: `link.exe` })).rejects.toThrow(/outside the workspace/);
        expect(spawnCalls).toEqual([]);
    });

    // winapp takes a name that starts with a letter or digit and is not "steam" (kept for Steam itself), unique against
    // the prefixes already there: a default name it refuses would fail the job after the press.
    it(`names a file install with a name winapp accepts`, async () => {
        for (const [file, wanted] of [
            [`_Setup.exe`, `setup-2`],
            [`.hidden.msi`, `hidden`],
            [`Steam.exe`, `steam-2`],
            [`Tool.zip`, `tool`],
        ] as const) {
            const { apps, dirs } = rig({ list: [{ name: `setup`, prefix: `/p/setup`, entries: [], running: null }] });
            writeFileSync(join(dirs.workspaceRoot, file), `MZ`);
            expect((await apps.installFile({ place: `sandbox`, path: file })).name).toBe(wanted);
        }
    });
});

describe(`jobs`, () => {
    it(`maps the CLI's phases, and names the installer's window while it waits for a click`, async () => {
        const dead = spawnSync(process.execPath, [`-e`, `0`]).pid ?? 1;
        const { apps, dirs } = rig({
            catalog: [appRecipe()],
            pid: process.pid,
            desktop: { running: true, list: [{ id: `0x42`, app: `setup.exe`, title: `Setup`, focused: true }] },
        });
        const job = await apps.install({ listing: `notepadpp`, place: `sandbox`, source: `intentic.windows-apps`, build: `windows` });
        const status = (over: Record<string, unknown>): void =>
            writeFileSync(
                join(dirs.stateDir, `jobs`, `${job.id}.json`),
                JSON.stringify({ pid: process.pid, name: `notepadpp`, startedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), ...over }),
            );
        status({ phase: `download`, progress: { received: 100, total: 1000 } });
        expect((await apps.state([SANDBOX])).jobs[0]).toMatchObject({ phase: `download`, progress: { done: 100, total: 1000 } });
        status({ phase: `tricks` });
        expect((await apps.state([SANDBOX])).jobs[0]).toMatchObject({ phase: `setup` });
        status({ phase: `installer`, interactive: true, windowClass: `setup.exe` });
        expect((await apps.state([SANDBOX])).jobs[0]).toMatchObject({ phase: `waiting`, window: `0x42` });
        status({ pid: dead, phase: `failed`, exitCode: 1, error: `the installer exited with status 1` });
        expect((await apps.state([SANDBOX])).jobs[0]).toMatchObject({ phase: `failed`, error: `the installer exited with status 1`, fixable: true });
    });

    it(`cancels a running job, dismisses an ended one, and refuses ids it never had`, async () => {
        // A dead pid: the fake spawn's pid lands in the job meta, and cancel must not signal it.
        const dead = spawnSync(process.execPath, [`-e`, `0`]).pid ?? 1;
        const { apps, execCalls, dirs } = rig({ catalog: [appRecipe()], pid: dead });
        await expect(apps.cancel({ id: `nope`, source: `intentic.windows-apps` })).rejects.toThrow(/No job/);

        const running = await apps.install({ listing: `notepadpp`, place: `sandbox`, source: `intentic.windows-apps`, build: `windows` });
        // A live process in a group of its own, standing in for the CLI: cancel kills the group.
        const cli = spawn(`sleep`, [`30`], { detached: true, stdio: `ignore` });
        cli.unref();
        writeFileSync(
            join(dirs.stateDir, `jobs`, `${running.id}.json`),
            JSON.stringify({ pid: cli.pid, name: `notepadpp`, phase: `download`, startedAt: new Date().toISOString(), updatedAt: new Date().toISOString() }),
        );
        await apps.cancel({ id: running.id, source: `intentic.windows-apps` });
        // A running install's half-made prefix goes with it.
        expect(execCalls.some((call) => call.args[1] === `remove` && call.args.includes(`notepadpp`))).toBe(true);
        expect((await apps.state([SANDBOX])).jobs).toEqual([]);

        const failed = await apps.install({ listing: `notepadpp`, place: `sandbox`, source: `intentic.windows-apps`, build: `windows` });
        writeFileSync(
            join(dirs.stateDir, `jobs`, `${failed.id}.json`),
            JSON.stringify({ pid: dead, name: `notepadpp`, phase: `failed`, startedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), exitCode: 1 }),
        );
        const removes = execCalls.length;
        await apps.cancel({ id: failed.id, source: `intentic.windows-apps` });
        // An ended job is only forgotten: what a failed install left stays until Remove.
        expect(execCalls.slice(removes).some((call) => call.args[1] === `remove`)).toBe(false);
        expect((await apps.state([SANDBOX])).jobs).toEqual([]);
    });
});

describe(`open`, () => {
    it(`refuses a key it never made and a prefix winapp does not list`, async () => {
        const { apps } = rig({ list: [] });
        await expect(apps.open({ key: `debian:gimp` }, CTX)).rejects.toThrow(/Nothing by that key/);
        await expect(apps.open({ key: KEY(`app:ghost`) }, CTX)).rejects.toThrow(/No Windows app "ghost"/);
    });

    it(`starts the app through the desktop wait when the desktop is down, and answers no window yet`, async () => {
        const { apps, spawnCalls } = rig({ list: [demoApp], desktop: { running: false } });
        expect(await apps.open({ key: KEY(`app:demo`) }, CTX)).toEqual({ opens: `browsers` });
        const spawn = spawnCalls.at(-1);
        expect(spawn?.args[0]).toMatch(/desktop-wait\.mjs$/);
        const launch = JSON.parse(String(spawn?.env?.["WA_LAUNCH"])) as { args: string[] };
        expect(launch.args.slice(0, 3)).toEqual([`run`, `demo`, `--run-id`]);
        expect(launch.args.at(-1)).toBe(`--desktop`);
    });

    it(`answers the app's window once it lists on a running desktop`, async () => {
        const { apps, fake, spawnCalls } = rig({ list: [demoApp], desktop: { running: true, list: [] } });
        setTimeout(() => {
            fake.desktop.list = [{ id: `0x7`, app: `Demo-App`, title: `Demo`, focused: true }];
        }, 30);
        expect(await apps.open({ key: KEY(`app:demo`) }, CTX)).toEqual({ opens: `browsers`, window: `0x7` });
        expect(spawnCalls.at(-1)?.args[0]).toMatch(/bin[\\/]winapp$/);
    });

    // A run counts as working only when its window was seen (reports.ts foldRecords): the window line the backend
    // writes and the run line winapp writes have to carry the same runId.
    it(`hands winapp run the runId its window line is written under`, async () => {
        vi.useFakeTimers({ toFake: [`setInterval`, `clearInterval`] });
        try {
            const { apps, spawnCalls, dirs } = rig({ list: [demoApp], desktop: { running: true, list: [{ id: `w1`, app: `Demo-App`, title: `Demo`, focused: true }] } });
            mkdirSync(appsDir(dirs), { recursive: true });
            await apps.open({ key: KEY(`app:demo`) }, CTX);
            const args = spawnCalls.at(-1)?.args ?? [];
            const given = args[args.indexOf(`--run-id`) + 1];
            await vi.advanceTimersByTimeAsync(2_000);
            const lines = readFileSync(join(appsDir(dirs), `results.jsonl`), `utf8`)
                .trim()
                .split(`\n`)
                .map((line) => JSON.parse(line) as { op: string; runId: string });
            expect(lines.find((line) => line.op === `window`)?.runId).toBe(given);
        } finally {
            vi.useRealTimers();
        }
    });

    it(`opens on the owner's screen where the sandbox may draw there, and refuses the screen where it may not`, async () => {
        const screen = rig({ list: [demoApp], doctors: { winapp: { screen: { available: true, gpu: true } } } });
        expect(await screen.apps.open({ key: KEY(`app:demo`) }, CTX)).toEqual({ opens: `screen` });
        expect(screen.spawnCalls.at(-1)?.args).toContain(`--screen`);
        const desktopOnly = rig({ list: [demoApp] });
        await expect(desktopOnly.apps.open({ key: KEY(`app:demo`), where: `screen` }, CTX)).rejects.toThrow(/may not draw on your screen/);
    });

    it(`says why a program that ended with an error as it opened on the owner's screen is not there, and lets one leave cleanly`, async () => {
        const doctors = { winapp: { screen: { available: true, gpu: true } } };
        const died = rig({ library: { installed: true, games: [] }, doctors, exit: { says: `starting\ngames: Steam will not start\n`, code: 69 } });
        await expect(died.apps.open({ key: KEY(`steam`) }, CTX)).rejects.toThrow(`It closed as it opened: Steam will not start`);
        const handedOver = rig({ list: [demoApp], doctors, exit: { says: ``, code: 0 } });
        await expect(handedOver.apps.open({ key: KEY(`app:demo`) }, CTX)).resolves.toEqual({ opens: `screen` });
    });

    it(`plays a Steam game with games play where a GPU draws, and refuses one without`, async () => {
        const library = { installed: true, games: [{ appId: 620, name: `Portal 2`, installDir: `Portal 2`, sizeBytes: 1, state: `installed` }] };
        const noGpu = rig({ library });
        await expect(noGpu.apps.open({ key: KEY(`steam:620`) }, CTX)).rejects.toThrow(/need a GPU/);
        const gpu = rig({ library, doctors: { games: { gpuRun: { available: true, detail: `gpu` } } } });
        await gpu.apps.open({ key: KEY(`steam:620`) }, CTX);
        const wrapped = JSON.parse(String(gpu.spawnCalls.at(-1)?.env?.["WA_LAUNCH"])) as { args: string[] };
        expect(wrapped.args.slice(0, 2)).toEqual([`play`, `620`]);
        expect(wrapped.args.at(-1)).toBe(`--desktop`);
        // A screen that would draw it on the CPU (a Windows PC's) leaves it where the GPU is.
        const slowScreen = rig({ library, doctors: { winapp: { screen: { available: true, gpu: false } }, games: { gpuRun: { available: true, detail: `gpu` }, screen: { available: true, gpu: false } } } });
        await expect(slowScreen.apps.open({ key: KEY(`steam:620`) }, CTX)).resolves.toMatchObject({ opens: `browsers` });
    });

    it(`starts a stopped VM before showing it`, async () => {
        const { apps, execCalls, spawnCalls } = rig({ doctors: { winvm: { vms: [{ name: `windows`, state: `stopped`, gpu: true }] } } });
        await apps.open({ key: KEY(`vm:windows`) }, CTX);
        expect(execCalls.some((call) => call.args[0]?.endsWith(`winvm`) && call.args[1] === `start`)).toBe(true);
        const wrapped = JSON.parse(String(spawnCalls.at(-1)?.env?.["WA_LAUNCH"])) as { args: string[] };
        expect(wrapped.args.slice(0, 3)).toEqual([`display`, `--name`, `windows`]);
    });
});

describe(`remove`, () => {
    it(`removes a prefix with winapp remove --yes and answers the removal done`, async () => {
        const { apps, execCalls } = rig({ catalog: [appRecipe()], list: [demoApp] });
        const job = await apps.remove({ key: KEY(`app:demo`) });
        expect(job).toMatchObject({ op: `remove`, phase: `done`, key: KEY(`app:demo`), name: `Notepad++` });
        expect(execCalls.some((call) => call.args[1] === `remove` && call.args.includes(`demo`) && call.args.includes(`--yes`))).toBe(true);
    });

    it(`refuses a failed removal, and Steam and its games, which Steam removes`, async () => {
        const failing = rig({ list: [demoApp], extra: (cli, args) => (cli === `winapp` && args[0] === `remove` ? { stdout: ``, stderr: `busy`, code: 1 } : undefined) });
        await expect(failing.apps.remove({ key: KEY(`app:demo`) })).rejects.toThrow(/could not remove/);
        await expect(failing.apps.remove({ key: KEY(`steam`) })).rejects.toThrow(/Steam stays/);
        await expect(failing.apps.remove({ key: KEY(`steam:620`) })).rejects.toThrow(/in Steam itself/);
    });
});

describe(`fix`, () => {
    it(`hands the agent the app, its latest job and the doctors on the windows-apps-fix job, as whoever pressed`, async () => {
        const { apps, fake } = rig({ list: [demoApp] });
        // SAFETY: a caller is passed on as it came; nothing here reads it.
        const caller = { kind: `person`, assertion: `guest-pressed` } as unknown as ExtensionCaller;
        const pressed: AppsCallContext = { ...CTX, caller };
        const answer = await apps.fix({ key: KEY(`app:demo`) }, pressed);
        expect(answer.conversation).toMatch(/^windows-apps-fix-demo-/u);
        expect(fake.fixes).toMatchObject([{ job: `windows-apps-fix`, press: { as: caller }, problem: { title: `Fix demo` } }]);
        const [first] = fake.fixes;
        expect(first?.problem.brief).toContain(`prefix "demo"`);
        expect(first?.problem.brief).toContain(`winapp doctor`);
        // The same app again is the same problem, told how it stands now; another app is another.
        await apps.fix({ key: KEY(`app:demo`) }, CTX);
        await apps.fix({ key: KEY(`steam`) }, CTX);
        expect(fake.fixes[1]?.problem.id).toBe(first?.problem.id);
        expect(fake.fixes[1]?.problem.nudge).toContain(`winapp doctor`);
        expect(fake.fixes[2]?.problem.id).not.toBe(first?.problem.id);
    });

    it(`runs on the model and at the time the button asked for`, async () => {
        const { apps, fake } = rig({ list: [demoApp] });
        const pick = { agent: `codex`, model: `gpt-5` };
        const asked = { key: KEY(`app:demo`), pick, sendAt: 1_800_000_000_000, sendAtReopen: true };
        await apps.fix(asked, CTX);
        expect(fake.fixes[0]?.press).toMatchObject({ pick, sendAt: 1_800_000_000_000, sendAtReopen: true });
    });

    it(`opens the agent already on it, and says why none was started`, async () => {
        const busy = rig({ list: [demoApp], attempt: { kind: `busy`, conversationId: `on-it`, reason: `Agent working` } });
        expect(await busy.apps.fix({ key: KEY(`app:demo`) }, CTX)).toEqual({ conversation: `on-it` });
        const refused = rig({ list: [demoApp], attempt: { kind: `refused`, reason: `Your access here does not start agents.` } });
        await expect(refused.apps.fix({ key: KEY(`app:demo`) }, CTX)).rejects.toThrow(`Your access here does not start agents.`);
    });

    it(`starts on a failed job with its error and log, and refuses what is not here`, async () => {
        const dead = spawnSync(process.execPath, [`-e`, `0`]).pid ?? 1;
        const { apps, fake, dirs } = rig({ catalog: [appRecipe()], pid: dead });
        await expect(apps.fix({ key: KEY(`app:ghost`) }, CTX)).rejects.toThrow(/No Windows app/);
        await expect(apps.fix({ job: { id: `nope`, source: `intentic.windows-apps` } }, CTX)).rejects.toThrow(/No job/);
        const job = await apps.install({ listing: `notepadpp`, place: `sandbox`, source: `intentic.windows-apps`, build: `windows` });
        writeFileSync(
            join(dirs.stateDir, `jobs`, `${job.id}.json`),
            JSON.stringify({ pid: dead, name: `notepadpp`, phase: `failed`, startedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), exitCode: 1, error: `checksum mismatch` }),
        );
        writeFileSync(join(dirs.stateDir, `jobs`, `${job.id}.log`), `winapp: the download did not match`);
        await apps.fix({ job: { id: job.id, source: `intentic.windows-apps` } }, CTX);
        const prompt = fake.fixes.at(-1)?.problem.brief;
        expect(prompt).toContain(`checksum mismatch`);
        expect(prompt).toContain(`the download did not match`);
    });
});

describe(`the work hold`, () => {
    it(`holds the sandbox awake while a job runs and lets go once it ends`, async () => {
        const dead = spawnSync(process.execPath, [`-e`, `0`]).pid ?? 1;
        const { apps, fake, dirs } = rig({ catalog: [appRecipe()], pid: dead });
        const job = await apps.install({ listing: `notepadpp`, place: `sandbox`, source: `intentic.windows-apps`, build: `windows` });
        expect(fake.holds.map((hold) => hold.disposed)).toEqual([false]);
        writeFileSync(
            join(dirs.stateDir, `jobs`, `${job.id}.json`),
            JSON.stringify({ pid: dead, name: `notepadpp`, phase: `done`, startedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), exitCode: 0 }),
        );
        await apps.state([SANDBOX]);
        expect(fake.holds.map((hold) => hold.disposed)).toEqual([true]);
    });
});

describe(`a Steam game`, () => {
    const wukong = { appId: 3132990, name: `Black Myth: Wukong Benchmark Tool`, installDir: `b1`, sizeBytes: 8, state: `installed` };

    // (2026-12-28) An update restarted the sandbox two minutes into this game: nothing said that somebody was playing.
    it(`holds the sandbox by its name while it runs, also one started in Steam's own window, and shows as running`, async () => {
        vi.useFakeTimers();
        try {
            let playing: readonly { appId?: number; program?: string }[] = [];
            const { apps, fake } = rig({ library: { installed: true, games: [wukong] }, playing: async () => playing });
            await vi.advanceTimersByTimeAsync(20_000);
            expect(fake.holds).toEqual([]);
            playing = [{ appId: 3132990 }];
            await vi.advanceTimersByTimeAsync(20_000);
            expect(fake.holds).toEqual([{ label: `Black Myth: Wukong Benchmark Tool`, disposed: false }]);
            expect((await apps.state([SANDBOX])).installed.find((app) => app.key === KEY(`steam:3132990`))).toMatchObject({ running: true });
            // The same game still running is the same hold.
            await vi.advanceTimersByTimeAsync(40_000);
            expect(fake.holds).toHaveLength(1);
            playing = [{ program: `Setup.exe` }];
            await vi.advanceTimersByTimeAsync(20_000);
            expect(fake.holds.map((hold) => [hold.label, hold.disposed])).toEqual([[`Black Myth: Wukong Benchmark Tool`, true], [`Setup.exe`, false]]);
            playing = [];
            await vi.advanceTimersByTimeAsync(20_000);
            expect(fake.holds.every((hold) => hold.disposed)).toBe(true);
        } finally {
            vi.useRealTimers();
        }
    });

    it(`is a download while Steam fetches it, with nothing wrong, and Steam is where that is stopped`, async () => {
        const { apps } = rig({ library: { installed: true, games: [{ ...wukong, state: `updating` }] } });
        const answer = await apps.state([SANDBOX]);
        expect(answer.jobs).toMatchObject([{ id: `steam-download-3132990`, phase: `download`, key: KEY(`steam:3132990`), name: `Black Myth: Wukong Benchmark Tool` }]);
        expect(answer.installed.find((app) => app.key === KEY(`steam:3132990`))).not.toHaveProperty(`problem`);
        await expect(apps.cancel({ id: `steam-download-3132990`, source: `intentic.windows-apps` })).rejects.toThrow(/in Steam/);
    });
});

describe(`an empty or unreadable catalog`, () => {
    it(`still answers what is installed`, async () => {
        const { apps } = rig({ list: [demoApp] });
        const answer = await apps.state([SANDBOX]);
        expect(answer.listings.map((listing) => listing.id)).toEqual([`windows-vm`]);
        expect(answer.installed.map((app) => app.key)).toEqual([KEY(`app:demo`)]);
    });

    it(`leaves out a recipe that does not read, and offers the rest`, async () => {
        const { apps, dirs } = rig({ catalog: [appRecipe()] });
        writeFileSync(join(dirs.extensionDir, `app-recipes`, `half.json`), `{ "id": "half", `);
        writeFileSync(join(dirs.extensionDir, `app-recipes`, `odd.json`), JSON.stringify({ ...appRecipe({ id: `odd` }), builds: {} }));
        expect((await apps.state([SANDBOX])).listings.map((listing) => listing.id)).toEqual([`notepadpp`, `windows-vm`]);
    });
});
