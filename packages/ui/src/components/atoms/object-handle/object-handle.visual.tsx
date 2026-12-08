import { expectRendered, test } from "../../../../playwright/ct";

import { ObjectHandle } from "./object-handle";

test.describe("ObjectHandle Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<ObjectHandle hint="⌘ drag" label="Reposition" />);

    await expectRendered(page);
  });
});