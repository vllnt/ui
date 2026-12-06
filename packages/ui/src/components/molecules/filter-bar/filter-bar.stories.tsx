import { expect, waitFor } from "storybook/test";
import * as React from "react";

import { demoPlay } from "../../../../.storybook/demo";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { FilterBar } from "./filter-bar";

const meta = {
  args: {
    currentDifficulty: "",
    currentTags: ["example"],
    difficultyOptions: [{ label: "Label", value: "value" }],
    onFiltersChange: () => {},
    searchQuery: "",
    tags: ["example"],
  },
  component: FilterBar,
  title: "Form/FilterBar",
} satisfies Meta<typeof FilterBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const DIFFICULTIES = [
  { label: "All levels", value: "all" },
  { label: "Beginner", value: "beginner" },
  { label: "Intermediate", value: "intermediate" },
  { label: "Advanced", value: "advanced" },
];

function GuideFilters() {
  const [filters, setFilters] = React.useState({
    difficulty: "all",
    search: "",
    tags: new Array<string>(),
  });
  return (
    <FilterBar
      className="w-full max-w-xl"
      currentDifficulty={filters.difficulty}
      currentTags={filters.tags}
      difficultyOptions={DIFFICULTIES}
      onFiltersChange={(updates) => {
        setFilters((previous) => ({ ...previous, ...updates }));
      }}
      searchQuery={filters.search}
      tags={["Forms", "Layout", "Motion", "Tokens"]}
    />
  );
}

/**
 * Searches for "grid", narrows to Intermediate, clears every filter and
 * picks Advanced. It ends on Advanced with an empty search.
 */
export const Demo: Story = {
  args: {
    currentDifficulty: "all",
    onFiltersChange: () => undefined,
    searchQuery: "",
  },
  parameters: { demo: { durationMs: 7500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const search = canvas.getByRole("textbox", { name: "Search" });
    await demo.type(search, "grid");
    await expect(canvas.getByText('Search "grid"')).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Intermediate" }));
    await waitFor(() => expect(canvas.getAllByText("Intermediate")).toHaveLength(2));
    await demo.click(canvas.getByRole("button", { name: "Clear all" }));
    await expect(search).toHaveValue("");
    await expect(canvas.queryByText('Search "grid"')).toBeNull();
    await demo.click(canvas.getByRole("button", { name: "Advanced" }));
    await waitFor(() => expect(canvas.getAllByText("Advanced")).toHaveLength(2));
    await expect(canvas.getAllByText("Intermediate")).toHaveLength(1);
  }),
  render: () => <GuideFilters />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
