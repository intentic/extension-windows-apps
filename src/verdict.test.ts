import { describe, expect, it } from "vitest";
import { type CatalogEntry, CatalogEntrySchema, type HostFacts } from "./contract";
import { hostClassFor, localVerdict } from "./verdict";

const entry = (over: Partial<CatalogEntry> = {}): CatalogEntry =>
    CatalogEntrySchema.parse({
        id: `notepadpp`,
        name: `Notepad++`,
        kind: `app`,
        category: `Utilities`,
        summary: `Text and code editor`,
        color: `#7cb342`,
        tier: `wine`,
        verdicts: { cpu: `works`, gpu: `works`, screen: `works` },
        ...over,
    });

const CPU: HostFacts = { wine: true, screen: false, screenGpu: false, gpuRun: false, desktopRunning: true, vm: null, freeMB: 100_000 };
const GPU: HostFacts = { ...CPU, gpuRun: true };
const SCREEN: HostFacts = { ...CPU, screen: true, screenGpu: true };

describe(`hostClassFor`, () => {
    it(`puts an app on the CPU desktop even where a GPU could be lent, since winapp draws there with WineD3D`, () => {
        expect(hostClassFor(entry(), GPU)).toBe(`cpu`);
    });
    it(`puts a game on the GPU desktop where gpu-run finds one, and anything on the owner's screen where it may draw`, () => {
        expect(hostClassFor(entry({ kind: `game`, tier: `proton` }), GPU)).toBe(`gpu`);
        expect(hostClassFor(entry(), SCREEN)).toBe(`screen`);
    });
});

describe(`localVerdict`, () => {
    it(`passes the tested verdict through for the host class this sandbox is`, () => {
        expect(localVerdict(entry({ verdicts: { cpu: `issues`, gpu: `works`, screen: `works` } }), CPU)).toEqual({ level: `issues`, reason: `issues`, host: `cpu` });
        expect(localVerdict(entry({ verdicts: { cpu: `untested`, gpu: `works`, screen: `works` } }), CPU).level).toBe(`untested`);
    });

    it(`blocks a game on a sandbox with no GPU, offering a GPU card, whatever winget has`, () => {
        const game = entry({ kind: `game`, tier: `proton` });
        expect(localVerdict(game, CPU)).toEqual({ level: `blocked`, reason: `needs-gpu`, host: `cpu`, fix: { kind: `capability`, what: `gpu` } });
        expect(localVerdict({ ...game, winget: `Valve.Steam` }, CPU).fix).toEqual({ kind: `capability`, what: `gpu` });
        expect(localVerdict(game, GPU).level).toBe(`works`);
    });

    it(`says kernel anti-cheat before anything else, with nothing here that lifts it`, () => {
        const valorant = entry({ kind: `game`, tier: `proton`, antiCheat: `kernel` });
        expect(localVerdict(valorant, SCREEN)).toEqual({ level: `blocked`, reason: `anti-cheat`, host: `screen` });
    });

    it(`asks for the image layer when Wine is missing`, () => {
        expect(localVerdict(entry(), { ...CPU, wine: false }).fix).toEqual({ kind: `environment` });
    });

    it(`blocks the VM tier without KVM, and grades it by whether the VM would get Direct3D 11`, () => {
        const vm = entry({ tier: `vm`, verdicts: { cpu: `issues`, gpu: `works`, screen: `untested` } });
        expect(localVerdict(vm, CPU).reason).toBe(`needs-kvm`);
        expect(localVerdict(vm, { ...CPU, vm: { gpu: false, noGpu: true } })).toEqual({ level: `issues`, reason: `issues`, host: `cpu` });
        expect(localVerdict(vm, { ...CPU, wine: false, vm: { gpu: true, noGpu: true } })).toEqual({ level: `works`, reason: `works`, host: `gpu` });
    });

    it(`blocks Direct3D 12 off the owner's screen, and a download the disk cannot hold three times over`, () => {
        expect(localVerdict(entry({ kind: `game`, tier: `proton`, requires: { d3d12: true } }), GPU).reason).toBe(`d3d12`);
        const big = entry({ install: { url: `https://example.com/a.exe`, sha256: `0`.repeat(64), version: `1`, type: `exe`, sizeMB: 900 } });
        expect(localVerdict(big, { ...CPU, freeMB: 2000 }).reason).toBe(`disk`);
    });

    it(`turns a broken verdict into a block with nothing to lift: the owner's computers are the device source's to offer`, () => {
        const broken = entry({ verdicts: { cpu: `broken`, gpu: `broken`, screen: `broken` }, winget: `X.Y` });
        expect(localVerdict(broken, CPU)).toEqual({ level: `blocked`, reason: `broken`, host: `cpu` });
    });
});
