import { expectRendered, test } from "../../../../playwright/ct";

import { CanvasFoundationDemo } from "./canvas-foundation-demo";

test.describe("CanvasShell Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<CanvasFoundationDemo />);
    await expectRendered(page);
  });
});
