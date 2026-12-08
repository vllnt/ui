import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { ProfileSection } from "./profile-section";

const PORTRAIT =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96'><rect width='96' height='96' fill='gray'/></svg>";

test.describe("ProfileSection Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <ProfileSection
        imageSource={PORTRAIT}
        dict={{
          profile: {
            name: "Ada Lovelace",
            tagline: "Writes about computing history.",
          },
        }}
      />,
    );
    await expectRendered(page);

    await expect(page.getByRole("heading", { name: "Ada Lovelace" })).toBeVisible();
    await expect(page.getByText("Writes about computing history.")).toBeVisible();
  });
});
