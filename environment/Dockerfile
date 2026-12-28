# Runs Windows programs in this sandbox: Wine for apps, umu-launcher (Proton outside Steam) for games, and FreeRDP 3
# for the Windows VM's screen. Adds 32-bit (i386) libraries, which Wine, Proton and Steam need, and the Mesa Vulkan
# drivers DXVK draws through. Big: about 2.7 GB on disk. Steam is not installed here: `games steam` fetches it into
# the workspace.
# Every download is pinned to an exact version and checked against its SHA-256.

# WineHQ's Wine, not Debian trixie's (10.0, and trixie keeps only the newest Debian revision in its archive, so an
# exact pin breaks at the next point release). WineHQ's trixie repository keeps every build of every branch, so
# `=12.0~rc2~trixie-1` installs the same bytes later. The development branch until 12.0 stable ships (due January
# 2027): 11.0 stable's TLS (schannel) reports a partly received record as missing the whole record, which stalls
# programs that trust that count (Rust's native-tls, so Discord's updater) one record short of the end of a download.
# Fixed upstream in 11.6 (35b1e7eb9a7e) and not backported to 11.0. Its Wayland driver is the fallback
# `winapp --screen` uses until xwayland-satellite is in the image. The key file has no expiry, so its hash is a stable
# pin (fingerprint D43F 6401 4536 9C51 D786 DDEA 76F1 A20F F987 672F).
# Then Wine's .NET, Wine Mono, in the version this Wine asks for, unpacked where Wine looks for a shared copy: Wine sets
# it up in each new prefix from there (a small support package, not 230 MB per prefix), and `winapp` stops leaving it
# out. The tarball's hash is ours; the .msi of the same release matches the one compiled into 12.0-rc2's appwiz.cpl.
# The build fails if this Wine asks for another version (appwiz.cpl names it in UTF-16), since Wine accepts no other.
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt/lists,sharing=locked \
    set -eu; \
    dpkg --add-architecture i386; \
    install -d -m 0755 /etc/apt/keyrings; \
    curl -fsSL https://dl.winehq.org/wine-builds/winehq.key -o /etc/apt/keyrings/winehq-archive.key; \
    echo "d965d646defe94b3dfba6d5b4406900ac6c81065428bf9d9303ad7a72ee8d1b8  /etc/apt/keyrings/winehq-archive.key" | sha256sum -c -; \
    printf '%s\n' 'Types: deb' 'URIs: https://dl.winehq.org/wine-builds/debian' 'Suites: trixie' 'Components: main' \
        'Architectures: amd64 i386' 'Signed-By: /etc/apt/keyrings/winehq-archive.key' > /etc/apt/sources.list.d/winehq-trixie.sources; \
    apt-get update; \
    wine=12.0~rc2~trixie-1; \
    apt-get install -y --no-install-recommends \
        "winehq-devel=$wine" "wine-devel=$wine" "wine-devel-amd64=$wine" "wine-devel-i386:i386=$wine" xz-utils; \
    wine --version; \
    mono=11.3.0; dir="$(mktemp -d)"; \
    curl -fsSL "https://dl.winehq.org/wine/wine-mono/$mono/wine-mono-$mono-x86.tar.xz" -o "$dir/wine-mono.tar.xz"; \
    echo "54a1b0111c3fe4b785eae688af94d27e64995707ad648b6fee8000381b80d298  $dir/wine-mono.tar.xz" | sha256sum -c -; \
    install -d -m 0755 /usr/share/wine/mono; \
    tar -xJf "$dir/wine-mono.tar.xz" -C /usr/share/wine/mono; \
    rm -rf "$dir"; \
    test -f "/usr/share/wine/mono/wine-mono-$mono/support/winemono-support.msi"; \
    LC_ALL=C grep -qaP "$(printf 'wine-mono-%s-x86.msi' "$mono" | sed 's/./&\\x00/g')" \
        "$(dirname "$(readlink -f "$(command -v wine)")")/../lib/wine/x86_64-windows/appwiz.cpl"

# What Wine only recommends, for both halves (fonts, TLS, images, X11 extensions, gamepads, Vulkan, Kerberos, ODBC and
# printing, which business apps use), Steam's own 32-bit requirements, Mesa for both architectures, winetricks' unpackers
# and the two FreeRDP 3 clients: xfreerdp3 on the sandbox's own X desktop, sdl-freerdp3 on the owner's Wayland screen.
# Mesa's i386 half must be the exact version of its amd64 half (Multi-Arch: same), so each takes the version already
# installed (the browser and vulkan packs install amd64 from trixie), or trixie's when there is none yet.
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt/lists,sharing=locked \
    set -eu; \
    apt-get update; \
    both=""; \
    for p in libfreetype6 libfontconfig1 libgnutls30t64 libpng16-16t64 libjpeg62-turbo libxcomposite1 libxcursor1 \
        libxfixes3 libxi6 libxinerama1 libxrandr2 libxrender1 libxxf86vm1 libsdl2-2.0-0 libdbus-1-3 libgl1 libegl1 \
        libvulkan1 libkrb5-3 libgssapi-krb5-2 libodbc2 libcups2t64; do \
        both="$both $p:amd64 $p:i386"; \
    done; \
    mesa=""; \
    for p in libgl1-mesa-dri libglx-mesa0 libegl-mesa0 libgbm1 mesa-vulkan-drivers; do \
        v="$(dpkg-query -W -f='${db:Status-Abbrev}${Version}' "$p:amd64" 2>/dev/null | sed -n 's/^ii *//p')"; \
        mesa="$mesa $p:amd64${v:+=$v} $p:i386${v:+=$v}"; \
    done; \
    apt-get install -y --no-install-recommends $both $mesa \
        libxcb-dri3-0:i386 libudev1:i386 libcrypt1:i386 libgpg-error0:i386 libstdc++6:i386 libnss3 lsof xdg-user-dirs file \
        cabextract unzip p7zip-full xz-utils fonts-liberation vulkan-tools freerdp3-x11 freerdp3-sdl; \
    xfreerdp3 --version | head -n 1

# winetricks from its release tag (Debian's 20250102 predates the download hashes its verbs check today), and
# umu-launcher 1.4.4's two Debian 13 packages, which run Proton with protonfixes outside Steam.
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt/lists,sharing=locked \
    set -eu; \
    curl -fsSL https://raw.githubusercontent.com/Winetricks/winetricks/20260125/src/winetricks -o /usr/local/bin/winetricks; \
    echo "431f82fc74000e6c864409f1d8fb495d696c03928808e3e8acffc45179312a7b  /usr/local/bin/winetricks" | sha256sum -c -; \
    chmod 0755 /usr/local/bin/winetricks; \
    umu=1.4.4; dir="$(mktemp -d)"; \
    curl -fsSL "https://github.com/Open-Wine-Components/umu-launcher/releases/download/$umu/python3-umu-launcher_$umu-1_amd64_debian-13.deb" -o "$dir/python3-umu-launcher.deb"; \
    curl -fsSL "https://github.com/Open-Wine-Components/umu-launcher/releases/download/$umu/umu-launcher_$umu-1_all_debian-13.deb" -o "$dir/umu-launcher.deb"; \
    printf '%s\n' "602c4ac7210a54b835530f927b10c2781e51e294b1cf46448006e48fae66f232  $dir/python3-umu-launcher.deb" \
        "11a22c8125787e861355bf93953783f61420840fae6e9c0fd43c28dc01e0a947  $dir/umu-launcher.deb" | sha256sum -c -; \
    apt-get update; \
    apt-get install -y --no-install-recommends "$dir/python3-umu-launcher.deb" "$dir/umu-launcher.deb"; \
    rm -rf "$dir"; \
    winetricks --version; command -v umu-run

# What games start with here (lib/player.sh). Everything in a sandbox runs as root, which neither Steam nor umu-launcher
# starts as, so games get an ordinary user of their own, and xhost to let it onto the display. The locale is the one
# Valve's container otherwise makes again at every start.
# Then bubblewrap, which that container (pressure-vessel, under every Proton game and Steam itself) is built with, and
# takes from $BWRAP. Docker's seccomp filter refuses pivot_root, and every bubblewrap ends at it. This one, 0.12.0 with
# two lines changed, then puts the new root in place with the mounts Docker does allow: the old root bound under it, the
# new one moved over /, and chroot. The kernel counts a root moved there as the namespace's own, so what runs inside may
# still make user namespaces (Steam's browser does). Nothing is asked of the sandbox that it did not already have.
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt/lists,sharing=locked \
    set -eu; \
    getent passwd player >/dev/null || useradd --uid 1600 --user-group --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin player; \
    apt-get update; \
    apt-get install -y --no-install-recommends x11-xserver-utils dbus-daemon locales libcap2; \
    localedef -i en_US -f UTF-8 en_US.UTF-8; \
    build=""; \
    for p in gcc libc6-dev libcap-dev; do \
        dpkg-query -W -f '${Status}' "$p" 2>/dev/null | grep -q '^install ok installed$' || build="$build $p"; \
    done; \
    [ -z "$build" ] || apt-get install -y --no-install-recommends $build; \
    dir="$(mktemp -d)"; \
    curl -fsSL https://github.com/containers/bubblewrap/releases/download/v0.12.0/bubblewrap-0.12.0.tar.xz -o "$dir/bubblewrap.tar.xz"; \
    echo "9760d007363e3abba7c747489910f9f82d9fca53ba3bd3282e396fa3c97a3314  $dir/bubblewrap.tar.xz" | sha256sum -c -; \
    tar -xJf "$dir/bubblewrap.tar.xz" -C "$dir" --strip-components=1; \
    cd "$dir"; \
    printf '%s\n' '#define PACKAGE_STRING "bubblewrap 0.12.0 (windows-apps)"' > config.h; \
    printf '%s\n' \
        '#include <errno.h>' '#include <stdio.h>' '#include <string.h>' '#include <sys/mount.h>' '#include <sys/syscall.h>' '#include <unistd.h>' \
        'static int root_moved; /* no old root is stacked over the new one then, so there is none to unmount */' \
        'static int move_root (const char *new_root, const char *put_old) {' \
        '  char copy[4096];' \
        '  if (syscall (SYS_pivot_root, new_root, put_old) == 0) return 0;' \
        '  if (errno != EPERM) return -1;' \
        '  root_moved = 1;' \
        '  if (strcmp (new_root, put_old) != 0) {' \
        '    snprintf (copy, sizeof copy, "%s%s", put_old, new_root);' \
        '    if (mount ("/", put_old, NULL, MS_BIND | MS_REC, NULL) != 0 || umount2 (copy, MNT_DETACH) != 0) return -1;' \
        '  }' \
        '  return mount (".", "/", NULL, MS_MOVE, NULL) != 0 ? -1 : chroot (".");' \
        '}' > move-root.h; \
    sed -i -e 's/^  if (pivot_root (base_path, "oldroot"))$/  if (move_root (base_path, "oldroot"))/' \
        -e 's/^    if (pivot_root ("\.", "\.") != 0)$/    if (move_root (".", ".") != 0)/' \
        -e 's/^    if (umount2 ("\.", MNT_DETACH) < 0)$/    if (!root_moved \&\& umount2 (".", MNT_DETACH) < 0)/' \
        -e 's/^#include "config.h"$/&\n#include "move-root.h"/' bubblewrap.c; \
    [ "$(grep -c 'move_root (\|!root_moved\|"move-root.h"' bubblewrap.c)" = 4 ]; \
    install -d -m 0755 /usr/local/libexec/windows-apps /usr/local/share/doc/windows-apps-bwrap; \
    gcc -O2 -D_GNU_SOURCE -I. -o /usr/local/libexec/windows-apps/bwrap bubblewrap.c bind-mount.c chroot_realpath.c network.c safe_openat.c utils.c -lcap; \
    install -m 0644 COPYING /usr/local/share/doc/windows-apps-bwrap/COPYING; \
    cd /; \
    rm -rf "$dir"; \
    [ -z "$build" ] || apt-get purge -y --auto-remove $build; \
    /usr/local/libexec/windows-apps/bwrap --version

# The launcher on Intentic OS's screen lists a sandbox's apps from the desktop entries in its data directories.
# `winapp` writes its entries under the workspace, so they survive the container being recreated, as the prefixes do.
ENV XDG_DATA_DIRS=${XDG_DATA_DIRS:-/usr/local/share:/usr/share}:/work/.intentic/local/windows-apps/share
# The marker `winapp doctor` reads to tell "the image was not rebuilt yet" from "rebuilt, but a tool is missing".
ENV WINDOWS_APPS_LAYER=1
