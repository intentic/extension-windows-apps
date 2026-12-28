import type { ExtensionServerApi, ProblemDesk, ProblemPress } from "@intentic/extension-api";
import { fnvDigest } from "@intentic/sandbox-contract/ids/conversation-ids";
import type { AppRecipe } from "@intentic/sandbox-contract/schemas/app-recipe";
import { GamesDoctorSchema, WinappDoctorSchema, WinvmDoctorSchema, type Job, type LastResult } from "../contract.js";
import { type BackendIO, cliJson } from "./cli.js";

// Fix, on a failed install or an app whose last open failed: an agent on it through the sandbox's own desk
// (`api.problems`), on the owner's `windows-apps-fix` job, handed what went wrong (the job's phase and error, its log's
// tail, the last recorded result, its app recipe and the three doctors) and told to make it work with the same CLIs a
// person's presses run. One app has one agent: a press while it works opens it, one after it ended carries on.

export const FIX_ROLE = "windows-apps-fix";

export type FixDesk = Pick<ProblemDesk, "start">;

// What the button asked of the run: another model than the job's, or a time to send it, beside the key or the job. An
// older sandbox sends none of them, nor who pressed (`caller`, from extension API 2.95.0 on): the run is then on the
// job's model, and the extension's own.
export type AskedFix = Pick<ProblemPress, "pick" | "sendAt" | "sendAtReopen">;
export const askedOf = ({ pick, sendAt, sendAtReopen }: AskedFix): AskedFix => ({ pick, sendAt, sendAtReopen });

export interface FixSubject {
    // What the agent is to make work, in a few words: `the Windows app "Notepad++" (prefix "notepad-plus-plus")`.
    readonly what: string;
    // The prefix, game or VM it is about: what makes two presses the same problem.
    readonly name: string;
    readonly title: string;
    // What the agent should do first, in a sentence.
    readonly how: string;
    readonly recipe?: AppRecipe | undefined;
    readonly job?: Job | undefined;
    readonly logTail?: string | undefined;
    readonly last?: LastResult | undefined;
}

// How to work on a Wine prefix, the usual case.
export const PREFIX_HOW =
    "Use the windows-apps CLIs in this workspace (winapp, games, winvm under the extension's bin/): diagnose with their doctors, fix the prefix with winapp tricks / winetricks verbs and any override the prefix's winapp.json takes, then verify with winapp run. Record the winetricks/override recipe that worked so it survives (the prefix's own files), and say plainly in your reply what the recipe was.";

interface Doctors {
    readonly winapp: unknown;
    readonly games: unknown;
    readonly winvm: unknown;
}

// How it stands: what an agent is told at first, and again on a press after it ended.
const standing = (subject: FixSubject, doctors: Doctors): string[] => [
    ...(subject.recipe === undefined ? [] : [`Its app recipe:\n${JSON.stringify(subject.recipe)}`]),
    ...(subject.job === undefined
        ? []
        : [
              `Job ${subject.job.id}: phase ${subject.job.phase}${subject.job.error === undefined ? "" : `, error: ${subject.job.error}`}${subject.job.interactive ? " (the installer needed clicks)" : ""}.`,
          ]),
    ...(subject.last === undefined ? [] : [`Last recorded result: ${JSON.stringify(subject.last)}`]),
    `winapp doctor: ${JSON.stringify(doctors.winapp ?? "unavailable")}`,
    `games doctor: ${JSON.stringify(doctors.games ?? "unavailable")}`,
    `winvm doctor: ${JSON.stringify(doctors.winvm ?? "unavailable")}`,
    ...(subject.logTail === undefined || subject.logTail === "" ? [] : [`--- job log tail ---\n${subject.logTail}`]),
];

// Readable on the agents board, and one per app whatever its name holds.
const problemId = (name: string): string => `${FIX_ROLE}-${name.replaceAll(/[^a-zA-Z0-9-]/gu, "-").slice(0, 32)}-${fnvDigest(name)}`;

export interface FixDeps {
    readonly api: ExtensionServerApi;
    readonly io: BackendIO;
    readonly desk: FixDesk;
}

// Reads the doctors fresh: the agent should see what is true now, not the state read's cache. A refusal (no model to run
// on, someone who may not start agents) is thrown in the sandbox's words, which the Apps view shows.
export const startFix = async ({ api, io, desk }: FixDeps, subject: FixSubject, press: ProblemPress): Promise<{ readonly conversation: string }> => {
    const [winapp, games, winvm] = await Promise.all([
        cliJson(io, api, "winapp", ["doctor", "--json"], WinappDoctorSchema, 30_000),
        cliJson(io, api, "games", ["doctor", "--json"], GamesDoctorSchema, 30_000),
        cliJson(io, api, "winvm", ["doctor", "--json"], WinvmDoctorSchema, 30_000),
    ]);
    const now = standing(subject, { winapp, games, winvm });
    const attempt = await desk.start(
        {
            id: problemId(subject.name),
            title: subject.title.slice(0, 80),
            brief: [`${subject.what} is not working in this sandbox. Make it work.`, subject.how, ...now].join("\n\n"),
            nudge: [`${subject.what} is still not working, and Fix was pressed again. This is how it stands now:`, ...now].join("\n\n"),
        },
        press,
    );
    if (attempt.kind === "refused") {
        throw new Error(attempt.reason);
    }
    return { conversation: attempt.conversationId };
};
