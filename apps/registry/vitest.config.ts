import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    // CI runs the UI and registry suites together on the same runner.
    // Leave CPU time for the registry's TypeScript export analysis.
    maxWorkers: 2,
    environment: "node",
    globals: true,
    include: [
      "lib/**/*.test.ts",
      "app/**/*.test.ts",
      "components/**/*.test.ts",
      "e2e/**/*.test.ts",
    ],
    // next-intl's ESM build imports `next/server` without an extension, which
    // Node cannot resolve; inlining lets Vite resolve it for the middleware tests.
    server: { deps: { inline: ["next-intl"] } },
  },
});
