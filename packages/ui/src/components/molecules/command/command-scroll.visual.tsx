import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";
import type { Locator, Page } from "playwright/test";

import { Command, CommandInput, CommandItem, CommandList } from "./command";

const ITEMS = Array.from({ length: 30 }, (_, index) => `Option ${index + 1}`);

/**
 * Checks that the option's box lies whole inside the list's box.
 *
 * @param page - The page under test.
 * @param name - The option's accessible name.
 */
async function expectShownWhole(page: Page, name: string) {
  const option = page.getByRole("option", { name, exact: true });
  await expect(option).toHaveAttribute("data-selected", "true");
  const [list, box] = await Promise.all([
    boxOf(page.getByRole("listbox")),
    boxOf(option),
  ]);
  expect(box.y).toBeGreaterThanOrEqual(list.y);
  expect(box.y + box.height).toBeLessThanOrEqual(list.y + list.height);
}

/**
 * Reads an element's box, failing when it has none.
 *
 * @param locator - The element.
 * @returns Its box in the page.
 */
async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return box ?? { height: 0, width: 0, x: 0, y: 0 };
}

test.describe("Command list scroll (#1013)", () => {
  test("End and Home show the last and first option whole in a scaled (opening) popover", async ({
    mount,
    page,
  }) => {
    await mount(
      <div className="w-80 p-6" style={{ transform: "scale(0.95)" }}>
        <Command label="Options">
          <CommandInput placeholder="Search" />
          <CommandList>
            {ITEMS.map((item) => (
              <CommandItem key={item}>{item}</CommandItem>
            ))}
          </CommandList>
        </Command>
      </div>,
    );
    await page.getByRole("combobox").focus();

    await page.keyboard.press("End");
    await expectShownWhole(page, "Option 30");
    await page.keyboard.press("Home");
    await expectShownWhole(page, "Option 1");
  });
});
