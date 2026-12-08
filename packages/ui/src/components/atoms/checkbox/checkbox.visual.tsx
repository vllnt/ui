import { expectRendered, test } from "../../../../playwright/ct";

import { Checkbox } from "./checkbox";

test.describe("Checkbox Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Checkbox />);
    await expectRendered(page);
  });
});
