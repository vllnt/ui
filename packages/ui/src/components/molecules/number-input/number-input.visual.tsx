import { expectRendered, test } from "../../../../playwright/ct";

import { NumberInput } from "./number-input";

test.describe("NumberInput Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <div className="w-72 p-6">
        <NumberInput defaultValue={2} min={0} />
      </div>,
    );

    await expectRendered(page);
  });
});
