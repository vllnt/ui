import { expect } from "@playwright/experimental-ct-react";

import { test } from "../../../../playwright/ct";

import { Skeleton } from "./skeleton";

test.describe("Skeleton Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(<Skeleton className="h-4 w-48" />);

    await expect(component).toBeVisible();
    await expect(component).toHaveCSS("height", "16px");
    await expect(component).toHaveCSS("width", "192px");
  });
});
