import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLnk, splitCommandLine, windowsDirname } from "../lib/lnk.mjs";
import { NOTEPADPP_LNK, SEVEN_ZIP_LNK } from "./fixtures.mjs";

/* lib/lnk.mjs on a real shortcut (the one 7-Zip 23.01's installer writes under Wine 11) and on one built here with a
   working folder and arguments. */


/** A shortcut with LinkInfo (an ANSI local base path) and Unicode working folder and arguments. */
const built = (target, workingDir, args) => {
    const header = Buffer.alloc(76);
    header.writeUInt32LE(0x4c, 0);
    header.writeUInt32LE(0x2 | 0x10 | 0x20 | 0x80, 20);
    const path = Buffer.from(`${target}\0`, `latin1`);
    const info = Buffer.alloc(0x1c);
    const size = info.length + path.length + 1;
    info.writeUInt32LE(size, 0);
    info.writeUInt32LE(0x1c, 4);
    info.writeUInt32LE(0x1, 8);
    info.writeUInt32LE(0x1c, 16);
    info.writeUInt32LE(size - 1, 24);
    const string = (text) => {
        const count = Buffer.alloc(2);
        count.writeUInt16LE(text.length, 0);
        return Buffer.concat([count, Buffer.from(text, `utf16le`)]);
    };
    return Buffer.concat([header, info, path, Buffer.from([0]), string(workingDir), string(args)]);
};

test(`parseLnk reads the program a real Wine-written shortcut names`, () => {
    assert.deepEqual(parseLnk(SEVEN_ZIP_LNK), { target: `C:\\Program Files\\7-Zip\\7zFM.exe`, args: `` });
});

test(`parseLnk drops the NUL terminator Wine counts into each string, so no argument carries a null byte`, () => {
    assert.deepEqual(parseLnk(NOTEPADPP_LNK), {
        target: `C:\\Program Files\\Notepad++\\notepad++.exe`,
        args: ``,
        workingDir: `C:\\Program Files\\Notepad++`,
    });
});

test(`parseLnk reads a shortcut's working folder and arguments`, () => {
    assert.deepEqual(parseLnk(built(`C:\\Games\\Tool\\tool.exe`, `C:\\Games\\Tool\\data`, `-x "a b"`)), {
        target: `C:\\Games\\Tool\\tool.exe`,
        args: `-x "a b"`,
        workingDir: `C:\\Games\\Tool\\data`,
    });
});

test(`parseLnk answers undefined for what it cannot follow`, () => {
    assert.equal(parseLnk(Buffer.from(`not a shortcut`)), undefined);
    assert.equal(parseLnk(SEVEN_ZIP_LNK.subarray(0, 120)), undefined);
    assert.equal(parseLnk(built(`\\\\server\\share\\x.exe`, ``, ``)), undefined);
});

test(`splitCommandLine and windowsDirname`, () => {
    assert.deepEqual(splitCommandLine(`-x "a b" c  ""`), [`-x`, `a b`, `c`, ``]);
    assert.deepEqual(splitCommandLine(``), []);
    assert.equal(windowsDirname(`C:\\Program Files\\App\\app.exe`), `C:\\Program Files\\App`);
    assert.equal(windowsDirname(`C:\\app.exe`), `C:\\`);
});
