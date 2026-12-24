import type { CatalogEntry, HostClass, HostFacts, LocalVerdict, VerdictFix } from "./contract";

// A catalog entry's verdict FOR THIS SANDBOX. The catalog says how an entry runs on each class of host as we tested it;
// this picks the class this sandbox is, then lowers the answer by what the sandbox lacks, so the Apps view never offers
// an Install that cannot work, and a block this sandbox could lift names the press that would. Pure: the backend calls it
// with what the doctors said. Running it on one of the owner's own Windows computers instead is the core's device
// source's offer (winget there), not this one's.

// Whether it draws in 3D and so needs a GPU: every game, Proton is for games, and any entry that says so.
export const needsGpu = (entry: Pick<CatalogEntry, "kind" | "tier" | "requires">): boolean =>
    entry.kind === "game" || entry.tier === "proton" || entry.requires.gpu === true;

// The host class this sandbox is FOR THIS ENTRY: the owner's screen when this sandbox may draw there; else, for what needs
// a GPU, the desktop through gpu-run when there is one; else the CPU-drawn desktop. The VM is graded by whether it would
// get Direct3D 11 (gpu) or be 2D (cpu).
export const hostClassFor = (entry: Pick<CatalogEntry, "kind" | "tier" | "requires">, host: HostFacts): HostClass => {
    if (entry.tier === "vm") {
        return host.vm?.gpu === true ? "gpu" : "cpu";
    }
    if (host.screen) {
        return "screen";
    }
    return needsGpu(entry) && host.gpuRun ? "gpu" : "cpu";
};

export const localVerdict = (entry: CatalogEntry, host: HostFacts): LocalVerdict => {
    const at = hostClassFor(entry, host);
    const blocked = (reason: LocalVerdict["reason"], fix?: VerdictFix): LocalVerdict => ({ level: "blocked", reason, host: at, ...(fix === undefined ? {} : { fix }) });

    // Kernel anti-cheat refuses Proton and a VM alike: only real Windows runs it, and nothing here lifts that.
    if (entry.antiCheat === "kernel") {
        return blocked("anti-cheat");
    }
    if (entry.tier === "vm") {
        if (host.vm === null || (!host.vm.gpu && !host.vm.noGpu)) {
            return blocked("needs-kvm", { kind: "capability", what: "kvm" });
        }
    } else if (!host.wine) {
        return blocked("no-wine", { kind: "environment" });
    }
    if (entry.tier !== "vm" && needsGpu(entry) && !(host.screen && host.screenGpu) && !host.gpuRun) {
        return blocked("needs-gpu", { kind: "capability", what: "gpu" });
    }
    if (entry.requires.d3d12 === true && !(host.screen && host.screenGpu)) {
        return blocked("d3d12");
    }
    const sizeMB = entry.install?.sizeMB;
    // Three times the download: the archive, what it unpacks to, and room for the prefix around it.
    if (sizeMB !== undefined && host.freeMB < sizeMB * 3) {
        return blocked("disk");
    }
    switch (entry.verdicts[at]) {
        case "works":
            return { level: "works", reason: "works", host: at };
        case "issues":
            return { level: "issues", reason: "issues", host: at };
        case "broken":
            return blocked("broken");
        case "untested":
            return { level: "untested", reason: "untested", host: at };
    }
};
