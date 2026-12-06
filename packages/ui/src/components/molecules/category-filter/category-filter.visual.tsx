import { expect, test } from "@playwright/experimental-ct-react";

import { CategoryFilter } from "./category-filter";

test.describe("CategoryFilter Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<CategoryFilter categories={["example"]} lang="en" />);
    await expect(page).toHaveScreenshot("category-filter-default.png");
  });
});
