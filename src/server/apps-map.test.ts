import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { AppFitSchema, AppJobSchema, AppListingSchema, InstalledAppSchema } from "@intentic/sandbox-contract/schemas/native-apps";
import type { AppRecipe, WindowsBuild } from "@intentic/sandbox-contract/schemas/app-recipe";
import type { HostFacts, Job } from "../contract.js";
import { localVerdict } from "../verdict.js";
import {
    fitOf,
    installedPrefix,
    installedSteamGame,
    installedVm,
    jobOf,
    keyOf,
    lightColor,
    listingOf,
    parseKey,
    vmFit,
    vmListing,
} from "./apps-map.js";
import { loadRecipes } from "./catalog.js";
import { appRecipe, run, steamRecipe } from "./testkit.js";

// The mapping from this extension's recipes, CLIs and jobs to the core Apps view's shapes, every answer also parsed with
// the core's own schemas.

const npp = (windows: WindowsBuild = {}, over: Partial<AppRecipe> = {}): AppRecipe =>
    appRecipe({
        id: `notepad-plus-plus`,
        homepage: `https://notepad-plus-plus.org`,
        mark: { color: `#4e9a06`, slug: `notepadplusplus` },
        windows: { winget: `Notepad++.Notepad++`, checked: [run(`cpu`, `works`)], ...windows },
        ...over,
    });

const CPU: HostFacts = { wine: true, screen: false, screenGpu: false, gpuRun: false, desktopRunning: true, vm: null, freeMB: 100_000 };

describe(`listings`, () => {
    it(`carries the recipe's words, its mark, the build and the winget id the device source installs from`, () => {
        expect(listingOf(npp())).toEqual({
            id: `notepad-plus-plus`,
            name: `Notepad++`,
            summary: `Text and code editor`,
            category: `tools`,
            homepage: `https://notepad-plus-plus.org`,
            mark: { color: `#4e9a06`, slug: `notepadplusplus` },
            builds: [`windows`],
            packages: { winget: `Notepad++.Notepad++` },
        });
    });

    it(`draws the mark as the recipe has it, and lists Steam's client as the Linux build it is`, () => {
        expect(listingOf(npp({}, { mark: { color: `#fcee0b`, dark: true } })).mark).toEqual({ color: `#fcee0b`, dark: true });
        expect(listingOf(steamRecipe())).toMatchObject({ builds: [`linux`], packages: { winget: `Valve.Steam` } });
        expect(lightColor(`#fcee0b`)).toBe(true);
        expect(lightColor(`#1b2838`)).toBe(false);
    });
});

describe(`fits`, () => {
    it(`says how it runs, the tested verdict, its facts, the run that set it and the download`, () => {
        const fit = fitOf(npp(), localVerdict(npp(), CPU));
        expect(fit).toMatchObject({
            listing: `notepad-plus-plus`,
            place: `sandbox`,
            source: `intentic.windows-apps`,
            build: `windows`,
            how: `Windows build, in Wine`,
            verdict: `works`,
            checked: { at: `2026-12-10`, on: `Wine 11.0` },
            downloadBytes: 7 * 1024 * 1024,
            recommended: true,
        });
        expect(fit.note).toBeUndefined();
        expect(fit.facts).toEqual([
            { label: `On the sandbox desktop`, state: `works` },
            { label: `On your screen`, state: `untested` },
            { label: `Installs without clicks`, state: `works` },
        ]);
    });

    it(`words an issue with its run's note, and an installer that needs clicks as a fact`, () => {
        const installer = { url: `https://example.com/npp.exe`, sha256: `0`.repeat(64), version: `8.8`, type: `exe` } as const;
        const noSwitches = npp({ installer, note: `For whoever keeps this recipe.`, checked: [run(`cpu`, `issues`, `Opens to its own update prompt.`)] });
        const fit = fitOf(noSwitches, localVerdict(noSwitches, CPU));
        expect(fit).toMatchObject({ verdict: `issues`, note: `Opens to its own update prompt.` });
        expect(fit.facts).toContainEqual({ label: `On the sandbox desktop, with issues`, state: `works` });
        expect(fit.facts).toContainEqual({ label: `Installs without clicks`, state: `broken` });
    });

    it(`names each block with the press that lifts it`, () => {
        const game = npp({ runs: `proton`, installer: undefined }, { kind: `game` });
        expect(fitOf(game, localVerdict(game, CPU))).toMatchObject({ verdict: `blocked`, note: `Games need a GPU, and this sandbox has none.`, lift: { kind: `capability`, what: `gpu` } });
        const noWine = { ...CPU, wine: false };
        expect(fitOf(npp(), localVerdict(npp(), noWine)).lift).toEqual({ kind: `environment`, adds: `Wine, Proton's launcher and FreeRDP, about 2.5 GB` });
        const cheat = npp({ runs: `proton`, antiCheat: `kernel` }, { kind: `game` });
        const blocked = fitOf(cheat, localVerdict(cheat, CPU));
        expect(blocked.note).toMatch(/anti-cheat/);
        expect(blocked.lift).toBeUndefined();
    });

    it(`says what others saw of an untested one: sandboxes that shared first, then ProtonDB`, () => {
        const untested = npp({ checked: undefined, steamApp: 620, protondb: { tier: `gold`, reports: 40 }, note: `For whoever keeps this recipe.` });
        const local = localVerdict(untested, CPU);
        expect(fitOf(untested, local, { works: 9, total: 10 }).note).toMatch(/worked on 9 of the 10 sandboxes/);
        expect(fitOf(untested, local).note).toMatch(/ProtonDB rates it gold from 40 reports/);
    });
});

describe(`the Windows VM`, () => {
    const doctor = (ready: { gpu: boolean; noGpu: boolean }, failing: string[] = []) => ({
        checks: [`x86-64`, `kvm`, `docker`].map((id) => ({ id, label: id, ok: !failing.includes(id), detail: `` })),
        ready,
        vms: [],
    });

    it(`offers Direct3D 11 where it can, a 2D VM where it cannot, and names the card a missing Docker or KVM needs`, () => {
        expect(vmFit(doctor({ gpu: true, noGpu: true }))).toMatchObject({ verdict: `untested`, how: `A virtual machine, Direct3D 11 on the GPU` });
        expect(vmFit(doctor({ gpu: false, noGpu: true }))).toMatchObject({ verdict: `untested`, how: `A virtual machine, 2D only` });
        expect(vmFit(doctor({ gpu: false, noGpu: false }, [`docker`])).lift).toEqual({ kind: `capability`, what: `docker` });
        expect(vmFit(doctor({ gpu: false, noGpu: false }, [`kvm`, `docker`])).lift).toEqual({ kind: `capability`, what: `kvm` });
        expect(vmFit(doctor({ gpu: false, noGpu: false }, [`x86-64`])).lift).toBeUndefined();
    });

    it(`lists a VM that exists, not one being made or removed down to its disk`, () => {
        expect(installedVm({ name: `windows`, state: `running`, gpu: true }, `desktop`)).toMatchObject({ running: true, opens: `browsers`, name: `Windows VM` });
        expect(installedVm({ name: `windows`, state: `creating`, gpu: true }, `desktop`)).toBeUndefined();
        expect(installedVm({ name: `windows`, state: `missing`, gpu: true }, `desktop`)).toBeUndefined();
    });
});

describe(`keys`, () => {
    it(`round-trips every kind, and refuses another source's key or a name winapp would not make`, () => {
        for (const ref of [{ kind: `app`, name: `notepad-plus-plus` }, { kind: `steam` }, { kind: `steam-game`, appId: 620 }, { kind: `vm`, name: `windows` }] as const) {
            expect(parseKey(keyOf(ref))).toEqual(ref);
        }
        expect(parseKey(`debian:gimp`)).toBeUndefined();
        expect(parseKey(`intentic.windows-apps:app:../x`)).toBeUndefined();
        expect(parseKey(`intentic.windows-apps:steam:abc`)).toBeUndefined();
    });
});

const job = (over: Partial<Job> = {}): Job => ({
    id: `install-npp-abc`,
    kind: `install`,
    name: `notepad-plus-plus`,
    title: `Install Notepad++`,
    color: `#4e9a06`,
    catalogId: `notepad-plus-plus`,
    phase: `download`,
    progress: { received: 10, total: 100 },
    interactive: false,
    startedAt: `2026-12-21T10:00:00Z`,
    updatedAt: `2026-12-21T10:00:05Z`,
    state: `running`,
    ...over,
});

describe(`jobs`, () => {
    it(`maps every CLI phase onto the core's, with progress in bytes while downloading`, () => {
        const phase = (over: Partial<Job>) => jobOf(job(over), npp()).phase;
        expect(jobOf(job(), npp())).toMatchObject({ phase: `download`, progress: { done: 10, total: 100 }, key: `intentic.windows-apps:app:notepad-plus-plus`, name: `Notepad++` });
        expect(phase({ phase: `queued` })).toBe(`queued`);
        expect(phase({ phase: `verify` })).toBe(`download`);
        expect(phase({ phase: `tricks` })).toBe(`setup`);
        expect(phase({ phase: `installer` })).toBe(`install`);
        expect(phase({ phase: `installer`, interactive: true })).toBe(`waiting`);
        expect(phase({ phase: `menu` })).toBe(`install`);
        expect(phase({ kind: `vm-create`, phase: `build` })).toBe(`setup`);
        expect(phase({ kind: `vm-create`, phase: `boot` })).toBe(`install`);
        expect(phase({ phase: `done`, state: `done` })).toBe(`done`);
        expect(jobOf(job({ phase: `failed`, state: `failed`, error: `exit 1` }), npp())).toMatchObject({ phase: `failed`, error: `exit 1`, fixable: true });
    });

    it(`names the installer's window only while it waits for a click`, () => {
        expect(jobOf(job({ phase: `installer`, interactive: true }), npp(), `0x42`).window).toBe(`0x42`);
        expect(jobOf(job({ phase: `installer` }), npp(), `0x42`).window).toBeUndefined();
    });
});

describe(`against the core's own schemas`, () => {
    const recipes = loadRecipes({ extensionDir: fileURLToPath(new URL(`../..`, import.meta.url)), log: (line) => expect.fail(line) });
    const hosts: HostFacts[] = [
        CPU,
        { ...CPU, wine: false },
        { ...CPU, gpuRun: true, vm: { gpu: true, noGpu: true } },
        { ...CPU, screen: true, screenGpu: true, freeMB: 10 },
    ];

    it(`parses every recipe's listing and its fit on every kind of sandbox`, () => {
        expect(recipes.length).toBeGreaterThan(30);
        for (const one of recipes) {
            AppListingSchema.parse(listingOf(one));
            for (const host of hosts) {
                AppFitSchema.parse(fitOf(one, localVerdict(one, host), { works: 3, total: 4 }));
            }
        }
        AppListingSchema.parse(vmListing());
    });

    it(`parses installed apps and jobs`, () => {
        const item = { name: `npp`, prefix: `/p`, entries: [], running: null };
        InstalledAppSchema.parse(installedPrefix(item, npp(), { op: `install`, ok: false, at: `x`, exitCode: 2 }, `desktop`));
        InstalledAppSchema.parse(installedSteamGame({ appId: 620, name: `Portal 2`, installDir: `p`, sizeBytes: 1.5, state: `updating` }, undefined, false, undefined, `screen`));
        for (const phase of [`queued`, `download`, `verify`, `tricks`, `installer`, `menu`, `build`, `boot`, `done`, `failed`] as const) {
            AppJobSchema.parse(jobOf(job({ phase, interactive: true }), npp(), `0x1`));
        }
        AppJobSchema.parse(jobOf(job({ catalogId: undefined, color: `#123456` }), undefined));
    });
});
