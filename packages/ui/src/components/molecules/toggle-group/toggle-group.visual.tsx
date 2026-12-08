import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { ToggleGroup, ToggleGroupItem } from "./toggle-group";
import {
  UnstyledToggleGroup,
  UnstyledToggleGroupItem,
} from "./unstyled-toggle-group";

test.describe("ToggleGroup Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <ToggleGroup type="single">
        <ToggleGroupItem value="bold">B</ToggleGroupItem>
        <ToggleGroupItem value="italic">I</ToggleGroupItem>
        <ToggleGroupItem value="underline">U</ToggleGroupItem>
      </ToggleGroup>,
    );
    await expectRendered(page);

    await expect(page.getByRole("radio")).toHaveCount(3);
    await page.getByRole("radio", { name: "I" }).click();
    await expect(page.getByRole("radio", { name: "I" })).toBeChecked();
    await expect(page.getByRole("radio", { name: "B" })).not.toBeChecked();
  });
  test("unstyled", async ({ mount, page }) => {
    await mount(
      <UnstyledToggleGroup aria-label="View" defaultValue="a" type="single">
        <UnstyledToggleGroupItem value="a">A</UnstyledToggleGroupItem>
        <UnstyledToggleGroupItem value="b">B</UnstyledToggleGroupItem>
      </UnstyledToggleGroup>,
    );
    await expectRendered(page);
  });
});
