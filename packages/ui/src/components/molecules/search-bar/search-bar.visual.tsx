import { expectRendered, test } from "../../../../playwright/ct";

import { SearchBar } from "./search-bar";

test.describe("SearchBar Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<SearchBar />);
    await expectRendered(page);
  });
});
