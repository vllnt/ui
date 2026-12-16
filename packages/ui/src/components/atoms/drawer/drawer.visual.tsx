import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "./drawer";

test.describe("Drawer Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <Drawer>
        <DrawerTrigger>Open Drawer</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Move goal</DrawerTitle>
            <DrawerDescription>Set your daily activity goal.</DrawerDescription>
          </DrawerHeader>
          <p>350 kcal</p>
        </DrawerContent>
      </Drawer>,
    );
    await expectRendered(page);

    await page.getByRole("button", { name: "Open Drawer" }).click();
    const drawer = page.getByRole("dialog", { name: "Move goal" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText("350 kcal")).toBeVisible();
  });
});
