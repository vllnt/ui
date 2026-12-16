import { expectRendered, test } from "../../../../playwright/ct";

import { Textarea } from "./textarea";

test.describe("Textarea Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Textarea />);
    await expectRendered(page);
  });
});
