import { expectRendered, test } from "../../../../playwright/ct";

import { FAQ } from "./faq";

test.describe("FAQ Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<FAQ>Test</FAQ>);
    await expectRendered(page);
  });
});
