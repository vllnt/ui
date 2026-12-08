import { expect, test } from "@playwright/experimental-ct-react";

import { FlowDiagram } from "./flow-diagram";

test.describe("FlowDiagram Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <FlowDiagram
        edges={[{ id: "e1-2", source: "1", target: "2" }]}
        nodes={[
          { data: { label: "Start" }, id: "1", position: { x: 0, y: 0 } },
          { data: { label: "End" }, id: "2", position: { x: 200, y: 0 } },
        ]}
      />,
    );
    await expect(page).toHaveScreenshot("flow-diagram-default.png");
  });
});
