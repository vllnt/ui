import { defineConfig, type Plugin } from "tsup";

/**
 * Puts `"use client"` on the `index` entry only. Its components use hooks and
 * browser APIs, so a server component that imports them needs the client
 * boundary. The `xr` entry has no React in it and stays a plain module.
 */
const useClientOnIndex: Plugin = {
  name: "use-client-on-index",
  renderChunk(code, { entryPoint }) {
    if (!entryPoint?.endsWith("src/index.ts")) return undefined;
    return { code: `"use client";\n${code}` };
  },
};

export default defineConfig({
  bundle: true,
  clean: true,
  dts: true,
  entry: ["src/index.ts", "src/xr.ts"],
  format: ["esm"],
  outDir: "dist",
  plugins: [useClientOnIndex],
  target: "es2020",
  tsconfig: "tsconfig.build.json",
});
