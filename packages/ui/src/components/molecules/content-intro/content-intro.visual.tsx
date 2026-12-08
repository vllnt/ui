import { expect, test } from "@playwright/experimental-ct-react";

import { ContentIntroPreview } from "./content-intro.visual.fixture";

test.describe("ContentIntro Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<ContentIntroPreview />);
    await expect(page).toHaveScreenshot("content-intro-default.png");
  });
});
