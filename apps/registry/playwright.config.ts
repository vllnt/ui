import { defineConfig, devices } from "@playwright/test";

import { FIXTURE_ARTICLES_DIR } from "./e2e/fixture-articles";

const PORT = 41599;
// PLAYWRIGHT_BASE_URL set → test that server and start none: a production
// build served with `next start` (what CI does; build and start it with
// ARTICLES_DIR=test/fixtures/articles so the article specs run), or a deployed
// instance. Use your own port for a local server.
// Unset → start `pnpm dev` on PORT. It never reuses a server already on PORT,
// which may belong to another checkout; a busy port fails the run.
const EXTERNAL_BASE_URL = process.env.PLAYWRIGHT_BASE_URL;
const BASE_URL = EXTERNAL_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  // e2e/*.test.ts are vitest unit tests for the E2E helpers.
  testMatch: "**/*.spec.ts",
  // Next dev's Turbopack cache can corrupt concurrently compiled JSON modules,
  // so the dev server gets one worker. A production server is parallel-safe.
  fullyParallel: Boolean(EXTERNAL_BASE_URL),
  workers: EXTERNAL_BASE_URL ? (process.env.CI ? 4 : undefined) : 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: EXTERNAL_BASE_URL ? 30_000 : 60_000,
  reporter: "list",
  use: {
    baseURL: BASE_URL,
    locale: "en-US",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  ...(EXTERNAL_BASE_URL
    ? {}
    : {
        webServer: {
          command: `pnpm dev --port ${PORT}`,
          env: { ARTICLES_DIR: FIXTURE_ARTICLES_DIR },
          url: BASE_URL,
          reuseExistingServer: false,
          timeout: 120_000,
        },
      }),
});
