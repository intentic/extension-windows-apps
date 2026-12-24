// @ts-check
/* The catalog (catalog/catalog.json, src/contract.ts CatalogSchema) as the CLIs read it. Only the fields they use are
   checked, each with a sentence that names the entry and the field, so a hand-edited or half-written catalog fails
   plainly instead of with a stack trace halfway through an install. */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { EXTENSION_DIR } from "./common.mjs";

/** @typedef {{ id: string, name?: string, tier?: string, antiCheat?: string, steamAppId?: number, install?: unknown }} CatalogEntry */
/** @typedef {{ url: string, sha256: string, version: string, type: "exe" | "msi" | "zip" | "portable-exe", ext: string, silentArgs?: string[], exe?: string, tricks: string[] }} InstallRecipe */

/** --catalog, else $WINDOWS_APPS_CATALOG, else the catalog this extension ships. @param {string | undefined} given */
export const catalogPath = (given) => resolve(given ?? (process.env.WINDOWS_APPS_CATALOG || join(EXTENSION_DIR, "catalog", "catalog.json")));

/** @param {string} path @returns {CatalogEntry[]} @throws {Error} with a sentence for a person */
export const loadCatalog = (path) => {
    let text;
    try {
        text = readFileSync(path, "utf8");
    } catch (error) {
        const code = /** @type {NodeJS.ErrnoException} */ (error).code;
        throw new Error(`the catalog ${path} cannot be read: ${code === "ENOENT" ? "no such file" : /** @type {Error} */ (error).message}`);
    }
    let data;
    try {
        data = JSON.parse(text);
    } catch (error) {
        throw new Error(`the catalog ${path} is not valid JSON: ${/** @type {Error} */ (error).message}`);
    }
    if (data === null || typeof data !== "object" || !Array.isArray(data.entries)) {
        throw new Error(`the catalog ${path} has no "entries" list`);
    }
    return data.entries.filter((/** @type {unknown} */ entry) => entry !== null && typeof entry === "object" && typeof (/** @type {{ id?: unknown }} */ (entry).id) === "string");
};

const EXTENSIONS = { exe: ".exe", msi: ".msi", zip: ".zip", "portable-exe": ".exe" };

/** @param {unknown} value */
const stringList = (value) => Array.isArray(value) && value.every((item) => typeof item === "string");

/**
 * The install recipe of an entry, every field winapp get uses checked against src/contract.ts CatalogInstallSchema.
 * @param {CatalogEntry} entry @returns {InstallRecipe} @throws {Error} with a sentence for a person
 */
export const installRecipe = (entry) => {
    const what = `the catalog entry "${entry.id}"`;
    const install = /** @type {Record<string, unknown> | undefined} */ (entry.install);
    if (install === undefined || install === null || typeof install !== "object") {
        throw new Error(`${what} has no install recipe (install.url, install.sha256, install.type), so there is nothing to download`);
    }
    const { url, sha256, version, type, silentArgs, exe, tricks } = install;
    if (typeof url !== "string" || !/^https?:\/\/\S+$/.test(url)) {
        throw new Error(`${what} has no usable install.url (an http or https address)`);
    }
    if (typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256)) {
        throw new Error(`${what} has no usable install.sha256 (64 lowercase hex digits), so its download could not be checked`);
    }
    if (typeof version !== "string" || version === "") {
        throw new Error(`${what} has no install.version`);
    }
    if (typeof type !== "string" || !(type in EXTENSIONS)) {
        throw new Error(`${what} has install.type ${JSON.stringify(type)}; winapp knows exe, msi, zip and portable-exe`);
    }
    if (silentArgs !== undefined && !stringList(silentArgs)) {
        throw new Error(`${what} has an install.silentArgs that is not a list of strings`);
    }
    if (exe !== undefined && (typeof exe !== "string" || exe === "")) {
        throw new Error(`${what} has an install.exe that is not a file name`);
    }
    if ((type === "zip" || type === "portable-exe") && typeof exe === "string" && (exe.startsWith("/") || /^[a-zA-Z]:/.test(exe) || exe.split(/[\\/]/).includes(".."))) {
        throw new Error(`${what} has install.exe ${JSON.stringify(exe)}: for a ${type} it is a path inside the download, relative to its root`);
    }
    if (tricks !== undefined && (!stringList(tricks) || !/** @type {string[]} */ (tricks).every((verb) => /^[\w.=-]+$/.test(verb)))) {
        throw new Error(`${what} has an install.tricks that is not a list of winetricks verbs`);
    }
    return {
        url,
        sha256,
        version,
        type: /** @type {InstallRecipe["type"]} */ (type),
        ext: EXTENSIONS[/** @type {keyof typeof EXTENSIONS} */ (type)],
        ...(silentArgs === undefined ? {} : { silentArgs: /** @type {string[]} */ (silentArgs) }),
        ...(exe === undefined ? {} : { exe: /** @type {string} */ (exe) }),
        tricks: /** @type {string[] | undefined} */ (tricks) ?? [],
    };
};
