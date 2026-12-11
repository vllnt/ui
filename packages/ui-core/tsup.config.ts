import { defineConfig } from "tsup";

export default defineConfig({
  bundle: true,
  clean: true,
  dts: true,
  entry: ["src/index.ts", "src/theme.ts", "src/agent.ts"],
  format: ["esm"],
  outDir: "dist",
  target: "es2020",
  tsconfig: "tsconfig.build.json",
});
