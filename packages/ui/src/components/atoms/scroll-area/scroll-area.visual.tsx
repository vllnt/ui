import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { ScrollArea } from "./scroll-area";

test.describe("ScrollArea Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <ScrollArea aria-label="Scrollable content" className="h-48 w-64">
        <p>Release notes</p>
        <div className="min-h-96" />
        <p>End of the scroll area</p>
      </ScrollArea>,
    );
    await expectRendered(page);

    const region = page.getByRole("region", { name: "Scrollable content" });
    await expect(region).toBeVisible();
    await expect(region.getByText("Release notes")).toBeVisible();
    await expect(region.getByText("End of the scroll area")).not.toBeInViewport();
  });
});
