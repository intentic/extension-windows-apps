import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer as createHttpServer } from "node:http";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { crc32 } from "node:zlib";

/* The three CLIs, run for real against a made-up sandbox: a screen socket that is a real Unix socket, a render node and
   Vulkan drivers in temporary directories, and stub on-screen, xwayland-satellite and gpu-run. Wine, umu-launcher and
   Docker are never run: what the CLIs would hand them is checked through --dry-run, which prints the exact command, or
   stubs stand in for them (wine, wineserver, winetricks and docker that log what they were asked). What the CLIs print
   for programs (--json, status files, results.jsonl) is parsed with the extension's own schemas, src/contract.ts. */

const schemas = await import(`../src/contract.ts`);
const { AppRecipeSchema } = await import(`@intentic/sandbox-contract/schemas/app-recipe`);
const { SEVEN_ZIP_LNK } = await import(`./fixtures.mjs`);

const BIN = (name) => fileURLToPath(new URL(`../bin/${name}`, import.meta.url));

let root;
let server;

const stub = (dir, name, body = `exit 0`) => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, name), `#!/bin/sh\n${body}\n`);
    chmodSync(join(dir, name), 0o755);
};

// The host's own tools the CLIs and the stubs use, and nothing else from /usr/bin: a host with Wine, umu-launcher or
// Docker installed (this extension's own image) must not answer for them.
const SYSTEM_TOOLS = [`sh`, `env`, `cp`, `sleep`, `touch`, `true`, `cat`, `rm`, `mkdir`, `tar`, `gzip`, `unzip`, `bsdtar`, `7z`, `python3`];

before(async () => {
    root = mkdtempSync(join(tmpdir(), `windows-apps-test-`));
    mkdirSync(join(root, `sys-bin`));
    for (const tool of SYSTEM_TOOLS) {
        const found = [`/usr/bin`, `/bin`].map((dir) => join(dir, tool)).find((path) => existsSync(path));
        if (found !== undefined) {
            symlinkSync(found, join(root, `sys-bin`, tool));
        }
    }
    stub(join(root, `screen-bin`), `on-screen`);
    stub(join(root, `x11-bin`), `xwayland-satellite`);
    stub(join(root, `x11-bin`), `Xwayland`);
    // Games run as another user (lib/player.sh, tested on its own below): here the command runs as it is.
    stub(root, `player`, `exec "$@"`);
    stub(root, `bwrap`);
    stub(join(root, `gpu-bin`), `gpu-run`, `[ "$1" = --status ] && echo "GPU: AMD Radeon (test)"; exit 0`);
    // In every run (the answering one below comes first when a test asks for it): a host whose own Docker engine
    // answers must not make winvm think it has one.
    stub(join(root, `host-bin`), `docker`, `exit 1`);
    // Wine as a log of what it was asked. STUB_COPY names files to copy aside (as <file>.seen) while "running", so a
    // test sees the run file or the status file as they were then; STUB_WAIT_KILL keeps it running until wineserver -k.
    // wineboot and an installer also log the DLL overrides they ran with, which is how Mono and Gecko are left out.
    const wineStub = [
        `echo "wine $*" >> "$WINDOWS_APPS_HOME/wine.log"`,
        `if [ "$1" = --version ]; then echo wine-11.0-test; exit 0; fi`,
        `case "$1" in wineboot) echo "wineboot WINEDLLOVERRIDES=$WINEDLLOVERRIDES" >> "$WINDOWS_APPS_HOME/wine.log" ;; *etup.exe) echo "installer WINEDLLOVERRIDES=$WINEDLLOVERRIDES" >> "$WINDOWS_APPS_HOME/wine.log"; echo "installer in $(pwd)" >> "$WINDOWS_APPS_HOME/wine.log" ;; esac`,
        `for f in $STUB_COPY; do cp "$f" "$f.seen" 2>/dev/null; done`,
        `if [ -n "$STUB_WAIT_KILL" ]; then i=0; while [ ! -f "$WINDOWS_APPS_HOME/killed" ] && [ $i -lt 300 ]; do sleep 0.1; i=$((i+1)); done; fi`,
        `exit \${STUB_EXIT:-0}`,
    ].join(`\n`);
    stub(join(root, `wine-bin`), `wine`, wineStub);
    // Two Wine installs laid out as WineHQ's are (bin/wine beside lib/wine/<arch>/appwiz.cpl, which names the Wine Mono
    // it wants in UTF-16): one with that Mono unpacked beside it in share/wine/mono, one without.
    for (const [home, unpacked] of [[`wine-mono`, true], [`wine-no-mono`, false]]) {
        stub(join(root, home, `bin`), `wine`, wineStub);
        mkdirSync(join(root, home, `lib`, `wine`, `x86_64-windows`), { recursive: true });
        writeFileSync(join(root, home, `lib`, `wine`, `x86_64-windows`, `appwiz.cpl`), Buffer.concat([Buffer.from(`MZ\0`), Buffer.from(`wine-mono-11.3.0-x86.msi\0`, `utf16le`)]));
        if (unpacked) {
            mkdirSync(join(root, home, `share`, `wine`, `mono`, `wine-mono-11.3.0`, `support`), { recursive: true });
            writeFileSync(join(root, home, `share`, `wine`, `mono`, `wine-mono-11.3.0`, `support`, `winemono-support.msi`), ``);
        }
    }
    stub(join(root, `wine-bin`), `wineserver`, `echo "wineserver $* WINEPREFIX=$WINEPREFIX" >> "$WINDOWS_APPS_HOME/wine.log"\n[ "$1" = -k ] && touch "$WINDOWS_APPS_HOME/killed"\nexit 0`);
    // The real one makes itself a folder before it reads its arguments, and leaves it.
    stub(join(root, `wine-bin`), `winetricks`, `[ -z "$TMPDIR" ] || mkdir "$TMPDIR/winetricks.$$"\necho "winetricks $* WINEPREFIX=$WINEPREFIX" >> "$WINDOWS_APPS_HOME/wine.log"\n[ "$1" = --version ] && echo "20260125 - test"\nexit 0`);
    // A Docker engine whose VM container exists once created and whose dockur log says Windows is booting.
    stub(
        join(root, `docker-bin`),
        `docker`,
        [
            `echo "docker $*" >> "$WINDOWS_APPS_HOME/docker.log"`,
            `case "$1" in`,
            `  info) echo 29.0.0-test ;;`,
            `  container) [ -f "$WINDOWS_APPS_HOME/created" ] || exit 1; echo "running|2026-12-10T00:00:00Z|image" ;;`,
            `  create) touch "$WINDOWS_APPS_HOME/created" ;;`,
            `  logs) echo "Booting Windows using QEMU v9.2" ;;`,
            `esac`,
            `exit 0`,
        ].join(`\n`),
    );
    mkdirSync(join(root, `dri`));
    writeFileSync(join(root, `dri`, `renderD128`), ``);
    mkdirSync(join(root, `icd-hardware`));
    writeFileSync(join(root, `icd-hardware`, `radeon_icd.x86_64.json`), `{}`);
    mkdirSync(join(root, `icd-cpu`));
    writeFileSync(join(root, `icd-cpu`, `lvp_icd.x86_64.json`), `{}`);
    server = createServer();
    await new Promise((resolve) => server.listen(join(root, `wayland-0`), resolve));
});

after(async () => {
    await new Promise((resolve) => server.close(resolve));
    rmSync(root, { recursive: true, force: true });
});

let homes = 0;
/** A fresh state directory and HOME, so no test sees another's apps or launcher links. */
const fresh = () => {
    const dir = join(root, `case-${++homes}`);
    mkdirSync(join(dir, `home`), { recursive: true });
    return dir;
};

/**
 * The environment one CLI runs with in the made-up sandbox. PATH holds only the stubs asked for, so the host's own wine,
 * docker or gpu-run never answer.
 * `wine: "mono"` is a Wine whose wanted Wine Mono is unpacked beside it, `"no-mono"` one whose is not; `true` is a bare
 * stub that names no Mono at all.
 * @param {{ state?: string, screen?: boolean, x11?: boolean, gpuRun?: boolean, wine?: boolean | "mono" | "no-mono", docker?: boolean, vulkan?: "hardware" | "cpu" | "none", env?: Record<string, string> }} place
 */
const sandbox = (place) => {
    const state = place.state ?? fresh();
    const path = [
        ...(place.screen === true ? [join(root, `screen-bin`)] : []),
        ...(place.x11 === true ? [join(root, `x11-bin`)] : []),
        ...(place.gpuRun === true ? [join(root, `gpu-bin`)] : []),
        ...(place.wine === `mono` || place.wine === `no-mono` ? [join(root, `wine-${place.wine}`, `bin`)] : []),
        ...(place.wine !== undefined && place.wine !== false ? [join(root, `wine-bin`)] : []),
        ...(place.docker === true ? [join(root, `docker-bin`)] : []),
        join(root, `host-bin`),
        join(root, `sys-bin`),
    ].join(`:`);
    const vulkan = { hardware: join(root, `icd-hardware`), cpu: join(root, `icd-cpu`), none: join(root, `nowhere`) }[place.vulkan ?? `hardware`];
    const env = {
        HOME: join(state, `home`),
        PATH: path,
        WORKSPACE_ROOT: state,
        WINDOWS_APPS_HOME: state,
        WINDOWS_APPS_SCREEN_SOCKET: place.screen === true ? join(root, `wayland-0`) : join(root, `no-screen`),
        // Not a Windows PC, whatever this test runs on.
        WINDOWS_APPS_KERNEL: `6.12.0-generic`,
        WINDOWS_APPS_DRI_DIR: join(root, `dri`),
        INTENTIC_VULKAN_ICD_DIRS: vulkan,
        INTENTIC_GPU_STATE: join(root, `no-gpu-state`),
        WINDOWS_APPS_NTSYNC: join(root, `no-ntsync`),
        // A host with Wine Mono unpacked in /usr/share/wine/mono (this extension's own image) must not answer for it.
        WINDOWS_APPS_MONO_ROOTS: join(root, `no-mono-roots`),
        WINDOWS_APPS_KVM: join(root, `no-kvm`),
        WINDOWS_APPS_PLAYER: join(root, `player`),
        WINDOWS_APPS_BWRAP: join(root, `bwrap`),
        WINDOWS_APPS_SYS_DRM: join(root, `no-drm`),
        WINDOWS_APPS_CATALOG: join(root, `no-recipes`),
        // A display whose socket cannot be checked is taken as given, so the desktop path never depends on this host.
        DISPLAY: `testhost:7`,
        ...place.env,
    };
    return { env, state };
};

/**
 * Runs one CLI in the made-up sandbox and waits for it.
 * @param {string} cli @param {string[]} args @param {Parameters<typeof sandbox>[0]} [place]
 */
const run = (cli, args, place = {}) => {
    const { env, state } = sandbox(place);
    const result = spawnSync(process.execPath, [BIN(cli), ...args], { env, encoding: `utf8`, timeout: 30_000 });
    return { code: result.status, out: result.stdout ?? ``, err: result.stderr ?? ``, state };
};

/**
 * The same, with this process left free while the CLI runs: for a test that serves the CLI something (a download, an
 * RDP answer) or acts on it while it runs. `started.pid` is the CLI's.
 * @param {string} cli @param {string[]} args @param {Parameters<typeof sandbox>[0]} [place]
 */
const start = (cli, args, place = {}) => {
    const { env, state } = sandbox(place);
    const child = spawn(process.execPath, [BIN(cli), ...args], { env });
    let out = ``;
    let err = ``;
    child.stdout.on(`data`, (chunk) => (out += chunk));
    child.stderr.on(`data`, (chunk) => (err += chunk));
    const done = new Promise((resolve) => child.on(`close`, (code, signal) => resolve({ code, signal, out, err, state })));
    return { pid: child.pid, state, done };
};

/** Waits until `check` holds, for a test watching a CLI that runs. @param {() => boolean} check */
const until = async (check, what = `the condition`) => {
    for (let i = 0; i < 200; i++) {
        if (check()) {
            return;
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.fail(`timed out waiting for ${what}`);
};

/** The lines of a state directory's results.jsonl, each checked against the contract. @param {string} state */
const results = (state) => {
    const file = join(state, `results.jsonl`);
    if (!existsSync(file)) {
        return [];
    }
    return readFileSync(file, `utf8`)
        .trimEnd()
        .split(`\n`)
        .map((line) => schemas.ResultLineSchema.parse(JSON.parse(line)));
};

/** A status file, checked against the contract. @param {string} file */
const statusOf = (file) => schemas.JobStatusFileSchema.parse(JSON.parse(readFileSync(file, `utf8`)));

/** A local HTTP server for downloads: `files` by path, a redirect, and how often each was asked for. @param {Record<string, Buffer>} files */
const serve = async (files) => {
    /** @type {Record<string, number>} */
    const hits = {};
    const http = createHttpServer((request, response) => {
        const path = request.url ?? ``;
        hits[path] = (hits[path] ?? 0) + 1;
        if (path.startsWith(`/redirect/`)) {
            response.writeHead(302, { location: path.replace(`/redirect/`, `/files/`) });
            response.end();
            return;
        }
        const body = files[path.replace(/^\/files\//, ``)];
        if (body === undefined) {
            response.writeHead(404);
            response.end();
            return;
        }
        response.writeHead(200, { "content-length": body.length });
        response.end(body);
    });
    await new Promise((resolve) => http.listen(0, `127.0.0.1`, resolve));
    const address = /** @type {import("node:net").AddressInfo} */ (http.address());
    return { url: (/** @type {string} */ path) => `http://127.0.0.1:${address.port}${path}`, hits, close: () => new Promise((resolve) => http.close(resolve)) };
};

/** @param {Buffer} data */
const sha256 = (data) => createHash(`sha256`).update(data).digest(`hex`);

/**
 * A folder of app recipes, each a Windows build completed to the core's shape and checked against it, unless the test means
 * to hand the CLI a broken one. The test server speaks http, which the shape refuses, so that is what is checked as https.
 * @param {string} dir @param {Record<string, object>} builds by app id
 */
const catalog = (dir, builds, check = true) => {
    const folder = join(dir, `recipes`);
    mkdirSync(folder, { recursive: true });
    for (const [id, windows] of Object.entries(builds)) {
        const recipe = { id, name: `Test app`, summary: `A test app`, category: `tools`, mark: { color: `#336699` }, builds: { windows: { runs: `wine`, ...windows } } };
        const text = JSON.stringify(recipe);
        if (check) {
            AppRecipeSchema.parse(JSON.parse(text.replaceAll(`http://`, `https://`)));
        }
        writeFileSync(join(folder, `${id}.json`), text);
    }
    return folder;
};

/** A zip archive of uncompressed files, as unzip reads it. @param {Record<string, Buffer>} files */
const zip = (files) => {
    const parts = [];
    const central = [];
    let offset = 0;
    const date = ((2026 - 1980) << 9) | (1 << 5) | 1;
    for (const [name, data] of Object.entries(files)) {
        const file = Buffer.from(name);
        const crc = crc32(data);
        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);
        local.writeUInt16LE(date, 12);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(data.length, 18);
        local.writeUInt32LE(data.length, 22);
        local.writeUInt16LE(file.length, 26);
        const entry = Buffer.alloc(46);
        entry.writeUInt32LE(0x02014b50, 0);
        entry.writeUInt16LE(20, 4);
        entry.writeUInt16LE(20, 6);
        entry.writeUInt16LE(date, 14);
        entry.writeUInt32LE(crc, 16);
        entry.writeUInt32LE(data.length, 20);
        entry.writeUInt32LE(data.length, 24);
        entry.writeUInt16LE(file.length, 28);
        entry.writeUInt32LE(offset, 42);
        parts.push(local, file, data);
        central.push(entry, file);
        offset += local.length + file.length + data.length;
    }
    const directory = Buffer.concat(central);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(central.length / 2, 8);
    end.writeUInt16LE(central.length / 2, 10);
    end.writeUInt32LE(directory.length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([...parts, directory, end]);
};

/** The wine/winetricks/wineserver stubs' log. @param {string} state */
const wineLog = (state) => (existsSync(join(state, `wine.log`)) ? readFileSync(join(state, `wine.log`), `utf8`) : ``);

/** An installed app as winapp leaves it: a prefix holding winapp.json. */
const fakeApp = (state, name, app = {}) => {
    const prefix = join(state, `prefixes`, name);
    mkdirSync(prefix, { recursive: true });
    const meta = { name, created: `2026-12-07T00:00:00.000Z`, gpu: { dxvk: false }, entries: [{ id: name, name, kind: `exe`, path: `C:\\apps\\${name}\\${name}.exe` }], ...app };
    writeFileSync(join(prefix, `winapp.json`), JSON.stringify(meta));
    return prefix;
};

const program = () => {
    const file = join(root, `game.exe`);
    writeFileSync(file, `MZ`);
    return file;
};

/* --help and usage */

for (const cli of [`winapp`, `games`, `winvm`]) {
    test(`${cli} --help prints its usage and exits 0`, () => {
        for (const flag of [`--help`, `-h`]) {
            const { code, out } = run(cli, [flag]);
            assert.equal(code, 0);
            assert.match(out, /Usage:/);
        }
    });

    test(`${cli} names an unknown command and exits 2`, () => {
        const { code, err } = run(cli, [`frobnicate`]);
        assert.equal(code, 2);
        assert.match(err, /unknown command "frobnicate"/);
    });
}

test(`games --help says kernel anti-cheat will not run, before anyone tries`, () => {
    assert.match(run(`games`, [`--help`]).out, /kernel-level anti-cheat/);
});

test(`winvm --help says the VMware Tools installer comes from the user`, () => {
    assert.match(run(`winvm`, [`--help`]).out, /comes from you[\s\S]*never downloads it/);
});

/* winapp */

test(`winapp refuses a name that would not make a safe directory`, () => {
    const { code, err } = run(`winapp`, [`install`, `Bad Name!`, program(), `--dry-run`]);
    assert.equal(code, 2);
    assert.match(err, /not a usable name/);
});

test(`winapp list answers an empty list, in words and as JSON`, () => {
    assert.match(run(`winapp`, [`list`]).out, /no Windows apps yet/);
    assert.deepEqual(JSON.parse(run(`winapp`, [`list`, `--json`]).out), []);
});

test(`winapp install --dry-run says what it would do and creates nothing`, () => {
    const { code, out, err, state } = run(`winapp`, [`install`, `demo`, program(), `--portable`, `--dry-run`]);
    assert.equal(code, 0, err);
    // A new prefix starts without the Mono and Gecko download dialogs, on the sandbox's desktop.
    assert.match(out, /WINEDLLOVERRIDES=mscoree,mshtml= /);
    assert.match(out, /DISPLAY=testhost:7 .*wine wineboot --init/);
    assert.match(out, /would copy .*game\.exe into .*prefixes\/demo\/drive_c\/apps\/demo/);
    assert.equal(existsSync(join(state, `prefixes`, `demo`)), false);
});

test(`winapp run without the owner's screen draws on the sandbox desktop, and waits for the prefix`, () => {
    const state = fresh();
    fakeApp(state, `demo`);
    const { code, out } = run(`winapp`, [`run`, `demo`, `--dry-run`], { state });
    assert.equal(code, 0);
    assert.match(out, /^env -u WAYLAND_DISPLAY .*DISPLAY=testhost:7 sh -c 'wine "\$@"; status=\$\?; wineserver -w; exit \$status' winapp 'C:\\apps\\demo\\demo\.exe'$/m);
    assert.doesNotMatch(out, /on-screen/);
});

test(`winapp run on the screen goes through on-screen --x11 when the image has xwayland-satellite`, () => {
    const state = fresh();
    fakeApp(state, `demo`);
    const { code, out } = run(`winapp`, [`run`, `demo`, `--dry-run`], { state, screen: true, x11: true });
    assert.equal(code, 0);
    assert.match(out, /WINEPREFIX=\S+\/prefixes\/demo .*on-screen --x11 sh -c 'wine "\$@"; status=\$\?; wineserver -w; exit \$status' winapp/);
});

test(`winapp run on the screen without xwayland-satellite uses Wine's Wayland driver and names the pack`, () => {
    const state = fresh();
    fakeApp(state, `demo`);
    const { code, out, err } = run(`winapp`, [`run`, `demo`, `--screen`, `--dry-run`], { state, screen: true });
    assert.equal(code, 0);
    assert.match(out, / on-screen sh -c /);
    assert.doesNotMatch(out, /--x11/);
    assert.match(err, /environment propose xwayland --pack/);
});

test(`winapp --screen where there is no screen is refused, not silently moved`, () => {
    const state = fresh();
    fakeApp(state, `demo`);
    const { code } = run(`winapp`, [`run`, `demo`, `--screen`, `--dry-run`], { state });
    assert.equal(code, 69);
});

test(`a DXVK prefix run on the CPU desktop falls back to WineD3D`, () => {
    const state = fresh();
    fakeApp(state, `game`, { gpu: { dxvk: true } });
    const desktop = run(`winapp`, [`run`, `game`, `--desktop`, `--dry-run`], { state, screen: true, x11: true });
    assert.match(desktop.out, /WINEDLLOVERRIDES=d3d8,d3d9,d3d10core,d3d11,dxgi,d3d12,d3d12core=b /);
    const screen = run(`winapp`, [`run`, `game`, `--dry-run`], { state, screen: true, x11: true });
    assert.doesNotMatch(screen.out, /WINEDLLOVERRIDES/);
});

test(`winapp remove asks for --yes, then deletes the prefix and only that app's launcher entries`, () => {
    const state = fresh();
    const prefix = fakeApp(state, `demo`);
    fakeApp(state, `demo-2`);
    const apps = join(state, `share`, `applications`);
    mkdirSync(apps, { recursive: true });
    for (const file of [`winapp-demo.demo.desktop`, `winapp-demo-2.demo.desktop`, `winapp-demo-2.x.desktop`]) {
        writeFileSync(join(apps, file), `[Desktop Entry]\n`);
    }
    // The interim link into the launcher's data home goes with it.
    const linked = join(state, `home`, `.local`, `share`, `applications`);
    mkdirSync(linked, { recursive: true });
    symlinkSync(join(apps, `winapp-demo.demo.desktop`), join(linked, `winapp-demo.demo.desktop`));

    const asked = run(`winapp`, [`remove`, `demo`], { state });
    assert.equal(asked.code, 1);
    assert.match(asked.out, /Pass --yes to delete/);
    assert.equal(existsSync(prefix), true);

    const done = run(`winapp`, [`remove`, `demo`, `--yes`], { state });
    assert.equal(done.code, 0, done.err);
    assert.equal(existsSync(prefix), false);
    assert.equal(existsSync(join(apps, `winapp-demo.demo.desktop`)), false);
    assert.equal(existsSync(join(linked, `winapp-demo.demo.desktop`)), false);
    // "demo" never claims "demo-2"'s entries.
    assert.equal(existsSync(join(apps, `winapp-demo-2.demo.desktop`)), true);
    assert.equal(existsSync(join(apps, `winapp-demo-2.x.desktop`)), true);
    assert.equal(existsSync(join(state, `prefixes`, `demo-2`)), true);
});

test(`winapp doctor without wine exits 69 and says the layer is not there yet`, () => {
    const { code, out } = run(`winapp`, [`doctor`]);
    assert.equal(code, 69);
    assert.match(out, /^wine\s+missing$/m);
    assert.match(out, /image layer\s+not rebuilt/);
});

test(`the doctors say whether /dev/ntsync is here, and which switch of the owner's hands it in`, () => {
    const missing = run(`winapp`, [`doctor`]);
    assert.match(missing.out, /^ntsync\s+missing: Wine waits on Windows events and locks through wineserver, slower \(on Intentic OS, a sandbox allowed on the owner's screen/m);
    const device = join(root, `ntsync`);
    writeFileSync(device, ``);
    const here = run(`winapp`, [`doctor`], { env: { WINDOWS_APPS_NTSYNC: device } });
    assert.match(here.out, /^ntsync\s+\S+\/ntsync: Windows synchronization in the kernel$/m);
    const games = run(`games`, [`doctor`]);
    assert.match(games.out, /^ntsync\s+missing: Proton falls back to fsync /m);
});

/* games */

test(`games refuses a sandbox with no screen and no GPU, and says why`, () => {
    const { code, err } = run(`games`, [`run`, program(), `--dry-run`]);
    assert.equal(code, 69);
    assert.match(err, /no GPU for games here/);
    assert.match(err, /use winapp/);
});

test(`games runs on the owner's screen when it draws on a GPU there, through umu-run with the game's id`, () => {
    const { code, out, err } = run(`games`, [`run`, program(), `--game-id`, `umu-1091500`, `--dry-run`], { screen: true, x11: true });
    assert.equal(code, 0, err);
    // As the player, who gets the variables (on-screen's X server, still root, does not) and may write beside the game.
    assert.match(out, /^on-screen --x11 sh \S+\/player --own \S+ env -u XDG_CONFIG_HOME -u XDG_DATA_HOME GAMEID=umu-1091500 WINEPREFIX=\S+\/games\/prefixes\/umu-1091500 UMU_FOLDERS_PATH=\S+\/games\/umu HOME=\S+\/games\/home XDG_CACHE_HOME=\S+\/games\/cache BWRAP=\S+\/bwrap umu-run \S+game\.exe$/m);
    assert.match(err, /anti-cheat/);
});

test(`games on the screen without xwayland-satellite are refused, or go to the desktop's GPU`, () => {
    const { code, err } = run(`games`, [`run`, program(), `--dry-run`], { screen: true });
    assert.equal(code, 69);
    assert.match(err, /cannot show on the owner's screen yet\. Updating the sandbox brings that/);
    assert.match(run(`games`, [`run`, program(), `--dry-run`], { screen: true, gpuRun: true }).out, /gpu-run -- sh /);
});

/** A computer with two chips: Intel's, which its screen hangs on, and an NVIDIA card. @param {boolean} lent the card's driver came with it */
const twoChips = (lent) => {
    const dir = fresh();
    for (const [node, vendor] of [[`renderD128`, `0x8086`], [`renderD129`, `0x10de`]]) {
        mkdirSync(join(dir, `dri`), { recursive: true });
        writeFileSync(join(dir, `dri`, node), ``);
        mkdirSync(join(dir, `drm`, node, `device`), { recursive: true });
        writeFileSync(join(dir, `drm`, node, `device`, `vendor`), `${vendor}\n`);
    }
    if (lent) {
        writeFileSync(join(dir, `nvidiactl`), ``);
    }
    return { screen: true, x11: true, env: { WINDOWS_APPS_DRI_DIR: join(dir, `dri`), WINDOWS_APPS_SYS_DRM: join(dir, `drm`), WINDOWS_APPS_NVIDIA_CONTROL: join(dir, `nvidiactl`) } };
};

test(`games draw on a laptop's NVIDIA card when it is lent to the sandbox, and say so when it is not`, () => {
    const lent = run(`games`, [`run`, program(), `--dry-run`], twoChips(true));
    assert.match(lent.out, /__NV_PRIME_RENDER_OFFLOAD=1 __GLX_VENDOR_LIBRARY_NAME=nvidia __VK_LAYER_NV_optimus=NVIDIA_only BWRAP=/);
    assert.match(run(`games`, [`doctor`], twoChips(true)).out, /NVIDIA card +\S+renderD129, which games draw on/);
    const idle = run(`games`, [`run`, program(), `--dry-run`], twoChips(false));
    assert.equal(idle.code, 0);
    assert.doesNotMatch(idle.out, /__NV_PRIME_RENDER_OFFLOAD/);
    assert.match(idle.err, /NVIDIA card is not lent to this sandbox/);
    assert.equal(schemas.GamesDoctorSchema.parse(JSON.parse(run(`games`, [`doctor`, `--json`], twoChips(false)).out)).screen.idleCard, true);
});

test(`games and Steam refuse an image from before the layer that lets them start, and name the way out`, () => {
    const place = { screen: true, x11: true, env: { WINDOWS_APPS_BWRAP: `/nowhere` } };
    for (const args of [[`run`, program()], [`steam`]]) {
        const { code, err } = run(`games`, args, { ...place, env: { ...place.env, WINDOWS_APPS_STEAM_BOOTSTRAP: `http://127.0.0.1:9/none 0` } });
        assert.equal(code, 69, err);
        assert.match(err, /owner's approval in Sandbox → Environment and a rebuild/);
    }
});

/* player.sh, with stand-ins for the tools that need root */

test(`player.sh drops root for the player, with a whole /proc, the display, the sound socket and the game's folder`, () => {
    const dir = fresh();
    const log = join(dir, `log`);
    const say = `echo "$(basename "$0") $*" >> ${log}`;
    stub(dir, `id`, `case "$*" in -u) echo 0;; *) echo 1600;; esac`);
    stub(dir, `stat`, `echo 0`);
    for (const name of [`mount`, `xhost`, `chown`, `chgrp`]) {
        stub(dir, name, say);
    }
    // Both run what follows their own options.
    stub(dir, `unshare`, `${say}\nwhile [ "\${1#-}" != "$1" ] || [ "$1" = private ]; do shift; done\nexec "$@"`);
    stub(dir, `setpriv`, `${say}\nwhile [ "$1" != -- ]; do shift; done; shift\nexec "$@"`);
    stub(dir, `dbus-run-session`, `shift; exec "$@"`);
    const script = fileURLToPath(new URL(`../lib/player.sh`, import.meta.url));
    const env = { PATH: `${dir}:/usr/bin:/bin`, DISPLAY: `:200`, PULSE_SERVER: `unix:/run/sound.sock`, WINDOWS_APPS_RUN_USER: join(dir, `run`) };
    const got = spawnSync(`sh`, [script, `--own`, `/games/one`, `sh`, `-c`, `echo "$USER $XDG_RUNTIME_DIR $1"`, `sh`, `a b`], { env, encoding: `utf8` });
    assert.match(got.stdout, /^player \S+\/run\/1600 a b$/m, got.stderr);
    const said = readFileSync(log, `utf8`);
    assert.match(said, /^unshare --mount --propagation private -- \/bin\/sh \S+player\.sh --own \/games\/one sh -c /m);
    assert.match(said, /^mount -t proc proc \S+\/run\/1600\/proc$/m);
    assert.match(said, /^mount --bind \/run\/sound\.sock \S+\/run\/1600\/pulse\/native$/m);
    assert.match(said, /^mount --bind -o X-mount\.idmap=u:0:1600:1 g:0:1600:1 \/games\/one \/games\/one$/m);
    assert.match(said, /^xhost \+SI:localuser:player$/m);
    assert.match(said, /^setpriv --reuid=1600 --regid=1600 --groups=1600\S* --inh-caps=-all --bounding-set=-all --no-new-privs -- /m);
    // Someone who is not root already is who the game runs as.
    stub(dir, `id`, `echo 1000`);
    assert.equal(spawnSync(`sh`, [script, `--own`, `/x`, `echo`, `plain`], { env, encoding: `utf8` }).stdout, `plain\n`);
});

test(`games will not draw on the CPU on the screen: no hardware Vulkan driver is a refusal`, () => {
    const { code, err } = run(`games`, [`run`, program(), `--dry-run`], { screen: true, x11: true, vulkan: `cpu` });
    assert.equal(code, 69);
    assert.match(err, /would draw on the CPU: no hardware Vulkan driver/);
});

test(`games goes to the desktop's GPU when the screen would draw on the CPU, and to the screen only when told`, () => {
    const place = { screen: true, x11: true, gpuRun: true, env: { WINDOWS_APPS_DRI_DIR: `/nowhere` } };
    const { code, out } = run(`games`, [`run`, program(), `--dry-run`], place);
    assert.equal(code, 0);
    assert.match(out, /gpu-run -- sh \S+\/player .*umu-run /);
    const told = run(`games`, [`run`, program(), `--screen`, `--dry-run`], place);
    assert.equal(told.code, 69);
    assert.match(told.err, /would draw on the CPU: no GPU render node/);
});

test(`a Windows PC's screen is used only with the xwayland pack: Wine's Wayland driver is not trusted there`, () => {
    const state = fresh();
    fakeApp(state, `demo`);
    const windows = { state, screen: true, env: { WINDOWS_APPS_KERNEL: `6.18.58.1-microsoft-standard-WSL2` } };
    const without = run(`winapp`, [`run`, `demo`, `--dry-run`], windows);
    assert.equal(without.code, 0, without.err);
    assert.doesNotMatch(without.out, /on-screen/);
    assert.equal(run(`winapp`, [`run`, `demo`, `--screen`, `--dry-run`], windows).code, 69);
    assert.match(run(`winapp`, [`run`, `demo`, `--dry-run`], { ...windows, x11: true }).out, /on-screen --x11 /);
});

test(`games without a screen but with gpu-run's GPU runs on the sandbox desktop through gpu-run`, () => {
    const { code, out } = run(`games`, [`run`, program(), `--prefix`, `mygame`, `--dry-run`], { gpuRun: true });
    assert.equal(code, 0);
    assert.match(out, /DISPLAY=testhost:7 gpu-run -- sh \S+\/player .*WINEPREFIX=\S+\/games\/prefixes\/mygame .*umu-run /);
});

test(`games rejects a game id umu would not know`, () => {
    const { code, err } = run(`games`, [`run`, program(), `--game-id`, `1091500`, `--dry-run`], { screen: true, x11: true });
    assert.equal(code, 2);
    assert.match(err, /umu-1091500/);
});

test(`games steam on a screen without xwayland-satellite refuses before downloading anything`, () => {
    const { code, out, err } = run(`games`, [`steam`, `--dry-run`], { screen: true });
    assert.equal(code, 69);
    assert.match(err, /games and Steam open X11 windows/);
    assert.doesNotMatch(out, /would download/);
});

test(`games steam fetches Valve's pinned bootstrap into the workspace and keeps Steam's home there`, () => {
    const { code, out, state } = run(`games`, [`steam`, `--dry-run`], { screen: true, x11: true });
    assert.equal(code, 0);
    assert.match(out, /would download https:\/\/repo\.steampowered\.com\/steam\/archive\/stable\/steam_[\d.]+\.tar\.gz \(sha256 [0-9a-f]{64}\)/);
    assert.match(out, new RegExp(`on-screen --x11 sh \\S+/player env .*HOME=${state}/steam/home .*${state}/steam/launcher/steam-launcher/steam$`, `m`));
    assert.equal(existsSync(join(state, `steam`)), false);
});

/* winvm */

const vmArgs = (out) => out.split(`\n`).find((line) => line.startsWith(`docker create `)) ?? ``;

test(`winvm create --dry-run builds the patched image and runs it with upstream's vmvga settings`, () => {
    const { code, out, state } = run(`winvm`, [`create`, `--dry-run`]);
    assert.equal(code, 0);
    assert.match(out, /^DOCKER_BUILDKIT=1 docker build -t intentic-windows-apps\/dockur-vmvga:[0-9a-f]{12} \S+\/vm\/vmvga$/m);
    const create = vmArgs(out);
    for (const setting of [`VGA=vmvga`, `GPU=Y`, `VGPU=11`, `VMPORT=Y`, `VMVGA_GBMEM_MB=4095`]) {
        assert.ok(create.includes(`-e ${setting} `), `${setting} in ${create}`);
    }
    assert.match(create, /--device \/dev\/kvm --device \/dev\/net\/tun --cap-add NET_ADMIN --device \/dev\/dri /);
    // RDP and the web console on loopback only, never on every interface.
    assert.match(create, /-p 127\.0\.0\.1:\d+:3389\/tcp -p 127\.0\.0\.1:\d+:3389\/udp -p 127\.0\.0\.1:\d+:8006\/tcp /);
    assert.doesNotMatch(create, /-p \d+:/);
    assert.match(create, /--stop-timeout 120 /);
    // The generated password never reaches a command line or the terminal.
    assert.match(create, /'PASSWORD=<generated>'/);
    assert.equal(existsSync(join(state, `vms`)), false, `a dry run creates no VM`);
});

test(`winvm create --no-gpu runs stock dockur, pinned by digest, without the vGPU settings`, () => {
    const create = vmArgs(run(`winvm`, [`create`, `--no-gpu`, `--dry-run`]).out);
    assert.match(create, / dockurr\/windows:[\d.]+@sha256:[0-9a-f]{64}$/);
    assert.doesNotMatch(create, /VGPU|\/dev\/dri/);
});

test(`winvm says Docker is what is missing and names the card to ask for it`, () => {
    const { err } = run(`winvm`, [`create`, `--dry-run`]);
    assert.match(err, /capabilities request docker/);
});

test(`winvm verbs that need a VM say there is none`, () => {
    for (const verb of [`status`, `start`, `display`, `guest-tools`]) {
        const { code, err } = run(`winvm`, [verb]);
        assert.equal(code, 2, verb);
        assert.match(err, /no VM named "windows"/);
    }
});

test(`winvm display hands FreeRDP its arguments in a file and never prints the password`, () => {
    const state = fresh();
    const dir = join(state, `vms`, `windows`);
    mkdirSync(dir, { recursive: true });
    const vm = {
        name: `windows`,
        container: `intentic-winvm-windows`,
        image: `x`,
        gpu: true,
        version: `11`,
        ram: `8G`,
        cpus: `4`,
        disk: `128G`,
        rdpPort: 3390,
        webPort: 8007,
        username: `intentic`,
        password: `s3cret-test-password`,
        created: `2026-12-07T00:00:00.000Z`,
    };
    writeFileSync(join(dir, `vm.json`), JSON.stringify(vm));
    const desktop = run(`winvm`, [`display`, `--desktop`, `--dry-run`], { state });
    assert.equal(desktop.code, 0, desktop.err);
    assert.doesNotMatch(desktop.out + desktop.err, /s3cret/);
    assert.match(desktop.out, /\/v:127\.0\.0\.1:3390/);
    assert.match(desktop.out, /\/gfx:AVC444/);
    assert.match(desktop.out, /DISPLAY=testhost:7 xfreerdp3 \/args-from:\S+\/vms\/windows\/rdp-\d+\.args$/m);
    const screen = run(`winvm`, [`display`, `--dry-run`], { state, screen: true });
    assert.match(screen.out, /^on-screen sdl-freerdp3 \/args-from:/m);
});

test(`winvm guest-tools puts the driver script and the user's own installer in the shared folder`, () => {
    const state = fresh();
    const dir = join(state, `vms`, `windows`);
    mkdirSync(join(dir, `shared`), { recursive: true });
    writeFileSync(join(dir, `vm.json`), JSON.stringify({ name: `windows`, container: `c`, image: `x`, gpu: true, version: `11`, ram: `8G`, cpus: `4`, disk: `128G`, rdpPort: 3390, webPort: 8007, username: `intentic`, password: `p`, created: `x` }));

    const without = run(`winvm`, [`guest-tools`], { state });
    assert.equal(without.code, 0);
    assert.equal(
        readFileSync(join(dir, `shared`, `install-vmware-svga3d.ps1`), `utf8`),
        readFileSync(fileURLToPath(new URL(`../vm/guest/install-vmware-svga3d.ps1`, import.meta.url)), `utf8`),
    );
    // No installer given: it says where to get one and that it will not fetch it.
    assert.match(without.out, /NOT here yet[\s\S]*never downloads it/);

    const installer = join(root, `VMware-tools-13.1.5-25544008-x64.exe`);
    writeFileSync(installer, `MZ`);
    const given = run(`winvm`, [`guest-tools`, `--installer`, installer], { state });
    assert.equal(given.code, 0);
    assert.equal(existsSync(join(dir, `shared`, `VMware-tools-13.1.5-25544008-x64.exe`)), true);
    assert.match(given.out, /-InstallerPath C:\\Users\\Public\\VMware-tools-13\.1\.5-25544008-x64\.exe/);

    // A file by another name is copied with a warning: the guest script checks the installer's signature itself.
    const renamed = join(root, `tools.exe`);
    writeFileSync(renamed, `MZ`);
    assert.match(run(`winvm`, [`guest-tools`, `--installer`, renamed], { state }).err, /does not look like VMware Tools/);
});

/* winapp: what the backend reads */

test(`winapp doctor --json answers the contract's shape and exits 0 even without wine`, () => {
    const without = run(`winapp`, [`doctor`, `--json`]);
    assert.equal(without.code, 0, without.err);
    const bare = schemas.WinappDoctorSchema.parse(JSON.parse(without.out));
    assert.equal(bare.wine, null);
    assert.equal(bare.winetricks, null);
    assert.equal(bare.stateDir, without.state);
    assert.deepEqual(bare.desktop, { running: true, display: `testhost:7` });
    assert.ok(bare.freeMB > 0);

    const device = join(root, `ntsync-json`);
    writeFileSync(device, ``);
    const withWine = schemas.WinappDoctorSchema.parse(JSON.parse(run(`winapp`, [`doctor`, `--json`], { wine: true, screen: true, env: { WINDOWS_APPS_NTSYNC: device } }).out));
    assert.equal(withWine.wine, `wine-11.0-test`);
    assert.equal(withWine.winetricks, `20260125`);
    assert.deepEqual(withWine.screen, { available: true, gpu: true });
    assert.equal(withWine.ntsync, true);
});

test(`winapp doctor leaves no folder of winetricks' behind, however often it is asked`, () => {
    const TMPDIR = mkdtempSync(join(root, `tmp-`));
    const { out } = run(`winapp`, [`doctor`, `--json`], { wine: true, env: { TMPDIR } });
    assert.equal(JSON.parse(out).winetricks, `20260125`);
    assert.deepEqual(readdirSync(TMPDIR), []);
});

test(`winapp list --json carries the catalog id, whether the app runs (stale run files cleaned), and sizes on request`, () => {
    const state = fresh();
    fakeApp(state, `fromcatalog`, { catalogId: `notepadpp` });
    fakeApp(state, `crashed`);
    fakeApp(state, `idle`);
    mkdirSync(join(state, `run`), { recursive: true });
    const since = `2026-12-10T01:00:00.000Z`;
    writeFileSync(join(state, `run`, `fromcatalog.json`), JSON.stringify({ pid: process.pid, since, where: `desktop`, runId: `r1`, entry: `fromcatalog` }));
    // A run whose process is gone (killed without cleaning up) reads as not running, and its file goes.
    const dead = spawnSync(`true`).pid;
    writeFileSync(join(state, `run`, `crashed.json`), JSON.stringify({ pid: dead, since, where: `desktop`, runId: `r2` }));

    const { code, out, err } = run(`winapp`, [`list`, `--json`], { state });
    assert.equal(code, 0, err);
    const items = schemas.WinappListSchema.parse(JSON.parse(out));
    const by = Object.fromEntries(items.map((item) => [item.name, item]));
    assert.equal(by.fromcatalog.catalogId, `notepadpp`);
    assert.deepEqual(by.fromcatalog.running, { pid: process.pid, since, where: `desktop`, runId: `r1` });
    assert.equal(by.crashed.running, null);
    assert.equal(existsSync(join(state, `run`, `crashed.json`)), false);
    assert.equal(by.idle.running, null);
    assert.equal(by.idle.sizeBytes, undefined);

    writeFileSync(join(state, `prefixes`, `idle`, `big.bin`), Buffer.alloc(64 * 1024, 1));
    const sized = schemas.WinappListSchema.parse(JSON.parse(run(`winapp`, [`list`, `--json`, `--sizes`], { state }).out));
    assert.ok((sized.find((item) => item.name === `idle`)?.sizeBytes ?? 0) >= 64 * 1024);
    assert.match(run(`winapp`, [`list`], { state }).out, /^fromcatalog\s.*running on the sandbox desktop since 2026-12-10T01:00:00\.000Z$/m);
});

test(`winapp run keeps a run file while the app runs, removes it after, and logs one result line`, () => {
    const state = fresh();
    fakeApp(state, `demo`, { catalogId: `demo-cat` });
    const runFile = join(state, `run`, `demo.json`);
    const { code, err } = run(`winapp`, [`run`, `demo`, `--run-id`, `run-42`], { state, wine: true, env: { STUB_COPY: runFile, STUB_EXIT: `3` } });
    assert.equal(code, 3, err);
    // What the run file said while the app ran.
    const during = JSON.parse(readFileSync(`${runFile}.seen`, `utf8`));
    assert.equal(during.runId, `run-42`);
    assert.equal(during.where, `desktop`);
    assert.equal(during.entry, `demo`);
    assert.equal(typeof during.pid, `number`);
    assert.equal(existsSync(runFile), false);
    const [line, ...more] = results(state);
    assert.equal(more.length, 0);
    assert.equal(line.op, `run`);
    assert.equal(line.runId, `run-42`);
    assert.equal(line.app, `demo`);
    assert.equal(line.catalogId, `demo-cat`);
    assert.equal(line.tier, `wine`);
    assert.equal(line.host, `cpu`);
    assert.equal(line.wine, `wine-11.0-test`);
    assert.equal(line.exitCode, 3);
    assert.ok(line.durationMs >= 0);
    // The result log never holds a path.
    assert.doesNotMatch(readFileSync(join(state, `results.jsonl`), `utf8`), /\//);
});

test(`winapp run starts a shortcut entry's own program in its folder, so the status is the program's`, () => {
    const state = fresh();
    const shortcut = join(state, `7-Zip File Manager.lnk`);
    writeFileSync(shortcut, SEVEN_ZIP_LNK);
    const notALink = join(state, `Help.lnk`);
    writeFileSync(notALink, `not a shortcut`);
    fakeApp(state, `zip`, {
        entries: [
            { id: `fm`, name: `7-Zip File Manager`, kind: `start`, path: shortcut },
            { id: `help`, name: `Help`, kind: `start`, path: notALink },
        ],
    });
    const fm = run(`winapp`, [`run`, `zip`, `fm`, `--dry-run`], { state });
    assert.equal(fm.code, 0, fm.err);
    assert.match(fm.out, /winapp start \/wait \/d 'C:\\Program Files\\7-Zip' 'C:\\Program Files\\7-Zip\\7zFM\.exe'$/m);
    // A shortcut it cannot follow still opens, through start, as Explorer would.
    assert.match(run(`winapp`, [`run`, `zip`, `help`, `--dry-run`], { state }).out, /winapp start \/wait \/unix \S+\/Help\.lnk'?$/m);
});

test(`winapp run --dry-run writes neither a run file nor a result`, () => {
    const state = fresh();
    fakeApp(state, `demo`);
    const { code } = run(`winapp`, [`run`, `demo`, `--run-id`, `x`, `--dry-run`], { state, wine: true });
    assert.equal(code, 0);
    assert.equal(existsSync(join(state, `run`)), false);
    assert.equal(existsSync(join(state, `results.jsonl`)), false);
});

test(`winapp stop ends a running app: its prefix is killed, the run file goes, and the run is recorded as stopped`, async () => {
    const state = fresh();
    fakeApp(state, `demo`);
    const running = start(`winapp`, [`run`, `demo`, `--run-id`, `stop-me`], { state, wine: true, env: { STUB_WAIT_KILL: `1` } });
    await until(() => existsSync(join(state, `run`, `demo.json`)), `the run file`);
    const listed = schemas.WinappListSchema.parse(JSON.parse(run(`winapp`, [`list`, `--json`], { state }).out));
    assert.equal(listed[0]?.running?.runId, `stop-me`);
    assert.equal(listed[0]?.running?.pid, running.pid);

    const stopped = run(`winapp`, [`stop`, `demo`], { state, wine: true });
    assert.equal(stopped.code, 0, stopped.err);
    assert.match(stopped.out, /stopped "demo"/);
    const ended = await running.done;
    assert.equal(ended.code, 143, ended.err);
    assert.equal(existsSync(join(state, `run`, `demo.json`)), false);
    assert.match(wineLog(state), new RegExp(`^wineserver -k WINEPREFIX=${state}/prefixes/demo$`, `m`));
    const [line] = results(state);
    assert.equal(line.op, `run`);
    assert.equal(line.runId, `stop-me`);
    assert.equal(line.exitCode, null, `a stop is not a crash`);
});

test(`winapp stop exits 0 when nothing runs, and refuses an app that does not exist`, () => {
    const state = fresh();
    fakeApp(state, `demo`);
    const idle = run(`winapp`, [`stop`, `demo`], { state, wine: true });
    assert.equal(idle.code, 0, idle.err);
    assert.match(idle.out, /was not running/);
    assert.match(wineLog(state), /^wineserver -k WINEPREFIX=\S+\/prefixes\/demo$/m);
    assert.match(run(`winapp`, [`stop`, `demo`, `--dry-run`], { state }).out, /^WINEPREFIX=\S+\/prefixes\/demo wineserver -k$/m);
    assert.equal(run(`winapp`, [`stop`, `ghost`], { state }).code, 2);
});

test(`winapp install --status walks the phases, says the installer wants a person, and logs the install`, () => {
    const state = fresh();
    const setup = join(state, `Setup.EXE`);
    writeFileSync(setup, `MZ`);
    const file = join(state, `status.json`);
    const { code, err } = run(`winapp`, [`install`, `demo`, setup, `--status`, file, `--run-id`, `inst-1`, `--tricks`, `corefonts`], { state, wine: true, env: { STUB_COPY: file } });
    assert.equal(code, 0, err);
    // While the installer ran: it has no silent arguments, so its window waits for clicks; its class is its file name.
    const during = statusOf(`${file}.seen`);
    assert.equal(during.phase, `installer`);
    assert.equal(during.interactive, true);
    assert.equal(during.windowClass, `setup.exe`);
    assert.equal(during.name, `demo`);
    const final = statusOf(file);
    assert.equal(final.phase, `done`);
    assert.equal(final.exitCode, 0);
    assert.equal(final.error, undefined);
    assert.match(wineLog(state), /^winetricks -q corefonts WINEPREFIX=\S+\/prefixes\/demo$/m);
    const [line] = results(state);
    assert.deepEqual({ ...line, at: undefined, durationMs: undefined }, { op: `install`, at: undefined, runId: `inst-1`, app: `demo`, tier: `wine`, host: `cpu`, wine: `wine-11.0-test`, exitCode: 0, durationMs: undefined });

    // With arguments after --, the installer runs unattended.
    const quiet = join(state, `quiet.json`);
    run(`winapp`, [`install`, `demo2`, setup, `--status`, quiet, `--`, `/S`], { state, wine: true, env: { STUB_COPY: quiet } });
    assert.equal(statusOf(`${quiet}.seen`).interactive, false);
    assert.match(wineLog(state), /^wine \S+\/Setup\.EXE \/S$/m);
});

test(`a new prefix gets Wine Mono when the version its Wine asks for is unpacked, else leaves mscoree out and says why`, () => {
    for (const [wine, overrides, why] of [
        [`mono`, `mshtml=`, undefined],
        [`no-mono`, `mscoree,mshtml=`, /wine-mono-11\.3\.0\) is not unpacked in this image, so it stays out of this prefix/],
        [true, `mscoree,mshtml=`, /this Wine does not say which version it wants/],
    ]) {
        const state = fresh();
        const setup = join(state, `setup.exe`);
        writeFileSync(setup, `MZ`);
        const { code, err } = run(`winapp`, [`install`, `demo`, setup, `--`, `/S`], { state, wine });
        assert.equal(code, 0, err);
        assert.match(wineLog(state), new RegExp(`^wineboot WINEDLLOVERRIDES=${overrides}$`, `m`), `wine: ${wine}`);
        if (why === undefined) {
            assert.doesNotMatch(err, /Wine Mono|wine-mono/);
        } else {
            assert.match(err, why);
        }
    }
});

test(`winapp gives a prefix the TrayNotify key Squirrel installers read, a new one and an older one without it`, () => {
    const state = fresh();
    const setup = join(state, `setup.exe`);
    writeFileSync(setup, `MZ`);
    const regAdd = /^wine reg add HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\TrayNotify \/f$/m;
    assert.equal(run(`winapp`, [`install`, `demo`, setup, `--`, `/S`], { state, wine: true }).code, 0);
    assert.match(wineLog(state), regAdd);

    // A prefix made before winapp did this gets the key at its next install, without being made again.
    const prefix = join(state, `prefixes`, `old`);
    mkdirSync(prefix, { recursive: true });
    writeFileSync(join(prefix, `system.reg`), `WINE REGISTRY Version 2\n`);
    writeFileSync(join(prefix, `user.reg`), `WINE REGISTRY Version 2\n`);
    rmSync(join(state, `wine.log`));
    assert.equal(run(`winapp`, [`install`, `old`, setup, `--`, `/S`], { state, wine: true }).code, 0);
    assert.match(wineLog(state), regAdd);
    assert.doesNotMatch(wineLog(state), /wineboot/);

    // One that has it (user.reg as Wine writes it, backslashes doubled) is left alone.
    writeFileSync(join(prefix, `user.reg`), `WINE REGISTRY Version 2\n\n[Software\\\\Classes\\\\Local Settings\\\\Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\TrayNotify] 1797450000\n`);
    rmSync(join(state, `wine.log`));
    assert.equal(run(`winapp`, [`install`, `old`, setup, `--`, `/S`], { state, wine: true }).code, 0);
    assert.doesNotMatch(wineLog(state), /reg add/);
});

test(`winapp keeps one launcher entry for a program an installer gave two shortcuts of the same name`, () => {
    const state = fresh();
    const prefix = fakeApp(state, `chat`, { entries: [] });
    const programs = join(prefix, `drive_c`, `users`, `u`, `AppData`, `Roaming`, `Microsoft`, `Windows`, `Start Menu`, `Programs`);
    mkdirSync(join(programs, `Chat Inc`), { recursive: true });
    // Squirrel's shortcut in the company's folder, the app's own in Programs, and a second name for the same program.
    writeFileSync(join(programs, `Chat Inc`, `Chat.lnk`), SEVEN_ZIP_LNK);
    writeFileSync(join(programs, `Chat.lnk`), SEVEN_ZIP_LNK);
    writeFileSync(join(programs, `Chat Safe Mode.lnk`), SEVEN_ZIP_LNK);
    const { code, out, err } = run(`winapp`, [`menu`, `chat`], { state });
    assert.equal(code, 0, err);
    assert.match(out, /^chat: Chat \(chat\), Chat Safe Mode \(chat-safe-mode\)$/m);
    const app = JSON.parse(readFileSync(join(prefix, `winapp.json`), `utf8`));
    assert.deepEqual(
        app.entries.map((entry) => entry.path.slice(programs.length + 1)),
        [`Chat.lnk`, `Chat Safe Mode.lnk`],
    );
});

test(`winapp doctor says whether Wine's .NET is here, in the version that Wine asks for`, () => {
    assert.match(run(`winapp`, [`doctor`], { wine: `mono` }).out, /^\.NET \(Wine Mono\)\s+wine-mono-11\.3\.0 \(\S+\/share\/wine\/mono\/wine-mono-11\.3\.0\): every new prefix gets it$/m);
    assert.match(run(`winapp`, [`doctor`], { wine: `no-mono` }).out, /^\.NET \(Wine Mono\)\s+missing: wine-mono-11\.3\.0 is not unpacked here \(the windows-apps layer adds it at a rebuild\)/m);
    assert.match(run(`winapp`, [`doctor`]).out, /^\.NET \(Wine Mono\)\s+n\/a without wine$/m);
});

test(`winapp install --status ends failed with the CLI's own sentence when it dies, and logs no install`, () => {
    const state = fresh();
    const file = join(state, `status.json`);
    const { code, err } = run(`winapp`, [`install`, `demo`, join(state, `missing.exe`), `--status`, file], { state, wine: true });
    assert.equal(code, 2);
    const status = statusOf(file);
    assert.equal(status.phase, `failed`);
    assert.equal(status.exitCode, 2);
    assert.match(status.error ?? ``, /missing\.exe: no such file$/);
    assert.ok(err.includes(status.error ?? `?`));
    assert.deepEqual(results(state), []);
    // Even a usage mistake in the arguments themselves ends in a status.
    run(`winapp`, [`install`, `--bogus`, `--status`, file], { state });
    assert.match(statusOf(file).error ?? ``, /unknown option --bogus/);
});

test(`winapp refuses the name "steam", which Steam's own run file uses`, () => {
    const { code, err } = run(`winapp`, [`install`, `steam`, program(), `--portable`, `--dry-run`]);
    assert.equal(code, 2);
    assert.match(err, /kept for Steam itself/);
});

/* winapp get */

test(`winapp get downloads the pinned installer, checks it, installs it with the recipe's verbs and silent arguments`, async () => {
    const installer = Buffer.from(`MZ fake NSIS installer`);
    const server = await serve({ "tool-1.2-setup.exe": installer });
    try {
        const state = fresh();
        const file = join(state, `status.json`);
        const recipes = catalog(state, {
            tool: { installer: { url: server.url(`/redirect/tool-1.2-setup.exe`), sha256: sha256(installer), version: `1.2`, type: `exe`, silentArgs: [`/S`], tricks: [`corefonts`] } },
        });
        const got = await start(`winapp`, [`get`, `tool`, `--catalog`, recipes, `--status`, file, `--run-id`, `get-1`], { state, wine: true }).done;
        assert.equal(got.code, 0, got.err);
        // Kept by its hash, run under the name the URL gave it.
        assert.equal(readFileSync(join(state, `downloads`, `${sha256(installer)}.exe`), `utf8`), installer.toString());
        assert.match(wineLog(state), /^winetricks -q corefonts WINEPREFIX=\S+\/prefixes\/tool$/m);
        assert.match(wineLog(state), /^wine \S+\/tool-1\.2-setup\.exe \/S$/m);
        const status = statusOf(file);
        assert.equal(status.phase, `done`);
        assert.equal(status.name, `tool`);
        assert.equal(status.interactive, false);
        assert.equal(status.windowClass, `tool-1.2-setup.exe`);
        const app = JSON.parse(readFileSync(join(state, `prefixes`, `tool`, `winapp.json`), `utf8`));
        assert.equal(app.catalogId, `tool`);
        const [line] = results(state);
        assert.equal(line.op, `install`);
        assert.equal(line.catalogId, `tool`);
        assert.equal(line.runId, `get-1`);
        assert.equal(line.exitCode, 0);
        // The scratch copy is gone; the download stays for the next install of the same pin.
        assert.deepEqual(readdirSync(join(state, `tmp`)), []);

        // A second install of the same pin, under another name, checks the kept file and fetches nothing.
        const again = await start(`winapp`, [`get`, `tool`, `--name`, `tool-2`, `--catalog`, recipes], { state, wine: true }).done;
        assert.equal(again.code, 0, again.err);
        assert.equal(server.hits[`/files/tool-1.2-setup.exe`], 1);
        assert.equal(JSON.parse(readFileSync(join(state, `prefixes`, `tool-2`, `winapp.json`), `utf8`)).catalogId, `tool`);
    } finally {
        await server.close();
    }
});

test(`winapp get runs a recipe without silentArgs as needing a person, and one with an empty list as unattended`, async () => {
    const installer = Buffer.from(`MZ fake Squirrel setup`);
    const server = await serve({ "ChatSetup.exe": installer });
    try {
        const state = fresh();
        const recipes = catalog(state, {
            wizard: { installer: { url: server.url(`/files/ChatSetup.exe`), sha256: sha256(installer), version: `1`, type: `exe` } },
            squirrel: { installer: { url: server.url(`/files/ChatSetup.exe`), sha256: sha256(installer), version: `1`, type: `exe`, silentArgs: [] } },
        });
        for (const [id, interactive] of [[`wizard`, true], [`squirrel`, false]]) {
            const file = join(state, `${id}.json`);
            const got = await start(`winapp`, [`get`, id, `--catalog`, recipes, `--status`, file], { state, wine: true, env: { STUB_COPY: file } }).done;
            assert.equal(got.code, 0, got.err);
            assert.equal(statusOf(`${file}.seen`).interactive, interactive, id);
            // Wine's offer to download Gecko would hold an unattended installer forever; a person can answer it.
            assert.match(wineLog(state), new RegExp(`^installer WINEDLLOVERRIDES=${interactive ? `` : `mshtml=`}$`, `m`), id);
        }
        // Both ran the installer with no argument at all.
        assert.equal(wineLog(state).match(/^wine \S+\/ChatSetup\.exe$/gm)?.length, 2);
    } finally {
        await server.close();
    }
});

test(`winapp get deletes a download whose SHA-256 is not the pinned one, says both, and installs nothing`, async () => {
    const server = await serve({ "x.exe": Buffer.from(`tampered`) });
    try {
        const state = fresh();
        const file = join(state, `status.json`);
        const pinned = `0`.repeat(64);
        const recipes = catalog(state, { bad: { installer: { url: server.url(`/files/x.exe`), sha256: pinned, version: `1`, type: `exe`, silentArgs: [`/S`] } } });
        const got = await start(`winapp`, [`get`, `bad`, `--catalog`, recipes, `--status`, file], { state, wine: true }).done;
        assert.equal(got.code, 1);
        const status = statusOf(file);
        assert.equal(status.phase, `failed`);
        assert.ok(status.error?.includes(sha256(Buffer.from(`tampered`))), status.error);
        assert.ok(status.error?.includes(pinned), status.error);
        assert.deepEqual(readdirSync(join(state, `downloads`)), []);
        assert.equal(existsSync(join(state, `prefixes`, `bad`)), false);
        assert.deepEqual(results(state), [], `a bad download is not a compatibility result`);
    } finally {
        await server.close();
    }
});

test(`winapp get unpacks a zip and installs the program it names, portable`, async () => {
    const archive = zip({ "Tool/tool.exe": Buffer.from(`MZ tool`), "Tool/readme.txt": Buffer.from(`hi`) });
    const server = await serve({ "tool.zip": archive });
    try {
        const state = fresh();
        const recipes = catalog(state, { ziptool: { installer: { url: server.url(`/files/tool.zip`), sha256: sha256(archive), version: `1`, type: `zip`, exe: `Tool/tool.exe` } } });
        const got = await start(`winapp`, [`get`, `ziptool`, `--catalog`, recipes], { state, wine: true }).done;
        assert.equal(got.code, 0, got.err);
        assert.equal(readFileSync(join(state, `prefixes`, `ziptool`, `drive_c`, `apps`, `ziptool`, `Tool`, `tool.exe`), `utf8`), `MZ tool`);
        const app = JSON.parse(readFileSync(join(state, `prefixes`, `ziptool`, `winapp.json`), `utf8`));
        assert.match(app.exe, /\/drive_c\/apps\/ziptool\/Tool\/tool\.exe$/);
        assert.equal(app.entries[0]?.wmClass, `tool.exe`);
    } finally {
        await server.close();
    }
});

test(`winapp install takes a .zip as a portable app: unpacked, copied in, and the scratch folder removed`, async () => {
    const state = fresh();
    const archive = join(state, `tool.zip`);
    writeFileSync(archive, zip({ "Tool/tool.exe": Buffer.from(`MZ tool`) }));
    const got = await start(`winapp`, [`install`, `ziptool`, archive, `--exe`, `Tool/tool.exe`], { state, wine: true }).done;
    assert.equal(got.code, 0, got.err);
    assert.equal(readFileSync(join(state, `prefixes`, `ziptool`, `drive_c`, `apps`, `ziptool`, `Tool`, `tool.exe`), `utf8`), `MZ tool`);
    assert.equal(existsSync(join(state, `tmp`)) && readdirSync(join(state, `tmp`)).length > 0, false, `the unpacked copy is gone`);
});

test(`winapp get runs the installer a zip wraps, with the recipe's silent arguments, when it gives them`, async () => {
    const archive = zip({ "HxDSetup.exe": Buffer.from(`MZ setup`) });
    const server = await serve({ "setup.zip": archive });
    try {
        const state = fresh();
        const recipes = catalog(state, {
            wrapped: { installer: { url: server.url(`/files/setup.zip`), sha256: sha256(archive), version: `1`, type: `zip`, exe: `HxDSetup.exe`, silentArgs: [`/VERYSILENT`] } },
        });
        const got = await start(`winapp`, [`get`, `wrapped`, `--catalog`, recipes], { state, wine: true }).done;
        assert.equal(got.code, 0, got.err);
        assert.match(wineLog(state), /^wine \S+\/unpacked\/HxDSetup\.exe \/VERYSILENT$/m);
        // Its own folder, so a switch can name a file beside it.
        assert.match(wineLog(state), /^installer in \S+\/unpacked$/m);
        assert.equal(existsSync(join(state, `prefixes`, `wrapped`, `drive_c`, `apps`, `wrapped`)), false, `not copied in as a portable app`);
    } finally {
        await server.close();
    }
});

test(`winapp get copies a portable program in under the name the recipe gives it`, async () => {
    const exe = Buffer.from(`MZ portable`);
    const server = await serve({ "download": exe });
    try {
        const state = fresh();
        const recipes = catalog(state, { port: { installer: { url: server.url(`/files/download`), sha256: sha256(exe), version: `1`, type: `portable-exe`, exe: `Port.exe` } } });
        const got = await start(`winapp`, [`get`, `port`, `--catalog`, recipes], { state, wine: true }).done;
        assert.equal(got.code, 0, got.err);
        assert.equal(readFileSync(join(state, `prefixes`, `port`, `drive_c`, `apps`, `port`, `Port.exe`), `utf8`), `MZ portable`);
    } finally {
        await server.close();
    }
});

test(`winapp get --dry-run says what it would fetch and run, and touches nothing`, () => {
    const state = fresh();
    const sha = `a`.repeat(64);
    const recipes = catalog(state, { tool: { installer: { url: `https://example.com/tool-setup.exe`, sha256: sha, version: `1`, type: `exe`, silentArgs: [`/S`] } } });
    const { code, out, err } = run(`winapp`, [`get`, `tool`, `--catalog`, recipes, `--dry-run`], { state });
    assert.equal(code, 0, err);
    assert.match(out, new RegExp(`^would download https://example\\.com/tool-setup\\.exe \\(sha256 ${sha}\\) to \\S+/downloads/${sha}\\.exe$`, `m`));
    assert.match(out, /DISPLAY=testhost:7 sh -c 'wine "\$@"; status=\$\?; wineserver -w; exit \$status' winapp \S+\/tool-setup\.exe \/S$/m);
    assert.equal(existsSync(join(state, `downloads`)), false);
    assert.equal(existsSync(join(state, `prefixes`)), false);
});

test(`winapp get refuses what does not run in Wine, kernel anti-cheat, unknown ids and broken recipes, each in a sentence`, () => {
    const state = fresh();
    const installer = { url: `https://example.com/x.exe`, sha256: `b`.repeat(64), version: `1`, type: `exe` };
    const recipes = catalog(state, {
        game: { runs: `proton`, installer },
        cheat: { antiCheat: `kernel`, installer },
        nopin: { installer: { ...installer, sha256: undefined } },
    }, false);
    writeFileSync(join(recipes, `half.json`), `{ "id": "half", `);
    const file = join(state, `status.json`);
    const proton = run(`winapp`, [`get`, `game`, `--catalog`, recipes, `--status`, file], { state });
    assert.equal(proton.code, 2);
    assert.match(proton.err, /"game" does not run in Wine, and winapp installs only what does \(use games run\)/);
    assert.match(statusOf(file).error ?? ``, /does not run in Wine/);
    const cheat = run(`winapp`, [`get`, `cheat`, `--catalog`, recipes], { state });
    assert.equal(cheat.code, 69);
    assert.match(cheat.err, /kernel-level anti-cheat/);
    assert.match(run(`winapp`, [`get`, `ghost`, `--catalog`, recipes], { state }).err, /the catalog has no app "ghost"/);
    const nopin = run(`winapp`, [`get`, `nopin`, `--catalog`, recipes], { state });
    assert.equal(nopin.code, 1);
    assert.match(nopin.err, /"nopin" has no usable installer\.sha256/);
    assert.match(run(`winapp`, [`get`, `half`, `--catalog`, recipes], { state }).err, /half\.json is not valid JSON/);
    // An id names a file of that folder and none above it.
    assert.match(run(`winapp`, [`get`, `../status`, `--catalog`, recipes], { state }).err, /the catalog has no app "\.\.\/status"/);
    // $WINDOWS_APPS_CATALOG stands in for --catalog.
    assert.match(run(`winapp`, [`get`, `game`], { state, env: { WINDOWS_APPS_CATALOG: recipes } }).err, /does not run in Wine/);
    assert.match(run(`winapp`, [`get`, `x`], { state }).err, /the catalog \S+ cannot be read: no such folder/);
});

/* games: what the backend reads */

test(`games doctor --json answers the contract's shape, and Steam runs while its run file's process lives`, () => {
    const state = fresh();
    const idle = run(`games`, [`doctor`, `--json`], { state });
    assert.equal(idle.code, 0, idle.err);
    const before = schemas.GamesDoctorSchema.parse(JSON.parse(idle.out));
    assert.equal(before.umu, null);
    assert.deepEqual(before.gpuRun, { available: false, detail: `gpu-run is not in this sandbox` });
    assert.deepEqual(before.steam, { installed: false, running: false, dir: join(state, `steam`) });
    mkdirSync(join(state, `run`), { recursive: true });
    writeFileSync(join(state, `run`, `steam.json`), JSON.stringify({ pid: process.pid, since: `x`, where: `desktop`, runId: `s` }));
    const after = schemas.GamesDoctorSchema.parse(JSON.parse(run(`games`, [`doctor`, `--json`], { state, gpuRun: true, screen: true }).out));
    assert.equal(after.steam.running, true);
    assert.equal(after.gpuRun.available, true);
    assert.deepEqual(after.screen, { available: true, gpu: true });
});

test(`games library --json reads every Steam library's manifests and leaves out Steam's own tools`, () => {
    const state = fresh();
    const steamDir = join(state, `steam`, `home`, `.local`, `share`, `Steam`);
    const second = join(state, `SteamLibrary`);
    mkdirSync(join(steamDir, `steamapps`), { recursive: true });
    mkdirSync(join(second, `steamapps`), { recursive: true });
    writeFileSync(
        join(steamDir, `steamapps`, `libraryfolders.vdf`),
        `"libraryfolders"\n{\n\t"0"\n\t{\n\t\t"path"\t\t"${steamDir}"\n\t}\n\t"1"\n\t{\n\t\t"path"\t\t"${second}"\n\t\t"apps"\n\t\t{\n\t\t}\n\t}\n}\n`,
    );
    const manifest = (dir, appId, name, flags, extra = ``) =>
        writeFileSync(join(dir, `steamapps`, `appmanifest_${appId}.acf`), `"AppState"\n{\n\t"appid"\t\t"${appId}"\n\t"name"\t\t"${name}"\n\t"StateFlags"\t\t"${flags}"\n\t"installdir"\t\t"${name}"\n${extra}}\n`);
    manifest(steamDir, 570, `Dota 2`, 4, `\t"SizeOnDisk"\t\t"1000"\n\t"LastPlayed"\t\t"1733200000"\n`);
    manifest(second, 620, `Portal 2`, 1026, `\t"SizeOnDisk"\t\t"2000"\n\t"LastPlayed"\t\t"0"\n`);
    // An update waits for its next start, and one is being downloaded over a game that is all here.
    manifest(second, 630, `Half-Life`, 6);
    manifest(second, 640, `Rust`, 1048582);
    manifest(steamDir, 1493710, `Proton Experimental`, 4);
    manifest(steamDir, 228980, `Steamworks Common Redistributables`, 4);

    const { code, out, err } = run(`games`, [`library`, `--json`], { state });
    assert.equal(code, 0, err);
    const library = schemas.GamesLibrarySchema.parse(JSON.parse(out));
    assert.equal(library.steamDir, steamDir);
    assert.equal(library.installed, false);
    assert.deepEqual(library.games, [
        { appId: 570, name: `Dota 2`, installDir: join(steamDir, `steamapps`, `common`, `Dota 2`), sizeBytes: 1000, state: `installed`, lastPlayed: `2024-12-03T04:26:40.000Z` },
        { appId: 620, name: `Portal 2`, installDir: join(second, `steamapps`, `common`, `Portal 2`), sizeBytes: 2000, state: `updating` },
        { appId: 630, name: `Half-Life`, installDir: join(second, `steamapps`, `common`, `Half-Life`), sizeBytes: 0, state: `installed` },
        { appId: 640, name: `Rust`, installDir: join(second, `steamapps`, `common`, `Rust`), sizeBytes: 0, state: `updating` },
    ]);
    assert.match(run(`games`, [`library`], { state }).out, /^570\s+Dota 2 {2}· {2}installed/m);
    // No Steam at all is an empty library, not an error.
    assert.deepEqual(schemas.GamesLibrarySchema.parse(JSON.parse(run(`games`, [`library`, `--json`]).out)).games, []);
});

test(`games play starts Steam with the game where a GPU draws, or hands it to the Steam already running`, () => {
    const state = fresh();
    const cold = run(`games`, [`play`, `570`, `--dry-run`], { state, gpuRun: true });
    assert.equal(cold.code, 0, cold.err);
    assert.match(cold.out, new RegExp(`DISPLAY=testhost:7 gpu-run -- sh \\S+/player env .*HOME=${state}/steam/home .*${state}/steam/launcher/steam-launcher/steam -applaunch 570$`, `m`));
    assert.doesNotMatch(cold.out, /cef-disable-gpu/);

    mkdirSync(join(state, `run`), { recursive: true });
    writeFileSync(join(state, `run`, `steam.json`), JSON.stringify({ pid: process.pid, since: `x`, where: `desktop`, runId: `s` }));
    const warm = run(`games`, [`play`, `570`, `--dry-run`], { state, gpuRun: true });
    assert.equal(warm.code, 0, warm.err);
    assert.match(warm.out, new RegExp(`^sh \\S+/player env .*HOME=${state}/steam/home .*${state}/steam/launcher/steam-launcher/steam steam://rungameid/570$`, `m`));

    // A game needs a GPU even when Steam's window is open on the CPU.
    const none = run(`games`, [`play`, `570`, `--dry-run`], { state });
    assert.equal(none.code, 69);
    assert.match(none.err, /no GPU for games here/);
    assert.equal(run(`games`, [`play`, `dota`, `--dry-run`], { state, gpuRun: true }).code, 2);
    assert.equal(existsSync(join(state, `results.jsonl`)), false);
});

test(`games steam opens Steam's own window on the CPU-drawn desktop where there is no GPU, and says games will not run`, () => {
    const cpu = run(`games`, [`steam`, `--dry-run`]);
    assert.equal(cpu.code, 0, cpu.err);
    assert.match(cpu.out, /DISPLAY=testhost:7 sh \S+\/player env .*HOME=\S+\/steam\/home .*\S+\/steam-launcher\/steam -cef-disable-gpu -cef-disable-gpu-compositing$/m);
    assert.doesNotMatch(cpu.out, /gpu-run/);
    assert.match(cpu.err, /games it starts need a GPU/);
    // With gpu-run's GPU, Steam draws there and CEF keeps its GPU.
    const gpu = run(`games`, [`steam`, `--dry-run`], { gpuRun: true });
    assert.match(gpu.out, /DISPLAY=testhost:7 gpu-run -- sh \S+\/player env .*\/steam-launcher\/steam$/m);
    // games run stays refused without a GPU.
    assert.equal(run(`games`, [`run`, program(), `--dry-run`]).code, 69);
});

test(`games steam --install-only fetches and checks the bootstrap, keeps a status file, and starts nothing`, async () => {
    const work = mkdtempSync(join(root, `steam-src-`));
    mkdirSync(join(work, `steam-launcher`));
    writeFileSync(join(work, `steam-launcher`, `bin_steam.sh`), `#!/bin/sh\necho steam "$@"\n`, { mode: 0o755 });
    symlinkSync(`bin_steam.sh`, join(work, `steam-launcher`, `steam`));
    writeFileSync(join(work, `steam-launcher`, `steamdeps`), `#!/bin/sh\n`, { mode: 0o755 });
    assert.equal(spawnSync(`tar`, [`-czf`, join(work, `steam.tar.gz`), `-C`, work, `steam-launcher`]).status, 0);
    const archive = readFileSync(join(work, `steam.tar.gz`));
    const server = await serve({ "steam.tar.gz": archive });
    try {
        const dry = run(`games`, [`steam`, `--install-only`, `--dry-run`]);
        assert.equal(dry.code, 0, dry.err);
        assert.match(dry.out, /^would download https:\/\/repo\.steampowered\.com\/\S+ \(sha256 [0-9a-f]{64}\)/m);
        assert.doesNotMatch(dry.out, /HOME=/);

        const state = fresh();
        const file = join(state, `steam-status.json`);
        const env = { WINDOWS_APPS_STEAM_BOOTSTRAP: `${server.url(`/files/steam.tar.gz`)} ${sha256(archive)}` };
        const got = await start(`games`, [`steam`, `--install-only`, `--status`, file], { state, env }).done;
        assert.equal(got.code, 0, got.err);
        assert.ok(existsSync(join(state, `steam`, `launcher`, `steam-launcher`, `steam`)));
        assert.equal(existsSync(join(state, `steam`, `launcher`, `steam.tar.gz`)), false);
        const status = statusOf(file);
        assert.equal(status.phase, `done`);
        assert.equal(status.name, `steam`);
        assert.equal(schemas.GamesDoctorSchema.parse(JSON.parse(run(`games`, [`doctor`, `--json`], { state }).out)).steam.installed, true);

        const bad = fresh();
        const badFile = join(bad, `status.json`);
        const refused = await start(`games`, [`steam`, `--install-only`, `--status`, badFile], { state: bad, env: { WINDOWS_APPS_STEAM_BOOTSTRAP: `${server.url(`/files/steam.tar.gz`)} ${`0`.repeat(64)}` } }).done;
        assert.equal(refused.code, 1);
        assert.match(statusOf(badFile).error ?? ``, /not the pinned 0{64}: it was deleted/);
        assert.equal(existsSync(join(bad, `steam`, `launcher`, `steam-launcher`)), false);
    } finally {
        await server.close();
    }
});

/* winvm: what the backend reads */

test(`winvm doctor --json answers the contract's shape: every check with its fix, readiness, and the VMs`, () => {
    const state = fresh();
    const vm = (name, extra = {}) => {
        mkdirSync(join(state, `vms`, name), { recursive: true });
        writeFileSync(join(state, `vms`, name, `vm.json`), JSON.stringify({ name, container: `intentic-winvm-${name}`, gpu: true, rdpPort: 3390, webPort: 8007, ...extra }));
    };
    vm(`windows`);
    // A create that is still working lists its VM as creating, before vm.json exists.
    mkdirSync(join(state, `vms`, `fresh`), { recursive: true });
    writeFileSync(join(state, `vms`, `fresh`, `creating.json`), JSON.stringify({ pid: process.pid, gpu: false }));
    const { code, out, err } = run(`winvm`, [`doctor`, `--json`], { state });
    assert.equal(code, 0, err);
    const doctor = schemas.WinvmDoctorSchema.parse(JSON.parse(out));
    const docker = doctor.checks.find((check) => check.id === `docker`);
    assert.equal(docker?.ok, false);
    assert.match(docker?.fix ?? ``, /capabilities request docker/);
    assert.equal(doctor.checks.find((check) => check.id === `kvm`)?.ok, false);
    assert.deepEqual(doctor.ready, { gpu: false, noGpu: false });
    assert.deepEqual(doctor.vms, [
        { name: `fresh`, state: `creating`, gpu: false },
        { name: `windows`, state: `stopped`, gpu: true },
    ]);
    // A check that passes carries no fix.
    for (const check of doctor.checks.filter((one) => one.ok)) {
        assert.equal(check.fix, undefined, check.id);
    }
});

test(`winvm create --status ends failed with the reason when the sandbox cannot run a VM`, () => {
    const state = fresh();
    const file = join(state, `vm-status.json`);
    const { code } = run(`winvm`, [`create`, `--status`, file], { state });
    assert.equal(code, 69);
    const status = statusOf(file);
    assert.equal(status.phase, `failed`);
    assert.equal(status.name, `windows`);
    assert.match(status.error ?? ``, /capabilities request docker/);
    // A dry run keeps no status.
    assert.equal(run(`winvm`, [`create`, `--status`, join(state, `dry.json`), `--dry-run`], { state }).code, 0);
    assert.equal(existsSync(join(state, `dry.json`)), false);
});

test(`winvm create --status follows the VM until Windows answers RDP`, async () => {
    // Windows' RDP: an answer to the connection request (Docker's port proxy would only accept the connection).
    const rdp = createServer((socket) => socket.once(`data`, () => socket.end(Buffer.from([0x03, 0x00, 0x00, 0x0b, 0x06, 0xd0, 0x00, 0x00, 0x12, 0x34, 0x00]))));
    await new Promise((resolve) => rdp.listen(0, `127.0.0.1`, resolve));
    try {
        const state = fresh();
        const kvm = join(state, `kvm`);
        writeFileSync(kvm, ``);
        mkdirSync(join(state, `vms`, `windows`), { recursive: true });
        const port = /** @type {import("node:net").AddressInfo} */ (rdp.address()).port;
        writeFileSync(
            join(state, `vms`, `windows`, `vm.json`),
            JSON.stringify({ name: `windows`, container: `intentic-winvm-windows`, image: `x`, gpu: false, version: `11`, ram: `8G`, cpus: `4`, disk: `128G`, rdpPort: port, webPort: 8007, username: `intentic`, password: `p`, created: `x` }),
        );
        const file = join(state, `vm-status.json`);
        const made = await start(`winvm`, [`create`, `--status`, file], { state, docker: true, env: { WINDOWS_APPS_KVM: kvm } }).done;
        assert.equal(made.code, 0, made.err);
        assert.match(made.out, /Windows answers on RDP/);
        const status = statusOf(file);
        assert.equal(status.phase, `done`);
        assert.equal(status.exitCode, 0);
        assert.match(readFileSync(join(state, `docker.log`), `utf8`), /^docker start intentic-winvm-windows$/m);
        assert.equal(existsSync(join(state, `vms`, `windows`, `creating.json`)), false);
    } finally {
        await new Promise((resolve) => rdp.close(resolve));
    }
});

test(`games steam switches a laptop's NVIDIA card on before Steam starts, and only where it was lent`, () => {
    const order = (lent) => {
        const state = fresh();
        const bin = join(state, `steam-bin`);
        for (const name of [`steam`, `nvidia-smi`]) {
            stub(bin, name, `echo ${name} >> "$WINDOWS_APPS_HOME/order.log"`);
        }
        const { code, err } = run(`games`, [`steam`], { state, env: { ...twoChips(lent).env, PATH: `${bin}:${join(root, `host-bin`)}:${join(root, `sys-bin`)}` } });
        assert.equal(code, 0, err);
        return readFileSync(join(state, `order.log`), `utf8`).trim().split(`\n`);
    };
    assert.deepEqual(order(true), [`nvidia-smi`, `steam`]);
    assert.deepEqual(order(false), [`steam`]);
});

test(`games steam stopped takes Steam with it from behind a shell that waits for it`, async () => {
    const state = fresh();
    const bin = join(state, `steam-bin`);
    const steam = `trap 'echo told >> "$WINDOWS_APPS_HOME/told.log"; exit 0' TERM; echo up >> "$WINDOWS_APPS_HOME/up.log"; while :; do sleep 0.1; done`;
    // As on-screen --x11 does: it has a trap of its own, and the program in front of it.
    stub(bin, `steam`, `trap 'exit 143' TERM\nsh -c '${steam.replaceAll(`'`, `'\\''`)}'\nexit 0`);
    const running = start(`games`, [`steam`], { state, env: { PATH: `${bin}:${join(root, `host-bin`)}:${join(root, `sys-bin`)}` } });
    await until(() => existsSync(join(state, `up.log`)), `Steam to start`);
    process.kill(running.pid, `SIGTERM`);
    assert.equal((await running.done).code, 143);
    await until(() => existsSync(join(state, `told.log`)), `Steam to be told`);
});

test(`games steam records a Steam that was stopped as stopped, and one that failed with its exit code`, () => {
    const exitCodeAfter = (script) => {
        const state = fresh();
        const bin = join(state, `steam-bin`);
        stub(bin, `steam`, script);
        run(`games`, [`steam`], { state, env: { PATH: `${bin}:${join(root, `host-bin`)}:${join(root, `sys-bin`)}` } });
        return results(state)[0]?.exitCode;
    };
    // 143 is a shell in between saying that Steam was ended by SIGTERM.
    assert.equal(exitCodeAfter(`exit 143`), null);
    assert.equal(exitCodeAfter(`exit 1`), 1);
});

test(`games steam keeps run/steam.json while Steam runs, so doctor says it runs, and removes it when stopped`, async () => {
    const state = fresh();
    // A Steam baked into the image (steam on PATH) that runs until it is told to stop.
    const bin = join(state, `steam-bin`);
    stub(bin, `steam`, `echo "steam $*" >> "$WINDOWS_APPS_HOME/steam.log"\ntrap 'exit 0' TERM\nwhile :; do sleep 0.1; done`);
    const place = { state, env: { PATH: `${bin}:${join(root, `host-bin`)}:${join(root, `sys-bin`)}` } };
    const running = start(`games`, [`steam`, `--run-id`, `steam-1`], place);
    await until(() => existsSync(join(state, `run`, `steam.json`)), `run/steam.json`);
    const file = JSON.parse(readFileSync(join(state, `run`, `steam.json`), `utf8`));
    assert.equal(file.runId, `steam-1`);
    assert.equal(file.where, `desktop`);
    assert.equal(file.pid, running.pid);
    assert.equal(schemas.GamesDoctorSchema.parse(JSON.parse(run(`games`, [`doctor`, `--json`], place).out)).steam.running, true);
    await until(() => existsSync(join(state, `steam.log`)), `Steam to start`);
    // No GPU here: Steam's CEF is told to draw on the CPU.
    assert.match(readFileSync(join(state, `steam.log`), `utf8`), /^steam -cef-disable-gpu -cef-disable-gpu-compositing$/m);
    process.kill(running.pid, `SIGTERM`);
    const ended = await running.done;
    assert.equal(ended.code, 143, ended.err);
    assert.equal(existsSync(join(state, `run`, `steam.json`)), false);
    // Stopped from outside: no end of its own to record.
    assert.equal(existsSync(join(state, `results.jsonl`)), false);
    assert.equal(schemas.GamesDoctorSchema.parse(JSON.parse(run(`games`, [`doctor`, `--json`], place).out)).steam.running, false);
});
