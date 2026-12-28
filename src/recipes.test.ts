import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { AppRecipeSchema } from "@intentic/sandbox-contract/schemas/app-recipe";
import { describe, expect, it } from "vitest";
import { isSteamClient, lightColor } from "./server/apps-map";
import { windowsOf } from "./verdict";

const folder = fileURLToPath(new URL("../app-recipes", import.meta.url));
const files = readdirSync(folder).filter((name) => name.endsWith(".json"));
const written = files.map((name): unknown => JSON.parse(readFileSync(join(folder, name), "utf8")));
const recipes = written.map((one) => AppRecipeSchema.parse(one));

describe("app-recipes", () => {
  // Reading leaves out what the schema does not know, so a misspelt field is one that is gone once read.
  it("are named after their app and say nothing the schema does not know", () => {
    expect(recipes.length).toBeGreaterThan(30);
    expect(files).toEqual(recipes.map(({ id }) => `${id}.json`));
    expect(recipes).toEqual(written);
  });

  it("are written as scripts/refresh-recipes.mjs writes them, so a refresh changes only what moved", () => {
    for (const [at, name] of files.entries()) {
      expect(readFileSync(join(folder, name), "utf8"), name).toBe(`${JSON.stringify(written[at], null, 4)}\n`);
    }
  });

  it("say what runs each app, but Steam's own, which is a Linux build in a sandbox", () => {
    for (const one of recipes) {
      expect(windowsOf(one).runs === undefined, one.id).toBe(isSteamClient(one));
      expect(one.builds.linux !== undefined, one.id).toBe(isSteamClient(one));
    }
  });

  it("carry a pinned installer for Wine, with its switches or a word on why it has none", () => {
    for (const one of recipes.filter((each) => windowsOf(each).runs === "wine")) {
      const { installer, note, checked } = windowsOf(one);
      expect(installer, one.id).toBeDefined();
      // A portable app is copied in, not installed: there are no switches to give.
      const isPortable = installer?.type === "portable-exe" || (installer?.type === "zip" && installer.silentArgs === undefined);
      if (!isPortable && !installer?.silentArgs?.length) {
        expect(note ?? checked?.at(-1)?.note, `${one.id} needs silentArgs or a note explaining why not`).toBeTruthy();
      }
    }
  });

  it("carry a Steam number for what Steam installs, and no installer where an anti-cheat rules it out", () => {
    for (const one of recipes) {
      const { runs, steamApp, antiCheat, installer } = windowsOf(one);
      expect(runs !== "steam" || steamApp !== undefined, one.id).toBe(true);
      expect(antiCheat === undefined || installer === undefined, one.id).toBe(true);
    }
  });

  it("say what went wrong in each run that did not simply work", () => {
    for (const one of recipes) {
      for (const run of windowsOf(one).checked ?? []) {
        expect(run.verdict === "works" || run.note !== undefined, `${one.id} on ${run.host}`).toBe(true);
      }
    }
  });

  it("draw the mark dark where white would not read on its colour, and there alone", () => {
    expect(recipes.filter(({ mark }) => (mark.dark === true) !== lightColor(mark.color)).map(({ id }) => id)).toEqual([]);
  });

  // The Open Database License asks for it wherever ProtonDB's data is.
  it("say beside themselves where ProtonDB's ratings are from, and under which licence", () => {
    expect(recipes.some((one) => windowsOf(one).protondb !== undefined)).toBe(true);
    const beside = readFileSync(join(folder, "README.md"), "utf8");
    expect(beside).toContain("https://www.protondb.com");
    expect(beside).toContain("Open Database License");
  });
});
