import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { HoverCard, HoverCardContent, HoverCardTrigger } from "./hover-card";

test.describe("HoverCard Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <HoverCard openDelay={0}>
        <HoverCardTrigger href="#vllnt">@vllnt</HoverCardTrigger>
        <HoverCardContent>
          <p>Accessible React components built on ui-sdk behaviors.</p>
        </HoverCardContent>
      </HoverCard>,
    );
    await expectRendered(page);

    await page.getByRole("link", { name: "@vllnt" }).hover();
    await expect(
      page.getByText("Accessible React components built on ui-sdk behaviors."),
    ).toBeVisible();
  });
});
