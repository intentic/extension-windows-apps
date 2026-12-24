import { mkdirSync, readFileSync } from "node:fs";
import type { ExtensionServerApi } from "@intentic/extension-api";
import { join } from "node:path";
import { ResultLineSchema, type ResultLine, type WinappDoctor } from "../contract.js";
import { resultsPath } from "./launch.js";

// The apps' own state inside the workspace: `.intentic/local/windows-apps`, which the CLIs resolve the same way
// (lib/common.mjs stateDir(): WINDOWS_APPS_HOME, else this path). What is user-visible about runs (results.jsonl)
// lives here, never in the extension's stateDir, so it survives an extension reload and is what the opt-in reports read.

export const localAppsDir = (api: Pick<ExtensionServerApi, "workspaceRoot">, doctor?: WinappDoctor | undefined): string =>
    doctor?.stateDir ?? join(api.workspaceRoot, ".intentic", "local", "windows-apps");

// Every parseable line of results.jsonl, oldest first. A torn last line (a run killed mid-append) is skipped, and a
// missing file is an empty log, not an error.
export const readResultLines = (dir: string): ResultLine[] => {
    let text: string;
    try {
        text = readFileSync(resultsPath(dir), "utf8");
    } catch {
        return [];
    }
    const lines: ResultLine[] = [];
    for (const raw of text.split("\n")) {
        const trimmed = raw.trim();
        if (trimmed === "") {
            continue;
        }
        try {
            const parsed = ResultLineSchema.safeParse(JSON.parse(trimmed));
            if (parsed.success) {
                lines.push(parsed.data);
            }
        } catch {
            // Not JSON: a torn write. The next line is whole.
        }
    }
    return lines;
};

// Byte offset results.jsonl had when last read, for the compat reports' cursor (reports.ts).
export const resultsSize = (dir: string): number => {
    try {
        return readFileSync(resultsPath(dir), "utf8").length;
    } catch {
        return 0;
    }
};

// The lines past `offset` and the offset to resume from: a shrunken file (rotated by hand) restarts at zero.
// `ends[i]` is the offset just past `lines[i]`, for a reader that takes only part of what is new. Text past the last
// newline is a line still being appended (appendResult writes each line whole with its newline): it is left for the
// next read rather than counted and lost.
export const readResultLinesSince = (dir: string, offset: number): { lines: ResultLine[]; ends: number[]; offset: number } => {
    let text: string;
    try {
        text = readFileSync(resultsPath(dir), "utf8");
    } catch {
        return { lines: [], ends: [], offset };
    }
    const from = offset > text.length ? 0 : offset;
    const lines: ResultLine[] = [];
    const ends: number[] = [];
    let start = from;
    for (let newline = text.indexOf("\n", start); newline !== -1; newline = text.indexOf("\n", start)) {
        const trimmed = text.slice(start, newline).trim();
        start = newline + 1;
        if (trimmed === "") {
            continue;
        }
        try {
            const parsed = ResultLineSchema.safeParse(JSON.parse(trimmed));
            if (parsed.success) {
                lines.push(parsed.data);
                ends.push(start);
            }
        } catch {
            // A torn line (a run killed mid-append, the next line glued on): skipped, and past it the log reads on.
        }
    }
    return { lines, ends, offset: start };
};

export const ensureLocalDir = (dir: string): void => {
    try {
        mkdirSync(dir, { recursive: true });
    } catch {
        // The append or the CLI's own write reports the real problem.
    }
};
