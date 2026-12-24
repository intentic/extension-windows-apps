import assert from "node:assert/strict";
import { test } from "node:test";
import { parseVdf, vdfGet } from "../lib/vdf.mjs";

/* lib/vdf.mjs on the text Steam writes: libraryfolders.vdf in both its formats and an appmanifest_*.acf. */

const LIBRARY_FOLDERS = `"libraryfolders"
{
	"0"
	{
		"path"		"/home/u/.local/share/Steam"
		"label"		""
		"contentid"		"6125342384571337016"
		"totalsize"		"0"
		"update_clean_bytes_tally"		"0"
		"time_last_update_verified"		"1733000000"
		"apps"
		{
			"228980"		"170434465"
			"570"		"39871234567"
		}
	}
	"1"
	{
		"path"		"/mnt/games/SteamLibrary"
		"label"		"Games"
		"apps"
		{
		}
	}
}
`;

// What Steam wrote before 2021: the library paths are the values themselves.
const OLD_LIBRARY_FOLDERS = `"LibraryFolders"
{
	"TimeNextStatsReport"		"1600000000"
	"ContentStatsID"		"-123"
	"1"		"/mnt/old/SteamLibrary"
}
`;

const MANIFEST = `"AppState"
{
	"appid"		"570"
	"Universe"		"1"
	"name"		"Dota 2"
	"StateFlags"		"4"
	"installdir"		"dota 2 beta"
	"LastUpdated"		"1733100000"
	"LastPlayed"		"1733200000"
	"SizeOnDisk"		"39871234567"
	"InstalledDepots"
	{
		"373301"
		{
			"manifest"		"123"
			"size"		"456"
		}
	}
	"UserConfig"
	{
		"language"		"english"
	}
}
`;

test(`parseVdf reads libraryfolders.vdf: nested blocks, empty blocks and empty strings`, () => {
    const parsed = parseVdf(LIBRARY_FOLDERS);
    const folders = vdfGet(parsed, `libraryfolders`);
    assert.equal(vdfGet(vdfGet(folders, `0`), `path`), `/home/u/.local/share/Steam`);
    assert.equal(vdfGet(vdfGet(folders, `0`), `label`), ``);
    assert.deepEqual(vdfGet(vdfGet(folders, `0`), `apps`), { 228980: `170434465`, 570: `39871234567` });
    assert.deepEqual(vdfGet(vdfGet(folders, `1`), `apps`), {});
});

test(`parseVdf reads the old libraryfolders format, and vdfGet ignores case as Steam does`, () => {
    const folders = vdfGet(parseVdf(OLD_LIBRARY_FOLDERS), `libraryfolders`);
    assert.equal(vdfGet(folders, `1`), `/mnt/old/SteamLibrary`);
    assert.equal(vdfGet(folders, `timenextstatsreport`), `1600000000`);
});

test(`parseVdf reads an appmanifest`, () => {
    const state = vdfGet(parseVdf(MANIFEST), `AppState`);
    assert.equal(vdfGet(state, `appid`), `570`);
    assert.equal(vdfGet(state, `installdir`), `dota 2 beta`);
    assert.equal(vdfGet(state, `stateflags`), `4`);
    assert.equal(vdfGet(vdfGet(vdfGet(state, `InstalledDepots`), `373301`), `size`), `456`);
});

test(`parseVdf handles escapes, comments, bare tokens and platform conditions`, () => {
    const parsed = parseVdf(`// a comment
"root"
{
    "path"  "C:\\\\Program Files (x86)\\\\Steam"   // trailing comment
    "quote" "say \\"hi\\""
    bare    value
    "win"   "1" [$WIN32]
    "block" [$LINUX]
    {
        "k" "v"
    }
}`);
    const root = vdfGet(parsed, `root`);
    assert.equal(vdfGet(root, `path`), `C:\\Program Files (x86)\\Steam`);
    assert.equal(vdfGet(root, `quote`), `say "hi"`);
    assert.equal(vdfGet(root, `bare`), `value`);
    assert.equal(vdfGet(root, `win`), `1`);
    assert.deepEqual(vdfGet(root, `block`), { k: `v` });
});

test(`parseVdf says where text is not KeyValues`, () => {
    assert.throws(() => parseVdf(`"a" { "b" "c"`), /ends inside a \{ \} block/);
    assert.throws(() => parseVdf(`"a" "unclosed`), /quoted string is not closed/);
    assert.throws(() => parseVdf(`"a" "b"\n}`), /a "}" where a key belongs \(line 2\)/);
    assert.throws(() => parseVdf(`"a"\n}`), /the key "a" has no value \(line 2\)/);
    assert.throws(() => parseVdf(`"a"`), /the key "a" has no value/);
    assert.deepEqual(parseVdf(``), {});
});

test(`vdfGet answers undefined for what is not there`, () => {
    assert.equal(vdfGet(undefined, `x`), undefined);
    assert.equal(vdfGet(`text`, `x`), undefined);
    assert.equal(vdfGet({ a: `1` }, `b`), undefined);
});
