import { expect } from "@playwright/experimental-ct-react";
import { expectRendered, test } from "../../../../playwright/ct";

import { SocialFAB } from "./social-fab";
import { SocialFabBetweenButtons } from "./social-fab.visual.fixture";

test.describe("SocialFAB Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <SocialFAB
        actions={[
          { id: "1", label: "Copy Link", onClick: () => {} },
          { id: "2", label: "Bookmark", onClick: () => {} },
        ]}
        labels={{ close: "Close", share: "Share" }}
      />,
    );
    await expectRendered(page);
  });

  test("keeps the share list open while the mouse travels to it, then closes with the FAB", async ({
    mount,
    page,
  }) => {
    await mount(<SocialFabBetweenButtons />);
    const main = page.locator("button[aria-label]");
    const share = page.getByRole("button", { exact: true, name: "Share" });
    const platform = page.getByRole("button", { name: "Example Network" });

    await main.hover();
    await expect(main).toHaveAttribute("aria-expanded", "true");
    await share.hover();
    await expect(platform).toBeVisible();

    const shareBox = await share.boundingBox();
    const platformBox = await platform.boundingBox();
    if (!shareBox || !platformBox) throw new Error("Expected both boxes");
    expect(
      shareBox.y - (platformBox.y + platformBox.height),
      "the list sits apart from Share, so the pointer crosses a gap",
    ).toBeGreaterThan(0);

    await page.mouse.move(
      platformBox.x + platformBox.width / 2,
      platformBox.y + platformBox.height / 2,
      { steps: 20 },
    );
    await expect(platform).toBeVisible();
    await expect(share).toHaveAttribute("aria-expanded", "true");
    await expect(main).toHaveAttribute("aria-expanded", "true");

    await page.mouse.move(5, 5, { steps: 10 });
    await expect(main).toHaveAttribute("aria-expanded", "false");
    await expect(platform).toHaveCount(0);
  });

  test("closes the panel and the share list when Tab leaves the FAB", async ({
    mount,
    page,
  }) => {
    await mount(<SocialFabBetweenButtons />);
    const main = page.locator("button[aria-label]");
    const platform = page.getByRole("button", { name: "Example Network" });

    await page.getByRole("button", { name: "Before the FAB" }).focus();
    await page.keyboard.press("Tab");
    await expect(main).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(main).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(platform).toBeVisible();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(main).toBeFocused();
    await expect(main).toHaveAttribute("aria-expanded", "true");
    await expect(platform).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "After the FAB" }),
    ).toBeFocused();
    await expect(main).toHaveAttribute("aria-expanded", "false");
    await expect(platform).toHaveCount(0);
  });

  test("keeps the panel open on Tab out at a mobile width", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ height: 844, width: 390 });
    await mount(<SocialFabBetweenButtons />);
    const main = page.locator("button[aria-label]");

    await main.click();
    await expect(main).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "After the FAB" }),
    ).toBeFocused();
    await expect(main).toHaveAttribute("aria-expanded", "true");
  });
});
