import { expect, test } from "@playwright/experimental-ct-react";

import { FloatingActionButton } from "./floating-action-button";
import { Plus } from "lucide-react";

test.describe("FloatingActionButton Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <FloatingActionButton aria-label="Create item" onClick={() => {}}>
        <Plus aria-hidden="true" className="size-5" />
      </FloatingActionButton>,
    );
    await expect(page).toHaveScreenshot("floating-action-button-default.png");
  });
});
