import { expect, test } from "@playwright/experimental-ct-react";

import { SlideshowPreview } from "./slideshow.visual.fixture";

test.describe("Slideshow Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<SlideshowPreview />);
    await expect(page).toHaveScreenshot("slideshow-default.png");
  });
});
