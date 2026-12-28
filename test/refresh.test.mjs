import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

/* scripts/refresh-recipes.mjs run for real on one made-up recipe in its own folder, with winget and GitHub answered
   from a table. */

const SCRIPT = fileURLToPath(new URL(`../scripts/refresh-recipes.mjs`, import.meta.url));
const WINGET = `https://api.github.com/repos/microsoft/winget-pkgs/contents/manifests/t/Test/Tool`;
const MANIFEST = `https://raw.githubusercontent.com/microsoft/winget-pkgs/master/manifests/t/Test/Tool/1.3/Test.Tool.installer.yaml`;
const RELEASE = `https://api.github.com/repos/test/tool/releases/tags/v1.3`;
const download = (version, file) => `https://github.com/test/tool/releases/download/v${version}/${file}`;

const manifest = (type, file) =>
    [
        `PackageIdentifier: Test.Tool`,
        `PackageVersion: 1.3`,
        `InstallerType: ${type}`,
        `InstallerSwitches:`,
        `  Silent: /silent`,
        `Installers:`,
        `- Architecture: x64`,
        `  InstallerUrl: ${download(`1.3`, file)}`,
        `  InstallerSha256: ${`B`.repeat(64)}`,
        `ManifestType: installer`,
    ].join(`\n`);

/** The installer pin after a refresh, and what the script printed. @param {object} installer @param {Record<string, unknown>} answers */
const refresh = (installer, answers) => {
    const root = mkdtempSync(join(tmpdir(), `refresh-test-`));
    try {
        mkdirSync(join(root, `scripts`));
        mkdirSync(join(root, `app-recipes`));
        copyFileSync(SCRIPT, join(root, `scripts`, `refresh-recipes.mjs`));
        const recipe = join(root, `app-recipes`, `tool.json`);
        writeFileSync(recipe, JSON.stringify({ id: `tool`, builds: { windows: { winget: `Test.Tool`, installer } } }));
        const net = join(root, `net.mjs`);
        writeFileSync(
            net,
            `const answers = ${JSON.stringify(answers)};
            globalThis.fetch = async (url) => {
                const body = answers[url];
                return body === undefined ? new Response("", { status: 404 }) : new Response(typeof body === "string" ? body : JSON.stringify(body));
            };`,
        );
        const { status, stdout, stderr } = spawnSync(process.execPath, [`--import`, pathToFileURL(net).href, join(root, `scripts`, `refresh-recipes.mjs`)], { encoding: `utf8` });
        assert.equal(status, 0, stderr);
        return { pin: JSON.parse(readFileSync(recipe, `utf8`)).builds.windows.installer, out: stdout };
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
};

const zipPin = { url: download(`1.2`, `Tool_1.2.zip`), sha256: `a`.repeat(64), version: `1.2`, type: `zip`, exe: `Tool.exe`, silentArgs: [`install.ahk`, `/silent`] };
const versions = [`1.2`, `1.3`].map((name) => ({ type: `dir`, name }));

test(`a ZIP chosen over winget's installer moves to the same ZIP of the new release, and keeps its switches`, () => {
    const { pin, out } = refresh(zipPin, {
        [WINGET]: versions,
        [MANIFEST]: manifest(`exe`, `Tool_1.3_setup.exe`),
        [RELEASE]: {
            assets: [`Tool_1.3_setup.exe`, `Tool_1.3.zip`].map((name, at) => ({ name, digest: `sha256:${String(at + 1).repeat(64)}`, browser_download_url: download(`1.3`, name) })),
        },
    });
    assert.deepEqual(pin, { ...zipPin, url: download(`1.3`, `Tool_1.3.zip`), sha256: `2`.repeat(64), version: `1.3` });
    assert.match(out, /re-test before merging: tool/);
});

test(`that ZIP keeps its pin, with a warning, where the new release has none`, () => {
    const { pin, out } = refresh(zipPin, { [WINGET]: versions, [MANIFEST]: manifest(`exe`, `Tool_1.3_setup.exe`), [RELEASE]: { assets: [] } });
    assert.deepEqual(pin, zipPin);
    assert.match(out, /warning: tool: kept the pin — test\/tool v1\.3 has no Tool_1\.3\.zip with a SHA-256/);
});

test(`a ZIP winget has too is taken from winget`, () => {
    const { pin } = refresh(zipPin, { [WINGET]: versions, [MANIFEST]: manifest(`zip`, `Other_1.3.zip`) });
    assert.deepEqual(pin, { ...zipPin, url: download(`1.3`, `Other_1.3.zip`), sha256: `b`.repeat(64), version: `1.3`, silentArgs: [`/silent`] });
});
