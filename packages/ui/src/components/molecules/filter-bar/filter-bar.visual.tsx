import { expectRendered, test } from "../../../../playwright/ct";

import { FilterBar } from "./filter-bar";

test.describe("FilterBar Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <FilterBar
        currentDifficulty=""
        currentTags={[]}
        difficultyOptions={[{ label: "Beginner", value: "beginner" }]}
        onFiltersChange={() => {}}
        searchQuery=""
        tags={["example"]}
      />,
    );
    await expectRendered(page);
  });
});
