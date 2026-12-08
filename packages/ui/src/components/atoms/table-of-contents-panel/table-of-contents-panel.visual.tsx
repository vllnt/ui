import { expect, test } from "@playwright/experimental-ct-react";

import { TableOfContentsPanelPreview } from "./table-of-contents-panel.visual.fixture";

test.describe("TableOfContentsPanel Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<TableOfContentsPanelPreview />);
    await expect(page).toHaveScreenshot("table-of-contents-panel-default.png");
  });
});
