// @ts-check
/* Valve's KeyValues text, the format of Steam's libraryfolders.vdf and appmanifest_*.acf: quoted (or bare) keys, each
   followed by a quoted value or a { } block of more keys. `//` starts a comment, and a `[$WIN32]`-style condition may
   follow a key or a value; conditions are dropped, since the files Steam writes on Linux hold none that matter. */

/** @typedef {{ [key: string]: string | Vdf }} Vdf */

/**
 * @param {string} text @returns {Vdf}
 * @throws {Error} on text that is not KeyValues, saying where
 */
export const parseVdf = (text) => {
    let at = 0;
    const where = () => {
        const before = text.slice(0, at);
        return `line ${before.split("\n").length}`;
    };
    /** @returns {{ brace: "{" | "}" } | { text: string } | { condition: string } | undefined} */
    const next = () => {
        for (;;) {
            while (at < text.length && /\s/.test(text[at] ?? "")) {
                at++;
            }
            if (text.startsWith("//", at)) {
                const end = text.indexOf("\n", at);
                at = end === -1 ? text.length : end + 1;
                continue;
            }
            break;
        }
        if (at >= text.length) {
            return undefined;
        }
        const char = text[at];
        if (char === "{" || char === "}") {
            at++;
            return { brace: char };
        }
        if (char === "[") {
            const end = text.indexOf("]", at);
            const condition = text.slice(at, end === -1 ? text.length : end + 1);
            at = end === -1 ? text.length : end + 1;
            return { condition };
        }
        if (char === '"') {
            let value = "";
            at++;
            while (at < text.length && text[at] !== '"') {
                if (text[at] === "\\" && at + 1 < text.length) {
                    const escaped = text[at + 1] ?? "";
                    value += { n: "\n", t: "\t", "\\": "\\", '"': '"' }[escaped] ?? `\\${escaped}`;
                    at += 2;
                    continue;
                }
                value += text[at];
                at++;
            }
            if (at >= text.length) {
                throw new Error(`a quoted string is not closed (${where()})`);
            }
            at++;
            return { text: value };
        }
        const start = at;
        while (at < text.length && !/[\s{}"]/.test(text[at] ?? "")) {
            at++;
        }
        return { text: text.slice(start, at) };
    };
    /** The next token, conditions skipped. */
    const token = () => {
        let found = next();
        while (found !== undefined && "condition" in found) {
            found = next();
        }
        return found;
    };
    /** @param {boolean} top @returns {Vdf} */
    const block = (top) => {
        /** @type {Vdf} */
        const object = {};
        for (;;) {
            const key = token();
            if (key === undefined) {
                if (top) {
                    return object;
                }
                throw new Error("the text ends inside a { } block");
            }
            if ("brace" in key) {
                if (key.brace === "}" && !top) {
                    return object;
                }
                throw new Error(`a "${key.brace}" where a key belongs (${where()})`);
            }
            const value = token();
            if (value === undefined) {
                throw new Error(`the key "${key.text}" has no value (${where()})`);
            }
            if ("brace" in value) {
                if (value.brace === "}") {
                    throw new Error(`the key "${key.text}" has no value (${where()})`);
                }
                object[key.text] = block(false);
            } else {
                object[key.text] = value.text;
            }
        }
    };
    return block(true);
};

/** A key of a KeyValues object, matched the way Steam matches them: ignoring case. @param {unknown} object @param {string} key */
export const vdfGet = (object, key) => {
    if (object === null || typeof object !== "object") {
        return undefined;
    }
    const lower = key.toLowerCase();
    const found = Object.keys(object).find((one) => one.toLowerCase() === lower);
    return found === undefined ? undefined : /** @type {Record<string, string | Vdf>} */ (object)[found];
};
