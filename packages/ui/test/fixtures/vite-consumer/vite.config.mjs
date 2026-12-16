import { defineConfig } from "vite";

export default defineConfig({
  plugins: [{
    name: "record-consumer-modules",
    generateBundle(_options, bundle) {
      const modules = Object.values(bundle).flatMap((output) =>
        output.type === "chunk" ? Object.keys(output.modules) : [],
      );
      this.emitFile({
        fileName: "bundle-modules.json",
        source: JSON.stringify(modules),
        type: "asset",
      });
    },
  }],
});
