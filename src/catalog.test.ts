import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { CatalogSchema } from "./contract";

const here = dirname(fileURLToPath(import.meta.url));
const catalog = CatalogSchema.parse(
  JSON.parse(readFileSync(join(here, "..", "catalog", "catalog.json"), "utf8")),
);

describe("catalog.json", () => {
  it("parses against CatalogSchema", () => {
    expect(catalog.entries.length).toBeGreaterThan(30);
  });

  it("has unique ids", () => {
    const ids = catalog.entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("wine entries carry a pinned install or an explicit reason", () => {
    for (const e of catalog.entries.filter((x) => x.tier === "wine")) {
      if (e.install?.silentArgs?.length) continue;
      // A portable app is copied in, not installed: there are no switches to give.
      if (e.install?.type === "portable-exe" || (e.install?.type === "zip" && e.install.silentArgs === undefined)) continue;
      expect(e.note, `${e.id} needs silentArgs or a note explaining why not`).toBeTruthy();
    }
  });

  it("steam games carry a steamAppId", () => {
    for (const e of catalog.entries.filter((x) => x.tier === "steam" && x.kind === "game")) {
      expect(e.steamAppId, e.id).toBeTypeOf("number");
    }
  });

  it("anti-cheat entries are never installable", () => {
    for (const e of catalog.entries.filter((x) => x.antiCheat)) {
      expect(e.install, e.id).toBeUndefined();
    }
  });

  it("tested items agree with the verdict they record", () => {
    for (const e of catalog.entries) {
      for (const t of e.tested) {
        expect(e.verdicts[t.host], `${e.id} tested ${t.host}=${t.verdict}`).toBe(t.verdict);
      }
    }
  });

  it("sources cover every community field used", () => {
    const used = new Set<string>();
    for (const e of catalog.entries) {
      if (e.community?.protondb) used.add("protondb");
      if (e.community?.deck) used.add("steam");
    }
    const have = new Set(catalog.sources.map((s) => s.id));
    for (const u of used) expect(have.has(u as never), `source ${u}`).toBe(true);
    for (const s of catalog.sources) {
      expect(s.licence.length).toBeGreaterThan(0);
      expect(s.attribution ?? "").not.toBe("");
    }
  });
});
