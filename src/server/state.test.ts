import { describe, expect, it } from "vitest";
import { lastResults, windowClassesOf, StateReader } from "./state.js";
import { Jobs } from "./jobs.js";
import { doctorExec, fakeDirs, gamesDoctor, jsonResult, makeApi, makeIo, winappDoctor, winvmDoctor } from "./testkit.js";
import type { HostFacts, ResultLine } from "../contract.js";

// The pure pieces of the state read, then hostFacts end to end against the fakes.

describe(`windowClassesOf`, () => {
    it(`collects wmClass and each program's basename, lowercased, without duplicates`, () => {
        expect(
            windowClassesOf([
                { path: `C:\\apps\\demo\\Demo.exe`, wmClass: `Demo-App` },
                { path: `/x/Demo.exe` },
                { path: `C:\\Windows\\notepad.exe` },
                { path: `C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\KeePass.lnk` },
            ]),
        ).toEqual([`demo-app`, `demo.exe`, `notepad.exe`, `keepass.exe`]);
    });
});

describe(`lastResults`, () => {
    it(`keeps each app's latest install or run, whatever order the lines landed in, and skips windows and ratings`, () => {
        const run = (app: string, at: string, exitCode: number | null): ResultLine => ({ op: `run`, at, runId: at, app, tier: `wine`, host: `cpu`, exitCode, durationMs: 1 });
        const last = lastResults([
            run(`demo`, `2026-12-20T10:00:00Z`, 3),
            run(`demo`, `2026-12-19T10:00:00Z`, 0),
            { op: `window`, at: `2026-12-21T10:00:00Z`, runId: `x`, app: `demo` },
            { op: `rating`, at: `2026-12-21T10:00:00Z`, app: `demo`, value: `up` },
            run(`steam-620`, `2026-12-20T10:00:00Z`, null),
        ]);
        expect(last.get(`demo`)).toEqual({ op: `run`, ok: false, at: `2026-12-20T10:00:00Z`, exitCode: 3 });
        expect(last.get(`steam-620`)?.exitCode).toBeNull();
    });
});

describe(`StateReader.hostFacts`, () => {
    it(`reads wine, screen, gpu-run, the desktop and the VM readiness off the three doctors`, async () => {
        const dirs = fakeDirs();
        const fake = makeApi({ dirs, desktop: { running: true } });
        const { io } = makeIo({
            answer: (cli, args) => {
                if (args[0] !== `doctor`) {
                    return undefined;
                }
                if (cli === `winapp`) {
                    return jsonResult(winappDoctor(dirs, { screen: { available: true, gpu: true }, freeMB: 1234 }));
                }
                if (cli === `games`) {
                    return jsonResult(gamesDoctor({ gpuRun: { available: true, detail: `amd` }, screen: { available: true, gpu: true } }));
                }
                return jsonResult(winvmDoctor());
            },
        });
        const state = new StateReader(fake.api, io, {} as Jobs);
        const host: HostFacts = await state.hostFacts();
        expect(host).toEqual({ wine: true, screen: true, screenGpu: true, gpuRun: true, desktopRunning: true, vm: { gpu: true, noGpu: true }, freeMB: 1234 });
    });

    it(`degrades each doctor on its own: a broken winvm costs the vm slice, not the route`, async () => {
        const dirs = fakeDirs();
        const fake = makeApi({ dirs });
        const { io } = makeIo({
            answer: (cli, args) => {
                if (cli === `winvm`) {
                    return { stdout: `not json`, stderr: ``, code: 1 };
                }
                return doctorExec(dirs)(cli, args);
            },
        });
        const state = new StateReader(fake.api, io, {} as Jobs);
        const host = await state.hostFacts();
        expect(host.wine).toBe(true);
        expect(host.vm).toBeNull();
        expect(await state.vmDoctor()).toBeUndefined();
    });

    it(`shares one doctor run between reads asked for together`, async () => {
        const dirs = fakeDirs();
        const fake = makeApi({ dirs });
        const { io, execCalls } = makeIo({ answer: doctorExec(dirs) });
        const state = new StateReader(fake.api, io, {} as Jobs);
        await Promise.all([state.hostFacts(), state.hostFacts(), state.winapp()]);
        expect(execCalls.filter((call) => call.args[1] === `doctor` && call.args[0]?.endsWith(`winapp`))).toHaveLength(1);
    });
});
