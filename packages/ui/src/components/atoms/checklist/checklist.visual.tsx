import { expectRendered, test } from "../../../../playwright/ct";

import { Checklist } from "./checklist";

test.describe("Checklist Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Checklist items={[{ id: "1", label: "Label" }]} />);
    await expectRendered(page);
  });
});
