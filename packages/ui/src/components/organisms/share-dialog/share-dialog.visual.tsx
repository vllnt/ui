import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { ShareDialog } from "./share-dialog";

test.describe("ShareDialog Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <ShareDialog
        open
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
    await expectRendered(page);

    const dialog = page.getByRole("dialog", { name: "Share" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Example")).toBeVisible();
  });
});
