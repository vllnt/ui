import { expectRendered, test } from "../../../../playwright/ct";

import { Terminal } from "./terminal";

test.describe("Terminal Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <Terminal lines={[{ content: "pnpm test", type: "command" }]} />,
    );
    await expectRendered(page);
  });
});
