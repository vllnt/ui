import { expect, test } from "@playwright/experimental-ct-react";

import { Terminal } from "./terminal";

test.describe("Terminal Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <Terminal lines={[{ content: "pnpm test", type: "command" }]} />,
    );
    await expect(page).toHaveScreenshot("terminal-default.png");
  });
});
