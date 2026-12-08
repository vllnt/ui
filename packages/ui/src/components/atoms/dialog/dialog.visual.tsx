import { expect } from "@playwright/experimental-ct-react";
import { expectRendered, test } from "../../../../playwright/ct";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "./dialog";

test.describe("Dialog Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Dialog>Test</Dialog>);
    await expectRendered(page);
  });

  test("close button is at least 24x24 around a 16px icon", async ({
    mount,
    page,
  }) => {
    await mount(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Description</DialogDescription>
        </DialogContent>
      </Dialog>,
    );
    const close = page.getByRole("button", { exact: true, name: "Close" });
    const target = await close.evaluate((element) => ({
      height: element.clientHeight,
      width: element.clientWidth,
    }));
    const iconWidth = await close
      .locator("svg")
      .evaluate((element) => getComputedStyle(element).width);

    expect(target.width).toBeGreaterThanOrEqual(24);
    expect(target.height).toBeGreaterThanOrEqual(24);
    expect(iconWidth).toBe("16px");
  });
});
