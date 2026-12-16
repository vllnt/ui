import { expectRendered, test } from "../../../../playwright/ct";

import { Alert } from "./alert";

test.describe("Alert Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Alert />);
    await expectRendered(page);
  });

  test("variant-destructive", async ({ mount, page }) => {
    await mount(<Alert variant="destructive" />);
    await expectRendered(page);
  });
});
