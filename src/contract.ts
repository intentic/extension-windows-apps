import { RecipeHostSchema } from "@intentic/sandbox-contract/schemas/app-recipe";
import { z } from "zod";

// The windows-apps extension's own wire shapes, shared by its two halves and used by nobody else:
// - the CLIs (bin/, plain Node with no dependencies) WRITE the "CLI output" shapes below: `--json` answers, the status
//   file a long command keeps (`--status <file>`), and the results log. They cannot import this file, so each shape here
//   is the spec they are written to, and src/server parses what they print with it.
// - the backend (src/server) reads those, works out the "Backend" shapes, and answers the core Apps view in the core's
//   own shapes (server/native-apps.ts), which are not here.
// The catalog has no shape of its own either: each app in app-recipes/ is one of the core's recipes
// (@intentic/sandbox-contract/schemas/app-recipe).

// Where a Windows program can draw, from worst to best, as a recipe's runs name it (the core's RecipeHostSchema):
// cpu    this sandbox's own desktop, drawn on the CPU (WineD3D); every sandbox with the image layer has it
// gpu    this sandbox's own desktop through gpu-run, on a GPU this sandbox may use (games only)
// screen the owner's screen on Intentic OS, on its GPU (DXVK/VKD3D)
export const HostClassSchema = RecipeHostSchema;
export type HostClass = z.infer<typeof HostClassSchema>;

// Which tool runs it, as a recipe's `runs` names it: winapp (Wine), games (Proton outside Steam), Steam itself (games
// installed inside Steam), winvm.
export const TierSchema = z.enum(["wine", "proton", "steam", "vm"]);
export type Tier = z.infer<typeof TierSchema>;

// ---------------------------------------------------------------------------------------------------------------------
// CLI output (what bin/winapp, bin/games and bin/winvm print or write; src/server parses it with these)
// ---------------------------------------------------------------------------------------------------------------------

// `winapp doctor --json`
export const WinappDoctorSchema = z.object({
    wine: z.string().nullable(), // "wine-11.0", or null when missing
    winetricks: z.string().nullable(),
    layer: z.boolean(), // the image has the windows-apps layer (WINDOWS_APPS_LAYER=1)
    screen: z.object({ available: z.boolean(), gpu: z.boolean() }),
    desktop: z.object({ running: z.boolean(), display: z.string().optional() }),
    ntsync: z.boolean(),
    stateDir: z.string(),
    // Free space where prefixes live, in MB.
    freeMB: z.number().nonnegative(),
});
export type WinappDoctor = z.infer<typeof WinappDoctorSchema>;

// `games doctor --json`
export const GamesDoctorSchema = z.object({
    umu: z.string().nullable(), // path to umu-run, or null
    // `idleCard`: this computer has an NVIDIA card beside the chip its screen hangs on, and it is not lent to this sandbox.
    screen: z.object({ available: z.boolean(), gpu: z.boolean(), idleCard: z.boolean().optional() }),
    gpuRun: z.object({ available: z.boolean(), detail: z.string() }),
    steam: z.object({ installed: z.boolean(), running: z.boolean(), dir: z.string() }),
    ntsync: z.boolean(),
});
export type GamesDoctor = z.infer<typeof GamesDoctorSchema>;

// `winvm doctor --json`
export const WinvmDoctorSchema = z.object({
    checks: z.array(z.object({ id: z.string(), label: z.string(), ok: z.boolean(), detail: z.string(), fix: z.string().optional() })),
    // Whether `winvm create` would make a D3D11 VM, and whether a 2D one (--no-gpu) works.
    ready: z.object({ gpu: z.boolean(), noGpu: z.boolean() }),
    vms: z.array(z.object({ name: z.string(), state: z.enum(["running", "stopped", "creating", "missing"]), gpu: z.boolean() })),
});
export type WinvmDoctor = z.infer<typeof WinvmDoctorSchema>;

export const AppEntrySchema = z.object({
    id: z.string(),
    name: z.string(),
    kind: z.enum(["start", "exe", "windows"]),
    path: z.string(),
    icon: z.string().optional(),
    // The X window class its windows carry (StartupWMClass): how the view finds the app's window on the desktop.
    wmClass: z.string().optional(),
});
export type AppEntry = z.infer<typeof AppEntrySchema>;

// `winapp list --json`: one element per prefix. The fields after `prefix` are winapp.json's, absent for a prefix winapp
// did not make. `running` comes from the run file `winapp run` keeps (state dir `run/<name>.json`), checked against
// the process still being alive.
export const WinappListItemSchema = z.object({
    name: z.string(),
    prefix: z.string(),
    created: z.string().optional(),
    source: z.string().optional(),
    exe: z.string().optional(),
    // The recipe it was installed from (`winapp get`), absent for one installed from a file.
    catalogId: z.string().optional(),
    gpu: z.object({ dxvk: z.boolean() }).optional(),
    entries: z.array(AppEntrySchema).default([]),
    running: z
        .object({ pid: z.number().int(), since: z.string(), where: z.enum(["screen", "desktop"]), runId: z.string() })
        .nullable()
        .default(null),
    // With `--sizes` only: bytes the prefix takes.
    sizeBytes: z.number().nonnegative().optional(),
});
export type WinappListItem = z.infer<typeof WinappListItemSchema>;
export const WinappListSchema = z.array(WinappListItemSchema);

// `games library --json`: what Steam has installed, read from its own appmanifest_*.acf files in every library folder.
export const SteamGameSchema = z.object({
    appId: z.number().int().positive(),
    name: z.string(),
    installDir: z.string(),
    sizeBytes: z.number().nonnegative(),
    // StateFlags read as words (bin/games steamState): "updating" is what cannot be played yet, or is being written now.
    state: z.enum(["installed", "updating"]),
    lastPlayed: z.string().optional(),
});
export type SteamGame = z.infer<typeof SteamGameSchema>;
export const GamesLibrarySchema = z.object({ steamDir: z.string(), installed: z.boolean(), games: z.array(SteamGameSchema) });

// The file a long command keeps while it works (`--status <file>` on `winapp install|get`, `games steam`, `winvm
// create`): rewritten whole (temp file + rename) at every phase change, and at most once a second while downloading.
export const JobPhaseSchema = z.enum(["queued", "download", "verify", "tricks", "installer", "menu", "build", "boot", "done", "failed"]);
export type JobPhase = z.infer<typeof JobPhaseSchema>;
export const JobStatusFileSchema = z.object({
    pid: z.number().int(),
    name: z.string(), // the prefix / VM it works on
    phase: JobPhaseSchema,
    // While downloading: bytes so far and the total when the server said it.
    progress: z.object({ received: z.number().nonnegative(), total: z.number().nonnegative().optional() }).optional(),
    // The installer runs with no silent arguments: a person has to click through its window on the desktop.
    interactive: z.boolean().default(false),
    // The installer's program name as its windows' class reads (lowercased basename, "setup.exe"), to find its window.
    windowClass: z.string().optional(),
    startedAt: z.string(),
    updatedAt: z.string(),
    // Set with phase done/failed.
    exitCode: z.number().int().optional(),
    // One sentence for a person, set with failed (the CLI's own words, as it would print them).
    error: z.string().optional(),
});
export type JobStatusFile = z.infer<typeof JobStatusFileSchema>;

// One line of `<state dir>/results.jsonl`, appended (one write each, under 4 KiB, so concurrent appends never interleave)
// by the CLIs after every install and every run, by the backend when it saw a window appear, and when a person rates
// an app. What the opt-in compatibility reports are made from; never holds a path or a file's contents.
export const ResultLineSchema = z.discriminatedUnion("op", [
    z.object({
        op: z.enum(["install", "run"]),
        at: z.string(),
        runId: z.string(),
        app: z.string(), // prefix name
        catalogId: z.string().optional(),
        tier: TierSchema,
        host: HostClassSchema,
        wine: z.string().optional(), // "wine-11.0", or the Proton build's name
        exitCode: z.number().int().nullable(), // null when killed by a signal
        durationMs: z.number().nonnegative(),
    }),
    z.object({ op: z.literal("window"), at: z.string(), runId: z.string(), app: z.string() }),
    z.object({ op: z.literal("rating"), at: z.string(), app: z.string(), catalogId: z.string().optional(), value: z.enum(["up", "down"]) }),
    // A person cleared the rating: the latest word on the app is "no rating", not the last up/down before it.
    z.object({ op: z.literal("unrate"), at: z.string(), app: z.string(), catalogId: z.string().optional() }),
]);
export type ResultLine = z.infer<typeof ResultLineSchema>;

// ---------------------------------------------------------------------------------------------------------------------
// Backend (src/server works these out from the CLIs' answers, then answers the core Apps view in its own shapes:
// server/native-apps.ts)
// ---------------------------------------------------------------------------------------------------------------------

// What this sandbox can run, read off the three doctors. `vm` is null where winvm cannot run at all (no /dev/kvm).
export const HostFactsSchema = z.object({
    wine: z.boolean(),
    // Where apps draw: the owner's screen when this sandbox may draw there, else the sandbox desktop.
    screen: z.boolean(),
    screenGpu: z.boolean(),
    // An NVIDIA card in the screen's computer that this sandbox was not lent: games there draw on the weaker chip.
    idleCard: z.boolean().optional(),
    gpuRun: z.boolean(),
    desktopRunning: z.boolean(),
    vm: z.object({ gpu: z.boolean(), noGpu: z.boolean() }).nullable(),
    freeMB: z.number().nonnegative(),
});
export type HostFacts = z.infer<typeof HostFactsSchema>;

// Why a verdict is what it is, as a code the Apps view's note words. In order of what a reader most needs to hear.
export const VerdictReasonSchema = z.enum([
    "anti-cheat", // kernel anti-cheat: never runs here
    "no-wine", // the image layer is missing
    "needs-gpu", // a game, or an app that needs a GPU, and this sandbox has none
    "needs-kvm", // the VM tier, and this sandbox cannot run a VM
    "d3d12", // Direct3D 12 and no GPU on the owner's screen
    "disk", // less free space than the download needs, three times over
    "broken", // tested here: does not work
    "idle-card", // a game, and this computer's graphics card is not lent to this sandbox
    "issues", // tested here: works with the problem the run's `note` says
    "works", // tested here: works
    "untested", // nobody tested it on this class of host yet
]);
export type VerdictReason = z.infer<typeof VerdictReasonSchema>;

// The one press that would lift a block, the verdict's own fix: the Apps view's `lift`.
export const VerdictFixSchema = z.discriminatedUnion("kind", [
    // Approve the image layer and rebuild (Sandbox ▸ Environment).
    z.object({ kind: z.literal("environment") }),
    // Lend this sandbox a GPU or KVM from a computer of the owner's, or connect Docker: a capabilities card.
    z.object({ kind: z.literal("capability"), what: z.enum(["gpu", "kvm", "docker"]) }),
]);
export type VerdictFix = z.infer<typeof VerdictFixSchema>;

// A recipe's verdict FOR THIS SANDBOX: what its latest run on the host class this sandbox is showed, lowered by what it
// lacks. Worked out by verdict.ts, a pure function the backend calls.
export const LocalVerdictSchema = z.object({
    level: z.enum(["works", "issues", "blocked", "untested"]),
    reason: VerdictReasonSchema,
    host: HostClassSchema,
    fix: VerdictFixSchema.optional(),
});
export type LocalVerdict = z.infer<typeof LocalVerdictSchema>;

// Where a window shows: the owner's screen, or this sandbox's desktop (shown in Browsers).
export const WhereSchema = z.enum(["screen", "desktop"]);
export type Where = z.infer<typeof WhereSchema>;

// An app's latest install or run, folded from results.jsonl: what an installed app's `problem` is said from.
export const LastResultSchema = z.object({
    op: z.enum(["install", "run"]),
    ok: z.boolean(),
    at: z.string(),
    // The exit code, or null when it was stopped by a signal.
    exitCode: z.number().int().nullable(),
});
export type LastResult = z.infer<typeof LastResultSchema>;

// The backend's record of one long CLI command (server/jobs.ts), read back from its status file.
export const JobKindSchema = z.enum(["install", "steam", "vm-create"]);
export type JobKind = z.infer<typeof JobKindSchema>;
export const JobSchema = z.object({
    id: z.string(),
    kind: JobKindSchema,
    name: z.string(), // the prefix / VM it makes
    title: z.string(),
    color: z.string(),
    catalogId: z.string().optional(),
    phase: JobPhaseSchema,
    progress: z.object({ received: z.number(), total: z.number().optional() }).optional(),
    interactive: z.boolean(),
    windowClass: z.string().optional(),
    startedAt: z.string(),
    updatedAt: z.string(),
    state: z.enum(["running", "done", "failed"]),
    error: z.string().optional(),
});
export type Job = z.infer<typeof JobSchema>;
