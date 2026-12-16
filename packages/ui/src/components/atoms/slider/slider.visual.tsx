import { expectRendered, test } from "../../../../playwright/ct";

import { Slider } from "./slider";

test.describe("Slider Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Slider />);
    await expectRendered(page);
  });
});
