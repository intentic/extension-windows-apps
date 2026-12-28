#!/bin/sh
# player.sh [--own <folder>] <command> [args...]: runs a game, or Steam, as the ordinary user `player`.
#
# A sandbox runs everything as root, and neither Steam nor umu-launcher starts as root (Steam 1.0.0.87 "Cannot run as
# root user", umu 1.4.4 "should never be run as the root user"). So this drops every capability and becomes the
# `player` user this extension's image layer makes, with the four things root had and it would not:
#   - a /proc nothing is mounted over. The games' own container (Valve's pressure-vessel, through bubblewrap) mounts a
#     new one, and Linux allows that in a user namespace only beside one that is whole, which Docker's is not. It is
#     mounted in a mount namespace of this command's own. What Docker hides in /proc only root could read or write.
#   - the X display it is started on, which lets in only the user who started it.
#   - the sandbox's sound socket, in a folder only root enters.
#   - the graphics chips' render nodes, one of which the container runtime may give to root's group alone.
# --own <folder> shows root's files in it as the player's, so a game beside its .exe can write its saves and settings
# there, and what it writes is root's again outside. On a filesystem that cannot, they stay readable.
# Where this is not root already, or may not mount, the command runs all the same: what it then lacks, it says itself.
set -eu

PLAYER=player
owned=""
if [ "${1:-}" = --own ]; then
    owned=$2
    shift 2
fi
if [ "$(id -u)" != 0 ]; then
    exec "$@"
fi
if [ -z "${WINDOWS_APPS_PLAYER_NAMESPACE:-}" ] && unshare --mount true 2>/dev/null; then
    WINDOWS_APPS_PLAYER_NAMESPACE=1 exec unshare --mount --propagation private -- /bin/sh "$0" ${owned:+--own "$owned"} "$@"
fi

uid=$(id -u "$PLAYER")
gid=$(id -g "$PLAYER")
# The variable exists for this package's tests only.
runtime=${WINDOWS_APPS_RUN_USER:-/run/user}/$uid
mkdir -p "$runtime/pulse" "$runtime/proc"
if [ -n "${WINDOWS_APPS_PLAYER_NAMESPACE:-}" ]; then
    mount -t proc proc "$runtime/proc" || echo "games: could not mount a whole /proc, which the games' container needs" >&2
    if [ -n "$owned" ] && [ "$(stat -c %u "$owned")" = 0 ]; then
        mount --bind -o "X-mount.idmap=u:0:$uid:1 g:0:$gid:1" "$owned" "$owned" 2>/dev/null ||
            echo "games: $owned stays read-only for the game: its filesystem cannot show root's files as another user's" >&2
    fi
    case "${PULSE_SERVER:-}" in
    unix:*)
        : >>"$runtime/pulse/native"
        mount --bind "${PULSE_SERVER#unix:}" "$runtime/pulse/native" && export PULSE_SERVER="unix:$runtime/pulse/native"
        ;;
    esac
fi
unset WINDOWS_APPS_PLAYER_NAMESPACE
chown "$uid:$gid" "$runtime" "$runtime/pulse"
chmod 0700 "$runtime"
[ -z "${DISPLAY:-}" ] || xhost "+SI:localuser:$PLAYER" >/dev/null || echo "games: could not open $DISPLAY to $PLAYER" >&2

groups=$gid
for node in /dev/dri/renderD*; do
    [ -e "$node" ] || continue
    if [ "$(stat -c %g "$node")" = 0 ]; then
        chgrp "$gid" "$node" && chmod g+rw "$node"
    fi
    groups="$groups,$(stat -c %g "$node")"
done

export XDG_RUNTIME_DIR="$runtime" USER="$PLAYER" LOGNAME="$PLAYER" SHELL=/bin/sh
# Steam's container asks for a session bus, and starts one through dbus-launch when there is none, which is not here.
exec setpriv --reuid="$uid" --regid="$gid" --groups="$groups" --inh-caps=-all --bounding-set=-all --no-new-privs -- \
    dbus-run-session -- "$@"
