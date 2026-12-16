import { expectRendered, test } from "../../../../playwright/ct";

import { TutorialCompletePreview } from "./tutorial-complete.visual.fixture";

test.describe("TutorialComplete Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<TutorialCompletePreview />);
    await expectRendered(page);
  });
});
