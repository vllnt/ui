import { expectRendered, test } from "../../../../playwright/ct";

import { SearchDialog } from "./search-dialog";

test.describe("SearchDialog Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <SearchDialog
        items={[{ id: "button", title: "Button" }]}
        onSelect={() => {}}
      />,
    );
    await expectRendered(page);
  });
});
