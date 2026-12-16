import { availableParallelism } from "node:os";

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      exclude: [
        "src/components/**/index.ts",
        "**/*.test.tsx",
        "**/*.visual.tsx",
        "**/*.stories.tsx",
      ],
      include: ["src/components/**/*.tsx"],
      provider: "v8",
      reporter: ["text", "json", "html"],
      reportsDirectory: "./coverage",
      // Thresholds removed - will improve coverage incrementally
      // TODO: Re-enable thresholds once all components have tests
    },
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.test.{ts,tsx}", "eslint-rules/**/*.test.js"],
    // Shared dev hosts: keep test parallelism low. CI runners are not
    // shared, so use every core there.
    maxWorkers: process.env.CI ? availableParallelism() : 2,
    setupFiles: ["./src/test-setup.ts"],
    typecheck: {
      enabled: true,
      include: ["src/**/*.test-d.{ts,tsx}"],
      tsconfig: "./tsconfig.typecheck.json",
    },
  },
});
