import { expectRendered, test } from "../../../../playwright/ct";

import { ProTip } from "./pro-tip";

test.describe("ProTip Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<ProTip>Test</ProTip>);
    await expectRendered(page);
  });
});
