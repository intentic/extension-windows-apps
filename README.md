# windows-apps

An intentic extension that runs Windows programs in a sandbox. Apps run in Wine, games in Proton through umu-launcher, and what neither can run goes to a Windows VM with Direct3D 11 on the host GPU. It adds the `winapp`, `games` and `winvm` CLIs and a skill that tells the agent which tier to try first.

```mermaid
flowchart LR
    agent["Agent<br/>windows-apps skill"] --> winapp(["winapp"])
    agent --> games(["games"])
    agent --> winvm(["winvm"])
    winapp --> wine["Wine 11<br/>prefix per app"]
    games --> umu["umu-launcher<br/>Proton, Steam"]
    winvm --> dockur["dockur/windows<br/>QEMU vmvga vGPU 11"]
    wine --> desk["Sandbox desktop<br/>CPU, WineD3D"]
    wine --> screen["Owner's screen<br/>GPU, DXVK, VKD3D"]
    umu --> screen
    umu -->|"gpu-run"| desk
    dockur -->|"FreeRDP 3"| desk
    dockur -->|"FreeRDP 3"| screen
```

- Three contributions and no UI: `bin` (the three CLIs), `agent` (the plugin and its `windows-apps` skill) and an `environment` fragment. The fragment holds only `RUN` and `ENV` lines, and `test/manifest.test.mjs` enforces that.
- The fragment installs WineHQ stable `11.0.0.0~trixie-1` with both its 64-bit and 32-bit halves, plus i386 Mesa matched to the amd64 Mesa already in the image, winetricks `20260125`, umu-launcher `1.4.4` and FreeRDP 3. Each download is pinned to an exact version and checked against its SHA-256. It adds about 2.7 GB on disk (measured on a trixie base on 2026-12-07: Wine 2.2 GB, the libraries 0.46 GB, winetricks and umu 0.05 GB), and the CLIs report what is missing until the owner approves it and rebuilds.
- We use WineHQ rather than Debian's wine because Debian trixie ships wine 10.0 and drops old revisions from its archive, so an exact pin would stop installing at the next point release. WineHQ's pool keeps every stable release.
- Steam is not part of the image. `games steam` downloads Valve's bootstrap (pinned and checked) into `.intentic/local/windows-apps/steam` on first use.
- Everything the tools create lives under `.intentic/local/windows-apps/` (prefixes, Proton builds, Steam, VM disks and launcher entries), so it survives the container being recreated. The image's `XDG_DATA_DIRS` includes `share/` there, which lets Intentic OS's launcher list each installed app.
- The CLIs are Node with no dependencies, so they work as soon as the extension is installed and report clearly what the image still lacks.

## The three tiers

1. **`winapp`: Wine, one prefix per app.** `install` runs an installer (or copies a portable app) into `prefixes/<name>`, then writes a freedesktop entry for each Start-menu shortcut. `run` shows the app on the owner's screen when this sandbox may draw there (X11 through `on-screen --x11`, or Wine's own Wayland driver when the image lacks xwayland-satellite), and on the sandbox's own desktop otherwise, where the agent drives it by screenshot. DXVK and VKD3D-Proton go into a prefix only when it was installed with the GPU path available. Runs of that prefix on the CPU-drawn desktop switch back to WineD3D.
2. **`games`: Proton outside Steam.** `games run` starts a game through umu-launcher with the game's protonfixes (`--game-id umu-<appid>`), and `games steam` runs Steam itself. Games always draw on a GPU: on the owner's screen, or on the desktop through `gpu-run`. A sandbox with neither is refused rather than given an unplayable frame rate.
3. **`winvm`: a real Windows.** It runs `dockurr/windows` with QEMU's `vmvga` device patched for vGPU 11, which turns guest Direct3D 11 into DXVK and Vulkan on the host's render node. The VM is shown over RDP with FreeRDP 3. Windows comes from Microsoft's download or the user's own ISO, and the user activates it. The VMware Tools installer that carries the WHQL SVGA 3D driver comes from the user, and `winvm guest-tools` installs it inside the VM.

## Per host

| | Intentic OS, with a GPU | Linux host (Docker or WSL) | Hosted, CPU only |
| --- | --- | --- | --- |
| `winapp` | Owner's screen with DXVK and VKD3D, or the sandbox desktop | Sandbox desktop, WineD3D | Sandbox desktop, WineD3D |
| `games` | Owner's screen on its GPU | Sandbox desktop through `gpu-run` where that finds a GPU, else refused | Refused |
| `winvm` | D3D11 VM where Docker, `/dev/kvm`, KVM's VMware backdoor and an AMD render node are all present | The same requirements; `--no-gpu` for a 2D VM with KVM and Docker alone | Refused: no `/dev/kvm` |
| Launcher entries | Listed on the owner's screen | Written, nothing lists them | Written, nothing lists them |

`winvm doctor` checks each VM requirement and prints the fix: the "Run virtual machines" switch for `/dev/kvm`, a `capabilities request docker` card for Docker, and the host module option for the backdoor. When a sandbox has `/dev/kvm` but no Docker, `winvm` names Docker as what is missing.

`winapp doctor` and `games doctor` also say whether `/dev/ntsync` is here. Wine 11 uses it on its own when it can open it, keeping Windows' events, mutexes and semaphores in the kernel. Without it every wait is a round trip to wineserver, because plain Wine has no esync or fsync (Proton falls back to fsync). On Intentic OS the owner's "Game controllers" switch for the sandbox hands it in at the sandbox's next update. Nothing is refused without it, since apps only run slower.

## Decisions

- **No QEMU path without Docker.** dockur automates downloading Windows, the unattended install, networking and RDP. The patched QEMU is built in Docker and checked against the dockur image's libraries; upstream's standalone `binary` target needs Docker to build too. Running bare QEMU would mean maintaining a second copy of all that.
- **No rail view.** The launcher already shows installed apps on the owner's screen, and the CLIs report state to the agent. A view would need a backend allowed to run Wine and Docker in order to show the same information.
- **The owner's screen is used through `on-screen` only, and on-screen refuses the browser's GPU-safety override flags.** The skill tells the agent never to pass them.

## Licences

- This extension is MIT ([LICENSE](LICENSE)).
- `vm/` is vendored from [winvm-graphics](https://github.com/rmbusch/winvm-graphics) ([vm/UPSTREAM.md](vm/UPSTREAM.md)). Its Dockerfile and guest script are MIT ([vm/LICENSE.winvm-graphics](vm/LICENSE.winvm-graphics)). The QEMU patches are GPL-2.0-or-later, kept as separate files with their own [NOTICE](vm/vmvga/patches/NOTICE) and [COPYING](vm/vmvga/patches/COPYING), and are applied only when the image is built on the user's machine.
- The software the fragment installs keeps its own licence: Wine and winetricks are LGPL-2.1-or-later, umu-launcher GPL-3.0, FreeRDP Apache-2.0, dockur MIT. Proton builds are downloaded by umu-launcher at run time under their own terms.
- Not redistributed: Windows (the user supplies the licence), the VMware Tools installer (Broadcom's licence forbids redistribution, so the user supplies it and `winvm` never downloads it), and Steam (Valve's subscriber agreement, accepted by the user).

## Limits

- Kernel-level anti-cheat (Vanguard, and EasyAntiCheat or BattlEye titles without Proton support enabled) runs neither under Proton nor in the VM.
- The VM supports Direct3D 11 at feature level 11_0 and nothing above it, so no Direct3D 12. It is verified only on AMD Radeon with Mesa RADV. Intel is untested, and NVIDIA's proprietary driver does not work.
- Direct3D 12 in Wine needs VKD3D-Proton and a hardware Vulkan driver, so only the owner's screen with a GPU can run it.
- Steam's client warns when run as root, and sandboxes run as root.
- The agent sees Windows programs as pixels only, so it drives them by screenshot on the sandbox desktop. It cannot screenshot the owner's screen.

## Key files

- [bin/winapp](bin/winapp), [bin/games](bin/games), [bin/winvm](bin/winvm): the CLIs. Each has `--help` and `doctor`.
- [lib/common.mjs](lib/common.mjs): workspace paths, screen and GPU detection, and the sandbox desktop's environment.
- [environment/Dockerfile](environment/Dockerfile): the image layer.
- [plugin/skills/windows-apps/SKILL.md](plugin/skills/windows-apps/SKILL.md): what the agent reads.
- [vm/UPSTREAM.md](vm/UPSTREAM.md): what is vendored, where it comes from, and how to re-sync it.
- [test/cli.test.mjs](test/cli.test.mjs): the CLIs' behaviour, by example.

## Commands

```sh
pnpm test
```
