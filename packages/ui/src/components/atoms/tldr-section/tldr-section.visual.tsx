import { expect, test } from "@playwright/experimental-ct-react";

import { TLDRSection } from "./tldr-section";

test.describe("TLDRSection Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<TLDRSection label="TL;DR">Test</TLDRSection>);
    await expect(page).toHaveScreenshot("tldr-section-default.png");
  });
});
