import { build } from "esbuild";

// One file for each module system. The dependencies stay outside of it, except micro-memoize: its default
// export is a different thing under `import` and `require`, which broke the build of an app with Next.js.
const common = { entryPoints: ["src/index.ts"], bundle: true, external: ["highs", "valibot", "@lezer/common", "@lezer/lr"], platform: "neutral", mainFields: ["module", "main"], target: "es2022" };
await Promise.all([build({ ...common, format: "esm", outfile: "dist/index.js" }), build({ ...common, format: "cjs", outfile: "dist/index.cjs" })]);
