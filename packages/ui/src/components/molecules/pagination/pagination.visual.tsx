import { expect, test } from "@playwright/experimental-ct-react";

import { Pagination } from "./pagination";

test.describe("Pagination Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Pagination baseUrl="/blog" currentPage={3} totalPages={10} />);
    await expect(page).toHaveScreenshot("pagination-default.png");
  });
});
