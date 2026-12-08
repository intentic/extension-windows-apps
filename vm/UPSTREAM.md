# Upstream

`vm/` is vendored from [winvm-graphics](https://github.com/rmbusch/winvm-graphics) at commit
`31d7fdc4f0aa8c93cc63ddd5421b82468432c613` (2026-12-04), its verified path for D3D11 in a Windows VM on a shared
Linux GPU: `dockurr/windows` with QEMU's `vmvga` patched for vGPU 11 (DXVK to the host's Vulkan) and the WHQL
VMware SVGA 3D guest driver.

| File here | Upstream file | Licence |
| --- | --- | --- |
| `vmvga/Dockerfile` | `vmvga/Dockerfile` | MIT, [LICENSE.winvm-graphics](LICENSE.winvm-graphics) |
| `vmvga/patches/*.patch` | `vmvga/patches/*.patch` | GPL-2.0-or-later, [vmvga/patches/NOTICE](vmvga/patches/NOTICE) |
| `guest/install-vmware-svga3d.ps1` | `guest/install-vmware-svga3d.ps1` | MIT, [LICENSE.winvm-graphics](LICENSE.winvm-graphics) |

Every file is byte for byte as upstream has it but for one local change to `vmvga/Dockerfile`, marked
`intentic.windows-apps` in its comments; other behaviour this extension wants belongs in `bin/winvm`. The pins are
upstream's own: `dockurr/windows:6.06@sha256:16fd7c39a3e48bb946d29c59dc6015942e5b900a1fa5d7e5552053bfc48ee2ea`, the
QEMU builder image by digest, `qemus/qemu-windows` `21b0444a`, `qemus/qemu-vmvga` `d5bb723f` and
`BirchWoodGod/svga-vgpu` `a44d220c` by commit, and `qemu-render v1.2.0` by tag.

The local change (2026-12-07): upstream clones `qemu-helios` at `helios-11.1.1`, which is a branch, not a tag, and
skips its `third_party/Vulkan-Headers` submodule. That branch's `ui/meson.build` includes those headers whenever OpenGL
is on (the Vulkan readback added 2026-09-19), so upstream's recipe stops at `meson setup` ("Include dir
../third_party/Vulkan-Headers/include does not exist") on a clean build cache, as it did on z440. The Dockerfile here
pins the branch's commit, `6577af923eac07522b4a6879854f1469c48c5801` (`QEMU_HELIOS_COMMIT`), refuses to build if
the branch has moved past it, and fetches that one submodule. Carry the change over on a re-sync until upstream
fixes it.

To re-sync, copy the three paths from a newer upstream commit, update the commit above, and run `pnpm test`, which
checks that the patches and the Dockerfile's pins are still where `bin/winvm` expects them.

Not vendored: upstream's Python CLI (`winvm-graphics`), its D3D11 probes and their prebuilt `.exe`, and the VMware
Workstation and Yttrium paths. `bin/winvm` drives dockur directly with the same settings `winvm-graphics dockur
configure --gpu vmvga` writes into a Compose file.
