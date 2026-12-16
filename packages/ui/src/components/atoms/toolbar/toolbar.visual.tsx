import { expect } from "@playwright/experimental-ct-react";

import { test } from "../../../../playwright/ct";
import { Toolbar } from "./toolbar";

test("keeps the tab stop on the control focused at mount", async ({
  mount,
  page,
}) => {
  const toolbar = await mount(
    <Toolbar aria-label="Alignment">
      <button type="button">Left</button>
      <button autoFocus type="button">
        Center
      </button>
    </Toolbar>,
  );
  const center = toolbar.getByRole("button", { name: "Center" });

  await expect(center).toBeFocused();
  await expect(center).toHaveAttribute("tabindex", "0");
  const tabStops = await toolbar
    .getByRole("button")
    .evaluateAll(
      (buttons) =>
        buttons.filter(
          (button) => button instanceof HTMLElement && button.tabIndex >= 0,
        ).length,
    );
  expect(tabStops).toBe(1);

  await page.keyboard.press("Shift+Tab");
  await expect(center).not.toBeFocused();
  await page.keyboard.press("Tab");
  await expect(center).toBeFocused();
});
