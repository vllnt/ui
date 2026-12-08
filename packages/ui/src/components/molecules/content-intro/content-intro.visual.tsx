import { expectRendered, test } from "../../../../playwright/ct";

import { ContentIntroPreview } from "./content-intro.visual.fixture";

test.describe("ContentIntro Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<ContentIntroPreview />);
    await expectRendered(page);
  });
});
