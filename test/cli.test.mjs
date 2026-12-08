import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

/* The three CLIs, run for real against a made-up sandbox: a screen socket that is a real Unix socket, a render node and
   Vulkan drivers in temporary directories, and stub on-screen, xwayland-satellite and gpu-run. Wine, umu-launcher and
   Docker are never run: what the CLIs would hand them is checked through --dry-run, which prints the exact command. */

const BIN = (name) => fileURLToPath(new URL(`../bin/${name}`, import.meta.url));

let root;
let server;

const stub = (dir, name, body = `exit 0`) => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, name), `#!/bin/sh\n${body}\n`);
    chmodSync(join(dir, name), 0o755);
};

before(async () => {
    root = mkdtempSync(join(tmpdir(), `windows-apps-test-`));
    stub(join(root, `screen-bin`), `on-screen`);
    stub(join(root, `x11-bin`), `xwayland-satellite`);
    stub(join(root, `x11-bin`), `Xwayland`);
    stub(join(root, `gpu-bin`), `gpu-run`, `[ "$1" = --status ] && echo "GPU: AMD Radeon (test)"; exit 0`);
    // Ahead of /usr/bin in every run: a host whose own Docker engine answers must not make winvm think it has one.
    stub(join(root, `host-bin`), `docker`, `exit 1`);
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
 * Runs one CLI in the made-up sandbox. PATH holds only the stubs asked for, so the host's own wine, docker or gpu-run
 * never answer.
 * @param {string} cli @param {string[]} args
 * @param {{ state?: string, screen?: boolean, x11?: boolean, gpuRun?: boolean, vulkan?: "hardware" | "cpu" | "none", env?: Record<string, string> }} [place]
 */
const run = (cli, args, place = {}) => {
    const state = place.state ?? fresh();
    const path = [
        ...(place.screen === true ? [join(root, `screen-bin`)] : []),
        ...(place.x11 === true ? [join(root, `x11-bin`)] : []),
        ...(place.gpuRun === true ? [join(root, `gpu-bin`)] : []),
        join(root, `host-bin`),
        `/usr/bin`,
        `/bin`,
    ].join(`:`);
    const vulkan = { hardware: join(root, `icd-hardware`), cpu: join(root, `icd-cpu`), none: join(root, `nowhere`) }[place.vulkan ?? `hardware`];
    const env = {
        HOME: join(state, `home`),
        PATH: path,
        WORKSPACE_ROOT: state,
        WINDOWS_APPS_HOME: state,
        WINDOWS_APPS_SCREEN_SOCKET: place.screen === true ? join(root, `wayland-0`) : join(root, `no-screen`),
        WINDOWS_APPS_DRI_DIR: join(root, `dri`),
        INTENTIC_VULKAN_ICD_DIRS: vulkan,
        INTENTIC_GPU_STATE: join(root, `no-gpu-state`),
        WINDOWS_APPS_NTSYNC: join(root, `no-ntsync`),
        // A display whose socket cannot be checked is taken as given, so the desktop path never depends on this host.
        DISPLAY: `testhost:7`,
        ...place.env,
    };
    const result = spawnSync(process.execPath, [BIN(cli), ...args], { env, encoding: `utf8`, timeout: 30_000 });
    return { code: result.status, out: result.stdout ?? ``, err: result.stderr ?? ``, state };
};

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
    assert.match(missing.out, /^ntsync\s+missing: Wine waits on Windows events and locks through wineserver, slower \(on Intentic OS, the owner's "Game controllers" switch/m);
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
    assert.match(out, /GAMEID=umu-1091500 WINEPREFIX=\S+\/games\/prefixes\/umu-1091500 UMU_FOLDERS_PATH=\S+\/games\/umu XDG_CACHE_HOME=\S+\/games\/cache on-screen --x11 umu-run \S+game\.exe$/m);
    assert.match(err, /anti-cheat/);
});

test(`games on the screen without xwayland-satellite asks Proton for Wayland`, () => {
    const { code, out } = run(`games`, [`run`, program(), `--dry-run`], { screen: true });
    assert.equal(code, 0);
    assert.match(out, /PROTON_ENABLE_WAYLAND=1 on-screen umu-run /);
});

test(`games will not draw on the CPU on the screen: no hardware Vulkan driver is a refusal`, () => {
    const { code, err } = run(`games`, [`run`, program(), `--dry-run`], { screen: true, x11: true, vulkan: `cpu` });
    assert.equal(code, 69);
    assert.match(err, /would draw on the CPU: no hardware Vulkan driver/);
});

test(`games without a screen but with gpu-run's GPU runs on the sandbox desktop through gpu-run`, () => {
    const { code, out } = run(`games`, [`run`, program(), `--prefix`, `mygame`, `--dry-run`], { gpuRun: true });
    assert.equal(code, 0);
    assert.match(out, /WINEPREFIX=\S+\/games\/prefixes\/mygame .*DISPLAY=testhost:7 gpu-run -- umu-run /);
});

test(`games rejects a game id umu would not know`, () => {
    const { code, err } = run(`games`, [`run`, program(), `--game-id`, `1091500`, `--dry-run`], { screen: true, x11: true });
    assert.equal(code, 2);
    assert.match(err, /umu-1091500/);
});

test(`games steam on a screen without xwayland-satellite refuses before downloading anything`, () => {
    const { code, out, err } = run(`games`, [`steam`, `--dry-run`], { screen: true });
    assert.equal(code, 69);
    assert.match(err, /X11 only/);
    assert.doesNotMatch(out, /would download/);
});

test(`games steam fetches Valve's pinned bootstrap into the workspace and keeps Steam's home there`, () => {
    const { code, out, state } = run(`games`, [`steam`, `--dry-run`], { screen: true, x11: true });
    assert.equal(code, 0);
    assert.match(out, /would download https:\/\/repo\.steampowered\.com\/steam\/archive\/stable\/steam_[\d.]+\.tar\.gz \(sha256 [0-9a-f]{64}\)/);
    assert.match(out, new RegExp(`HOME=${state}/steam/home .*on-screen --x11 ${state}/steam/launcher/steam-launcher/steam$`, `m`));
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
