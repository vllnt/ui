import { expect, test } from "@playwright/experimental-ct-react";

import { TutorialCompletePreview } from "./tutorial-complete.visual.fixture";

test.describe("TutorialComplete Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<TutorialCompletePreview />);
    await expect(page).toHaveScreenshot("tutorial-complete-default.png");
  });
});
