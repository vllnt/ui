import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { Callout } from "./callout";

test.describe("Callout Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Callout>Test</Callout>);
    await expectRendered(page);
  });

  test("neutral alert renders custom content with a token border", async ({ mount }) => {
    const alert = await mount(
      <Callout header={<h2>Release checklist</h2>} variant="neutral">
        <ul>
          <li>Back up your data.</li>
        </ul>
      </Callout>,
    );

    await expect(alert).toHaveRole("alert");
    await expect(alert).toHaveCSS("border-left-width", "4px");
    await expect(alert).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(alert.getByRole("heading", { level: 2 })).toBeVisible();
    await expect(alert.getByRole("listitem")).toHaveText("Back up your data.");
  });
});
