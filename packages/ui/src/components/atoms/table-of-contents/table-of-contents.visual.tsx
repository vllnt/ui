import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { TableOfContents } from "./table-of-contents";

test.describe("TableOfContents Visual", () => {
  test("default", async ({ mount, page }) => {
    await page.setViewportSize({ height: 900, width: 1440 });
    await mount(
      <TableOfContents
        sections={[
          { id: "intro", title: "Introduction" },
          { id: "usage", title: "Usage" },
        ]}
      />,
    );
    await expectRendered(page);

    await expect(page.getByRole("heading", { name: "On This Page" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Introduction" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Usage" })).toBeVisible();
  });
});
