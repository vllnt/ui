import { expectRendered, test } from "../../../../playwright/ct";

import { SlideshowPreview } from "./slideshow.visual.fixture";

test.describe("Slideshow Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<SlideshowPreview />);
    await expectRendered(page);
  });
});
