import { expect } from "@playwright/experimental-ct-react";
import { expectRendered, test } from "../../../../playwright/ct";

import { StatusIndicator } from "./status-indicator";

test.describe("StatusIndicator Visual", () => {
  test("tones", async ({ mount, page }) => {
    await mount(
      <div className="flex flex-wrap gap-3 p-4">
        <StatusIndicator tone="success">Operational</StatusIndicator>
        <StatusIndicator tone="warning">Pending</StatusIndicator>
        <StatusIndicator tone="danger">Incident</StatusIndicator>
        <StatusIndicator tone="info">Queued</StatusIndicator>
      </div>,
    );

    await expectRendered(page);
  });

  test("glyphs draw one icon per tone in place of the dot", async ({
    mount,
    page,
  }) => {
    await mount(
      <div className="flex flex-wrap gap-3 p-4">
        <StatusIndicator showIcon tone="success">
          Operational
        </StatusIndicator>
        <StatusIndicator showIcon tone="warning">
          Degraded
        </StatusIndicator>
        <StatusIndicator showIcon tone="danger">
          Down
        </StatusIndicator>
        <StatusIndicator showIcon tone="info">
          Maintenance
        </StatusIndicator>
        <StatusIndicator showIcon tone="neutral">
          Unknown
        </StatusIndicator>
      </div>,
    );

    await expectRendered(page);
    await expect(page.locator("svg")).toHaveCount(5);
    await expect(page.locator('span[aria-hidden="true"]:not(:has(svg))')).toHaveCount(0);
  });
});