import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

import { gateCommands } from "./.storybook/vitest-gate-commands";

/**
 * The `storybook` project: every story as a test in Playwright Chromium, with
 * the story gate (`.storybook/vitest-gate.ts`). Unit tests keep their jsdom
 * config in `vitest.config.ts`.
 *
 * Run: `pnpm test:storybook:vitest` (add `--shard=1/3` to split it).
 */
export default defineConfig({
  define: { vllntStoryGateEnabled: true },
  plugins: [storybookTest({ configDir: ".storybook" })],
  test: {
    browser: {
      commands: gateCommands,
      enabled: true,
      headless: true,
      instances: [{ browser: "chromium" }],
      provider: playwright({ contextOptions: { reducedMotion: "reduce" } }),
    },
    // Shared dev hosts: keep test parallelism low.
    maxWorkers: 2,
    name: "storybook",
    setupFiles: ["./.storybook/vitest.setup.ts"],
    testTimeout: 60_000,
  },
});
