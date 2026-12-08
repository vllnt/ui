import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { ThemeProvider } from "./theme-provider";

test.describe("ThemeProvider Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <ThemeProvider attribute="class" defaultTheme="light">
        <p>Theme content</p>
      </ThemeProvider>,
    );
    await expectRendered(page);

    await expect(page.getByText("Theme content")).toBeVisible();
  });
});
