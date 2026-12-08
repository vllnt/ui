import { expectRendered, test } from "../../../../playwright/ct";

import { Toast } from "./toast";

test.describe("Toast Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Toast />);
    await expectRendered(page);
  });

  test("variant-destructive", async ({ mount, page }) => {
    await mount(<Toast variant="destructive" />);
    await expectRendered(page);
  });
});
