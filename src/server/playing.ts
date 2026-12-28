import { readdir, readFile } from "node:fs/promises";
import { errorMessage } from "@intentic/base/errors";
import type { Disposable, ExtensionServerApi } from "@intentic/extension-api";
import { basename, join } from "node:path";
import type { BackendIO } from "./cli.js";
import type { StateReader } from "./state.js";

// THE GAMES RUNNING NOW, and the hold they keep on the sandbox (2026-12-28: an update restarted it two minutes into a
// game). A game's window is on the owner's screen, where nothing in the editor counts as somebody using it, so the update's
// quiet moment had come. Read from the process table, since Steam starts its games by itself: from its own window nothing
// here is asked.

export interface RunningGame {
    // Steam's number, for a game Steam started.
    readonly appId?: number;
    // The program, for one `games run` started.
    readonly program?: string;
}

/** The game this command line is, if any: Steam's reaper in front of each of its games (`reaper SteamLaunch AppId=570 -- …`),
 *  or `games run <program>`. Pure. */
export const gameOf = (argv: readonly string[]): RunningGame | undefined => {
    if (argv.includes("SteamLaunch")) {
        const appId = Number(argv.find((word) => /^AppId=\d+$/.test(word))?.slice("AppId=".length));
        return appId > 0 ? { appId } : undefined;
    }
    const at = argv.findIndex((word) => basename(word) === "games");
    const program = argv[at + 2];
    // `node …/bin/games run <program>`: a dry run ends before anybody reads this.
    return (at === 0 || at === 1) && argv[at + 1] === "run" && program !== undefined ? { program: basename(program.replaceAll("\\", "/")) } : undefined;
};

export const gamesIn = async (procRoot = "/proc"): Promise<readonly RunningGame[]> => {
    const pids = (await readdir(procRoot).catch(() => [])).filter((name) => /^\d+$/.test(name));
    // A process that ended since the listing has no command line any more.
    const lines = await Promise.all(pids.map((pid) => readFile(join(procRoot, pid, "cmdline"), "utf8").catch(() => "")));
    const games = lines.flatMap((line) => gameOf(line.split("\0").filter((word) => word !== "")) ?? []);
    return [...new Map(games.map((game) => [game.appId ?? game.program, game])).values()];
};

// How often the process table is read for a game. An update counts down for a minute once nothing holds it, so a game
// started in that minute is seen in time.
const WATCH_MS = 20_000;

/** Holds the sandbox for as long as a game runs, by the game's name. Answers the end of the watch. */
export const holdWhilePlaying = (api: ExtensionServerApi, io: BackendIO, reader: StateReader, everyMs = WATCH_MS): Disposable => {
    let hold: Disposable | undefined;
    let playing = "";
    let over = false;
    const look = async (): Promise<void> => {
        const games = await io.runningGames();
        const now = games.map((game) => game.appId ?? game.program).join(" ");
        if (now === playing || over) {
            return;
        }
        playing = now;
        const names = games.length === 0 ? [] : (await reader.steam()).games;
        const label = games.map((game) => names.find((one) => one.appId === game.appId)?.name ?? game.program ?? "A game").join(", ");
        // The new one first: between two games nothing lets the sandbox go.
        const before = hold;
        hold = games.length === 0 || over ? undefined : api.work.hold(label);
        before?.dispose();
    };
    const tick = (): void => void look().catch((error: unknown) => api.log(`games running: ${errorMessage(error)}`));
    const timer = setInterval(tick, everyMs);
    timer.unref?.();
    tick();
    return {
        dispose: () => {
            over = true;
            clearInterval(timer);
            hold?.dispose();
            hold = undefined;
        },
    };
};
