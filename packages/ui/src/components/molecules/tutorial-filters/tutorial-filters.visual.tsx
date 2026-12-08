import { expect, test } from "@playwright/experimental-ct-react";

import { TutorialFilters } from "./tutorial-filters";

test.describe("TutorialFilters Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <TutorialFilters
        currentDifficulty="all"
        currentTags={[]}
        labels={{
          activeFilters: "Active filters:",
          clear: "Clear",
          clearAll: "Clear all",
          difficulty: {
            advanced: "Advanced",
            all: "All Levels",
            beginner: "Beginner",
            intermediate: "Intermediate",
          },
          difficultyLabel: "Difficulty",
          searchFilter: "Search",
          searchLabel: "Search tutorials",
          searchPlaceholder: "Search by title or keyword...",
          tagsLabel: "Topics",
        }}
        onFilterChange={() => {}}
        searchQuery=""
        tags={["React", "TypeScript"]}
      />,
    );
    await expect(page).toHaveScreenshot("tutorial-filters-default.png");
  });
});
