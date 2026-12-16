import { expectRendered, test } from "../../../../playwright/ct";

import { Rating } from "./rating";

test.describe("Rating Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <div className="p-6">
        <Rating defaultValue={4} label="Lesson rating" showValue />
      </div>,
    );

    await expectRendered(page);
  });
});
