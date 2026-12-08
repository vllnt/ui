import { expectRendered, test } from "../../../../playwright/ct";

import { Comparison } from "./comparison";

test.describe("Comparison Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <Comparison
        after={{ items: ["example"], title: "After" }}
        before={{ items: ["example"], title: "Before" }}
      />,
    );
    await expectRendered(page);
  });
});
