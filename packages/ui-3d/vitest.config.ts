import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Shared dev hosts: keep test parallelism low.
    maxWorkers: 2,
    // drei Html calls document.createElement, so the scene tests need a DOM.
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    setupFiles: ["src/test-support/setup.ts"],
  },
});
