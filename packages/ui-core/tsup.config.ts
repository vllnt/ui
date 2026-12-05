import { defineConfig } from "tsup";

export default defineConfig({
  bundle: true,
  clean: true,
  dts: true,
  /** `theme` is its own entry for the `./theme` subpath; code shared with the root goes to a chunk. */
  entry: ["src/index.ts", "src/theme.ts"],
  format: ["esm"],
  outDir: "dist",
  target: "es2020",
  tsconfig: "tsconfig.build.json",
});
