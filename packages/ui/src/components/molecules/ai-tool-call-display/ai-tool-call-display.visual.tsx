import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { AIToolCallDisplay } from "./ai-tool-call-display";

test.describe("AIToolCallDisplay Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <div className="max-w-2xl p-6">
        <AIToolCallDisplay
          description="Ran a targeted search across the workspace for registry preview wiring."
          duration="0.4s"
          input='{"pattern":"component-preview"}'
          output='{"matches":5}'
          status="complete"
          toolName="search_files"
        />
      </div>,
    );

    await expectRendered(page);
  });

  test("rings the disclosures on keyboard focus", async ({ mount, page }) => {
    const component = await mount(
      <AIToolCallDisplay
        input='{"suite":"ui"}'
        output='{"status":"ok"}'
        status="complete"
        toolName="tests.run"
      />,
    );
    const input = component.getByText("Tool input");
    const output = component.getByText("Tool output");

    await input.click();
    await expect(input).toBeFocused();
    await expect(input).toHaveCSS("box-shadow", "none");

    await page.keyboard.press("Tab");
    await expect(output).toBeFocused();
    await expect(output).not.toHaveCSS("box-shadow", "none");

    await page.keyboard.press("Shift+Tab");
    await expect(input).toBeFocused();
    await expect(input).not.toHaveCSS("box-shadow", "none");
  });
});
