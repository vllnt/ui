import { defineConfig } from "playwright/test";

import visualDiff from "./playwright.config";

/** Run against a built Storybook selected by VISUAL_DIFF_STORYBOOK. */
export default defineConfig(visualDiff, {
  testMatch: "docs.spec.ts",
  reporter: "list",
});
