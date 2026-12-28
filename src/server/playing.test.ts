import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { gameOf, gamesIn } from "./playing.js";

it.each([
    [`Steam's reaper in front of a game`, [`/work/steam/ubuntu12_32/reaper`, `SteamLaunch`, `AppId=3132990`, `--`, `proton`, `waitforexitandrun`, `b1.exe`], { appId: 3132990 }],
    [`a game started through Proton here`, [`/usr/bin/node`, `/work/ext/bin/games`, `run`, `./Game/Setup.exe`, `--screen`], { program: `Setup.exe` }],
    [`Steam itself`, [`/work/steam/ubuntu12_32/steam`, `-applaunch`, `3132990`], undefined],
    [`the command waiting for the game`, [`/usr/bin/node`, `/work/ext/bin/games`, `play`, `3132990`], undefined],
    [`another program's games folder`, [`ls`, `-l`, `/home/games`, `run`, `x`], undefined],
])(`reads %s`, (_what, argv, game) => {
    expect(gameOf(argv)).toEqual(game);
});

it(`finds each game once in the process table`, async () => {
    const proc = mkdtempSync(join(tmpdir(), `wa-proc-`));
    for (const [pid, argv] of [
        [`10`, [`reaper`, `SteamLaunch`, `AppId=570`, `--`, `dota`]],
        [`11`, [`sh`, `-c`, `x`, `SteamLaunch`, `AppId=570`]],
        [`12`, [`node`, `server.js`]],
        [`self`, [`reaper`, `SteamLaunch`, `AppId=620`]],
    ] as const) {
        mkdirSync(join(proc, pid));
        writeFileSync(join(proc, pid, `cmdline`), `${argv.join(`\0`)}\0`);
    }
    // Listed, and gone before it was read.
    mkdirSync(join(proc, `13`));
    expect(await gamesIn(proc)).toEqual([{ appId: 570 }]);
    expect(await gamesIn(join(proc, `none`))).toEqual([]);
});
