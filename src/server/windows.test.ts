import { describe, expect, it } from "vitest";
import { findAppWindow, waitForWindow, windowMatches } from "./windows.js";
import { makeApi } from "./testkit.js";

describe(`windowMatches`, () => {
    it(`matches a class exactly or with and without .exe, ignoring case`, () => {
        expect(windowMatches(`notepad.exe`, [`notepad`])).toBe(true);
        expect(windowMatches(`Notepad`, [`notepad.exe`])).toBe(true);
        expect(windowMatches(`chrome`, [`notepad`, `chrome`])).toBe(true);
        expect(windowMatches(`firefox`, [`notepad`, `chrome`])).toBe(false);
    });
});

describe(`findAppWindow`, () => {
    it(`finds the first window that belongs to the app`, () => {
        const windows = [
            { id: `w1`, app: `xterm` },
            { id: `w2`, app: `7zFM.exe` },
            { id: `w3`, app: `7zFM` },
        ];
        expect(findAppWindow(windows, [`7zfm`])?.id).toBe(`w2`);
        expect(findAppWindow(windows, [`nothing`])).toBeUndefined();
    });

    it(`falls back to a title naming the app, then to the one new \`exe\` window an older daemon reports`, () => {
        const windows = [
            { id: `w1`, app: `exe`, title: `Untitled - Notepad` },
            { id: `w2`, app: `exe`, title: `7-Zip` },
        ];
        expect(findAppWindow(windows, [`7zfm.exe`], { title: `7-zip` })?.id).toBe(`w2`);
        expect(findAppWindow(windows, [`7zfm.exe`], { title: `HxD`, before: new Set([`w1`]) })?.id).toBe(`w2`);
        // Two new windows, neither named: no guess.
        expect(findAppWindow(windows, [`7zfm.exe`], { title: `HxD`, before: new Set() })).toBeUndefined();
    });
});

describe(`waitForWindow`, () => {
    it(`answers the window once it lists, and gives up at the deadline`, async () => {
        const fake = makeApi({ desktop: { running: true, list: [] } });
        setTimeout(() => {
            fake.desktop.list = [{ id: `0x9`, app: `demo.exe`, title: `Demo`, focused: true }];
        }, 20);
        expect(await waitForWindow(fake.api, { classes: [`demo.exe`], before: new Set() }, { ms: 2_000, everyMs: 10 })).toBe(`0x9`);
        expect(await waitForWindow(fake.api, { classes: [`other.exe`], before: new Set() }, { ms: 30, everyMs: 10 })).toBeUndefined();
    });
});
