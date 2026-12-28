// @ts-check
/* The app recipes (app-recipes/<id>.json, the core's AppRecipeSchema) as the CLIs read them. Only the fields they use are
   checked, each with a sentence that names the app and the field, so a hand-edited or half-written recipe fails plainly
   instead of with a stack trace halfway through an install. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { EXTENSION_DIR } from "./common.mjs";

/** @typedef {{ runs?: string, antiCheat?: string, steamApp?: number, installer?: unknown }} WindowsBuild */
/** @typedef {{ id: string, windows: WindowsBuild }} Recipe */
/** @typedef {{ url: string, sha256: string, version: string, type: "exe" | "msi" | "zip" | "portable-exe", ext: string, silentArgs?: string[], exe?: string, tricks: string[] }} Installer */

/** --catalog, else $WINDOWS_APPS_CATALOG, else the recipes this extension ships. @param {string | undefined} given */
export const recipesFolder = (given) => resolve(given ?? (process.env.WINDOWS_APPS_CATALOG || join(EXTENSION_DIR, "app-recipes")));

/** An id as a file is named after it, so none leads out of the folder. */
const ID = /^[a-z0-9][a-z0-9.+-]*$/;

/** @param {unknown} value @returns {value is Record<string, unknown>} */
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/** The recipe of one app, or undefined where the folder has none. @param {string} folder @param {string} id @returns {Recipe | undefined} @throws {Error} with a sentence for a person */
export const readRecipe = (folder, id) => {
    if (!ID.test(id)) {
        return undefined;
    }
    const file = join(folder, `${id}.json`);
    let text;
    try {
        text = readFileSync(file, "utf8");
    } catch (error) {
        if (!existsSync(folder)) {
            throw new Error(`the catalog ${folder} cannot be read: no such folder`);
        }
        if (/** @type {NodeJS.ErrnoException} */ (error).code === "ENOENT") {
            return undefined;
        }
        throw new Error(`the app recipe ${file} cannot be read: ${/** @type {Error} */ (error).message}`);
    }
    let data;
    try {
        data = JSON.parse(text);
    } catch (error) {
        throw new Error(`the app recipe ${file} is not valid JSON: ${/** @type {Error} */ (error).message}`);
    }
    if (!isObject(data) || data.id !== id || !isObject(data.builds)) {
        throw new Error(`the app recipe ${file} is not one of "${id}": it needs that id and its builds`);
    }
    return { id, windows: isObject(data.builds.windows) ? data.builds.windows : {} };
};

/** The id of the app that is `steamApp` on Steam, where a recipe says so. @param {string} folder @param {number} steamApp @throws {Error} as readRecipe */
export const idOfSteamApp = (folder, steamApp) =>
    readdirSync(folder)
        .filter((name) => name.endsWith(".json"))
        .map((name) => name.slice(0, -".json".length))
        .find((id) => readRecipe(folder, id)?.windows.steamApp === steamApp);

const EXTENSIONS = { exe: ".exe", msi: ".msi", zip: ".zip", "portable-exe": ".exe" };

/** @param {unknown} value */
const stringList = (value) => Array.isArray(value) && value.every((item) => typeof item === "string");

/**
 * What winapp get installs of a recipe, every field it uses checked as the core's WindowsInstallerSchema has it.
 * @param {Recipe} recipe @returns {Installer} @throws {Error} with a sentence for a person
 */
export const installerOf = ({ id, windows: { installer } }) => {
    const what = `the recipe of "${id}"`;
    if (!isObject(installer)) {
        throw new Error(`${what} has no installer (installer.url, installer.sha256, installer.type), so there is nothing to download`);
    }
    const { url, sha256, version, type, silentArgs, exe, tricks } = installer;
    if (typeof url !== "string" || !/^https?:\/\/\S+$/.test(url)) {
        throw new Error(`${what} has no usable installer.url (an http or https address)`);
    }
    if (typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256)) {
        throw new Error(`${what} has no usable installer.sha256 (64 lowercase hex digits), so its download could not be checked`);
    }
    if (typeof version !== "string" || version === "") {
        throw new Error(`${what} has no installer.version`);
    }
    if (typeof type !== "string" || !(type in EXTENSIONS)) {
        throw new Error(`${what} has installer.type ${JSON.stringify(type)}; winapp knows exe, msi, zip and portable-exe`);
    }
    if (silentArgs !== undefined && !stringList(silentArgs)) {
        throw new Error(`${what} has an installer.silentArgs that is not a list of strings`);
    }
    if (exe !== undefined && (typeof exe !== "string" || exe === "")) {
        throw new Error(`${what} has an installer.exe that is not a file name`);
    }
    if ((type === "zip" || type === "portable-exe") && typeof exe === "string" && (exe.startsWith("/") || /^[a-zA-Z]:/.test(exe) || exe.split(/[\\/]/).includes(".."))) {
        throw new Error(`${what} has installer.exe ${JSON.stringify(exe)}: for a ${type} it is a path inside the download, relative to its root`);
    }
    if (tricks !== undefined && (!stringList(tricks) || !/** @type {string[]} */ (tricks).every((verb) => /^[\w.=-]+$/.test(verb)))) {
        throw new Error(`${what} has an installer.tricks that is not a list of winetricks verbs`);
    }
    return {
        url,
        sha256,
        version,
        type: /** @type {Installer["type"]} */ (type),
        ext: EXTENSIONS[/** @type {keyof typeof EXTENSIONS} */ (type)],
        ...(silentArgs === undefined ? {} : { silentArgs: /** @type {string[]} */ (silentArgs) }),
        ...(exe === undefined ? {} : { exe: /** @type {string} */ (exe) }),
        tricks: /** @type {string[] | undefined} */ (tricks) ?? [],
    };
};
