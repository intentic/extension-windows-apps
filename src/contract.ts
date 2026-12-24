import { z } from "zod";

// The windows-apps extension's own wire shapes, shared by its two halves and used by nobody else:
// - the CLIs (bin/, plain Node with no dependencies) WRITE the "CLI output" shapes below: `--json` answers, the status
//   file a long command keeps (`--status <file>`), and the results log. They cannot import this file, so each shape here
//   is the spec they are written to, and src/server parses what they print with it.
// - the backend (src/server) reads those, works out the "Backend" shapes, and answers the core Apps view in the core's
//   own shapes (server/native-apps.ts), which are not here.

// ---------------------------------------------------------------------------------------------------------------------
// The catalog (catalog/catalog.json): curated, pinned, hand-tested entries plus facts imported from public sources.
// ---------------------------------------------------------------------------------------------------------------------

// How well an entry runs on one class of host, as we tested it. `untested` is a real answer, never a guess dressed up.
export const VerdictSchema = z.enum(["works", "issues", "broken", "untested"]);
export type Verdict = z.infer<typeof VerdictSchema>;

// Where a Windows program can draw, from worst to best:
// cpu    this sandbox's own desktop, drawn on the CPU (WineD3D); every sandbox with the image layer has it
// gpu    this sandbox's own desktop through gpu-run, on a GPU this sandbox may use (games only)
// screen the owner's screen on Intentic OS, on its GPU (DXVK/VKD3D)
export const HostClassSchema = z.enum(["cpu", "gpu", "screen"]);
export type HostClass = z.infer<typeof HostClassSchema>;

// Which tool runs it: winapp (Wine), games (Proton outside Steam), Steam itself (games installed inside Steam), winvm.
export const TierSchema = z.enum(["wine", "proton", "steam", "vm"]);
export type Tier = z.infer<typeof TierSchema>;

export const CatalogKindSchema = z.enum(["store", "app", "game"]);
export type CatalogKind = z.infer<typeof CatalogKindSchema>;

// A pinned download: the exact bytes we tested, checked against their SHA-256 before anything runs.
export const CatalogInstallSchema = z.object({
    url: z.string().url(),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    version: z.string().min(1),
    // exe/msi: an installer winapp runs; zip: an archive holding a portable app, unpacked then copied in (--portable);
    // portable-exe: the program itself, copied into the prefix (--portable).
    type: z.enum(["exe", "msi", "zip", "portable-exe"]),
    // Arguments for an unattended run (NSIS `/S`, Inno `/VERYSILENT /SUPPRESSMSGBOXES /NORESTART`, msi `/qn`). Absent:
    // the installer needs a person to click through it, and the view says so. Empty: it runs unattended as it is
    // (Squirrel's Setup.exe installs behind a splash and starts the app; its --silent skips that first start, which
    // Discord needs).
    silentArgs: z.array(z.string()).optional(),
    // The program for the launcher when the installer makes no Start-menu shortcut (winapp --exe), or, for zip, the
    // program inside the archive, relative to its root.
    exe: z.string().optional(),
    // winetricks verbs run before the installer (winapp --tricks).
    tricks: z.array(z.string()).optional(),
    // Download size, for the row; what lands on disk after installing is measured, not promised.
    sizeMB: z.number().positive().optional(),
    // The winget package this pin was read from (scripts/catalog-import.mjs refreshes url, sha256, version from it).
    winget: z.string().optional(),
});
export type CatalogInstall = z.infer<typeof CatalogInstallSchema>;

export const ProtonDbTierSchema = z.enum(["platinum", "gold", "silver", "bronze", "borked", "native", "pending"]);
export type ProtonDbTier = z.infer<typeof ProtonDbTierSchema>;

export const CatalogEntrySchema = z.object({
    // A slug (also the Wine prefix name it installs into): lowercase letters, digits, dot, dash, underscore.
    id: z.string().regex(/^[a-z0-9][a-z0-9._-]*$/),
    name: z.string().min(1),
    kind: CatalogKindSchema,
    // A shelf a reader recognises: "Stores", "Utilities", "Media", "Internet", "Development", "Office", "Games".
    category: z.string().min(1),
    // One line, at most 80 characters.
    summary: z.string().min(1).max(80),
    // The tile's colour: the brand's own.
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    // Its simple-icons slug, drawn on that colour in the Apps view; absent where simple-icons has none (the tile then
    // draws the name's first letter). Only a slug cdn.simpleicons.org answers.
    icon: z
        .string()
        .regex(/^[a-z0-9]+$/)
        .optional(),
    // The Apps view's shelf, where `category` alone does not say it (Discord is "Internet" here and "chat" there).
    shelf: z.enum(["chat", "office", "design", "media", "tools", "games", "other"]).optional(),
    homepage: z.string().url().optional(),
    tier: TierSchema,
    // wine/proton entries: how to get it. Absent for Steam itself (games steam fetches Valve's pinned bootstrap) and for
    // games installed through Steam (`steamAppId`).
    install: CatalogInstallSchema.optional(),
    steamAppId: z.number().int().positive().optional(),
    // The umu database id (umu-<steam app id> or a store's), which picks the game's protonfixes.
    umuId: z.string().optional(),
    // What it cannot run without. A game always needs a GPU; `kvm` is the VM tier's.
    requires: z
        .object({
            gpu: z.boolean().optional(),
            kvm: z.boolean().optional(),
            d3d12: z.boolean().optional(),
        })
        .default({}),
    // Kernel-level anti-cheat runs neither under Proton nor in the VM: listed so a search answers, never installable.
    antiCheat: z.literal("kernel").optional(),
    verdicts: z.object({ cpu: VerdictSchema, gpu: VerdictSchema, screen: VerdictSchema }),
    // One line shown beside an `issues` or `broken` verdict: what goes wrong, in the reader's words.
    note: z.string().max(120).optional(),
    // Imported facts, never a verdict on their own.
    community: z
        .object({
            protondb: z.object({ tier: ProtonDbTierSchema, reports: z.number().int().nonnegative() }).optional(),
            deck: z.enum(["verified", "playable", "unsupported", "unknown"]).optional(),
        })
        .optional(),
    // Each time we tested it by hand: when, on which Wine, on which host class, and what we saw.
    tested: z
        .array(z.object({ at: z.string(), wine: z.string(), host: HostClassSchema, verdict: VerdictSchema, by: z.string().optional() }))
        .default([]),
    // Its winget id: the Apps view's listing carries it, so the core's device source installs it natively on a Windows
    // computer of the owner's.
    winget: z.string().optional(),
});
export type CatalogEntry = z.infer<typeof CatalogEntrySchema>;

export const CatalogSourceSchema = z.object({
    id: z.enum(["intentic", "winget", "protondb", "umu", "steam"]),
    name: z.string(),
    url: z.string().url(),
    licence: z.string(),
    // What the licence asks us to say wherever its facts are shown.
    attribution: z.string().optional(),
});

export const CatalogSchema = z.object({
    version: z.literal(1),
    generatedAt: z.string(),
    sources: z.array(CatalogSourceSchema),
    entries: z.array(CatalogEntrySchema),
});
export type Catalog = z.infer<typeof CatalogSchema>;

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
    screen: z.object({ available: z.boolean(), gpu: z.boolean() }),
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
    // The catalog entry it was installed from (`winapp get`), absent for one installed from a file.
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
    // StateFlags read as words: 4 is fully installed; anything else is mid-download or mid-update.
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
    "issues", // tested here: works with the problem `note` says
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

// An entry's verdict FOR THIS SANDBOX: the catalog's verdict for the host class this sandbox is, lowered by what it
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
