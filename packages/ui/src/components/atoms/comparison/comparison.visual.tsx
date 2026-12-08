import { expect, test } from "@playwright/experimental-ct-react";

import { Comparison } from "./comparison";

test.describe("Comparison Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <Comparison
        after={{ items: ["example"], title: "After" }}
        before={{ items: ["example"], title: "Before" }}
      />,
    );
    await expect(page).toHaveScreenshot("comparison-default.png");
  });
});
