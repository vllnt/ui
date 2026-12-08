import { expect, test } from "@playwright/experimental-ct-react";

import { ShareDialog } from "./share-dialog";

test.describe("ShareDialog Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <ShareDialog
        platforms={[
          {
            buildUrl: (pageUrl) =>
              `https://example.com/share?url=${encodeURIComponent(pageUrl)}`,
            key: "example",
            label: "Example",
          },
        ]}
      />,
    );
    await expect(page).toHaveScreenshot("share-dialog-default.png");
  });
});
