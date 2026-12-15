import { defineConfig } from "tsup";

export default defineConfig({
  bundle: true,
  clean: true,
  dts: true,
  entry: [
    "src/index.ts",
    "src/theme.ts",
    "src/agent.ts",
    "src/spatial.ts",
    "src/intent-target.ts",
    "src/ring.ts",
    "src/scene.ts",
    "src/list.ts",
  ],
  format: ["esm"],
  outDir: "dist",
  target: "es2020",
  tsconfig: "tsconfig.build.json",
});
