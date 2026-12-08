import { expectRendered, test } from "../../../../playwright/ct";

import { Switch } from "./switch";

test.describe("Switch Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Switch />);
    await expectRendered(page);
  });
});
