---
name: windows-apps
description: Install and run Windows programs in this sandbox with the `winapp`, `games` and `winvm` CLIs on your PATH, using Wine with one prefix per app, Proton through umu-launcher for games, or a Windows VM with Direct3D 11 on the host GPU. Use when the user wants a Windows-only .exe, .msi, installer or game run, put in the launcher, automated by screenshot, or when Wine, Proton, Steam or a Windows VM come up.
---

# Windows apps

Three tools, from cheapest to heaviest. Try them in this order and move down only when the tier above fails:

| Tier | Tool | For | Draws with |
| --- | --- | --- | --- |
| 1 | `winapp` | desktop apps, installers, business software, utilities | WineD3D on the CPU, DXVK/VKD3D on the owner's screen |
| 2 | `games` | games, through Proton (umu-launcher) or Steam | the GPU only, refused without one |
| 3 | `winvm` | what Wine cannot run: drivers, some DRM, picky installers | a real Windows in QEMU, D3D11 on an AMD GPU |

Start with `winapp doctor`, `games doctor` or `winvm doctor`. Each prints what works in this sandbox and the next
step for each missing piece.

The owner has the same tools without you: Intentic's **Apps** view lists this extension's catalog under "Windows
apps", installs entries and files, opens apps in the Browsers tab, and shows Steam's games and the Windows VM in the
sandbox's dock. Prefer `winapp get <id>` when the catalog has the app, so what you install shows there as that
catalog entry. On one of the owner's own Windows computers the Apps view installs natively with winget; that is not
this extension's work.

## The tools need the image layer

Wine, winetricks, umu-launcher and FreeRDP come from this extension's environment fragment, which the owner approves
in **Sandbox → Environment** before a rebuild. If `doctor` says the layer is missing, tell the owner what to approve.
An `apt-get install wine` in the running container is lost when the container is recreated.

## Tier 1: winapp

```sh
winapp get notepad-plus-plus                                      # a curated catalog entry: pinned, checked, unattended
winapp get discord                                                # opens Discord when done; returns once it is closed
winapp install notepadpp ~/Downloads/npp.8.7.Installer.x64.exe   # installer on this sandbox's desktop
winapp install tool ./tool.exe --portable                         # an exe that needs no installer
winapp install legacy setup.exe --tricks dotnet48,corefonts       # winetricks first, then the installer
winapp list                                                       # apps and their launcher entries
winapp run notepadpp                                              # its first entry, on the screen if allowed
winapp run notepadpp --desktop                                    # on this sandbox's desktop
winapp run tool 'C:\apps\tool\tool.exe' -- --batch in.txt         # a program with its own arguments
winapp stop notepadpp                                             # end every program of the app
winapp tricks legacy vcrun2022                                    # add a runtime later
winapp menu legacy --exe 'C:\Program Files\Legacy\legacy.exe'     # entry for an installer that made no shortcut
winapp remove legacy --yes
```

- Every app gets its own prefix in `.intentic/local/windows-apps/prefixes/<name>`. A broken runtime stays in that
  app's prefix and does not affect the others. Prefixes survive the container being recreated.
- `install` writes freedesktop entries for each Start-menu shortcut. The launcher on the owner's Intentic OS screen
  lists them, so the owner can start the app themselves without you.
- `get <catalog-id>` installs an entry of the extension's catalog (what the Apps view lists): it downloads the pinned file,
  checks its SHA-256, and runs the installer with the entry's own winetricks verbs and silent arguments. It refuses
  entries that are not Wine ones and games with kernel anti-cheat. Prefer it over a download of your own when the
  catalog has the app.
- A new prefix has Wine's own .NET (Wine Mono) when the image has it: `winapp doctor` shows it on the
  `.NET (Wine Mono)` line. Most .NET Framework apps and the installers that check for .NET 4.x run on it as they come.
- Like `install`, `get` waits for every process of the prefix, so an installer that starts its app at the end (Discord,
  most Squirrel installers) returns once the app is closed. End it with `winapp stop <name>` when you only installed it.
- `run` stays in the foreground until every process in the prefix has exited. Use a background command for a GUI app
  you will keep driving, and end it with `winapp stop <name>` when you are done.
- An entry made from a Start-menu shortcut starts the program the shortcut names, in its working folder, so its exit
  status is the program's. Console output is still lost: to see a program's output, run its `.exe`.
- Each install and run appends a line to `.intentic/local/windows-apps/results.jsonl` (exit status, duration, Wine
  version; never a path), which the Apps view reads. `winapp list --json` and `winapp doctor --json` answer JSON.
- `install <name> <app.zip>` takes a portable app's archive: it is unpacked and copied in, as `--portable` does with a
  folder.

## Tier 2: games

```sh
games doctor                                       # is there a GPU path at all
games run ./Game/Game.exe --game-id umu-1091500   # Proton with that game's protonfixes
games run ./Game.exe --proton GE-Proton            # another Proton build
games steam                                        # Steam, fetched into the workspace on first use
games library                                      # the games Steam has installed
games play 620                                     # one of them, by its Steam app id
```

- Games need a GPU. `games` uses the owner's screen when this sandbox may draw there on a GPU, otherwise `gpu-run` when
  it finds a GPU. The screen counts only with X11 (xwayland-satellite), so a sandbox image too old to
  carry it is refused until it is updated. A hosted sandbox has neither and is refused (exit 69). Say so plainly: drawing a 3D game on the CPU does not give a playable result.
- Proton runs Windows games, not anti-cheat drivers. Games with kernel-level anti-cheat (Vanguard, and EasyAntiCheat
  or BattlEye where the publisher has not enabled Proton support) do not run here or in the VM. Tell the user that
  instead of trying.
- Steam's own window may open where there is no GPU, drawn on the CPU on this sandbox's desktop, so the user can sign
  in and manage downloads. The games it starts still need a GPU: `games play` is refused without one, like `games run`.
- Steam and Proton refuse to run as root, so `games` starts them as the user `player`, which the image layer makes. If
  `games doctor` says that layer is missing, the environment needs a rebuild. Do not run Steam or umu-run yourself, and
  do not weaken the sandbox for them: neither works as root, and neither needs a capability.
- Keep games in the workspace. `player` cannot read `/root`, so a game there does not start.
- A laptop often has two cards. `games` draws on the NVIDIA one when the sandbox has it. When `doctor` or a run says the
  NVIDIA card was not lent, the game draws on the slow built-in one: ask the owner to turn on GPU passthrough for this
  sandbox.

## Tier 3: winvm

```sh
winvm doctor                                   # KVM, Docker, the VMware backdoor, the render node, FreeRDP
winvm create                                   # builds the patched image (tens of minutes, run it in the background)
winvm create --no-gpu                          # 2D VM on stock dockur when the GPU checks fail
winvm display --desktop                        # the VM's screen over RDP on this sandbox's desktop
winvm guest-tools --installer ~/VMware-tools-13.1.5-25544008-x64.exe
winvm stop
```

- It needs `/dev/kvm` and Docker. Without Docker, `doctor` prints the `capabilities request docker` line to send.
  There is no path without Docker.
- Direct3D 11 (feature level 11_0) is the maximum. There is no Direct3D 12. It is verified only on AMD with Mesa
  RADV. Intel is untested and NVIDIA's proprietary driver does not work.
- **The VMware Tools for Windows installer must come from the user.** Broadcom's licence forbids redistributing it.
  Never download it yourself, from Broadcom or a mirror. Ask the user for the file and pass it to `guest-tools`.
- Windows is not activated. The licence belongs to the user, who enters it inside Windows.

## Driving a Windows app

Wine and the VM draw pixels; there is no accessibility tree to click by ref. Work the way you would with any desktop
program:

1. Run it with `--desktop` as a background command. That display is the one `mcp__desktop__screenshot` shows.
2. Take a screenshot, read off the coordinates, then act with `mcp__desktop__input`. Take another screenshot after
   each step: Windows dialogs appear late and take focus.
3. Installers ask for the same few things: Next, accept the licence, Install, Finish. Uncheck "Launch now" so
   `install` can return and write the launcher entries.

Run on the owner's screen (`--screen`) when the owner will use the app themselves. You cannot screenshot that
display.

## When it fails

| Symptom | Cause | Fix |
| --- | --- | --- |
| `wine: could not load kernel32.dll`, "Bad EXE format", a 32-bit installer that silently exits | 32-bit half missing | `winapp doctor`. Without Wine's i386 package (`wine-devel-i386`), the layer needs a rebuild |
| boxes or blank text, missing fonts | no Windows core fonts | `winapp tricks <app> corefonts` (`allfonts` as a last resort) |
| ".NET Framework required", `mscoree.dll` errors | no .NET in the prefix | `winapp doctor`'s `.NET (Wine Mono)` line: without the layer's Wine Mono, or in a prefix made before it, or for an app Wine Mono cannot run, `winapp tricks <app> dotnet48`, or `dotnetdesktop8` for .NET 8 apps |
| a Squirrel installer (Discord, Electron apps with an `Update.exe`) says "Installation has failed" at the end | the prefix lacks a registry key every Windows has, and Squirrel crashes reading it | `winapp install` and `get` add it to every prefix, an older one included. The app is usually installed anyway: `winapp menu <app>` finds its shortcut |
| a download inside the app stops just short of its end (Discord stuck on "Checking for updates") | Wine 11.0's TLS (schannel) waits for more of a record than is missing | `winapp doctor`: the layer's Wine is 12.0-rc2, which fixes it. On wine-11.0 the image needs the rebuild |
| `MSVCP140.dll` / `VCRUNTIME140.dll` not found | no VC++ runtime | `winapp tricks <app> vcrun2022` |
| DirectX 12 game crashes at start | DX12 needs VKD3D-Proton and a hardware Vulkan driver | Run it on the screen with a GPU (`games run`, or `winapp` with DXVK). On the CPU desktop it cannot work |
| a DXVK app shows a black window on `--desktop` | DXVK needs Vulkan on a GPU | `winapp` switches to WineD3D on the desktop already. Use `--screen` for speed |
| app needs a real driver, DRM, or a kernel component | Wine cannot load Windows drivers | tier 3, `winvm` |
| first run sits on "updating the Wine configuration" | prefix being created | wait. It takes about a minute on a fresh prefix |
| an app or game stutters, `wineserver` busy on the CPU | no `/dev/ntsync`, so every Windows wait goes through wineserver | `winapp doctor` says whether it is here. On Intentic OS a sandbox allowed on the owner's screen gets it at its next update |

To see what went wrong, run with `WINEDEBUG=err+all` (the tools default to `-all`).

## Never pass GPU-safety overrides on the owner's screen

Do not add flags that override a browser's GPU safety list (`--ignore-gpu-blocklist`, `--enable-unsafe-webgpu`,
`--disable-gpu-watchdog`, `--disable-gpu-sandbox`) to anything started on the owner's screen. The owner's whole screen
draws with that GPU, and a hang freezes it. `on-screen` refuses these flags; do not look for another route around
that. Turning on hardware acceleration in `edge://flags` inside the Windows VM is fine, because that is the guest's
browser, not the owner's.
