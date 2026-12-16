import { expect } from "@playwright/experimental-ct-react";
import { expectRendered, test } from "../../../../playwright/ct";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "./context-menu";
import { KeepOpenRadioContextMenu } from "./context-menu.visual.fixture";

test.describe("ContextMenu Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <ContextMenu>
        <ContextMenuTrigger
          className="flex h-36 w-72 items-center justify-center rounded-md border"
          tabIndex={0}
        >
          Right-click here
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Back</ContextMenuItem>
          <ContextMenuItem>Reload</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    await expectRendered(page);

    await page.getByText("Right-click here").click({ button: "right" });
    await expect(page.getByRole("menuitem", { name: "Reload" })).toBeVisible();
  });
});

// #1059: with `closeOnSelect={false}`, Enter or Space on the radio item that
// already holds the value clicks it once, as a pointer does. The value stays,
// and the menu stays open.
for (const press of ["Enter", "Space", "click"] as const) {
  test(`${press} on the chosen asChild radio with closeOnSelect false runs onClick once and stays open`, async ({
    mount,
    page,
  }) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") {
        problems.push(message.text());
      }
    });
    await mount(<KeepOpenRadioContextMenu />);
    await page.getByText("Canvas").click({ button: "right" });
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await page.keyboard.press("ArrowDown");
    const target = menu.getByRole("menuitemradio", { name: "Alpha" });
    await expect(target).toHaveAttribute("data-highlighted", "");
    if (press === "click") {
      await target.click();
    } else {
      await page.keyboard.press(press);
    }
    await expect(page.getByRole("status")).toHaveText("click:Alpha");
    await expect(menu).toBeVisible();
    await expect(target).toHaveAttribute("aria-checked", "true");
    expect(problems).toStrictEqual([]);
  });
}
