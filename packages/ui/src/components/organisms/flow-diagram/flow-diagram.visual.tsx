import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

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
    await expectRendered(page);
  });
});

test("rings the focused fullscreen close button", async ({ mount, page }) => {
  await mount(
    <FlowDiagram
      allowFullscreen
      edges={[]}
      nodes={[{ data: { label: "Start" }, id: "1", position: { x: 0, y: 0 } }]}
    />,
  );
  const fullscreen = page.getByRole("button", {
    name: "Fullscreen",
    exact: true,
  });
  await fullscreen.focus();
  await fullscreen.press("Enter");

  const close = page.getByRole("button", { name: "Close fullscreen" });
  await expect(close).toBeFocused();
  await expect(close).toHaveCSS("box-shadow", /4px/);
});
