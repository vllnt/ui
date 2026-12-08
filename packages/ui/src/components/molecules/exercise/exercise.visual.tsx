import { expectRendered, test } from "../../../../playwright/ct";

import { Exercise } from "./exercise";

test.describe("Exercise Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Exercise title="Reverse a String">Test</Exercise>);
    await expectRendered(page);
  });
});
