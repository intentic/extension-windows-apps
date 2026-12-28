# windows-apps

An intentic extension that runs Windows programs in a sandbox. Apps run in Wine, games in Proton through umu-launcher, and what neither can run goes to a Windows VM with Direct3D 11 on the host GPU. It adds the `winapp`, `games` and `winvm` CLIs, a skill that tells the agent which tier to try first, and a source for Intentic's own Apps view, where a person installs and opens these programs without an agent.

```mermaid
flowchart LR
    agent["Agent<br/>windows-apps skill"] --> winapp(["winapp"])
    agent --> games(["games"])
    agent --> winvm(["winvm"])
    winapp --> wine["Wine 12<br/>prefix per app"]
    games --> umu["umu-launcher<br/>Proton, Steam"]
    winvm --> dockur["dockur/windows<br/>QEMU vmvga vGPU 11"]
    wine --> desk["Sandbox desktop<br/>CPU, WineD3D"]
    wine --> screen["Owner's screen<br/>GPU, DXVK, VKD3D"]
    umu --> screen
    umu -->|"gpu-run"| desk
    dockur -->|"FreeRDP 3"| desk
    dockur -->|"FreeRDP 3"| screen
```

- Contributions: `bin` (the three CLIs), `agent` (the plugin and its `windows-apps` skill), an `environment` fragment, an app source labelled "Windows apps" (`appSources`, taking .exe, .msi and .zip files) answered by the backend (`server`), the `shareResults` setting, and the `windows-apps-fix` model role. There is no `entry`: the extension draws no view of its own. The fragment holds only `RUN` and `ENV` lines, and `test/manifest.test.mjs` enforces that.
- The fragment installs WineHQ's `12.0~rc2~trixie-1` with both its 64-bit and 32-bit halves, Wine Mono `11.3.0` (Wine's own .NET) in the version that Wine asks for, i386 Mesa matched to the amd64 Mesa already in the image, winetricks `20260125`, umu-launcher `1.4.4` and FreeRDP 3. Each download is pinned to an exact version and checked against its SHA-256. It adds about 2.5 GB on disk (the bubblewrap build and `player`'s tools a few MB more): Wine 1.8 GB and Wine Mono 0.23 GB (the unpacked packages, measured 2026-12-16), the libraries 0.46 GB and winetricks and umu 0.05 GB (measured on a trixie base on 2026-12-07). The CLIs report what is missing until the owner approves it and rebuilds.
- We use WineHQ rather than Debian's wine because Debian trixie ships wine 10.0 and drops old revisions from its archive, so an exact pin would stop installing at the next point release. WineHQ's pool keeps every build of every branch.
- We pin the development branch until 12.0 stable ships (due January 2027). In 11.0 stable, Wine's TLS (schannel) reports a partly received record as missing the whole record. A program that trusts that count, such as Rust's native-tls and so Discord's updater, then waits for bytes the server never sends, one record short of the end of every download. Upstream fixed it in 11.6 (`35b1e7eb9a7e`) and did not backport it to 11.0.
- The fragment also makes the user `player` and a bubblewrap of our own, because games cannot start as the sandbox is. Steam and umu-launcher both refuse to run as root, and everything in a sandbox is root. Valve's game container then calls `pivot_root`, which Docker's seccomp profile refuses. Our bubblewrap ([environment/Dockerfile](environment/Dockerfile)) is 0.12.0 with one change: when `pivot_root` is refused, it moves the new root over `/` with `MS_MOVE` and `chroot`, as `runc` does under `--no-pivot`.
- [lib/player.sh](lib/player.sh) starts a game as `player`, without capabilities and with `no_new_privs`. In a mount namespace of its own it lends the game what root alone could open: a whole `/proc`, the sound socket, the X display, the render nodes, and the game's own folder, id-mapped so its files stay root's outside. The sandbox's seccomp profile and capabilities stay as they were.
- Steam is not part of the image. `games steam` downloads Valve's bootstrap (pinned and checked) into `.intentic/local/windows-apps/steam` on first use. Steam's own window may draw on the CPU on the sandbox desktop; the games it starts may not.
- Everything the tools create lives under `.intentic/local/windows-apps/` (prefixes, Proton builds, Steam, VM disks and launcher entries), so it survives the container being recreated. The image's `XDG_DATA_DIRS` includes `share/` there, which lets Intentic OS's launcher list each installed app.
- The CLIs are Node with no dependencies, so they work as soon as the extension is installed and report clearly what the image still lacks.
- Published as [`intentic/extension-windows-apps`](https://github.com/intentic/extension-windows-apps), a copy of this folder at a commit, and listed in the official registry from there. A change here reaches sandboxes once it is copied there, pushed, and the registry's pin moves.

## The three tiers

1. **`winapp`: Wine, one prefix per app.** `install` runs an installer (or copies a portable app: a folder, or a .zip it unpacks first) into `prefixes/<name>`, then writes a freedesktop entry for each Start-menu shortcut. `run` shows the app on the owner's screen when this sandbox may draw there (X11 through `on-screen --x11`, or Wine's own Wayland driver on an image without xwayland-satellite, which published images carry), and on the sandbox's own desktop otherwise, where the agent drives it by screenshot. DXVK and VKD3D-Proton go into a prefix only when it was installed with the GPU path available. Runs of that prefix on the CPU-drawn desktop switch back to WineD3D. A new prefix gets Wine Mono from the image's shared copy when its version is the one this Wine asks for, so .NET Framework apps and installers that check for .NET 4.x run without `dotnet48`. Without that copy, Wine would open a download dialog that blocks an unattended install, so the prefix goes without. Every prefix also gets a registry key every Windows has (`TrayNotify`), because Squirrel installers such as Discord's crash reading it at the end and report "Installation has failed". Shortcuts with the same name and the same program become one launcher entry.
2. **`games`: Proton outside Steam.** `games run` starts a game through umu-launcher with the game's protonfixes (`--game-id umu-<appid>`), `games steam` runs Steam itself, `games library` lists what Steam installed (read from its own manifests) and `games play <appid>` starts one of those. Games and Steam run as `player`. They always draw on a GPU: on the owner's screen, or on the desktop through `gpu-run`. On a laptop with two, `games` asks for the NVIDIA one (PRIME offload) and says so when it was not lent to the sandbox. A sandbox with neither is refused rather than given an unplayable frame rate. Steam's own window is the exception: it opens on the CPU-drawn desktop, so the owner can sign in and download.
3. **`winvm`: a real Windows.** It runs `dockurr/windows` with QEMU's `vmvga` device patched for vGPU 11, which turns guest Direct3D 11 into DXVK and Vulkan on the host's render node. The VM is shown over RDP with FreeRDP 3. Windows comes from Microsoft's download or the user's own ISO, and the user activates it. The VMware Tools installer that carries the WHQL SVGA 3D driver comes from the user, and `winvm guest-tools` installs it inside the VM.

## The Apps view

The Apps view belongs to Intentic, not to this extension. It lists native programs from every source in one catalog, and this extension is the source of Windows builds: `appSources` names it, and the backend answers the view's questions through `api.apps.serve`. The daemon asks again every 1.5 seconds while a job is unfinished and the view is open, so the backend has nothing to push.

```mermaid
flowchart LR
    view["Apps view<br/>in the editor"] -->|"POST /apps/intentic.windows-apps"| backend["Backend<br/>src/server"]
    backend -->|"--json, --status"| clis(["winapp · games · winvm"])
    backend --> recipes["app-recipes/<br/>+ verdict for this sandbox"]
    backend -->|"api.problems"| agent["Agent<br/>Fix"]
    backend -.->|"opt-in, signed"| compat["api.intentic.dev<br/>/compat"]
```

- **Where.** It answers for the sandbox only. Windows programs on the owner's own Windows computers are installed natively by another source, so this extension no longer installs anything there.
- **Listings and fits.** Every app recipe is a listing (name, summary, shelf, its mark and its winget id). Its fit says how it runs ("Windows build, in Wine", "in Proton", "in the Windows VM"), the verdict from [src/verdict.ts](src/verdict.ts), a note in one sentence, what a run on this kind of sandbox showed, and the download size. A blocked fit names what would lift the block: the Windows layer for the image, or a GPU, KVM or Docker. The view takes the owner to where that is switched on; the backend does not raise the request itself.
- **Installed.** Every Wine prefix, Steam with each game it installed, and each Windows VM that exists. A row carries whether it is running and the problem from its last install or run.
- **Jobs.** Installs and VM builds are detached CLI jobs whose `--status` files map onto the view's phases: download, setup (preparing Wine), install, and waiting while an interactive installer needs a click, with the installer's desktop window to answer in. A game Steam downloads is a job too, whoever asked for it. A finished job stays for five minutes, a failed one for a week, until dismissed. While a job runs, or a game does, a work hold keeps the sandbox awake and an update or a restart waiting ([src/server/playing.ts](src/server/playing.ts) reads the games off the process table, since Steam starts them itself).
- **Presses.** Install takes a catalog id (`winapp get`), and Install from file takes an .exe, .msi or .zip already in the workspace. Open starts the app and answers its sandbox desktop window, matched by window class, then by title, then by the one new window, so the editor can show it in a Browsers tab. Remove deletes the prefix, Cancel ends a job (or dismisses a finished one), and Fix puts an agent on it through the sandbox's desk (`api.problems`), as whoever pressed and on the `windows-apps-fix` job, which the owner can point at any model. One app has one agent at a time: a press while it works opens it, and one after it ended carries on with it.

Steam and the VM are mapped as follows:

- **Steam** is Valve's Linux client in a sandbox, so its recipe names a Linux build and no way to run the Windows one. Installing it runs `games steam --install-only`. A Steam game in the catalog installs through Steam's own Install dialog, which the backend opens with `steam://install/<appid>`. It then shows that as a waiting job until Steam's library reports the game, and keeps it in memory only, so a backend restart forgets it. Games open with `games play`. Steam and its games cannot be removed here: Steam itself does that.
- **The Windows VM** is one extra listing, `windows-vm`, with no recipe. Its fit comes from `winvm doctor`: Direct3D 11 when the GPU path is ready, 2D only (`--no-gpu`) when only KVM and Docker are, and otherwise blocked on the first thing missing. Install runs `winvm create`. Open starts a stopped VM, then shows it with `winvm display`. Remove deletes the container and keeps the disk.

The Apps view's shapes are the published contract's (`@intentic/sandbox-contract/schemas/native-apps`), and the tests parse every answer with its schemas. `engines.intentic` asks for `^2.92.0`, the first with `api.problems`.

The verdict takes the recipe's latest run on the host class this sandbox is (CPU desktop, GPU desktop, owner's screen), then lowers it by what the sandbox lacks, checked in this order: kernel anti-cheat, KVM for the VM tier, the Windows layer, a GPU, Direct3D 12, then disk space (three times the download).

## The catalog

[app-recipes/](app-recipes/README.md) holds one JSON file for each app, game and store, in the recipe format Intentic's own apps are in (`@intentic/sandbox-contract/schemas/app-recipe`). A recipe says what runs the app, pins its installer by address, version and SHA-256, and records each run by hand. Its README has the rules, the nightly refresh and the licences of what is imported.

An installer that needs no clicks is written with an empty `silentArgs`: Squirrel's `Setup.exe` (Discord) installs behind a splash and starts the app. Its `--silent` skips that first start, after which Discord fails to update itself.

## Compatibility reports

Off by default. With the `shareResults` setting on, the backend reads `results.jsonl` every ten minutes and keeps only lines that name a recipe's id, never a custom app's name, a path or anything typed. It signs the batch as this sandbox and posts it to `https://api.intentic.dev/compat/reports`. An untested app's fit note says what everyone who shares saw, from `GET /compat/summary`, cached for six hours. The platform side is `_platform/api/src/compat/` in the intentic repository.

## Permissions

| Permission | Used for |
| --- | --- |
| daemon `GET /system/desktop` | Open answers the app's window, and a waiting install answers its installer's window |
| daemon `POST /agent` | Fix, through `api.problems` |
| `work` | the hold that keeps the sandbox awake while a job runs |
| `identity: ["sign"]` | signing compatibility reports |

## Per host

| | Intentic OS, with a GPU | Linux host (Docker or WSL) | Hosted, CPU only |
| --- | --- | --- | --- |
| `winapp` | Owner's screen with DXVK and VKD3D, or the sandbox desktop | Sandbox desktop, WineD3D | Sandbox desktop, WineD3D |
| `games` | Owner's screen on its GPU | Sandbox desktop through `gpu-run` where that finds a GPU, else refused | Refused |
| `winvm` | D3D11 VM where Docker, `/dev/kvm`, KVM's VMware backdoor and an AMD render node are all present | The same requirements; `--no-gpu` for a 2D VM with KVM and Docker alone | Refused: no `/dev/kvm` |
| Launcher entries | Listed on the owner's screen | Written, nothing lists them | Written, nothing lists them |

On a Windows PC running Intentic's engine a sandbox reaches the owner's screen too, through WSLg. These programs use it only with the `xwayland` image pack: Steam has no Wayland window, and Wine's own Wayland driver has not been seen drawing there. A game goes to the sandbox desktop's GPU, where there is one, rather than to a screen that would draw it on the CPU.

`winvm doctor` checks each VM requirement and prints the fix: the "Run virtual machines" switch for `/dev/kvm`, a `capabilities request docker` card for Docker, and the host module option for the backdoor. When a sandbox has `/dev/kvm` but no Docker, `winvm` names Docker as what is missing.

`winapp doctor` and `games doctor` also say whether `/dev/ntsync` is here. Wine 11 and later use it on their own when they can open it, keeping Windows' events, mutexes and semaphores in the kernel. Without it every wait is a round trip to wineserver, because plain Wine has no esync or fsync (Proton falls back to fsync). On Intentic OS a sandbox allowed on the owner's screen gets it with the GPU, at the sandbox's next update. Nothing is refused without it, since apps only run slower.

## Decisions

- **No QEMU path without Docker.** dockur automates downloading Windows, the unattended install, networking and RDP. The patched QEMU is built in Docker and checked against the dockur image's libraries; upstream's standalone `binary` target needs Docker to build too. Running bare QEMU would mean maintaining a second copy of all that.
- **The view reads, the CLIs do the work.** Every press starts a CLI, and the next state answer reports what it did. The agent and a person use the same tools, so what works for one works for the other. The launcher still lists installed apps on the owner's screen.
- **Verdicts come only from runs.** An app nobody ran on a kind of host is untested there, whatever ProtonDB says of it, and a block always names what would lift it.
- **The catalog is in Intentic's own recipe format** (2026-12-28), one file for each app, where it was one `catalog.json` in a format of its own. Both catalogs are written, checked and read alike, and a verdict is no longer written twice, once beside its run.
- **Wine Mono is shared, not per prefix.** The image unpacks it once (0.23 GB) where Wine looks for it, and each prefix gets only Wine's small support package. A per-prefix install costs 234 MB and about a minute every time.
- **Reports are opt-in and carry catalog ids only.** A custom installer's name or path never leaves the sandbox.
- **The owner's screen is used through `on-screen` only, and on-screen refuses the browser's GPU-safety override flags.** The skill tells the agent never to pass them.

## Licences

- This extension is MIT ([LICENSE](LICENSE)).
- `vm/` is vendored from [winvm-graphics](https://github.com/rmbusch/winvm-graphics) ([vm/UPSTREAM.md](vm/UPSTREAM.md)). Its Dockerfile and guest script are MIT ([vm/LICENSE.winvm-graphics](vm/LICENSE.winvm-graphics)). The QEMU patches are GPL-2.0-or-later, kept as separate files with their own [NOTICE](vm/vmvga/patches/NOTICE) and [COPYING](vm/vmvga/patches/COPYING), and are applied only when the image is built on the user's machine.
- The software the fragment installs keeps its own licence: Wine and winetricks are LGPL-2.1-or-later, Wine Mono keeps the licences of the Mono and .NET components it bundles, umu-launcher GPL-3.0, FreeRDP Apache-2.0, dockur MIT. Proton builds are downloaded by umu-launcher at run time under their own terms.
- Not redistributed: Windows (the user supplies the licence), the VMware Tools installer (Broadcom's licence forbids redistribution, so the user supplies it and `winvm` never downloads it), and Steam (Valve's subscriber agreement, accepted by the user).

## Limits

- Kernel-level anti-cheat (Vanguard, and EasyAntiCheat or BattlEye titles without Proton support enabled) runs neither under Proton nor in the VM.
- The VM supports Direct3D 11 at feature level 11_0 and nothing above it, so no Direct3D 12. It is verified only on AMD Radeon with Mesa RADV. Intel is untested, and NVIDIA's proprietary driver does not work.
- Direct3D 12 in Wine needs VKD3D-Proton and a hardware Vulkan driver, so only the owner's screen with a GPU can run it.
- Games need X11 on the owner's screen, so an image without xwayland-satellite is refused there until the sandbox is updated.
- Steam has 32-bit games that need 32-bit NVIDIA libraries, which a sandbox gets only when the host has them.
- The agent sees Windows programs as pixels only, so it drives them by screenshot on the sandbox desktop. It cannot screenshot the owner's screen.

## Key files

- [bin/winapp](bin/winapp), [bin/games](bin/games), [bin/winvm](bin/winvm): the CLIs. Each has `--help` and `doctor`.
- [lib/player.sh](lib/player.sh): starts a game as `player`, with what root lends it.
- [lib/common.mjs](lib/common.mjs): workspace paths, screen and GPU detection, the sandbox desktop's environment, and what the CLIs write for the backend: status files, run files, `results.jsonl` lines and downloads.
- [lib/recipes.mjs](lib/recipes.mjs), [lib/vdf.mjs](lib/vdf.mjs), [lib/lnk.mjs](lib/lnk.mjs): reading the app recipes for `winapp get`, Steam's KeyValues files for `games library`, and Windows shortcuts so `winapp run` starts a Start-menu entry's own program.
- [environment/Dockerfile](environment/Dockerfile): the image layer.
- [plugin/skills/windows-apps/SKILL.md](plugin/skills/windows-apps/SKILL.md): what the agent reads.
- [vm/UPSTREAM.md](vm/UPSTREAM.md): what is vendored, where it comes from, and how to re-sync it.
- [test/cli.test.mjs](test/cli.test.mjs): the CLIs' behaviour, by example.
- [src/server/apps-source.ts](src/server/apps-source.ts): what the Apps view's presses do; [src/server/apps-map.ts](src/server/apps-map.ts): how app recipes, prefixes, Steam, the VM and jobs become the view's listings, fits, installed rows and jobs; [src/contract.ts](src/contract.ts): the CLIs' output schemas.
- [app-recipes/](app-recipes/README.md) and [scripts/refresh-recipes.mjs](scripts/refresh-recipes.mjs): the catalog and its refresh.

## Commands

```sh
pnpm test        # vitest (verdicts, mapping, backend, manifest, recipes) and node --test (CLIs)
pnpm typecheck
pnpm build       # dist/server.js
```
