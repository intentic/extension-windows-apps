import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { errorMessage } from "@intentic/base/errors";
import type { ExtensionServerApi } from "@intentic/extension-api";
import { join } from "node:path";
import type { z } from "zod";
import { JobSchema, JobStatusFileSchema, type Job, type JobKind } from "../contract.js";
import { type BackendIO, cliPath, cliRun, spawnDetached } from "./cli.js";

// Long commands (`winapp get|install`, `games steam --install-only`, `winvm create`) outlive any request: each is a
// detached child whose `--status <file>` the CLI rewrites at every phase. This registry is the backend's memory of
// them — rebuilt from `<stateDir>/jobs/` on every refresh, so a backend reload loses nothing — plus the meta the
// status file cannot carry (kind, title, colour, catalog id) in `<id>.meta.json` beside it.

export interface JobMeta {
    readonly id: string;
    readonly kind: JobKind;
    readonly name: string;
    readonly title: string;
    readonly color: string;
    readonly catalogId?: string | undefined;
    // The detached child's pid, so a meta file whose status file never appeared can still say whether it lives.
    readonly pid?: number | undefined;
    readonly startedAt?: string | undefined;
}

export interface JobStart {
    readonly kind: JobKind;
    readonly name: string;
    readonly title: string;
    readonly color: string;
    readonly catalogId?: string | undefined;
    // The CLI and its arguments, without `--status`: the status path is appended here.
    readonly tool: "winapp" | "games" | "winvm";
    readonly args: readonly string[];
}

const TERMINAL = new Set(["done", "failed"]);
// How long an ended job stays in what the Apps view reads before it is forgotten with its files: a finished one long
// enough for the view to see it end, a failed one until someone dismisses it (a cancel) or a week passes.
const DONE_KEPT_MS = 5 * 60 * 1000;
const FAILED_KEPT_MS = 7 * 24 * 60 * 60 * 1000;
const JOB_ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

const pidAlive = (pid: number): boolean => {
    try {
        process.kill(pid, 0);
        return true;
    } catch (error) {
        // EPERM means it exists but is not ours to signal; ESRCH means it is gone.
        return (error as NodeJS.ErrnoException).code === "EPERM";
    }
};

export class Jobs {
    private readonly dir: string;
    private readonly jobs = new Map<string, Job>();
    private readonly pending = new Set<string>();
    private seq = 0;
    // Called whenever the running set may have changed, so the caller can re-take its work hold.
    onChange: (() => void) | undefined;

    constructor(
        private readonly api: ExtensionServerApi,
        private readonly io: BackendIO,
    ) {
        this.dir = join(api.stateDir, "jobs");
        try {
            mkdirSync(this.dir, { recursive: true });
        } catch (error) {
            api.log(`jobs: could not create ${this.dir}: ${errorMessage(error)}`);
        }
    }

    private metaPath(id: string): string {
        return join(this.dir, `${id}.meta.json`);
    }

    private statusPath(id: string): string {
        return join(this.dir, `${id}.json`);
    }

    private logPath(id: string): string {
        return join(this.dir, `${id}.log`);
    }

    private readMeta(id: string): JobMeta | undefined {
        try {
            const raw: unknown = JSON.parse(readFileSync(this.metaPath(id), "utf8"));
            if (typeof raw !== "object" || raw === null) {
                return undefined;
            }
            const meta = raw as Record<string, unknown>;
            if (typeof meta["id"] !== "string" || typeof meta["kind"] !== "string" || typeof meta["name"] !== "string") {
                return undefined;
            }
            return {
                id: meta["id"],
                kind: meta["kind"] as JobKind,
                name: meta["name"],
                title: typeof meta["title"] === "string" ? meta["title"] : meta["name"],
                color: typeof meta["color"] === "string" ? meta["color"] : "#888888",
                catalogId: typeof meta["catalogId"] === "string" ? meta["catalogId"] : undefined,
                pid: typeof meta["pid"] === "number" ? meta["pid"] : undefined,
                startedAt: typeof meta["startedAt"] === "string" ? meta["startedAt"] : undefined,
            };
        } catch {
            return undefined;
        }
    }

    // Starts a detached CLI job. The status file appears when the CLI writes it; until then the job reads as queued.
    start(spec: JobStart): Job {
        const id = `${spec.kind}-${spec.name.replaceAll(/[^a-zA-Z0-9._-]/g, "-").slice(0, 40)}-${Date.now().toString(36)}${(this.seq++).toString(36)}`;
        const statusPath = this.statusPath(id);
        const spawned = spawnDetached(this.io, this.api, {
            file: process.execPath,
            args: [cliPath(this.api.extensionDir, spec.tool), ...spec.args, "--status", statusPath],
            logPath: this.logPath(id),
        });
        const now = new Date().toISOString();
        const meta: JobMeta = {
            id,
            kind: spec.kind,
            name: spec.name,
            title: spec.title,
            color: spec.color,
            catalogId: spec.catalogId,
            pid: spawned,
            startedAt: now,
        };
        try {
            writeFileSync(this.metaPath(id), JSON.stringify(meta));
        } catch (error) {
            this.api.log(`jobs: could not write meta for ${id}: ${errorMessage(error)}`);
        }
        if (spawned === undefined) {
            // No process means no status file will ever appear: fail the row now rather than show it queued forever.
            writeFileSync(
                statusPath,
                JSON.stringify({
                    pid: 0,
                    name: spec.name,
                    phase: "failed",
                    startedAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    exitCode: 1,
                    error: "the command could not be started",
                }),
            );
        }
        const job: Job = {
            id,
            kind: spec.kind,
            name: spec.name,
            title: spec.title,
            color: spec.color,
            ...(spec.catalogId === undefined ? {} : { catalogId: spec.catalogId }),
            phase: "queued",
            interactive: false,
            startedAt: now,
            updatedAt: now,
            state: "running",
        };
        this.jobs.set(id, job);
        // No status file exists yet; without this the next refresh would read "not on disk" and drop the row.
        this.pending.add(id);
        this.onChange?.();
        return job;
    }

    // Re-reads every status file on disk. A status whose pid is gone while its phase is not done/failed is a job that
    // died with the backend or was killed outright: it is failed, and the file is rewritten so the next read agrees.
    async refresh(): Promise<readonly Job[]> {
        let names: string[];
        try {
            names = readdirSync(this.dir);
        } catch {
            return this.list();
        }
        const seen = new Set<string>();
        for (const file of names) {
            if (!file.endsWith(".json") || file.endsWith(".meta.json")) {
                continue;
            }
            const id = file.slice(0, -".json".length);
            seen.add(id);
            const statusPath = join(this.dir, file);
            let raw: unknown;
            try {
                raw = JSON.parse(readFileSync(statusPath, "utf8"));
            } catch {
                continue; // half-written or not JSON yet: the next refresh sees it whole
            }
            const parsed = JobStatusFileSchema.safeParse(raw);
            if (!parsed.success) {
                continue;
            }
            const status = parsed.data;
            const meta = this.readMeta(id);
            let phase = status.phase;
            let error = status.error;
            let state: Job["state"] = TERMINAL.has(phase) ? (phase === "done" ? "done" : "failed") : "running";
            if (!TERMINAL.has(phase) && !pidAlive(status.pid)) {
                phase = "failed";
                error = "stopped unexpectedly";
                state = "failed";
                try {
                    writeFileSync(statusPath, JSON.stringify({ ...status, phase, error, updatedAt: new Date().toISOString() }));
                } catch {
                    // The row still fails in memory; only the on-disk rewrite is best-effort.
                }
            }
            const job: Job = {
                id,
                kind: meta?.kind ?? "install",
                name: status.name || meta?.name || id,
                title: meta?.title ?? status.name ?? id,
                color: meta?.color ?? "#888888",
                ...(meta?.catalogId === undefined ? {} : { catalogId: meta.catalogId }),
                phase,
                ...(status.progress === undefined ? {} : { progress: status.progress }),
                interactive: status.interactive,
                ...(status.windowClass === undefined ? {} : { windowClass: status.windowClass }),
                startedAt: status.startedAt,
                updatedAt: status.updatedAt,
                state,
                ...(error === undefined ? {} : { error }),
            };
            // zod check keeps a drifted file from producing a row the view cannot parse.
            const checked = JobSchema.safeParse(job);
            if (checked.success) {
                this.jobs.set(id, checked.data);
                this.pending.delete(id);
            }
        }
        // A meta file with no status file beside it: the CLI never wrote one. Its pid still says whether it lives —
        // alive reads as queued (the status is on its way), dead is failed outright, written down so it stays failed.
        for (const file of names) {
            if (!file.endsWith(".meta.json") || seen.has(file.slice(0, -".meta.json".length))) {
                continue;
            }
            const id = file.slice(0, -".meta.json".length);
            const meta = this.readMeta(id);
            if (meta === undefined) {
                continue;
            }
            seen.add(id);
            this.pending.delete(id);
            if (meta.pid !== undefined && pidAlive(meta.pid)) {
                const now = new Date().toISOString();
                this.jobs.set(id, {
                    id,
                    kind: meta.kind,
                    name: meta.name,
                    title: meta.title,
                    color: meta.color,
                    ...(meta.catalogId === undefined ? {} : { catalogId: meta.catalogId }),
                    phase: "queued",
                    interactive: false,
                    startedAt: meta.startedAt ?? now,
                    updatedAt: now,
                    state: "running",
                });
                continue;
            }
            const now = new Date().toISOString();
            try {
                writeFileSync(
                    this.statusPath(id),
                    JSON.stringify({
                        pid: meta.pid ?? 0,
                        name: meta.name,
                        phase: "failed",
                        startedAt: meta.startedAt ?? now,
                        updatedAt: now,
                        exitCode: 1,
                        error: "stopped unexpectedly",
                    }),
                );
            } catch {
                // The row still fails in memory; only the on-disk record is best-effort.
            }
            this.jobs.set(id, {
                id,
                kind: meta.kind,
                name: meta.name,
                title: meta.title,
                color: meta.color,
                ...(meta.catalogId === undefined ? {} : { catalogId: meta.catalogId }),
                phase: "failed",
                interactive: false,
                startedAt: meta.startedAt ?? now,
                updatedAt: now,
                state: "failed",
                error: "stopped unexpectedly",
            });
        }
        for (const id of [...this.jobs.keys()]) {
            if (!seen.has(id) && !this.pending.has(id)) {
                this.jobs.delete(id);
            }
        }
        this.prune();
        this.onChange?.();
        return this.list();
    }

    // Forgets ended jobs past their keeping time (DONE_KEPT_MS, FAILED_KEPT_MS), files and all.
    private prune(now = Date.now()): void {
        for (const job of this.jobs.values()) {
            const age = now - Date.parse(job.updatedAt);
            if ((job.state === "done" && age > DONE_KEPT_MS) || (job.state === "failed" && age > FAILED_KEPT_MS)) {
                this.forgetFiles(job.id);
                this.jobs.delete(job.id);
            }
        }
    }

    list(): Job[] {
        return [...this.jobs.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    }

    running(): boolean {
        return this.list().some((job) => job.state === "running");
    }

    find(id: string): Job | undefined {
        return this.jobs.get(id);
    }

    // Kills the job's whole process group (the spawn was detached, so the pgid is the pid in its status file), then
    // removes the half-made prefix for installs so a retry starts clean.
    async cancel(id: string): Promise<boolean> {
        const status = this.readStatus(id);
        const meta = this.readMeta(id);
        // The status file's pid is the CLI's; a job whose status never appeared still has the spawned pid in its meta.
        const pid = status !== undefined && !TERMINAL.has(status.phase) ? status.pid : meta?.pid;
        const alive = status !== undefined ? !TERMINAL.has(status.phase) : true;
        if (pid !== undefined && alive && pidAlive(pid)) {
            try {
                process.kill(-pid, "SIGKILL");
            } catch {
                try {
                    process.kill(pid, "SIGKILL");
                } catch {
                    // Already gone.
                }
            }
        }
        // A press drawn from an older poll can land after the install finished: what it installed stays.
        if (meta?.kind === "install" && status?.phase !== "done") {
            await cliRun(this.io, this.api, "winapp", ["remove", meta.name, "--yes"], 60_000);
        }
        this.forgetFiles(id);
        this.pending.delete(id);
        await this.refresh();
        return true;
    }

    // Forgets a finished job's row and its files.
    async dismiss(id: string): Promise<boolean> {
        const job = this.find(id);
        if (job !== undefined && job.state === "running") {
            return false;
        }
        this.forgetFiles(id);
        this.jobs.delete(id);
        this.pending.delete(id);
        this.onChange?.();
        return true;
    }

    private readStatus(id: string): z.infer<typeof JobStatusFileSchema> | undefined {
        try {
            const parsed = JobStatusFileSchema.safeParse(JSON.parse(readFileSync(this.statusPath(id), "utf8")));
            return parsed.success ? parsed.data : undefined;
        } catch {
            return undefined;
        }
    }

    private forgetFiles(id: string): void {
        for (const suffix of [".json", ".meta.json", ".log"]) {
            try {
                rmSync(join(this.dir, `${id}${suffix}`), { force: true });
            } catch {
                // Best-effort cleanup.
            }
        }
    }

    logTail(id: string, bytes = 24_000): string {
        try {
            const text = readFileSync(this.logPath(id), "utf8");
            return text.length <= bytes ? text : text.slice(-bytes);
        } catch {
            return "";
        }
    }

    // Only an id this registry could have made (start's alphabet): one with a slash would name files outside its folder.
    hasId(id: string): boolean {
        if (!JOB_ID.test(id)) {
            return false;
        }
        return existsSync(this.statusPath(id)) || existsSync(this.metaPath(id)) || this.jobs.has(id);
    }
}
