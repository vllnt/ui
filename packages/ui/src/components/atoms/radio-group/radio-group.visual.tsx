import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { Label } from "../label/label";

import { RadioGroup, RadioGroupItem } from "./radio-group";

test.describe("RadioGroup Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <RadioGroup aria-label="Row density" defaultValue="comfortable">
        <div className="flex items-center gap-2">
          <RadioGroupItem id="density-default" value="default" />
          <Label htmlFor="density-default">Default</Label>
        </div>
        <div className="flex items-center gap-2">
          <RadioGroupItem id="density-comfortable" value="comfortable" />
          <Label htmlFor="density-comfortable">Comfortable</Label>
        </div>
        <div className="flex items-center gap-2">
          <RadioGroupItem id="density-compact" value="compact" />
          <Label htmlFor="density-compact">Compact</Label>
        </div>
      </RadioGroup>,
    );
    await expectRendered(page);

    await expect(page.getByRole("radio", { name: "Comfortable" })).toBeChecked();
    await page.getByRole("radio", { name: "Compact" }).click();
    await expect(page.getByRole("radio", { name: "Compact" })).toBeChecked();
    await expect(page.getByRole("radio", { name: "Comfortable" })).not.toBeChecked();
  });
});
