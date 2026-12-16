import { expectRendered, test } from "../../../../playwright/ct";

import { ShareSection } from "./share-section";

test.describe("ShareSection Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <ShareSection
        shareOn="Share on"
        shareTitle="Share this article"
        title="Accessible components"
        url="https://example.com/article"
      />,
    );
    await expectRendered(page);
  });
});
