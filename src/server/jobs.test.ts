import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { ExtensionServerApi } from "@intentic/extension-api";
import { Jobs, type JobMeta } from "./jobs.js";
import { makeIo } from "./testkit.js";

// The job registry is rebuilt from `<stateDir>/jobs/` on every refresh: these tests write the files a CLI leaves
// (status + meta) and check what a fresh Jobs makes of them — the case that matters is a backend reload mid-install.

const apiFor = (stateDir: string): ExtensionServerApi =>
    ({ stateDir, workspaceRoot: stateDir, extensionDir: join(stateDir, `ext`), log: () => undefined }) as unknown as ExtensionServerApi;

const deadPid = (): number => {
    const child = spawnSync(process.execPath, [`-e`, `0`]);
    return child.pid ?? 0;
};

const meta = (over: Partial<JobMeta> = {}): JobMeta => ({
    id: `install-demo-abc`,
    kind: `install`,
    name: `demo`,
    title: `Install demo`,
    color: `#123456`,
    catalogId: `demo-entry`,
    pid: deadPid(),
    startedAt: new Date().toISOString(),
    ...over,
});

const status = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
    pid: deadPid(),
    name: `demo`,
    phase: `download`,
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...over,
});

const writeJob = (dir: string, id: string, files: { meta?: JobMeta; status?: Record<string, unknown> }): void => {
    mkdirSync(dir, { recursive: true });
    if (files.meta !== undefined) {
        writeFileSync(join(dir, `${id}.meta.json`), JSON.stringify(files.meta));
    }
    if (files.status !== undefined) {
        writeFileSync(join(dir, `${id}.json`), JSON.stringify(files.status));
    }
};

describe(`Jobs`, () => {
    it(`keeps a job it just started through refreshes before the CLI writes its status file`, async () => {
        const stateDir = mkdtempSync(join(tmpdir(), `wa-jobs-`));
        const api = apiFor(stateDir);
        const { io } = makeIo({}, { pid: process.pid });
        const jobs = new Jobs(api, io);
        const job = jobs.start({ kind: `install`, name: `demo`, title: `Install demo`, color: `#fff`, tool: `winapp`, args: [`install`, `demo`, `/tmp/x.exe`] });
        expect(job.phase).toBe(`queued`);
        expect(job.state).toBe(`running`);
        const after = await jobs.refresh();
        expect(after.find((row) => row.id === job.id)?.state).toBe(`running`);
    });

    it(`rebuilds a running job from its status and meta files, with the meta's kind, title and catalog id`, async () => {
        const stateDir = mkdtempSync(join(tmpdir(), `wa-jobs-`));
        const jobsDir = join(stateDir, `jobs`);
        writeJob(jobsDir, `install-demo-abc`, {
            meta: meta({ pid: process.pid }),
            status: status({ pid: process.pid, phase: `installer`, progress: { received: 5, total: 10 }, interactive: true, windowClass: `setup.exe` }),
        });
        const jobs = new Jobs(apiFor(stateDir), makeIo().io);
        const [job] = await jobs.refresh();
        expect(job).toMatchObject({
            id: `install-demo-abc`,
            kind: `install`,
            name: `demo`,
            title: `Install demo`,
            color: `#123456`,
            catalogId: `demo-entry`,
            phase: `installer`,
            state: `running`,
            interactive: true,
            windowClass: `setup.exe`,
        });
        expect(job?.progress).toEqual({ received: 5, total: 10 });
    });

    it(`fails a job whose pid is gone while its phase was not terminal, and writes the failure down`, async () => {
        const stateDir = mkdtempSync(join(tmpdir(), `wa-jobs-`));
        const jobsDir = join(stateDir, `jobs`);
        const pid = deadPid();
        writeJob(jobsDir, `install-demo-abc`, { meta: meta({ pid }), status: status({ pid, phase: `download` }) });
        const jobs = new Jobs(apiFor(stateDir), makeIo().io);
        const [job] = await jobs.refresh();
        expect(job?.state).toBe(`failed`);
        expect(job?.phase).toBe(`failed`);
        expect(job?.error).toBe(`stopped unexpectedly`);
        const onDisk = JSON.parse(readFileSync(join(jobsDir, `install-demo-abc.json`), `utf8`)) as { phase: string };
        expect(onDisk.phase).toBe(`failed`);
    });

    it(`reads a meta file with no status beside it by its pid: alive is queued, dead is failed with a status written`, async () => {
        const stateDir = mkdtempSync(join(tmpdir(), `wa-jobs-`));
        const jobsDir = join(stateDir, `jobs`);
        writeJob(jobsDir, `install-live-1`, { meta: meta({ id: `install-live-1`, pid: process.pid }) });
        writeJob(jobsDir, `install-dead-1`, { meta: meta({ id: `install-dead-1`, pid: deadPid() }) });
        const jobs = new Jobs(apiFor(stateDir), makeIo().io);
        const rows = await jobs.refresh();
        expect(rows.find((row) => row.id === `install-live-1`)).toMatchObject({ phase: `queued`, state: `running` });
        const dead = rows.find((row) => row.id === `install-dead-1`);
        expect(dead).toMatchObject({ phase: `failed`, state: `failed`, error: `stopped unexpectedly` });
        expect(existsSync(join(jobsDir, `install-dead-1.json`))).toBe(true);
        // A second refresh agrees instead of flapping.
        const again = await jobs.refresh();
        expect(again.find((row) => row.id === `install-dead-1`)?.state).toBe(`failed`);
    });

    it(`keeps a finished job on disk and forgets one whose files are gone`, async () => {
        const stateDir = mkdtempSync(join(tmpdir(), `wa-jobs-`));
        const jobsDir = join(stateDir, `jobs`);
        writeJob(jobsDir, `install-done-1`, {
            meta: meta({ id: `install-done-1` }),
            status: status({ phase: `done`, exitCode: 0 }),
        });
        const jobs = new Jobs(apiFor(stateDir), makeIo().io);
        let rows = await jobs.refresh();
        expect(rows.map((row) => row.id)).toEqual([`install-done-1`]);
        expect(rows[0]?.state).toBe(`done`);
        // Simulate the files being removed (a dismiss, a cleanup): the next refresh drops the row.
        rmSync(join(jobsDir, `install-done-1.json`));
        rmSync(join(jobsDir, `install-done-1.meta.json`));
        rows = await jobs.refresh();
        expect(rows).toEqual([]);
    });

    it(`dismiss refuses a running job and forgets a finished one with its files`, async () => {
        const stateDir = mkdtempSync(join(tmpdir(), `wa-jobs-`));
        const jobsDir = join(stateDir, `jobs`);
        const { io } = makeIo({}, { pid: process.pid });
        const jobs = new Jobs(apiFor(stateDir), io);
        const running = jobs.start({ kind: `steam`, name: `steam`, title: `Install Steam`, color: `#1b2838`, tool: `games`, args: [`steam`] });
        expect(await jobs.dismiss(running.id)).toBe(false);
        // Finish it on disk, then dismiss.
        writeFileSync(
            join(jobsDir, `${running.id}.json`),
            JSON.stringify(status({ pid: process.pid, name: `steam`, phase: `done`, exitCode: 0 })),
        );
        await jobs.refresh();
        expect(await jobs.dismiss(running.id)).toBe(true);
        expect(jobs.list()).toEqual([]);
        expect(existsSync(join(jobsDir, `${running.id}.meta.json`))).toBe(false);
        expect(existsSync(join(jobsDir, `${running.id}.json`))).toBe(false);
    });

    it(`cancel kills nothing it cannot find, removes an install's half-made prefix through winapp, and forgets the job`, async () => {
        const stateDir = mkdtempSync(join(tmpdir(), `wa-jobs-`));
        const jobsDir = join(stateDir, `jobs`);
        const { io, execCalls } = makeIo({}, { pid: deadPid() });
        const jobs = new Jobs(apiFor(stateDir), io);
        const job = jobs.start({ kind: `install`, name: `demo`, title: `Install demo`, color: `#fff`, tool: `winapp`, args: [`install`, `demo`, `/tmp/x.exe`] });
        expect(await jobs.cancel(job.id)).toBe(true);
        expect(execCalls.some((call) => call.args[1] === `remove` && call.args.includes(`demo`) && call.args.includes(`--yes`))).toBe(true);
        expect(jobs.list()).toEqual([]);
        expect(existsSync(join(jobsDir, `${job.id}.meta.json`))).toBe(false);
    });

    // The row's Cancel is drawn from the last poll: a press that lands after the install finished must not remove the
    // app it just installed.
    it(`cancel of an install that already finished leaves the installed app alone`, async () => {
        const stateDir = mkdtempSync(join(tmpdir(), `wa-jobs-`));
        const jobsDir = join(stateDir, `jobs`);
        const id = `install-demo-done`;
        writeJob(jobsDir, id, { meta: meta({ id }), status: status({ phase: `done`, exitCode: 0 }) });
        const { io, execCalls } = makeIo({}, { pid: deadPid() });
        const jobs = new Jobs(apiFor(stateDir), io);
        await jobs.refresh();
        expect(await jobs.cancel(id)).toBe(true);
        expect(execCalls.some((call) => call.args[1] === `remove`)).toBe(false);
        expect(jobs.list()).toEqual([]);
    });

    it(`knows no job by an id that reaches outside its folder`, async () => {
        const stateDir = mkdtempSync(join(tmpdir(), `wa-jobs-`));
        writeFileSync(join(stateDir, `outside.json`), `{}`);
        const jobs = new Jobs(apiFor(stateDir), makeIo().io);
        expect(jobs.hasId(`../outside`)).toBe(false);
    });
});
