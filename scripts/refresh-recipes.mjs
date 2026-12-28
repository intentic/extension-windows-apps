#!/usr/bin/env node
// Refreshes the app recipes (app-recipes/<id>.json) from their upstream sources, writing only the files that change:
//
//   winget-pkgs (microsoft/winget-pkgs, MIT): for every Windows build with an `installer` and a `winget` id, the latest
//   installer manifest is read and url / sha256 / version / type / silentArgs are updated when the package moved on.
//   A changed pin means the app was tried with different bytes: the report lists it for re-testing and the recorded
//   runs are left untouched — a person re-tests in the pull request. A recipe on a project's ZIP where winget has only
//   its installer (AutoHotkey, whose installer Wine cannot unpack) takes the version from winget and the same ZIP of
//   that GitHub release, with the SHA-256 GitHub publishes for it.
//
//   ProtonDB (github.com/bdefore/protondb-data, ODbL/DbCL): every `protondb` a recipe has is refreshed — `reports` is
//   counted from the licensed monthly report dump, `tier` from ProtonDB's public summaries endpoint (which publishes no
//   licence; app-recipes/README.md has the attribution).
//
// Usage: node scripts/refresh-recipes.mjs [--check]
//   --check  print the report and exit 1 when anything would change; no recipe is written.
//   GITHUB_TOKEN  honoured for api.github.com calls; without it the unauthenticated rate limit (60/h) applies and
//                 apps that cannot be checked are reported and skipped, not fatal.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const folder = join(here, "..", "app-recipes");
const checkOnly = process.argv.includes("--check");
const token = process.env.GITHUB_TOKEN || "";

const PROTONDB_TIER = new Set(["platinum", "gold", "silver", "bronze", "borked", "native", "pending"]);
const UA = { "User-Agent": "intentic-catalog-import", ...(token ? { Authorization: `Bearer ${token}` } : {}) };

const recipes = readdirSync(folder)
  .filter((name) => name.endsWith(".json"))
  .sort()
  .map((name) => JSON.parse(readFileSync(join(folder, name), "utf8")));
const changes = [];
const warnings = [];

const ghGet = async (url) => {
  const res = await fetch(url, { headers: UA });
  if (res.status === 403 || res.status === 429) {
    const err = new Error(`GitHub rate limit (${res.status})`);
    err.rateLimited = true;
    throw err;
  }
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return res;
};

// ---------------------------------------------------------------- winget-pkgs

// manifests/<first letter of id>/<id dotted>/<version>/<id>.installer.yaml, every segment URI-encoded.
const manifestDir = (wingetId) => {
  const parts = wingetId.split(".");
  return ["manifests", wingetId[0].toLowerCase(), ...parts].map(encodeURIComponent).join("/");
};
const manifestFile = (wingetId, version) =>
  `${manifestDir(wingetId)}/${encodeURIComponent(version)}/${encodeURIComponent(`${wingetId}.installer.yaml`)}`;

const parseVersion = (v) => v.split(/[.\-+]/).map((p) => (/^\d+$/.test(p) ? Number(p) : p));
const compareVersions = (a, b) => {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x === y) continue;
    if (typeof x === "number" && typeof y === "number") return x - y;
    return String(x) < String(y) ? -1 : 1;
  }
  return 0;
};

// Minimal read of the fields we need; winget manifests are simple block YAML we can scan line-wise.
const parseSwitches = (lines, start, indent) => {
  const switches = {};
  for (let j = start + 1; j < lines.length; j++) {
    const lm = lines[j].match(/^(\s*)([A-Za-z]+):\s*(.+?)\s*$/);
    if (!lm || lm[1].length <= indent) break;
    switches[lm[2]] = lm[3];
  }
  return switches;
};

const parseManifest = (text) => {
  const packageVersion = text.match(/^PackageVersion:\s*'?([^'\n]+)'?\s*$/m)?.[1]?.trim();
  // Fields declared once at package level (InstallerType, Scope, InstallerSwitches) apply to every
  // installer unless an installer entry repeats them.
  const topLines = text.split("\n");
  const installersAt = topLines.findIndex((l) => /^Installers:/.test(l));
  const head = installersAt < 0 ? topLines : topLines.slice(0, installersAt);
  const packageSwitches = {};
  for (let i = 0; i < head.length; i++) {
    const m = head[i].match(/^(\s*)InstallerSwitches:\s*$/);
    if (m) Object.assign(packageSwitches, parseSwitches(head, i, m[1].length));
  }
  const packageField = (key) => head.map((l) => l.match(new RegExp(`^${key}:\\s*(.+?)\\s*$`))).find(Boolean)?.[1] ?? "";
  const packageInstallerType = packageField("InstallerType");
  const packageScope = packageField("Scope");
  const installers = [];
  const blocks = text.split(/\n(?=- )/);
  for (const block of blocks) {
    if (!/InstallerUrl:/.test(block)) continue;
    const get = (key) => block.match(new RegExp(`^\\s*-?\\s*${key}:\\s*(.+?)\\s*$`, "m"))?.[1] ?? "";
    const bl = block.split("\n");
    const switches = { ...packageSwitches };
    for (let i = 0; i < bl.length; i++) {
      const m = bl[i].match(/^(\s*)InstallerSwitches:\s*$/);
      if (m) Object.assign(switches, parseSwitches(bl, i, m[1].length));
    }
    const modes = [];
    const im = block.match(/InstallModes:\n((?:\s{2,}- .*\n?)+)/);
    if (im) for (const m of im[1].matchAll(/-\s*(\S+)/g)) modes.push(m[1]);
    installers.push({
      architecture: get("Architecture"),
      installerType: get("InstallerType") || packageInstallerType,
      scope: get("Scope") || packageScope,
      url: get("InstallerUrl"),
      sha256: get("InstallerSha256").toLowerCase(),
      nestedInstallerType: get("NestedInstallerType"),
      switches,
      installModes: modes,
    });
  }
  return { packageVersion, installers };
};

const silentArgsFor = (inst, currentType) => {
  const sw = inst.switches || {};
  const type = inst.installerType.toLowerCase();
  const silent = sw.Silent || sw.SilentWithProgress || "";
  if (type === "msi" || type === "wix") return silent ? silent.split(/\s+/).filter(Boolean) : ["/qn"];
  if (silent) return silent.split(/\s+/).filter(Boolean);
  // Well-known installer families and their unattended switches.
  if (type === "nullsoft") return ["/S"];
  if (type === "inno") return ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/SP-"];
  return undefined; // unknown: leave whatever the entry had, the report shows it
};

const typeFor = (inst, currentType) => {
  const t = inst.installerType.toLowerCase();
  if (t === "msi" || t === "wix") return "msi";
  if (t === "zip" || t === "portable") return currentType === "zip" || currentType === "portable-exe" ? currentType : "zip";
  return "exe";
};

const pickInstaller = (installers, currentType) => {
  const usable = installers.filter((i) => i.url && i.sha256);
  const rank = (i) => {
    let s = 0;
    if (i.architecture === "x64" || i.architecture === "neutral") s += 4;
    else if (i.architecture === "x86") s += 2;
    if (i.scope === "machine") s += 1;
    const t = i.installerType.toLowerCase();
    if ((currentType === "msi" && (t === "msi" || t === "wix")) || (currentType !== "msi" && t !== "msi" && t !== "wix")) s += 2;
    // A zip entry means a portable app: prefer the portable payload over a zip that wraps an installer.
    if (currentType === "zip" && i.nestedInstallerType === "portable") s += 8;
    if (i.installModes.includes("silent")) s += 1;
    return s;
  };
  return usable.sort((a, b) => rank(b) - rank(a))[0];
};

const latestWingetVersion = async (wingetId) => {
  const dir = manifestDir(wingetId);
  const res = await ghGet(`https://api.github.com/repos/microsoft/winget-pkgs/contents/${dir}`);
  const list = await res.json();
  if (!Array.isArray(list)) throw new Error(`unexpected contents response for ${wingetId}`);
  const versions = list
    .filter((e) => e.type === "dir" && /^\d/.test(e.name))
    .map((e) => e.name);
  if (!versions.length) throw new Error(`no versions found for ${wingetId}`);
  return versions.sort(compareVersions).at(-1);
};

const isArchive = (inst) => ["zip", "portable"].includes(inst.installerType.toLowerCase());

// The pin's own file in another release of its GitHub project: every mention of the old version becomes the new one.
const sameFileOf = async (installer, version) => {
  const [, repo, tag, file] = installer.url.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/releases\/download\/([^/]+)\/([^/]+)$/) ?? [];
  if (!repo) throw new Error(`winget has no archive of ${version}, and ${installer.url} is no GitHub release`);
  const moved = (text) => text.replaceAll(installer.version, version);
  const release = await (await ghGet(`https://api.github.com/repos/${repo}/releases/tags/${moved(tag)}`)).json();
  const asset = release.assets?.find((one) => one.name === moved(file));
  const sha256 = asset?.digest?.match(/^sha256:([0-9a-f]{64})$/)?.[1];
  if (!sha256) throw new Error(`${repo} ${moved(tag)} has no ${moved(file)} with a SHA-256`);
  return { url: asset.browser_download_url, sha256 };
};

const refreshWinget = async ({ id, builds }) => {
  const { winget: wingetId, installer } = builds.windows ?? {};
  if (!wingetId || !installer) return;
  let latest;
  try {
    latest = await latestWingetVersion(wingetId);
  } catch (err) {
    if (err.rateLimited) {
      warnings.push(`${id}: winget check skipped — unauthenticated GitHub rate limit (set GITHUB_TOKEN)`);
      return;
    }
    warnings.push(`${id}: winget check failed — ${err.message}`);
    return;
  }
  const wasVersion = installer.version;
  // A rolling installer URL can be ahead of the manifest; never move the pin backwards.
  if (compareVersions(latest, wasVersion) < 0) {
    warnings.push(`${id}: winget ${wingetId} ${latest} is older than the pinned ${wasVersion} — kept the pin`);
    return;
  }
  // Same version still gets checked: winget sometimes republishes a manifest with a corrected hash or URL.

  const raw = `https://raw.githubusercontent.com/microsoft/winget-pkgs/master/${manifestFile(wingetId, latest)}`;
  const res = await fetch(raw, { headers: { "User-Agent": UA["User-Agent"] } });
  if (!res.ok) {
    warnings.push(`${id}: manifest ${latest} fetch failed — ${res.status}`);
    return;
  }
  const { installers } = parseManifest(await res.text());
  const inst = pickInstaller(installers, installer.type);
  if (!inst) {
    warnings.push(`${id}: no usable installer in ${wingetId} ${latest}`);
    return;
  }
  const pin = () => ({ url: installer.url, sha256: installer.sha256, version: installer.version, type: installer.type, silentArgs: installer.silentArgs });
  const before = pin();
  if (installer.type === "zip" && !installers.some(isArchive)) {
    // The ZIP was chosen over winget's installer by hand, and so were its switches: only the version moves.
    try {
      Object.assign(installer, await sameFileOf(installer, latest), { version: latest });
    } catch (err) {
      warnings.push(`${id}: kept the pin — ${err.message}`);
      return;
    }
  } else {
    installer.url = inst.url;
    installer.sha256 = inst.sha256;
    installer.version = latest;
    installer.type = typeFor(inst, installer.type);
    const silent = silentArgsFor(inst, installer.type);
    if (silent) installer.silentArgs = silent;
    // No known silent switches: keep whatever was verified by hand rather than dropping it.
  }
  if (JSON.stringify(before) !== JSON.stringify(pin())) {
    changes.push({ id, kind: "winget", from: before, to: pin(), retest: true });
  }
};

// ---------------------------------------------------------------- ProtonDB

// Reads the newest monthly dump tarball (a single *.json inside) and counts reports per appid.
const protonReports = async (appIds) => {
  const res = await ghGet("https://api.github.com/repos/bdefore/protondb-data/contents/reports");
  const list = await res.json();
  if (!Array.isArray(list)) throw new Error("unexpected reports listing");
  const dumps = list.map((e) => e.name).filter((n) => /^reports_.*\.tar\.gz$/.test(n));
  // Names are reports_<mon><day>_<year>; sort by the date they encode, not lexically.
  const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  const dumpDate = (n) => {
    const m = n.match(/^reports_([a-z]+)(\d+)_(\d+)\.tar\.gz$/);
    return m ? Date.UTC(Number(m[3]), MONTHS[m[1]], Number(m[2])) : 0;
  };
  const newest = dumps.sort((a, b) => dumpDate(a) - dumpDate(b)).at(-1);
  if (!newest) throw new Error("no report dumps found");
  const dl = await fetch(`https://raw.githubusercontent.com/bdefore/protondb-data/master/reports/${newest}`, { headers: { "User-Agent": UA["User-Agent"] } });
  if (!dl.ok) throw new Error(`dump download failed — ${dl.status}`);
  const tar = gunzipSync(Buffer.from(await dl.arrayBuffer()));
  // The dump is one JSON document; walk the tar headers to find it.
  let json = null;
  for (let off = 0; off + 512 <= tar.length; ) {
    const name = tar.toString("utf8", off, off + 100).replace(/\0.*$/s, "");
    const size = parseInt(tar.toString("utf8", off + 124, off + 136).trim() || "0", 8);
    if (name.endsWith(".json")) {
      json = tar.subarray(off + 512, off + 512 + size);
      break;
    }
    off += 512 + Math.ceil(size / 512) * 512;
  }
  if (!json) throw new Error("no .json member in dump");
  const counts = {};
  for (const id of appIds) {
    let n = 0;
    const needle = `"appId": "${id}"`;
    let pos = 0;
    while ((pos = json.indexOf(needle, pos)) >= 0) {
      n++;
      pos += needle.length;
    }
    counts[id] = n;
  }
  return counts;
};

const refreshProtonDb = async () => {
  const targets = recipes.flatMap(({ id, builds }) => (builds.windows?.protondb ? [{ id, windows: builds.windows }] : []));
  if (!targets.length) return;
  const counts = await protonReports(targets.map(({ windows }) => String(windows.steamApp)));
  for (const { id, windows } of targets) {
    const appId = String(windows.steamApp);
    const reports = counts[appId] ?? 0;
    const sum = await fetch(`https://www.protondb.com/api/v1/reports/summaries/${appId}.json`, {
      headers: { "User-Agent": UA["User-Agent"] },
    });
    if (!sum.ok) {
      warnings.push(`${id}: ProtonDB summary ${appId} -> ${sum.status}`);
      continue;
    }
    const tier = (await sum.json()).tier;
    if (!PROTONDB_TIER.has(tier)) {
      warnings.push(`${id}: unknown ProtonDB tier "${tier}" for ${appId}`);
      continue;
    }
    const before = windows.protondb;
    windows.protondb = { tier, reports };
    if (before.tier !== tier || before.reports !== reports) {
      changes.push({ id, kind: "protondb", from: before, to: windows.protondb, retest: false });
    }
  }
};

// ---------------------------------------------------------------- run

const run = async () => {
  // Serial on purpose: the unauthenticated GitHub budget is small and shared.
  for (const recipe of recipes) await refreshWinget(recipe);
  try {
    await refreshProtonDb();
  } catch (err) {
    warnings.push(`protondb refresh failed — ${err.message}`);
  }

  const retest = changes.filter((c) => c.retest).map((c) => c.id);
  console.log(`refresh-recipes: ${changes.length} change(s), ${warnings.length} warning(s)`);
  for (const c of changes) {
    console.log(`  ${c.id} (${c.kind}): ${JSON.stringify(c.from)} -> ${JSON.stringify(c.to)}`);
  }
  if (retest.length) {
    console.log(`  pins changed — re-test before merging: ${retest.join(", ")}`);
  }
  for (const w of warnings) console.log(`  warning: ${w}`);

  if (checkOnly) {
    if (changes.length) {
      console.log("--check: recipes would change");
      process.exit(1);
    }
    console.log("--check: every recipe is up to date");
    return;
  }

  const changed = new Set(changes.map((c) => c.id));
  for (const recipe of recipes.filter(({ id }) => changed.has(id))) {
    writeFileSync(join(folder, `${recipe.id}.json`), `${JSON.stringify(recipe, null, 4)}\n`);
  }
  console.log(`wrote ${changed.size} recipe(s) in ${folder}`);
};

run().catch((err) => {
  console.error(`refresh-recipes: ${err.message}`);
  process.exit(2);
});
