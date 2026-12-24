import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { HostClass, ResultLine, Tier } from "../contract.js";
import { CompatReports, foldRecords } from "./reports.js";
import { StateReader } from "./state.js";
import { Jobs } from "./jobs.js";
import { appsDir, doctorExec, fakeDirs, makeApi, makeIo } from "./testkit.js";
import type { BackendIO } from "./cli.js";

// The opt-in compatibility reports: foldRecords is pure and checked line by line; tick() is checked against a fake
// api (settings, document, identity.sign) and a fake fetch — the cursor must only move when the platform answered.

// install and run share one results-log variant (op: "install" | "run"), so the helpers name their own line types;
// both are assignable to ResultLine.
interface InstallRunFields {
    readonly at: string;
    readonly runId: string;
    readonly app: string;
    readonly catalogId?: string | undefined;
    readonly tier: Tier;
    readonly host: HostClass;
    readonly wine?: string | undefined;
    readonly exitCode: number | null;
    readonly durationMs: number;
}

const run = (over: Partial<InstallRunFields> = {}): ResultLine => ({
    op: `run`,
    at: `2026-12-08T00:00:00.000Z`,
    runId: `run-1`,
    app: `notepadpp`,
    catalogId: `notepadpp`,
    tier: `wine`,
    host: `cpu`,
    wine: `wine-11.0`,
    exitCode: 0,
    durationMs: 1000,
    ...over,
});

const install = (over: Partial<InstallRunFields> = {}): ResultLine => ({
    op: `install`,
    at: `2026-12-08T00:00:00.000Z`,
    runId: `inst-1`,
    app: `notepadpp`,
    catalogId: `notepadpp`,
    tier: `wine`,
    host: `cpu`,
    exitCode: 0,
    durationMs: 1000,
    ...over,
});

const window = (runId: string): ResultLine => ({ op: `window`, at: `2026-12-08T00:00:01.000Z`, runId, app: `notepadpp` });

describe(`foldRecords`, () => {
    it(`keeps only lines that name a catalogId: a custom app's name never leaves the sandbox`, () => {
        const { records } = foldRecords([install({ catalogId: undefined, app: `my-private-app` }), run({ catalogId: undefined })]);
        expect(records).toEqual([]);
    });

    it(`counts an install ok on exit 0, and a run ok only when its window was seen — in either order in the batch`, () => {
        const { records } = foldRecords([install(), run({ runId: `r-window-after` }), window(`r-window-after`), run({ runId: `r-no-window` })]);
        expect(records.map((record) => [record.op, record.ok])).toEqual([
            [`install`, true],
            [`run`, true],
            [`run`, false],
        ]);
    });

    it(`counts a run ok when its window was seen in an earlier batch, carried by the cursor`, () => {
        const { records } = foldRecords([run({ runId: `r-old` })], [`r-old`]);
        expect(records[0]?.ok).toBe(true);
    });

    it(`fails a run on a nonzero exit even when its window showed`, () => {
        const { records } = foldRecords([run({ exitCode: 1 }), window(`run-1`)]);
        expect(records[0]?.ok).toBe(false);
    });

    it(`carries the catalogId's last rating word in the batch, and an unrate clears it`, () => {
        const rated = foldRecords([install(), { op: `rating`, at: `2026-12-08T00:01:00.000Z`, app: `notepadpp`, catalogId: `notepadpp`, value: `up` }]);
        expect(rated.records[0]?.rating).toBe(`up`);
        const cleared = foldRecords([
            install(),
            { op: `rating`, at: `2026-12-08T00:01:00.000Z`, app: `notepadpp`, catalogId: `notepadpp`, value: `down` },
            { op: `unrate`, at: `2026-12-08T00:02:00.000Z`, app: `notepadpp`, catalogId: `notepadpp` },
        ]);
        expect(cleared.records[0]?.rating).toBeUndefined();
        // A rating for a different catalogId, or none at all, does not leak onto this entry's record.
        const other = foldRecords([install(), { op: `rating`, at: `2026-12-08T00:01:00.000Z`, app: `x`, catalogId: `other`, value: `up` }]);
        expect(other.records[0]?.rating).toBeUndefined();
    });

    it(`keeps window run ids bounded for the cursor`, () => {
        const lines = Array.from({ length: 1_100 }, (_, index) => window(`w-${index}`));
        const { windowRunIds } = foldRecords(lines);
        expect(windowRunIds).toHaveLength(1_000);
        expect(windowRunIds.at(-1)).toBe(`w-1099`);
    });
});

// --- tick() against the fake api ---

const reportsFor = (dirs: ReturnType<typeof fakeDirs>, io: BackendIO, settings: Record<string, string | number | boolean>) => {
    const fake = makeApi({ dirs, settings });
    const state = new StateReader(fake.api, io, {} as Jobs);
    return { fake, reports: new CompatReports(fake.api, io, state) };
};

const writeResults = (dirs: ReturnType<typeof fakeDirs>, lines: readonly ResultLine[]): void => {
    const dir = appsDir(dirs);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `results.jsonl`), lines.map((line) => JSON.stringify(line)).join(`\n`) + `\n`);
};

describe(`CompatReports.tick`, () => {
    it(`reads nothing, signs nothing and fetches nothing while shareResults is off`, async () => {
        const dirs = fakeDirs();
        writeResults(dirs, [install()]);
        const fetches: string[] = [];
        const { io } = makeIo({ answer: doctorExec(dirs) }, { fetch: async (url) => { fetches.push(String(url)); return new Response(`{}`, { status: 200 }); } });
        const { fake, reports } = reportsFor(dirs, io, {});
        await reports.tick();
        expect(fake.signCalls).toEqual([]);
        expect(fetches).toEqual([]);
        expect(fake.documents.size).toBe(0);
    });

    it(`signs the folded batch and POSTs it, then advances the cursor past the lines it sent`, async () => {
        const dirs = fakeDirs();
        writeResults(dirs, [install(), run({ runId: `r-1` }), window(`r-1`)]);
        const posts: { url: string; body: { payload: { records: { op: string; ok: boolean }[] }; signed: unknown } }[] = [];
        const { io } = makeIo({ answer: doctorExec(dirs) }, {
            fetch: async (url, init) => {
                posts.push({ url: String(url), body: JSON.parse(String(init?.body)) });
                return new Response(`{}`, { status: 200 });
            },
        });
        const { fake, reports } = reportsFor(dirs, io, { shareResults: true });
        await reports.tick();
        expect(fake.signCalls).toHaveLength(1);
        expect(fake.signCalls[0]?.purpose).toBe(`compat-report`);
        expect(posts).toHaveLength(1);
        expect(posts[0]?.url).toMatch(/\/compat\/reports$/);
        expect(posts[0]?.body.payload.records.map((record) => record.ok)).toEqual([true, true]);
        expect(posts[0]?.body.signed).toBeDefined();
        const cursor = fake.documents.get(`compat-reports.json`) as { offset: number; windowRunIds: string[] };
        expect(cursor.offset).toBeGreaterThan(0);
        expect(cursor.windowRunIds).toContain(`r-1`);
        // The next tick finds nothing new: no second POST.
        await reports.tick();
        expect(posts).toHaveLength(1);
    });

    it(`keeps the cursor when the platform refuses, so the same batch retries next tick`, async () => {
        const dirs = fakeDirs();
        writeResults(dirs, [install()]);
        let status = 500;
        const { io } = makeIo({ answer: doctorExec(dirs) }, { fetch: async () => new Response(`no`, { status }) });
        const { fake, reports } = reportsFor(dirs, io, { shareResults: true });
        await reports.tick();
        expect(fake.documents.size).toBe(0);
        status = 200;
        await reports.tick();
        expect(fake.documents.get(`compat-reports.json`)).toBeDefined();
    });

    it(`keeps the cursor when the fetch itself fails`, async () => {
        const dirs = fakeDirs();
        writeResults(dirs, [install()]);
        const { io } = makeIo({ answer: doctorExec(dirs) }, { fetch: async () => { throw new Error(`offline`); } });
        const { fake, reports } = reportsFor(dirs, io, { shareResults: true });
        await reports.tick();
        expect(fake.documents.size).toBe(0);
    });

    it(`advances the cursor past lines that report nothing, without a POST`, async () => {
        const dirs = fakeDirs();
        // Only a custom app's run (no catalogId) and a bare window line: nothing to send.
        writeResults(dirs, [run({ catalogId: undefined, app: `my-app` }), window(`r-x`)]);
        let posts = 0;
        const { io } = makeIo({ answer: doctorExec(dirs) }, { fetch: async () => { posts++; return new Response(`{}`, { status: 200 }); } });
        const { fake, reports } = reportsFor(dirs, io, { shareResults: true });
        await reports.tick();
        expect(posts).toBe(0);
        expect(fake.signCalls).toEqual([]);
        const cursor = fake.documents.get(`compat-reports.json`) as { offset: number; windowRunIds: string[] };
        expect(cursor.offset).toBeGreaterThan(0);
        expect(cursor.windowRunIds).toContain(`r-x`);
    });
});

// The platform takes what COMPAT_REPORT_MAX_RECORDS and its record schema allow (api-contract compat-schemas.ts) and
// answers anything else 400; a batch it refuses stays for the next tick, so one it can never take would stop every
// report after it.
describe(`CompatReports.tick against the platform's limits`, () => {
    const platform = (posts: { records: { wine?: string }[] }[]) => async (_url: unknown, init?: RequestInit): Promise<Response> => {
        const { payload } = JSON.parse(String(init?.body)) as { payload: { records: { wine?: string }[] } };
        posts.push(payload);
        const fits = payload.records.length <= 500 && payload.records.every((record) => record.wine === undefined || record.wine.length <= 32);
        return new Response(`{}`, { status: fits ? 200 : 400 });
    };

    it(`sends a backlog larger than one report in reports the platform takes`, async () => {
        const dirs = fakeDirs();
        writeResults(dirs, Array.from({ length: 501 }, (_, n) => install({ runId: `inst-${n}` })));
        const posts: { records: { wine?: string }[] }[] = [];
        const { io } = makeIo({ answer: doctorExec(dirs) }, { fetch: platform(posts) });
        const { reports } = reportsFor(dirs, io, { shareResults: true });
        await reports.tick();
        await reports.tick();
        await reports.tick();
        expect(posts.every((payload) => payload.records.length <= 500)).toBe(true);
        expect(posts.reduce((sum, payload) => sum + payload.records.length, 0)).toBe(501);
    });

    it(`sends a wine version no longer than the platform keeps`, async () => {
        const dirs = fakeDirs();
        writeResults(dirs, [run({ runId: `r-1`, wine: `wine-10.0-rc5-staging-tkg-ntsync (Staging)` }), window(`r-1`)]);
        const posts: { records: { wine?: string }[] }[] = [];
        const { io } = makeIo({ answer: doctorExec(dirs) }, { fetch: platform(posts) });
        const { fake, reports } = reportsFor(dirs, io, { shareResults: true });
        await reports.tick();
        expect(posts[0]?.records[0]?.wine?.length).toBeLessThanOrEqual(32);
        expect((fake.documents.get(`compat-reports.json`) as { offset: number } | undefined)?.offset ?? 0).toBeGreaterThan(0);
    });

    // appendResult writes each line whole with its newline: text past the last newline is a line still being written.
    it(`leaves a line still being appended for the next tick instead of losing it`, async () => {
        const dirs = fakeDirs();
        const dir = appsDir(dirs);
        mkdirSync(dir, { recursive: true });
        const second = JSON.stringify(install({ runId: `inst-2` }));
        writeFileSync(join(dir, `results.jsonl`), `${JSON.stringify(install())}\n${second.slice(0, 20)}`);
        const posts: { records: { wine?: string }[] }[] = [];
        const { io } = makeIo({ answer: doctorExec(dirs) }, { fetch: platform(posts) });
        const { reports } = reportsFor(dirs, io, { shareResults: true });
        await reports.tick();
        writeFileSync(join(dir, `results.jsonl`), `${JSON.stringify(install())}\n${second}\n`);
        await reports.tick();
        expect(posts.map((payload) => payload.records.length)).toEqual([1, 1]);
    });
});
