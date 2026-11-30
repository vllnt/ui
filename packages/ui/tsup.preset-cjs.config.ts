import { defineConfig } from "tsup";

/**
 * The Tailwind preset as CommonJS: `dist/tailwind-preset.cjs` and its types in
 * `dist/tailwind-preset.d.cts`. The package is ESM only, but Tailwind 3 loads a
 * config written as CommonJS (a `.js` or `.cjs` file that calls `require`), and
 * `require("@vllnt/ui/tailwind-preset")` needs a `require` condition to resolve.
 *
 * `pnpm build` runs this after the main tsup build (tsup.config.ts), never
 * beside it: that build cleans `dist`, including type files, while it runs.
 * `shims` keeps `import.meta.url`, which the preset reads to find its own
 * folder. The footer makes `require()` return the preset itself: Tailwind uses a
 * preset as it is and would ignore a `{ default: preset }` wrapper.
 */
export default defineConfig({
  bundle: true,
  clean: false,
  dts: true,
  entry: ["src/tailwind-preset.ts"],
  footer: { js: "module.exports = module.exports.default;" },
  format: ["cjs"],
  outDir: "dist",
  shims: true,
  target: "es2020",
  tsconfig: "tsconfig.build.json",
});
