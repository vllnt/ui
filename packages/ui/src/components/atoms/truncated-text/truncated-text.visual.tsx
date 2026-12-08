import { expectRendered, test } from "../../../../playwright/ct";

import { TruncatedText } from "./truncated-text";

test.describe("TruncatedText Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<TruncatedText>Test</TruncatedText>);
    await expectRendered(page);
  });
});
