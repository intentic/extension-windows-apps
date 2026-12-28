import type { AppRecipe, RecipeCheck, WindowsBuild } from "@intentic/sandbox-contract/schemas/app-recipe";
import type { HostClass, HostFacts, LocalVerdict, VerdictFix } from "./contract";

// An app's verdict FOR THIS SANDBOX. Its recipe's runs say how it went on each class of host; this picks the class this
// sandbox is, then lowers the answer by what the sandbox lacks, so the Apps view never offers an Install that cannot work,
// and a block this sandbox could lift names the press that would. Pure: the backend calls it with what the doctors said.
// Running it on one of the owner's own Windows computers instead is the core's device source's offer (winget there), not
// this one's.

// What the recipe says of its Windows build; Steam's own says only its winget package (apps-map.ts isSteamClient).
export const windowsOf = (recipe: AppRecipe): WindowsBuild => recipe.builds.windows ?? {};

// The latest run on one class of host; undefined where nobody tried it there.
export const checkOn = (recipe: AppRecipe, host: HostClass): RecipeCheck | undefined =>
    windowsOf(recipe)
        .checked?.filter((run) => run.host === host)
        .sort((a, b) => b.at.localeCompare(a.at))[0];

// Whether it draws in 3D and so needs a GPU: every game, Proton is for games, and any recipe that says so.
export const needsGpu = (recipe: AppRecipe): boolean => {
    const { runs, needs } = windowsOf(recipe);
    return recipe.kind === "game" || runs === "proton" || needs?.includes("gpu") === true;
};

// The host class this sandbox is FOR THIS APP: the owner's screen when this sandbox may draw there; else, for what needs
// a GPU, the desktop through gpu-run when there is one; else the CPU-drawn desktop. The VM is graded by whether it would
// get Direct3D 11 (gpu) or be 2D (cpu).
export const hostClassFor = (recipe: AppRecipe, host: HostFacts): HostClass => {
    if (windowsOf(recipe).runs === "vm") {
        return host.vm?.gpu === true ? "gpu" : "cpu";
    }
    if (host.screen) {
        return "screen";
    }
    return needsGpu(recipe) && host.gpuRun ? "gpu" : "cpu";
};

export const localVerdict = (recipe: AppRecipe, host: HostFacts): LocalVerdict => {
    const at = hostClassFor(recipe, host);
    const { runs, needs, antiCheat, installer } = windowsOf(recipe);
    const blocked = (reason: LocalVerdict["reason"], fix?: VerdictFix): LocalVerdict => ({ level: "blocked", reason, host: at, ...(fix === undefined ? {} : { fix }) });

    // Kernel anti-cheat refuses Proton and a VM alike: only real Windows runs it, and nothing here lifts that.
    if (antiCheat === "kernel") {
        return blocked("anti-cheat");
    }
    if (runs === "vm") {
        if (host.vm === null || (!host.vm.gpu && !host.vm.noGpu)) {
            return blocked("needs-kvm", { kind: "capability", what: "kvm" });
        }
    } else if (!host.wine) {
        return blocked("no-wine", { kind: "environment" });
    }
    if (runs !== "vm" && needsGpu(recipe) && !(host.screen && host.screenGpu) && !host.gpuRun) {
        return blocked("needs-gpu", { kind: "capability", what: "gpu" });
    }
    if (needs?.includes("d3d12") === true && !(host.screen && host.screenGpu)) {
        return blocked("d3d12");
    }
    const sizeMB = installer?.sizeMB;
    // Three times the download: the archive, what it unpacks to, and room for the prefix around it.
    if (sizeMB !== undefined && host.freeMB < sizeMB * 3) {
        return blocked("disk");
    }
    const verdict = checkOn(recipe, at)?.verdict ?? "untested";
    if (verdict === "broken") {
        return blocked("broken");
    }
    // It would start, on the processor's graphics. `works` was seen on a card, so it is not the answer here.
    if (at === "screen" && runs !== "vm" && needsGpu(recipe) && host.idleCard === true) {
        return { level: "issues", reason: "idle-card", host: at };
    }
    return { level: verdict, reason: verdict, host: at };
};
