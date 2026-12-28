// @ts-check
/* What bin/winapp, bin/games and bin/winvm share: where their state lives, what this sandbox can show windows on and
   draw with, and running a command (or, with --dry-run, saying exactly what would run). Node's own modules only: an
   extension is a checkout at a pinned commit with no install step, so there is nothing to import from. */
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import {
    accessSync,
    appendFileSync,
    constants,
    createReadStream,
    createWriteStream,
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    renameSync,
    rmSync,
    statfsSync,
    statSync,
    writeFileSync,
} from "node:fs";
import { constants as os, release } from "node:os";
import { basename, delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const EXTENSION_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// Exit statuses: a usage mistake, and a missing prerequisite (sysexits' EX_UNAVAILABLE, as gpu-run uses for "no GPU").
export const USAGE = 2;
export const UNAVAILABLE = 69;

// The owner's screen, on Intentic OS and on a Windows PC, the path bin/on-screen checks. The variable exists for this package's tests only.
export const SCREEN_SOCKET = process.env.WINDOWS_APPS_SCREEN_SOCKET ?? "/run/intentic/screen/wayland-0";

/** @type {string | undefined} */
let lastError;
// What a crash said, for the status file a long command keeps: it is the last thing a person sees of the job.
process.on("uncaughtExceptionMonitor", (error) => {
    lastError = error instanceof Error ? error.message : String(error);
});

/** @param {string} tool @param {string} message @param {number} [code] @returns {never} */
export const die = (tool, message, code = 1) => {
    lastError = message;
    process.stderr.write(`${tool}: ${message}\n`);
    process.exit(code);
};

/** The workspace root: the sandbox says where, else the nearest directory above the cwd holding `.intentic`. */
export const workspaceRoot = () => {
    const given = process.env.WORKSPACE_ROOT;
    if (given !== undefined && given !== "" && existsSync(given)) {
        return resolve(given);
    }
    let dir = resolve(process.cwd());
    for (;;) {
        if (existsSync(join(dir, ".intentic"))) {
            return dir;
        }
        const parent = dirname(dir);
        if (parent === dir) {
            return "/work";
        }
        dir = parent;
    }
};

/** Prefixes, VM disks, Steam and the launcher entries, all under the workspace so they outlive the container. */
export const stateDir = () => process.env.WINDOWS_APPS_HOME ?? join(workspaceRoot(), ".intentic", "local", "windows-apps");

/**
 * argv after the verb, split by what the verb declares: boolean flags, options that take a value, and everything after
 * `--` passed through untouched. An undeclared `--option` is a usage error rather than a positional.
 * @param {string[]} argv
 * @param {{ flags?: string[], options?: string[] }} spec
 * @returns {{ error: string } | { positional: string[], flag: Record<string, boolean>, option: Record<string, string>, rest: string[] }}
 */
export const parseArgs = (argv, spec) => {
    const flags = new Set(spec.flags ?? []);
    const options = new Set(spec.options ?? []);
    /** @type {string[]} */
    const positional = [];
    /** @type {Record<string, boolean>} */
    const flag = {};
    /** @type {Record<string, string>} */
    const option = {};
    /** @type {string[]} */
    let rest = [];
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i] ?? "";
        if (arg === "--") {
            rest = argv.slice(i + 1);
            break;
        }
        if (arg === "-h" || arg === "--help") {
            flag.help = true;
            continue;
        }
        if (arg.startsWith("--")) {
            const eq = arg.indexOf("=");
            const name = arg.slice(2, eq === -1 ? undefined : eq);
            if (flags.has(name) && eq === -1) {
                flag[name] = true;
                continue;
            }
            if (options.has(name)) {
                const value = eq === -1 ? argv[++i] : arg.slice(eq + 1);
                if (value === undefined) {
                    return { error: `--${name} needs a value` };
                }
                option[name] = value;
                continue;
            }
            return { error: `unknown option ${arg}` };
        }
        positional.push(arg);
    }
    return { positional, flag, option, rest };
};

/** @param {string} command */
export const which = (command) => {
    if (command.includes("/")) {
        return isExecutable(command) ? command : undefined;
    }
    for (const dir of (process.env.PATH ?? "").split(delimiter)) {
        const candidate = join(dir, command);
        if (dir !== "" && isExecutable(candidate)) {
            return candidate;
        }
    }
    return undefined;
};

/** @param {string} path */
const isExecutable = (path) => {
    try {
        accessSync(path, constants.X_OK);
        return statSync(path).isFile();
    } catch {
        return false;
    }
};

/** @param {string} path */
export const isSocket = (path) => {
    try {
        return statSync(path).isSocket();
    } catch {
        return false;
    }
};

/** Every DRM render node this process may open, one for each graphics chip lent to this sandbox. */
export const renderNodes = () => {
    const dir = process.env.WINDOWS_APPS_DRI_DIR ?? "/dev/dri";
    let names = [];
    try {
        names = readdirSync(dir).filter((name) => name.startsWith("renderD")).sort();
    } catch {
        return [];
    }
    return names
        .map((name) => join(dir, name))
        .filter((path) => {
            try {
                accessSync(path, constants.R_OK | constants.W_OK);
                return true;
            } catch {
                return false; // not ours to open
            }
        });
};

/** The first of them, the device Mesa draws on. */
export const renderNode = () => renderNodes()[0];

/* Wine 11 keeps Windows' events, mutexes and semaphores in the kernel's ntsync driver whenever it can open /dev/ntsync;
   without it every wait is a round trip to wineserver (plain Wine has no esync or fsync; Proton falls back to fsync).
   On Intentic OS a sandbox that may draw on the screen gets it with the GPU, when its container is next made. */
export const NTSYNC_SWITCH = `on Intentic OS, a sandbox allowed on the owner's screen gets it at its next update`;

/** Whether /dev/ntsync is here, and whether this process may open it. */
export const ntsync = () => {
    const path = process.env.WINDOWS_APPS_NTSYNC ?? "/dev/ntsync";
    if (!existsSync(path)) {
        return { path, present: false, open: false };
    }
    try {
        accessSync(path, constants.R_OK | constants.W_OK);
        return { path, present: true, open: true };
    } catch {
        return { path, present: true, open: false };
    }
};

/** The doctors' ntsync row: what is here, and what Wine (or Proton) does without it. @param {string} without */
export const ntsyncRow = (without) => {
    const here = ntsync();
    if (here.open) {
        return `${here.path}: Windows synchronization in the kernel`;
    }
    return here.present ? `${here.path} is here but not ours to open: ${without}` : `missing: ${without} (${NTSYNC_SWITCH})`;
};

/** The PCI vendor of a render node, as sysfs has it (0x1002 AMD, 0x8086 Intel, 0x10de NVIDIA). @param {string} node */
export const renderVendor = (node) => {
    try {
        return readFileSync(join(process.env.WINDOWS_APPS_SYS_DRM ?? "/sys/class/drm", basename(node), "device", "vendor"), "utf8").trim().toLowerCase();
    } catch {
        return undefined;
    }
};

/** @param {string | undefined} vendor */
export const vendorName = (vendor) => ({ "0x1002": "AMD", "0x8086": "Intel", "0x10de": "NVIDIA" })[vendor ?? ""] ?? vendor ?? "unknown vendor";

/* TWO GRAPHICS CHIPS (2026-12-28). A laptop's own screen hangs on the processor's graphics, and a program draws on the
   chip its screen hangs on unless told otherwise: on a ROG Strix with an RTX 2060, OpenGL games drew on Intel's UHD 630.
   NVIDIA's driver takes a program over when these ask for it (PRIME render offload). Asked for only where that driver is
   here: the screen hands a sandbox every chip's render node, and the driver comes only with the card lent to it. */
const NVIDIA = "0x10de";

/** The NVIDIA card beside another chip: its render node, and whether its driver came with it. */
export const secondCard = () => {
    const nodes = renderNodes().map((node) => ({ node, vendor: renderVendor(node) }));
    const card = nodes.find((one) => one.vendor === NVIDIA);
    if (card === undefined || nodes.every((one) => one.vendor === NVIDIA)) {
        return undefined;
    }
    return { node: card.node, lent: existsSync(process.env.WINDOWS_APPS_NVIDIA_CONTROL ?? "/dev/nvidiactl") };
};

/** The variables that send a program to that card, or none. @returns {Record<string, string>} */
export const cardEnv = () => (secondCard()?.lent === true ? { __NV_PRIME_RENDER_OFFLOAD: "1", __GLX_VENDOR_LIBRARY_NAME: "nvidia", __VK_LAYER_NV_optimus: "NVIDIA_only" } : {});

/**
 * Switches that card on, which takes it about 2 s from being off and nothing when it is on; it goes off again ten seconds
 * after its last work. Steam cannot start while it wakes: its updater's window waits for the card, outlives the updater,
 * and the client that comes next takes it for another Steam and ends, exit code 0 (2026-12-28).
 */
export const wakeCard = () => {
    if (secondCard()?.lent === true) {
        spawnSync("nvidia-smi", ["--query-gpu=name", "--format=csv,noheader"], { stdio: "ignore", timeout: 15_000 });
    }
};

export const CARD_NOT_LENT =
    "this computer's NVIDIA card is not lent to this sandbox, so games draw on the processor's own graphics. The owner lends it with the GPU switch on this sandbox's Docker capability.";

/* GAMES RUN AS AN ORDINARY USER (2026-12-28): lib/player.sh says why and how. The variables go after it, through env:
   what draws the window for the game (on-screen's X server) still runs as root, and would leave root's files in the
   game's home and caches. */
const PLAYER_SCRIPT = process.env.WINDOWS_APPS_PLAYER ?? join(EXTENSION_DIR, "lib", "player.sh");
const GAMES_BWRAP = process.env.WINDOWS_APPS_BWRAP ?? "/usr/local/libexec/windows-apps/bwrap";

/**
 * `command` as the player, with these variables set (undefined unsets).
 * @param {string[]} command @param {Record<string, string | undefined>} env @param {{ own?: string }} [options] a folder of root's the game may write in
 */
export const asPlayer = (command, env, options = {}) => {
    const all = Object.entries({ ...env, BWRAP: GAMES_BWRAP });
    return [
        "sh",
        PLAYER_SCRIPT,
        ...(options.own === undefined ? [] : ["--own", options.own]),
        "env",
        ...all.filter(([, value]) => value === undefined).flatMap(([key]) => ["-u", key]),
        ...all.filter(([, value]) => value !== undefined).map(([key, value]) => `${key}=${value}`),
        ...command,
    ];
};

/** What games start with (the player, and the container tool that works in a sandbox) came with the image layer. */
export const gamesLayer = () => isExecutable(GAMES_BWRAP);

export const GAMES_LAYER_MISSING =
    "games cannot start in this image yet: the windows-apps image layer that brings what they start with needs the owner's approval in Sandbox → Environment and a rebuild.";

/** Makes a folder and gives it, with everything in it, to the player, once: its games write their own files after. @param {string} dir */
export const playerOwns = (dir) => {
    mkdirSync(dir, { recursive: true });
    if (process.getuid?.() !== 0 || process.env.WINDOWS_APPS_PLAYER !== undefined) {
        return;
    }
    const uid = Number(capture("id", ["-u", "player"]).stdout.trim());
    if (uid > 0 && statSync(dir).uid !== uid) {
        run("chown", ["-R", `${uid}:${uid}`, dir]);
    }
};

/** Why GPU work is paused (the daemon pauses it after a GPU reset; only the owner resumes it), or undefined. */
export const gpuPaused = () => {
    try {
        const state = readFileSync(process.env.INTENTIC_GPU_STATE ?? "/run/intentic/gpu-state", "utf8");
        const paused = /^paused=(.*)$/m.exec(state)?.[1]?.trim();
        return paused === undefined || paused === "" ? undefined : paused;
    } catch {
        return undefined;
    }
};

/** Vulkan driver manifests, by file name; `hardware` leaves out lavapipe, Mesa's Vulkan on the CPU. */
export const vulkanDrivers = () => {
    const dirs = (process.env.INTENTIC_VULKAN_ICD_DIRS ?? "/usr/share/vulkan/icd.d /etc/vulkan/icd.d /usr/local/share/vulkan/icd.d").split(/\s+/);
    /** @type {string[]} */
    const all = [];
    for (const dir of dirs) {
        try {
            all.push(...readdirSync(dir).filter((name) => name.endsWith(".json")));
        } catch {
            // no such directory
        }
    }
    return { all, hardware: all.filter((name) => !name.startsWith("lvp_icd")) };
};

/** on-screen's X11 path needs both halves of the xwayland pack; on-screen refuses --x11 without them. */
export const x11Bridge = () => which("xwayland-satellite") !== undefined && which("Xwayland") !== undefined;

/**
 * Whether this sandbox runs on a Windows PC, whose screen it reaches through WSLg (2026-12-22): Linux there is
 * Microsoft's build, and no container changes that. The variable exists for this package's tests only.
 */
const onWindowsPc = () => /microsoft/i.test(process.env.WINDOWS_APPS_KERNEL ?? release());

/**
 * The owner's screen: whether this sandbox may show windows there, and whether this process already runs on it.
 * On a Windows PC it counts only with the xwayland pack. Without it these windows would go through Wine's own Wayland
 * driver, which nobody has seen draw on WSLg's old protocol, and Steam has none at all; the sandbox's desktop shows both.
 */
export const screen = () => ({
    available: isSocket(SCREEN_SOCKET) && which("on-screen") !== undefined && (!onWindowsPc() || x11Bridge()),
    // The launcher starts an app through plain `on-screen`, which points WAYLAND_DISPLAY at the screen's socket.
    under: process.env.WAYLAND_DISPLAY === SCREEN_SOCKET,
    x11: x11Bridge(),
});

/**
 * The sandbox's own desktop, the X display the desktop tools screenshot and drive: $DISPLAY when its socket exists,
 * else the display the daemon's desktop bus directory names (/tmp/.intentic-desktop-<n>).
 */
export const desktopDisplay = () => {
    const socket = (/** @type {string} */ n) => existsSync(`/tmp/.X11-unix/X${n}`);
    const given = process.env.DISPLAY;
    if (given !== undefined && given !== "") {
        const number = /^:(\d+)/.exec(given)?.[1];
        if (number === undefined || socket(number)) {
            return given;
        }
    }
    try {
        for (const name of readdirSync("/tmp")) {
            const number = /^\.intentic-desktop-(\d+)$/.exec(name)?.[1];
            if (number !== undefined && socket(number)) {
                return `:${number}`;
            }
        }
    } catch {
        // no /tmp to read
    }
    return undefined;
};

/** The variables a program on the sandbox desktop gets: its display, and the desktop's session bus when it runs. @param {string} display */
export const desktopEnv = (display) => {
    const bus = `/tmp/.intentic-desktop-${display.replace(/^:/, "").replace(/\..*$/, "")}/bus`;
    return { DISPLAY: display, WAYLAND_DISPLAY: undefined, ...(isSocket(bus) ? { DBUS_SESSION_BUS_ADDRESS: `unix:path=${bus}` } : {}) };
};

export const DESKTOP_MISSING =
    "this sandbox's own desktop is not running. Take a screenshot with the desktop tools (that starts it), or set DISPLAY=:N.";

/** Whether an app on the owner's screen would draw on the real GPU, and if not, why not. */
export const screenGpu = () => {
    const node = renderNode();
    const paused = gpuPaused();
    const { hardware } = vulkanDrivers();
    const reasons = [];
    if (node === undefined) {
        reasons.push("no GPU render node in this sandbox");
    }
    if (paused !== undefined) {
        reasons.push(`GPU work is paused (${paused}); the owner resumes it in the sandbox's Overview`);
    }
    if (hardware.length === 0) {
        reasons.push("no hardware Vulkan driver in the image (the vulkan pack, or this extension's layer after a rebuild)");
    }
    return { ok: reasons.length === 0, node, reasons, drivers: hardware };
};

/** `gpu-run --status`, the one way onto the GPU for anything not on the owner's screen. */
export const gpuRun = () => {
    if (which("gpu-run") === undefined) {
        return { ok: false, why: "gpu-run is not in this sandbox" };
    }
    const result = spawnSync("gpu-run", ["--status"], { encoding: "utf8" });
    const out = result.stdout ?? "";
    if (!/^GPU: /m.test(out)) {
        return { ok: false, why: "no GPU in this sandbox" };
    }
    const paused = /^paused: (.*)$/m.exec(out)?.[1];
    return paused === undefined ? { ok: true, why: "" } : { ok: false, why: `GPU work is paused (${paused})` };
};

/** @param {string} value */
export const shQuote = (value) => (/^[\w@%+=:,./-]+$/.test(value) ? value : `'${value.replaceAll("'", `'"'"'`)}'`);

/** A command and the variables it would set, printed in a form a shell would accept. @param {string} command @param {string[]} args @param {Record<string, string | undefined>} delta */
const printCommand = (command, args, delta) => {
    const set = Object.entries(delta)
        .filter(([, value]) => value !== undefined)
        .map(([key, value]) => `${key}=${shQuote(String(value))}`);
    const unset = Object.entries(delta)
        .filter(([, value]) => value === undefined)
        .map(([key]) => `-u ${key}`);
    const prefix = unset.length > 0 ? ["env", ...unset, ...set] : set;
    process.stdout.write(`${[...prefix, command, ...args].map((part) => (part.startsWith("-u ") ? part : shQuote(part))).join(" ")}\n`);
};

/** This process's environment with the delta applied (undefined unsets). @param {Record<string, string | undefined>} delta */
export const childEnv = (delta) => {
    /** @type {NodeJS.ProcessEnv} */
    const env = { ...process.env };
    for (const [key, value] of Object.entries(delta)) {
        if (value === undefined) {
            delete env[key];
        } else {
            env[key] = value;
        }
    }
    return env;
};

/**
 * Runs a command with the terminal attached and answers its exit status; with dryRun it prints the command and the
 * variables it would set instead, in a form a shell would accept.
 * @param {string} command @param {string[]} args
 * @param {{ env?: Record<string, string | undefined>, dryRun?: boolean, cwd?: string }} [options]
 */
export const run = (command, args, options = {}) => {
    const delta = options.env ?? {};
    if (options.dryRun === true) {
        printCommand(command, args, delta);
        return 0;
    }
    const result = spawnSync(command, args, { stdio: "inherit", env: childEnv(delta), cwd: options.cwd });
    if (result.error !== undefined) {
        process.stderr.write(`${command}: ${result.error.message}\n`);
        return 127;
    }
    return result.status ?? 128;
};

/** @param {string | null | undefined} signal */
const signalNumber = (signal) => (signal === null || signal === undefined ? 0 : (os.signals[/** @type {NodeJS.Signals} */ (signal)] ?? 0));

/** The children runAsync started and that are still running, which a stop signal is passed on to. */
const children = new Set();

/**
 * run's twin that leaves the event loop free while the command runs, so this process can answer a stop signal (see
 * onStopSignal) instead of holding it until the command ends. `code` follows the shell: 128 + the signal's number when
 * the command was killed by one, which `signal` names.
 * @param {string} command @param {string[]} args
 * @param {{ env?: Record<string, string | undefined>, dryRun?: boolean, cwd?: string, onSpawn?: (pid: number) => void }} [options]
 * @returns {Promise<{ code: number, signal: NodeJS.Signals | null }>}
 */
export const runAsync = (command, args, options = {}) => {
    const delta = options.env ?? {};
    if (options.dryRun === true) {
        printCommand(command, args, delta);
        return Promise.resolve({ code: 0, signal: null });
    }
    return new Promise((done) => {
        let settled = false;
        /** @type {import("node:child_process").ChildProcess} */
        let child;
        try {
            child = spawn(command, args, { stdio: "inherit", env: childEnv(delta), cwd: options.cwd });
        } catch (error) {
            // spawn throws rather than emitting `error` for arguments it refuses (a null byte): answer the same 127,
            // so the caller still records how the run ended.
            process.stderr.write(`${command}: ${error instanceof Error ? error.message : String(error)}\n`);
            done({ code: 127, signal: null });
            return;
        }
        children.add(child);
        if (child.pid !== undefined) {
            options.onSpawn?.(child.pid);
        }
        child.once("error", (error) => {
            children.delete(child);
            if (!settled) {
                settled = true;
                process.stderr.write(`${command}: ${error.message}\n`);
                done({ code: 127, signal: null });
            }
        });
        child.once("exit", (code, signal) => {
            children.delete(child);
            if (!settled) {
                settled = true;
                done({ code: code ?? 128 + signalNumber(signal), signal });
            }
        });
    });
};

/** @type {((signal: NodeJS.Signals) => void)[]} */
const stopCleanups = [];

/** The exit status a shell gives a command a signal ended: 128 + the signal's number. @param {NodeJS.Signals} signal */
export const signalStatus = (signal) => 128 + signalNumber(signal);

/** Every process below process `root`, as /proc has them now. @param {number} root @returns {number[]} */
const below = (root) => {
    /** @type {Map<number, number[]>} */
    const children = new Map();
    for (const name of readdirSync("/proc").filter((entry) => /^\d+$/.test(entry))) {
        try {
            // `pid (name) state parent …`, and a name may hold anything, a bracket too.
            const stat = readFileSync(`/proc/${name}/stat`, "utf8");
            const parent = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]);
            children.set(parent, [...(children.get(parent) ?? []), Number(name)]);
        } catch {
            // It ended meanwhile.
        }
    }
    const found = [root];
    for (const pid of found) {
        found.push(...(children.get(pid) ?? []));
    }
    return found.slice(1);
};

/** @param {number} pid @param {NodeJS.Signals} signal */
const signalTo = (pid, signal) => {
    try {
        process.kill(pid, signal);
    } catch {
        // It ended meanwhile.
    }
};

/**
 * What a stop (SIGTERM from whoever started this, SIGINT from a terminal, SIGHUP) does: pass it on to the commands
 * runAsync started and to everything below them, since a shell in front of a program (on-screen) acts on a signal only
 * once the program has ended (2026-12-28: Steam went on running), run every cleanup registered here (the latest first),
 * and exit as a shell would, 128 + the signal's number. @param {(signal: NodeJS.Signals) => void} cleanup
 */
export const onStopSignal = (cleanup) => {
    stopCleanups.push(cleanup);
    if (stopCleanups.length > 1) {
        return;
    }
    for (const signal of /** @type {NodeJS.Signals[]} */ (["SIGTERM", "SIGINT", "SIGHUP"])) {
        process.once(signal, () => {
            for (const child of children) {
                const programs = child.pid === undefined ? [] : below(child.pid);
                child.kill(signal);
                programs.forEach((pid) => signalTo(pid, signal));
            }
            for (const one of [...stopCleanups].reverse()) {
                try {
                    one(signal);
                } catch (error) {
                    process.stderr.write(`${/** @type {Error} */ (error).message}\n`);
                }
            }
            process.exit(signalStatus(signal));
        });
    }
};

/**
 * Runs a helper with no terminal and a deadline. Not through pipes: a Wine command leaves wineserver behind holding
 * whatever stdio it inherited, and a read on a pipe would wait for it.
 * @param {string} command @param {string[]} args @param {NodeJS.ProcessEnv} env @param {number} timeoutMs
 */
export const quiet = (command, args, env, timeoutMs) => spawnSync(command, args, { stdio: "ignore", env, timeout: timeoutMs }).status ?? 128;

/** @param {string} command @param {string[]} args @param {{ env?: NodeJS.ProcessEnv, input?: string }} [options] */
export const capture = (command, args, options = {}) => {
    const result = spawnSync(command, args, { encoding: "utf8", env: options.env ?? process.env, input: options.input });
    return { status: result.error === undefined ? (result.status ?? 128) : 127, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
};

/**
 * How a program ended, for results.jsonl: its exit code, or null when it was stopped by a signal, which a shell between
 * it and us (on-screen, player.sh) says as 128 and the signal's number: Ctrl+C's and a plain kill's.
 * @param {{ code: number, signal: NodeJS.Signals | null }} result
 */
export const exitCodeOf = ({ code, signal }) => (signal !== null || code === 130 || code === 143 ? null : code);

/** A name safe as a directory, a container name and a desktop-file id. @param {string} name */
export const validName = (name) => /^[a-z0-9][a-z0-9._-]{0,62}$/.test(name);

/** @param {string} text */
export const slug = (text) =>
    text
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48) || "app";

/** Rows of two columns, the left padded, for the doctors. @param {[string, string][]} rows */
export const table = (rows) => {
    const width = Math.max(...rows.map(([left]) => left.length));
    return rows.map(([left, right]) => `${left.padEnd(width)}  ${right}`).join("\n");
};

/** Writes a file whole or not at all: a reader never sees half of it. @param {string} path @param {string} text */
export const writeAtomic = (path, text) => {
    mkdirSync(dirname(path), { recursive: true });
    const temp = `${path}.${process.pid}.tmp`;
    writeFileSync(temp, text);
    renameSync(temp, path);
};

/** Whether a process is alive (a zombie, exited and not yet reaped, is not). @param {unknown} pid */
export const pidAlive = (pid) => {
    if (typeof pid !== "number" || !Number.isInteger(pid) || pid <= 0) {
        return false;
    }
    try {
        process.kill(pid, 0);
    } catch (error) {
        return /** @type {NodeJS.ErrnoException} */ (error).code === "EPERM";
    }
    try {
        const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
        return stat.slice(stat.lastIndexOf(")") + 2, stat.lastIndexOf(")") + 3) !== "Z";
    } catch {
        return true;
    }
};

/** Free space where `path` is (or would be), in whole MB. @param {string} path */
export const freeMB = (path) => {
    let dir = resolve(path);
    while (!existsSync(dir) && dirname(dir) !== dir) {
        dir = dirname(dir);
    }
    const stats = statfsSync(dir);
    return Math.floor((stats.bavail * stats.bsize) / 1048576);
};

export const newRunId = () => randomUUID();

/* The run files: `<state>/run/<name>.json` says a program of that name is running, written by the command that runs
   it and removed when it ends. A file whose process is gone (killed without a chance to clean up) is removed on read. */

/** @typedef {{ pid: number, since: string, where: "screen" | "desktop", runId: string, entry?: string }} RunFile */

/** @param {string} name */
export const runFilePath = (name) => join(stateDir(), "run", `${name}.json`);

/** The live run file of `name`, or undefined (a stale one is deleted). @param {string} name @returns {RunFile | undefined} */
export const readRunFile = (name) => {
    const path = runFilePath(name);
    /** @type {RunFile} */
    let file;
    try {
        file = JSON.parse(readFileSync(path, "utf8"));
    } catch {
        return undefined;
    }
    if (pidAlive(file.pid)) {
        return file;
    }
    rmSync(path, { force: true });
    return undefined;
};

/** @param {string} name @param {RunFile} file */
export const writeRunFile = (name, file) => writeAtomic(runFilePath(name), `${JSON.stringify(file)}\n`);

/** Removes the run file of `name` when it is still this run's (another run may have replaced it). @param {string} name @param {string} runId */
export const removeRunFile = (name, runId) => {
    const path = runFilePath(name);
    try {
        if (JSON.parse(readFileSync(path, "utf8")).runId !== runId) {
            return;
        }
    } catch {
        return;
    }
    rmSync(path, { force: true });
};

/**
 * Appends one line to `<state>/results.jsonl` (src/contract.ts ResultLineSchema), in one write so lines appended at once
 * by several commands never interleave. Never a path or a file's contents: these lines are what compatibility reports
 * are made from. @param {Record<string, unknown>} line
 */
export const appendResult = (line) => {
    mkdirSync(stateDir(), { recursive: true });
    appendFileSync(join(stateDir(), "results.jsonl"), `${JSON.stringify(line)}\n`);
};

/**
 * The status file a long command keeps with `--status <file>` (src/contract.ts JobStatusFileSchema): rewritten whole at
 * every phase, at most once a second while downloading, and always ended with done or failed, even when the command
 * dies or crashes (an exit hook writes failed with the sentence die() printed). Without a path every call does nothing.
 * @param {string | undefined} path @param {string} name
 */
export const statusFile = (path, name) => {
    const startedAt = new Date().toISOString();
    /** @type {{ pid: number, name: string, phase: string, progress?: { received: number, total?: number }, interactive: boolean, windowClass?: string, startedAt: string, updatedAt: string, exitCode?: number, error?: string }} */
    let state = { pid: process.pid, name, phase: "queued", interactive: false, startedAt, updatedAt: startedAt };
    let final = false;
    let lastProgress = 0;
    const write = () => {
        if (path !== undefined) {
            state.updatedAt = new Date().toISOString();
            writeAtomic(path, `${JSON.stringify(state)}\n`);
        }
    };
    const api = {
        /** @param {string} phase @param {{ interactive?: boolean, windowClass?: string, name?: string }} [extra] */
        phase(phase, extra = {}) {
            if (final) {
                return;
            }
            const { progress: _, ...rest } = state;
            state = { ...rest, ...extra, phase };
            write();
        },
        /** @param {number} received @param {number | undefined} total */
        progress(received, total) {
            const now = Date.now();
            if (final || now - lastProgress < 1000) {
                return;
            }
            lastProgress = now;
            state.progress = { received, ...(total === undefined ? {} : { total }) };
            write();
        },
        done(exitCode = 0) {
            api.end({ phase: "done", exitCode });
        },
        /** @param {number} exitCode @param {string} error */
        fail(exitCode, error) {
            api.end({ phase: "failed", exitCode, error });
        },
        /** @param {{ phase: "done" | "failed", exitCode: number, error?: string }} last */
        end(last) {
            if (final) {
                return;
            }
            const { progress: _, ...rest } = state;
            state = { ...rest, ...last };
            final = true;
            write();
        },
    };
    if (path !== undefined) {
        process.on("exit", (code) => {
            if (code === 0) {
                api.done(0);
            } else {
                api.fail(code, lastError ?? `stopped with exit status ${code}`);
            }
        });
        write();
    }
    return api;
};

/** `--status <file>` as given, read before the arguments are checked, so a usage mistake still ends in a status. @param {string[]} argv */
export const statusArg = (argv) => {
    const own = argv.includes("--") ? argv.slice(0, argv.indexOf("--")) : argv;
    for (let i = 0; i < own.length; i++) {
        const arg = own[i] ?? "";
        if (arg === "--status") {
            return own[i + 1];
        }
        if (arg.startsWith("--status=")) {
            return arg.slice("--status=".length);
        }
    }
    return undefined;
};

const USER_AGENT = "windows-apps/0.2 (+https://github.com/intentic/extension-windows-apps)";

/**
 * Downloads `url` into `dest` through a .part file of this process's own (two downloads of the same file never write
 * into one), renamed into place once complete, following redirects and hashing as it goes. The .part file goes with
 * this process if it ends early. @param {string} url @param {string} dest
 * @param {(received: number, total: number | undefined) => void} [onProgress]
 * @returns {Promise<{ sha256: string, bytes: number }>}
 */
export const download = async (url, dest, onProgress) => {
    mkdirSync(dirname(dest), { recursive: true });
    const part = `${dest}.${process.pid}.part`;
    const leftover = () => rmSync(part, { force: true });
    process.on("exit", leftover);
    /** @type {Response} */
    let response;
    try {
        response = await fetch(url, { redirect: "follow", headers: { "user-agent": USER_AGENT } });
    } catch (error) {
        const cause = /** @type {{ cause?: { message?: string } }} */ (error).cause?.message;
        throw new Error(`downloading ${url} failed: ${cause ?? /** @type {Error} */ (error).message}`);
    }
    if (!response.ok || response.body === null) {
        throw new Error(`downloading ${url} failed: the server answered ${response.status} ${response.statusText}`.trimEnd());
    }
    const length = Number(response.headers.get("content-length"));
    const total = Number.isFinite(length) && length > 0 ? length : undefined;
    const hash = createHash("sha256");
    const out = createWriteStream(part);
    let received = 0;
    try {
        onProgress?.(0, total);
        for await (const chunk of /** @type {AsyncIterable<Uint8Array>} */ (/** @type {unknown} */ (response.body))) {
            hash.update(chunk);
            received += chunk.length;
            onProgress?.(received, total);
            if (!out.write(chunk)) {
                await once(out, "drain");
            }
        }
        await new Promise((done, fail) => out.end((/** @type {Error | null | undefined} */ error) => (error ? fail(error) : done(undefined))));
    } catch (error) {
        out.destroy();
        leftover();
        throw new Error(`downloading ${url} failed after ${received} bytes: ${/** @type {Error} */ (error).message}`);
    } finally {
        process.off("exit", leftover);
    }
    renameSync(part, dest);
    return { sha256: hash.digest("hex"), bytes: received };
};

/** @param {string} path @returns {Promise<string>} */
export const sha256File = (path) =>
    new Promise((done, fail) => {
        const hash = createHash("sha256");
        createReadStream(path)
            .on("data", (chunk) => hash.update(chunk))
            .on("end", () => done(hash.digest("hex")))
            .on("error", fail);
    });
