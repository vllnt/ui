import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { FormInvalidEmailPreview } from "./form.visual.fixture";

test.describe("Form Visual", () => {
  test("invalid state", async ({ mount, page }) => {
    await mount(<FormInvalidEmailPreview />);

    await page.getByRole("button", { name: "Save changes" }).click();

    await expectRendered(page);
    await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  });
});
