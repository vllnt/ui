import { expectRendered, test } from "../../../../playwright/ct";

import { InlineInput } from "./inline-input";

test.describe("InlineInput Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <InlineInput
        aria-label="Document title"
        onChange={() => {}}
        onCommit={() => {}}
        value="Edit me"
      />,
    );
    await expectRendered(page);
  });
});
