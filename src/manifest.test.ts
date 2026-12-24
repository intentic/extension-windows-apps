import { ExtensionManifestSchema } from "@intentic/extension-manifest";
import { describe, expect, it } from "vitest";
import manifest from "../intentic-extension.json";

// intentic-extension.json against the published manifest schema, the app source it declares and the job Fix runs as.

const APP_SOURCES = { label: `Windows apps`, files: [`.exe`, `.msi`, `.zip`] };

describe(`intentic-extension.json`, () => {
    it(`parses with the published schema, appSources and all`, () => {
        expect(ExtensionManifestSchema.parse(manifest).contributes?.appSources).toEqual(APP_SOURCES);
    });

    it(`declares the app source the backend serves, and no view of its own`, () => {
        expect(manifest.server).toBe(`dist/server.js`);
        expect(`entry` in manifest).toBe(false);
        expect(`views` in manifest.contributes).toBe(false);
    });
});
