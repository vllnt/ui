import { expectRendered, test } from "../../../../playwright/ct";

import { EdgeLabel } from "./edge-label";

test.describe("EdgeLabel Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<EdgeLabel emphasis="active">artifact stream</EdgeLabel>);

    await expectRendered(page);
  });
});