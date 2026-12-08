import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { Popover, PopoverContent, PopoverTrigger } from "./popover";

test.describe("Popover Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <Popover>
        <PopoverTrigger>Dimensions</PopoverTrigger>
        <PopoverContent aria-labelledby="popover-size-title">
          <p id="popover-size-title">Layer size</p>
        </PopoverContent>
      </Popover>,
    );
    await expectRendered(page);

    await page.getByRole("button", { name: "Dimensions" }).click();
    await expect(page.getByRole("dialog", { name: "Layer size" })).toBeVisible();
  });
});
