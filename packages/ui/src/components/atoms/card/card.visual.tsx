import { expectRendered, test } from "../../../../playwright/ct";

import { Card } from "./card";

test.describe("Card Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Card>Test</Card>);
    await expectRendered(page);
  });
});
