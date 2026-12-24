import { defineConfig } from "vite";

/* Only the contract modules the code imports are kept. */
const SIDE_EFFECT_FREE = /[\\/]node_modules[\\/]@intentic[\\/](?:sandbox-contract|base|constants)[\\/]/;

/* The backend bundle: dist/server.js, the manifest's `server` entry; nothing but node builtins is provided at runtime.
   The only bundle: the extension has no browser half since the core's Apps view replaced its rail view. */
export default defineConfig({
    build: {
        ssr: "src/server/server.ts",
        outDir: "dist",
        emptyOutDir: true,
        target: "node22",
        rollupOptions: {
            treeshake: { moduleSideEffects: (id: string) => (SIDE_EFFECT_FREE.test(id) ? false : undefined) },
            output: { entryFileNames: "server.js" },
        },
    },
    ssr: { noExternal: true },
});
