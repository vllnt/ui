import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { Callout } from "./callout";

test.describe("Callout Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Callout>Test</Callout>);
    await expectRendered(page);
  });

  test("neutral note renders custom content with a token border", async ({ mount }) => {
    const note = await mount(
      <Callout header={<h2>Release checklist</h2>} variant="neutral">
        <ul>
          <li>Back up your data.</li>
        </ul>
      </Callout>,
    );

    await expect(note).toHaveRole("note");
    await expect(note).toHaveCSS("border-left-width", "4px");
    await expect(note).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(note.getByRole("heading", { level: 2 })).toBeVisible();
    await expect(note.getByRole("listitem")).toHaveText("Back up your data.");
  });
});
