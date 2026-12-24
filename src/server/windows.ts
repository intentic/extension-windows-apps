import { errorMessage } from "@intentic/base/errors";
import type { ExtensionServerApi } from "@intentic/extension-api";

// Which sandbox desktop window belongs to an app, read off the daemon's window list (GET /system/desktop): Open answers
// it so the editor opens that window's own Browsers tab, and an installer waiting for a click names its window the same
// way. Moved here from the old rail view (2026-12-21), which did this in the browser.

export interface DesktopWindow {
    readonly id: string;
    readonly app: string;
    readonly title?: string | undefined;
}

// A desktop window belongs to an app when its `app` (the program the window manager names) is one of the app's window
// classes: exact, or the same name with or without a trailing `.exe`, since a class may carry the suffix the window's
// app name drops. Case-insensitive.
export const windowMatches = (windowApp: string, classes: readonly string[]): boolean => {
    const app = windowApp.toLowerCase();
    const bare = (name: string): string => name.toLowerCase().replace(/\.exe$/, "");
    return classes.some((cls) => {
        const candidate = cls.toLowerCase();
        return app === candidate || bare(app) === bare(candidate);
    });
};

// The window that belongs to the app: by its class first; then by its title naming the app; then, since a daemon from
// before 2026-12-10 names every Wine window's program `exe` (it kept what follows the last dot of `7zfm.exe.7zFM.exe`),
// the one Wine window that was not there when the wait began.
export const findAppWindow = <W extends DesktopWindow>(
    windows: readonly W[],
    classes: readonly string[],
    hints: { readonly title?: string | undefined; readonly before?: ReadonlySet<string> | undefined } = {},
): W | undefined => {
    const byClass = windows.find((window) => windowMatches(window.app, classes));
    if (byClass !== undefined) {
        return byClass;
    }
    const title = hints.title?.trim().toLowerCase();
    const byTitle = title === undefined || title === "" ? undefined : windows.find((window) => window.title?.toLowerCase().includes(title) === true);
    if (byTitle !== undefined) {
        return byTitle;
    }
    const fresh = hints.before === undefined ? [] : windows.filter((window) => !hints.before?.has(window.id) && window.app.toLowerCase() === "exe");
    return fresh.length === 1 ? fresh[0] : undefined;
};

// The sandbox desktop's windows now, or none when the desktop is down or does not answer.
export const desktopWindows = async (api: ExtensionServerApi): Promise<readonly DesktopWindow[]> => {
    try {
        return (await api.daemon.rpc.system.desktop()).list ?? [];
    } catch (error) {
        api.log(`system.desktop: ${errorMessage(error)}`);
        return [];
    }
};

// Waits up to `ms` for the app's window to list, polling every second, and answers its id, or undefined when it never
// listed (Open then answers without one, and the editor shows the whole desktop). `before` is the window ids already up
// when the launch was pressed. Stops early when `signal` aborts.
export const waitForWindow = async (
    api: ExtensionServerApi,
    match: { readonly classes: readonly string[]; readonly title?: string | undefined; readonly before: ReadonlySet<string> },
    options: { readonly ms: number; readonly everyMs?: number; readonly signal?: AbortSignal | undefined },
): Promise<string | undefined> => {
    if (match.classes.length === 0 && match.title === undefined) {
        return undefined;
    }
    const deadline = Date.now() + options.ms;
    while (options.signal?.aborted !== true) {
        const found = findAppWindow(await desktopWindows(api), match.classes, { title: match.title, before: match.before });
        if (found !== undefined) {
            return found.id;
        }
        if (Date.now() >= deadline) {
            return undefined;
        }
        await new Promise((resolve) => setTimeout(resolve, options.everyMs ?? 1_000));
    }
    return undefined;
};
