import { expectRendered, test } from "../../../../playwright/ct";

import { Callout } from "./callout";

test.describe("Callout Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Callout>Test</Callout>);
    await expectRendered(page);
  });
});
