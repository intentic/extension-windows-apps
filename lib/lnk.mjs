// @ts-check
/* Windows shortcuts (.lnk, the MS-SHLLINK format): the program a Start-menu shortcut starts, its arguments and its
   working folder. winapp starts a shortcut's program itself because Wine's `start /wait` hands a .lnk to the shell and
   returns at once, with a status that says nothing about the program (Wine 11 answers 4 while the program still runs). */
import { readFileSync } from "node:fs";

const HAS_ID_LIST = 0x1;
const HAS_LINK_INFO = 0x2;
const IS_UNICODE = 0x80;
// The StringData fields, in the order they follow the header, each present when its flag is set.
const STRINGS = /** @type {const} */ ([
    [0x4, "name"],
    [0x8, "relativePath"],
    [0x10, "workingDir"],
    [0x20, "args"],
    [0x40, "icon"],
]);

/** @typedef {{ target: string, args: string, workingDir?: string }} Shortcut */

/**
 * The local program a shortcut points at, or undefined for one that names no local path (a network share, a shell
 * folder) or is not a shortcut at all. @param {Buffer} data @returns {Shortcut | undefined}
 */
export const parseLnk = (data) => {
    try {
        if (data.length < 76 || data.readUInt32LE(0) !== 0x4c) {
            return undefined;
        }
        const flags = data.readUInt32LE(20);
        let at = 76;
        if ((flags & HAS_ID_LIST) !== 0) {
            at += 2 + data.readUInt16LE(at);
        }
        /** @param {number} offset */
        const ansi = (offset) => {
            const end = data.indexOf(0, offset);
            return data.toString("latin1", offset, end === -1 ? data.length : end);
        };
        /** @param {number} offset */
        const wide = (offset) => {
            let end = offset;
            while (end + 1 < data.length && data.readUInt16LE(end) !== 0) {
                end += 2;
            }
            return data.toString("utf16le", offset, end);
        };
        let target;
        if ((flags & HAS_LINK_INFO) !== 0) {
            const info = at;
            const size = data.readUInt32LE(info);
            const headerSize = data.readUInt32LE(info + 4);
            // VolumeIDAndLocalBasePath: the target is on a local drive, its path the base path plus the common suffix.
            if ((data.readUInt32LE(info + 8) & 0x1) !== 0) {
                const unicodeBase = headerSize >= 0x24 ? data.readUInt32LE(info + 28) : 0;
                const unicodeSuffix = headerSize >= 0x24 ? data.readUInt32LE(info + 32) : 0;
                const base = unicodeBase !== 0 ? wide(info + unicodeBase) : ansi(info + data.readUInt32LE(info + 16));
                const suffix = unicodeSuffix !== 0 ? wide(info + unicodeSuffix) : ansi(info + data.readUInt32LE(info + 24));
                target = suffix === "" ? base : `${base.replace(/\\$/, "")}\\${suffix}`;
            }
            at = info + size;
        }
        const unicode = (flags & IS_UNICODE) !== 0;
        /** @type {Partial<Record<(typeof STRINGS)[number][1], string>>} */
        const strings = {};
        for (const [bit, key] of STRINGS) {
            if ((flags & bit) !== 0) {
                const count = data.readUInt16LE(at);
                at += 2;
                const bytes = unicode ? count * 2 : count;
                // Wine counts the NUL terminator into each field (the spec says it has none): cut there, or the
                // argument list carries a null byte and spawn refuses it.
                strings[key] = data.toString(unicode ? "utf16le" : "latin1", at, at + bytes).replace(/\0[\s\S]*$/, "");
                at += bytes;
            }
        }
        if (target === undefined || !/^[a-zA-Z]:\\/.test(target)) {
            return undefined;
        }
        return { target, args: strings.args ?? "", ...(strings.workingDir ? { workingDir: strings.workingDir } : {}) };
    } catch {
        // cut short or malformed: not a shortcut we can follow
        return undefined;
    }
};

/** @param {string} path @returns {Shortcut | undefined} */
export const readLnk = (path) => {
    try {
        return parseLnk(readFileSync(path));
    } catch {
        return undefined;
    }
};

/** A Windows command line as arguments: split on spaces outside double quotes, the quotes dropped. @param {string} line */
export const splitCommandLine = (line) => {
    /** @type {string[]} */
    const args = [];
    let current = "";
    let quoted = false;
    let any = false;
    for (const char of line) {
        if (char === '"') {
            quoted = !quoted;
            any = true;
        } else if (/\s/.test(char) && !quoted) {
            if (any) {
                args.push(current);
            }
            current = "";
            any = false;
        } else {
            current += char;
            any = true;
        }
    }
    if (any) {
        args.push(current);
    }
    return args;
};

/** The folder a Windows path is in: "C:\\Program Files\\App" for "C:\\Program Files\\App\\app.exe", "C:\\" for "C:\\app.exe". @param {string} path */
export const windowsDirname = (path) => {
    const dir = path.replace(/\\[^\\]*$/, "");
    return /^[a-zA-Z]:$/.test(dir) ? `${dir}\\` : dir;
};
