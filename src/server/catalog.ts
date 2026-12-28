import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import type { ExtensionServerApi } from "@intentic/extension-api";
import { dirname, join } from "node:path";
import { z } from "zod";
import { type AppRecipe, AppRecipeSchema } from "@intentic/sandbox-contract/schemas/app-recipe";
import type { BackendIO } from "./cli.js";

// The app recipes this extension ships (app-recipes/<id>.json), and what everyone who shares results saw of each app, which
// the platform's /compat/summary answers and this caches for six hours. Absent on any failure: community numbers are a note
// on an untested fit, never a reason to fail the Apps view's read.

const recipesFolder = (extensionDir: string): string => join(extensionDir, "app-recipes");

// Every recipe there is, by file name. One that does not read is logged and left out, and the rest are offered.
export const loadRecipes = (api: Pick<ExtensionServerApi, "extensionDir" | "log">): readonly AppRecipe[] => {
    const folder = recipesFolder(api.extensionDir);
    const attempt = <T>(what: string, read: () => T): T | undefined => {
        try {
            return read();
        } catch (error) {
            api.log(`${what}: ${error instanceof Error ? error.message : String(error)}`);
            return undefined;
        }
    };
    const names = attempt("app-recipes", () => readdirSync(folder)) ?? [];
    return names
        .filter((name) => name.endsWith(".json"))
        .sort()
        .flatMap((name) => attempt(`app-recipes/${name}`, () => AppRecipeSchema.parse(JSON.parse(readFileSync(join(folder, name), "utf8")))) ?? []);
};

// The platform's public API origin: api.intentic.dev, the same default the sandbox composer uses
// (_shared/sandbox-run compose.ts PLATFORM_API_DEFAULT); WINDOWS_APPS_COMPAT_URL overrides it (tests, a staging
// platform). The compat routes are plain HTTP beside the API's other route mounts.
export const compatBase = (): string => (process.env["WINDOWS_APPS_COMPAT_URL"] ?? "https://api.intentic.dev").replace(/\/+$/, "");

const SummarySchema = z.object({
    generatedAt: z.string(),
    entries: z.record(z.string(), z.object({ works: z.number().int().nonnegative(), total: z.number().int().nonnegative() })),
});
type CompatSummary = z.infer<typeof SummarySchema>;

const SUMMARY_TTL_MS = 6 * 60 * 60 * 1000;
const summaryCachePath = (cacheDir: string): string => join(cacheDir, "compat-summary.json");

const readSummaryCache = (path: string, ttl = SUMMARY_TTL_MS): CompatSummary | undefined => {
    try {
        const raw = JSON.parse(readFileSync(path, "utf8")) as { fetchedAt?: unknown; summary?: unknown };
        if (typeof raw.fetchedAt !== "number" || Date.now() - raw.fetchedAt > ttl) {
            return undefined;
        }
        const parsed = SummarySchema.safeParse(raw.summary);
        return parsed.success ? parsed.data : undefined;
    } catch {
        return undefined;
    }
};

// The summary, cached six hours in cacheDir: the cache while it is fresh (unless `force`), else the platform's answer,
// else whatever the cache still holds within six hours. Absent on failure.
export const compatSummary = async (
    api: Pick<ExtensionServerApi, "cacheDir" | "log">,
    io: Pick<BackendIO, "fetch">,
    force = false,
): Promise<CompatSummary | undefined> => {
    const path = summaryCachePath(api.cacheDir);
    if (!force) {
        const cached = readSummaryCache(path);
        if (cached !== undefined) {
            return cached;
        }
    }
    try {
        const response = await io.fetch(`${compatBase()}/compat/summary`, {
            headers: { accept: "application/json" },
            signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) {
            return readSummaryCache(path);
        }
        const parsed = SummarySchema.safeParse(await response.json());
        if (!parsed.success) {
            api.log(`compat/summary: unexpected answer`);
            return readSummaryCache(path);
        }
        try {
            mkdirSync(dirname(path), { recursive: true });
            writeFileSync(path, JSON.stringify({ fetchedAt: Date.now(), summary: parsed.data }));
        } catch {
            // Unwritable cache costs a refetch, nothing more.
        }
        return parsed.data;
    } catch (error) {
        api.log(`compat/summary: ${error instanceof Error ? error.message : String(error)}`);
        return readSummaryCache(path);
    }
};

// What everyone who shares results saw, for the Apps view's read, which must answer within seconds: the cached summary
// at once (a stale one too, rather than none), and a refetch in the background when it is older than six hours, so the
// next read has it. Never waits on the network.
export const sharedResultsNow = (
    api: Pick<ExtensionServerApi, "cacheDir" | "log">,
    io: Pick<BackendIO, "fetch">,
): Readonly<Record<string, { readonly works: number; readonly total: number }>> => {
    const path = summaryCachePath(api.cacheDir);
    const fresh = readSummaryCache(path);
    if (fresh !== undefined) {
        return fresh.entries;
    }
    if (refetching === undefined) {
        refetching = compatSummary(api, io, true).finally(() => {
            refetching = undefined;
        });
    }
    return readSummaryCache(path, Number.POSITIVE_INFINITY)?.entries ?? {};
};
let refetching: Promise<unknown> | undefined;
