import { describe, expect, it } from "vitest";
import type { HostFacts } from "./contract";
import { appRecipe, run } from "./server/testkit";
import { checkOn, hostClassFor, localVerdict } from "./verdict";

const game = appRecipe({ kind: `game`, windows: { runs: `proton` } });

const CPU: HostFacts = { wine: true, screen: false, screenGpu: false, gpuRun: false, desktopRunning: true, vm: null, freeMB: 100_000 };
const GPU: HostFacts = { ...CPU, gpuRun: true };
const SCREEN: HostFacts = { ...CPU, screen: true, screenGpu: true };

describe(`hostClassFor`, () => {
    it(`puts an app on the CPU desktop even where a GPU could be lent, since winapp draws there with WineD3D`, () => {
        expect(hostClassFor(appRecipe(), GPU)).toBe(`cpu`);
    });
    it(`puts a game on the GPU desktop where gpu-run finds one, and anything on the owner's screen where it may draw`, () => {
        expect(hostClassFor(game, GPU)).toBe(`gpu`);
        expect(hostClassFor(appRecipe(), SCREEN)).toBe(`screen`);
    });
});

describe(`checkOn`, () => {
    it(`is the latest run on that kind of host, in whichever order they were written`, () => {
        const runs = [{ ...run(`cpu`, `works`), at: `2026-12-20` }, { ...run(`cpu`, `broken`), at: `2026-12-10` }, { ...run(`gpu`, `issues`), at: `2026-12-24` }];
        for (const checked of [runs, runs.toReversed()]) {
            expect(checkOn(appRecipe({ windows: { checked } }), `cpu`)?.verdict).toBe(`works`);
        }
        expect(checkOn(appRecipe({ windows: { checked: runs } }), `screen`)).toBeUndefined();
    });
});

describe(`localVerdict`, () => {
    it(`passes the tested verdict through for the host class this sandbox is`, () => {
        expect(localVerdict(appRecipe({ windows: { checked: [run(`cpu`, `issues`), run(`gpu`, `works`)] } }), CPU)).toEqual({ level: `issues`, reason: `issues`, host: `cpu` });
        expect(localVerdict(appRecipe({ windows: { checked: [run(`gpu`, `works`), run(`screen`, `works`)] } }), CPU).level).toBe(`untested`);
    });

    it(`blocks a game on a sandbox with no GPU, offering a GPU card, whatever winget has`, () => {
        expect(localVerdict(game, CPU)).toEqual({ level: `blocked`, reason: `needs-gpu`, host: `cpu`, fix: { kind: `capability`, what: `gpu` } });
        expect(localVerdict(appRecipe({ kind: `game`, windows: { runs: `proton`, winget: `Valve.Steam` } }), CPU).fix).toEqual({ kind: `capability`, what: `gpu` });
        expect(localVerdict(game, GPU).level).toBe(`works`);
    });

    it(`warns about a game that would draw on the processor's graphics while the computer's card is not lent, and leaves apps be`, () => {
        const idle: HostFacts = { ...SCREEN, idleCard: true };
        expect(localVerdict(game, idle)).toEqual({ level: `issues`, reason: `idle-card`, host: `screen` });
        expect(localVerdict(appRecipe(), idle).level).toBe(`works`);
    });

    it(`says kernel anti-cheat before anything else, with nothing here that lifts it`, () => {
        const valorant = appRecipe({ kind: `game`, windows: { runs: `proton`, antiCheat: `kernel` } });
        expect(localVerdict(valorant, SCREEN)).toEqual({ level: `blocked`, reason: `anti-cheat`, host: `screen` });
    });

    it(`asks for the image layer when Wine is missing`, () => {
        expect(localVerdict(appRecipe(), { ...CPU, wine: false }).fix).toEqual({ kind: `environment` });
    });

    it(`blocks the VM tier without KVM, and grades it by whether the VM would get Direct3D 11`, () => {
        const vm = appRecipe({ windows: { runs: `vm`, checked: [run(`cpu`, `issues`), run(`gpu`, `works`)] } });
        expect(localVerdict(vm, CPU).reason).toBe(`needs-kvm`);
        expect(localVerdict(vm, { ...CPU, vm: { gpu: false, noGpu: true } })).toEqual({ level: `issues`, reason: `issues`, host: `cpu` });
        expect(localVerdict(vm, { ...CPU, wine: false, vm: { gpu: true, noGpu: true } })).toEqual({ level: `works`, reason: `works`, host: `gpu` });
    });

    it(`blocks Direct3D 12 off the owner's screen, and a download the disk cannot hold three times over`, () => {
        expect(localVerdict(appRecipe({ kind: `game`, windows: { runs: `proton`, needs: [`d3d12`] } }), GPU).reason).toBe(`d3d12`);
        const big = appRecipe({ windows: { installer: { url: `https://example.com/a.exe`, sha256: `0`.repeat(64), version: `1`, type: `exe`, sizeMB: 900 } } });
        expect(localVerdict(big, { ...CPU, freeMB: 2000 }).reason).toBe(`disk`);
    });

    it(`turns a broken verdict into a block with nothing to lift: the owner's computers are the device source's to offer`, () => {
        const broken = appRecipe({ windows: { winget: `X.Y`, checked: [run(`cpu`, `broken`)] } });
        expect(localVerdict(broken, CPU)).toEqual({ level: `blocked`, reason: `broken`, host: `cpu` });
    });
});
