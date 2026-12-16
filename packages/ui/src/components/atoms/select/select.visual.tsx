import { expectRendered, test } from "../../../../playwright/ct";

import { Select } from "./select";

test.describe("Select Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Select />);
    await expectRendered(page);
  });
});
