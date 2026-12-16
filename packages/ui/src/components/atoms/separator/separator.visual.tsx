import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { Separator } from "./separator";
import { PlainSeparator } from "./plain-separator";

test.describe("Separator Visual", () => {
  test("default", async ({ mount, page }) => {
    const component = await mount(
      <div className="w-64">
        <p>Above</p>
        <Separator />
        <p>Below</p>
      </div>,
    );
    await expectRendered(component);

    await expect(page.locator("[data-orientation='horizontal']")).toHaveCSS(
      "height",
      "1px",
    );
  });
  test("plain", async ({ mount, page }) => {
    const component = await mount(
      <div className="w-64">
        <p>Above</p>
        <PlainSeparator />
        <p>Below</p>
      </div>,
    );
    await expectRendered(component);

    await expect(page.locator("[data-orientation='horizontal']")).toHaveCSS(
      "height",
      "1px",
    );
  });
});
