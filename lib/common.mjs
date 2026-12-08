// @ts-check
/* What bin/winapp, bin/games and bin/winvm share: where their state lives, what this sandbox can show windows on and
   draw with, and running a command (or, with --dry-run, saying exactly what would run). Node's own modules only: an
   extension is a checkout at a pinned commit with no install step, so there is nothing to import from. */
import { spawnSync } from "node:child_process";
import { accessSync, constants, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const EXTENSION_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// Exit statuses: a usage mistake, and a missing prerequisite (sysexits' EX_UNAVAILABLE, as gpu-run uses for "no GPU").
export const USAGE = 2;
export const UNAVAILABLE = 69;

// The owner's screen on Intentic OS, the path bin/on-screen checks. The variable exists for this package's tests only.
export const SCREEN_SOCKET = process.env.WINDOWS_APPS_SCREEN_SOCKET ?? "/run/intentic/screen/wayland-0";

/** @param {string} tool @param {string} message @param {number} [code] @returns {never} */
export const die = (tool, message, code = 1) => {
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

/** The first DRM render node this process may open, the device Mesa draws on. */
export const renderNode = () => {
    const dir = process.env.WINDOWS_APPS_DRI_DIR ?? "/dev/dri";
    let names = [];
    try {
        names = readdirSync(dir).filter((name) => name.startsWith("renderD")).sort();
    } catch {
        return undefined;
    }
    for (const name of names) {
        const path = join(dir, name);
        try {
            accessSync(path, constants.R_OK | constants.W_OK);
            return path;
        } catch {
            // not ours to open
        }
    }
    return undefined;
};

/* Wine 11 keeps Windows' events, mutexes and semaphores in the kernel's ntsync driver whenever it can open /dev/ntsync;
   without it every wait is a round trip to wineserver (plain Wine has no esync or fsync; Proton falls back to fsync).
   On Intentic OS the owner's "Game controllers" switch for a sandbox hands it in, at the sandbox's next update. */
export const NTSYNC_SWITCH = `on Intentic OS, the owner's "Game controllers" switch for this sandbox hands it in at its next update`;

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
        return readFileSync(`/sys/class/drm/${node.split("/").pop()}/device/vendor`, "utf8").trim().toLowerCase();
    } catch {
        return undefined;
    }
};

/** @param {string | undefined} vendor */
export const vendorName = (vendor) => ({ "0x1002": "AMD", "0x8086": "Intel", "0x10de": "NVIDIA" })[vendor ?? ""] ?? vendor ?? "unknown vendor";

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

/** The owner's screen: whether this sandbox may show windows there, and whether this process already runs on it. */
export const screen = () => ({
    available: isSocket(SCREEN_SOCKET) && which("on-screen") !== undefined,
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

/**
 * Runs a command with the terminal attached and answers its exit status; with dryRun it prints the command and the
 * variables it would set instead, in a form a shell would accept.
 * @param {string} command @param {string[]} args
 * @param {{ env?: Record<string, string | undefined>, dryRun?: boolean, cwd?: string }} [options]
 */
export const run = (command, args, options = {}) => {
    const delta = options.env ?? {};
    if (options.dryRun === true) {
        const set = Object.entries(delta)
            .filter(([, value]) => value !== undefined)
            .map(([key, value]) => `${key}=${shQuote(String(value))}`);
        const unset = Object.entries(delta)
            .filter(([, value]) => value === undefined)
            .map(([key]) => `-u ${key}`);
        const prefix = unset.length > 0 ? ["env", ...unset, ...set] : set;
        process.stdout.write(`${[...prefix, command, ...args].map((part) => (part.startsWith("-u ") ? part : shQuote(part))).join(" ")}\n`);
        return 0;
    }
    /** @type {NodeJS.ProcessEnv} */
    const env = { ...process.env };
    for (const [key, value] of Object.entries(delta)) {
        if (value === undefined) {
            delete env[key];
        } else {
            env[key] = value;
        }
    }
    const result = spawnSync(command, args, { stdio: "inherit", env, cwd: options.cwd });
    if (result.error !== undefined) {
        process.stderr.write(`${command}: ${result.error.message}\n`);
        return 127;
    }
    return result.status ?? 128;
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
