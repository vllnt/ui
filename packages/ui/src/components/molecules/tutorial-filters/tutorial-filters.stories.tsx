import { expect } from "storybook/test";
import * as React from "react";

import { demoPlay } from "../../../../.storybook/demo";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { TutorialFilters } from "./tutorial-filters";

const meta = {
  args: {
    currentDifficulty: "all",
    currentTags: [],
    labels: {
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
    },
    onFilterChange: () => {},
    searchQuery: "",
    tags: ["React", "TypeScript", "Tailwind", "Components"],
  },
  component: TutorialFilters,
  title: "Learning/TutorialFilters",
} satisfies Meta<typeof TutorialFilters>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

function TutorialFiltersState(props: React.ComponentProps<typeof TutorialFilters>) {
  const [filters, setFilters] = React.useState({
    difficulty: "all",
    search: "",
    tags: new Array<string>(),
  });
  return (
    <div className="w-full max-w-xl">
      <TutorialFilters
        {...props}
        currentDifficulty={filters.difficulty}
        currentTags={filters.tags}
        onFilterChange={(updates) => {
          setFilters((previous) => ({ ...previous, ...updates }));
        }}
        searchQuery={filters.search}
      />
    </div>
  );
}

/**
 * Picks Beginner, searches for "hooks", then moves up to Advanced. It ends
 * on Advanced with the "hooks" search.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6500 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Beginner" }));
    await expect(canvas.getAllByText("Beginner")).toHaveLength(2);
    await demo.type(canvas.getByRole("textbox", { name: "Search tutorials" }), "hooks");
    await expect(canvas.getByText('Search "hooks"')).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Advanced" }));
    await expect(canvas.getAllByText("Advanced")).toHaveLength(2);
    await expect(canvas.getAllByText("Beginner")).toHaveLength(1);
  }),
  render: (args) => <TutorialFiltersState {...args} />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
