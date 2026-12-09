import { Plus } from "lucide-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { FloatingActionButton } from "./floating-action-button";

test.describe("FloatingActionButton Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <FloatingActionButton aria-label="Create item" onClick={() => {}}>
        <Plus aria-hidden="true" className="size-5" />
      </FloatingActionButton>,
    );
    await expectRendered(page);
  });
});
