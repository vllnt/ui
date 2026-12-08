import { expectRendered, test } from "../../../../playwright/ct";

import { Calendar } from "./calendar";

test.describe("Calendar Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Calendar />);
    await expectRendered(page);
  });
});
