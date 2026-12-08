import { expectRendered, test } from "../../../../playwright/ct";

import { CategoryFilter } from "./category-filter";

test.describe("CategoryFilter Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<CategoryFilter categories={["example"]} lang="en" />);
    await expectRendered(page);
  });
});
