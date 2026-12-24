import { readFileSync } from "node:fs";
import type { Disposable, ExtensionServerApi, ServerDocument, StoredJson } from "@intentic/extension-api";
import { join } from "node:path";
import { z } from "zod";
import type { HostClass, ResultLine, Tier } from "../contract.js";
import { compatBase } from "./catalog.js";
import type { BackendIO } from "./cli.js";
import { readResultLinesSince } from "./local.js";
import type { StateReader } from "./state.js";

// The opt-in compatibility reports: while the `shareResults` setting is on, every ten minutes and on enable the
// backend reads results.jsonl past a cursor kept in api.document, keeps only the lines that name a catalogId (never
// a custom app's name, a path, or anything a person typed), folds them into records, signs the batch as this
// sandbox and POSTs it to the platform's /compat/reports. A failed POST keeps the cursor, so the batch retries;
// the setting off means nothing is read, sent, or even folded.

const REPORT_INTERVAL_MS = 10 * 60 * 1000;
// Window run ids carried in the cursor doc, so a run whose window line landed in an earlier batch still counts ok.
const WINDOW_IDS_KEPT = 1_000;
// What the platform takes (api-contract compat-schemas.ts): records per report, and characters of a wine version.
const COMPAT_REPORT_MAX_RECORDS = 500;
const WINE_MAX = 32;

// A type alias, not an interface: the sign call's payload is JSONType, which object literal types satisfy and
// interfaces do not (no implicit index signature).
export type CompatRecord = {
    readonly catalogId: string;
    readonly op: "install" | "run";
    readonly tier: Tier;
    readonly host: HostClass;
    readonly wine?: string | undefined;
    readonly ok: boolean;
    readonly rating?: "up" | "down" | undefined;
};

export interface FoldedBatch {
    readonly records: CompatRecord[];
    // Every window run id known after this batch (the carried ones plus the batch's), for the next fold.
    readonly windowRunIds: string[];
}

// The fold the reports send: one record per install/run line that names a catalogId. Two passes, because the log is
// not ordered: a `window` line can land after its run's line (the watcher polls for a minute), and a rating's "last
// word" is the batch's, not the moment it was written. `ok` is exit 0 — and for a run, a window seen for its runId
// anywhere in the batch or carried in the cursor (window lines carry no catalogId, which is why they are correlated
// by runId, never by name). `rating` is the catalogId's last word in the batch: up/down, or absent once an unrate
// cleared it.
export const foldRecords = (lines: readonly ResultLine[], carriedWindowIds: readonly string[] = []): FoldedBatch => {
    const windowRunIds = [...carriedWindowIds];
    const windowSeen = new Set(windowRunIds);
    const rating = new Map<string, "up" | "down">();
    const runs: { line: Extract<ResultLine, { op: "install" | "run" }>; catalogId: string }[] = [];
    for (const line of lines) {
        if (line.op === "window") {
            if (!windowSeen.has(line.runId)) {
                windowSeen.add(line.runId);
                windowRunIds.push(line.runId);
            }
            continue;
        }
        if (line.op === "rating") {
            if (line.catalogId !== undefined) {
                rating.set(line.catalogId, line.value);
            }
            continue;
        }
        if (line.op === "unrate") {
            if (line.catalogId !== undefined) {
                rating.delete(line.catalogId);
            }
            continue;
        }
        if (line.catalogId === undefined) {
            continue; // a custom app's name never leaves the sandbox
        }
        runs.push({ line, catalogId: line.catalogId });
    }
    const records: CompatRecord[] = runs.map(({ line, catalogId }) => {
        const value = rating.get(catalogId);
        return {
            catalogId,
            op: line.op,
            tier: line.tier,
            host: line.host,
            ...(line.wine === undefined ? {} : { wine: line.wine.slice(0, WINE_MAX) }),
            ok: line.exitCode === 0 && (line.op === "install" || windowSeen.has(line.runId)),
            ...(value === undefined ? {} : { rating: value }),
        };
    });
    return { records, windowRunIds: windowRunIds.slice(-WINDOW_IDS_KEPT) };
};

// The lines one report carries: up to COMPAT_REPORT_MAX_RECORDS install/run records, the rest left for the next tick
// (the platform refuses a larger report, and a refused batch is retried as it stands).
const batchOf = (read: { lines: readonly ResultLine[]; ends: readonly number[]; offset: number }): { lines: ResultLine[]; offset: number } => {
    let reported = 0;
    for (const [index, line] of read.lines.entries()) {
        if ((line.op === "install" || line.op === "run") && line.catalogId !== undefined && ++reported > COMPAT_REPORT_MAX_RECORDS) {
            return { lines: read.lines.slice(0, index), offset: read.ends[index - 1] ?? read.offset };
        }
    }
    return { lines: [...read.lines], offset: read.offset };
};

const CursorSchema = z.object({
    offset: z.number().int().nonnegative(),
    windowRunIds: z.array(z.string()).default([]),
});
type CompatCursor = z.infer<typeof CursorSchema>;

const emptyCursor = (): CompatCursor => ({ offset: 0, windowRunIds: [] });

export class CompatReports {
    private readonly document: ServerDocument<CompatCursor>;
    private readonly version: string;
    private timer: ReturnType<typeof setInterval> | undefined;
    private listening: Disposable | undefined;
    private ticking = false;

    constructor(
        private readonly api: ExtensionServerApi,
        private readonly io: BackendIO,
        private readonly state: StateReader,
    ) {
        this.document = api.document<CompatCursor>("compat-reports.json", {
            parse: (raw: StoredJson) => {
                const parsed = CursorSchema.safeParse(raw);
                return parsed.success ? parsed.data : undefined;
            },
            fallback: emptyCursor,
        });
        this.version = this.readVersion();
    }

    private readVersion(): string {
        try {
            const manifest = JSON.parse(readFileSync(join(this.api.extensionDir, "intentic-extension.json"), "utf8")) as { version?: unknown };
            return typeof manifest.version === "string" ? manifest.version : "0.0.0";
        } catch {
            return "0.0.0";
        }
    }

    private async enabled(): Promise<boolean> {
        try {
            return (await this.api.settings.get())["shareResults"] === true;
        } catch (error) {
            this.api.log(`shareResults setting: ${error instanceof Error ? error.message : String(error)}`);
            return false;
        }
    }

    // One pass: read past the cursor, fold, sign, POST. Every failure keeps the cursor where it was, so the next
    // tick retries the same batch; a batch with nothing reportable still advances the cursor.
    async tick(): Promise<void> {
        if (this.ticking || !(await this.enabled())) {
            return;
        }
        this.ticking = true;
        try {
            const dir = await this.state.localDir();
            const cursor = await this.document.read();
            const { lines, offset } = batchOf(readResultLinesSince(dir, cursor.offset));
            const folded = foldRecords(lines, cursor.windowRunIds);
            if (folded.records.length === 0) {
                if (offset !== cursor.offset || folded.windowRunIds.length !== cursor.windowRunIds.length) {
                    await this.document.update(() => ({ offset, windowRunIds: folded.windowRunIds }));
                }
                return;
            }
            const payload = { v: 1 as const, extension: "intentic.windows-apps", version: this.version, records: folded.records };
            try {
                const signed = await this.api.identity.sign("compat-report", payload);
                const response = await this.io.fetch(`${compatBase()}/compat/reports`, {
                    method: "POST",
                    headers: { "content-type": "application/json", accept: "application/json" },
                    body: JSON.stringify({ payload, signed }),
                    signal: AbortSignal.timeout(15_000),
                });
                if (!response.ok) {
                    this.api.log(`compat/reports: HTTP ${response.status}; the batch stays for the next tick`);
                    return;
                }
            } catch (error) {
                this.api.log(`compat/reports: ${error instanceof Error ? error.message : String(error)}; the batch stays for the next tick`);
                return;
            }
            await this.document.update(() => ({ offset, windowRunIds: folded.windowRunIds }));
        } finally {
            this.ticking = false;
        }
    }

    // The ten-minute cadence plus a run on enable: at activation when the setting is already on, and on every change
    // that flips it on. Off means the timer still ticks but reads nothing — the check is the setting itself.
    start(): void {
        void this.tick().catch((error: unknown) => this.api.log(`compat reports: ${error instanceof Error ? error.message : String(error)}`));
        this.timer = setInterval(() => {
            void this.tick().catch((error: unknown) => this.api.log(`compat reports: ${error instanceof Error ? error.message : String(error)}`));
        }, REPORT_INTERVAL_MS);
        this.timer.unref?.();
        this.listening = this.api.settings.onDidChange((keys) => {
            if (keys.includes("shareResults")) {
                void this.tick().catch((error: unknown) => this.api.log(`compat reports: ${error instanceof Error ? error.message : String(error)}`));
            }
        });
    }

    stop(): void {
        if (this.timer !== undefined) {
            clearInterval(this.timer);
            this.timer = undefined;
        }
        this.listening?.dispose();
        this.listening = undefined;
    }
}
