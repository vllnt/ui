import { expectRendered, test } from "../../../../playwright/ct";

import { Label } from "./label";

test.describe("Label Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Label>Test</Label>);
    await expectRendered(page);
  });
});
