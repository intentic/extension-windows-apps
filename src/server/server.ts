import { errorMessage } from "@intentic/base/errors";
import type { Disposable, ExtensionServerApi, ExtensionServerContext, ServerActivation } from "@intentic/extension-api";
import { createAppsSource } from "./apps-source.js";
import { loadRecipes } from "./catalog.js";
import { type BackendIO, defaultIO } from "./cli.js";
import { FIX_ROLE } from "./fix.js";
import { Jobs } from "./jobs.js";
import { holdWhilePlaying } from "./playing.js";
import { CompatReports } from "./reports.js";
import { StateReader } from "./state.js";

// The windows-apps backend: the "Windows apps" source of the core Apps view (contributes.appSources), served through
// `api.apps.serve`, and the opt-in compatibility reports. Installs and the
// VM's build are detached CLI jobs whose status files the state read reports, and a work hold keeps the sandbox awake
// while one runs, or a game does (playing.ts). The CLIs are faked in tests through the BackendIO seam (cli.ts); nothing here knows their paths beyond
// extensionDir/bin.

// How often the jobs are read while one runs, for the work hold.
const JOB_WATCH_MS = 10_000;

export const activateServer = (api: ExtensionServerApi, _context: ExtensionServerContext, io: BackendIO = defaultIO()): ServerActivation => {
    const jobs = new Jobs(api, io);
    const reader = new StateReader(api, io, jobs);
    const reports = new CompatReports(api, io, reader);

    // The work hold stands while any job runs, so an install or a VM build keeps the sandbox awake and an update or
    // restart waits for it; the label is what the owner reads on the hold. While it stands the jobs are read every few
    // seconds, since the Apps view's reads stop when nobody has it open and the hold must still end with the job.
    let hold: Disposable | undefined;
    let watching: ReturnType<typeof setInterval> | undefined;
    const release = (): void => {
        hold?.dispose();
        hold = undefined;
        clearInterval(watching);
        watching = undefined;
    };
    const syncHold = (): void => {
        const running = jobs.running();
        if (running && hold === undefined) {
            try {
                hold = api.work.hold("windows-apps");
            } catch (error) {
                api.log(`work.hold: ${errorMessage(error)}`);
            }
            watching ??= setInterval(() => void jobs.refresh().catch((error: unknown) => api.log(`jobs: ${errorMessage(error)}`)), JOB_WATCH_MS);
            watching.unref?.();
        } else if (!running && (hold !== undefined || watching !== undefined)) {
            release();
        }
    };
    jobs.onChange = syncHold;
    void jobs.refresh().catch((error: unknown) => api.log(`jobs: ${errorMessage(error)}`));
    // The doctors take seconds on a cold start (winvm asks Docker); asked now, the Apps view's first read finds them.
    void reader.hostFacts().catch((error: unknown) => api.log(`doctors: ${errorMessage(error)}`));
    reports.start();
    const playing = holdWhilePlaying(api, io, reader);

    // No `owed`: a broken app waits for a press.
    const desk = api.problems.source({ job: FIX_ROLE });
    // The catalog is read per press and per state read, so an edit to a recipe is seen without a reload.
    const served = api.apps?.serve(createAppsSource({ api, io, jobs, reader, desk, recipes: () => loadRecipes(api) }));

    return {
        deactivate: () => {
            served?.dispose();
            desk.dispose();
            reports.stop();
            playing.dispose();
            release();
        },
    };
};
