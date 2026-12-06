import { expect, fn, userEvent } from "storybook/test";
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


/**
 * Pixel boxes of a tag chip: the toggle button and the Badge pill inside it.
 * The button must hug the pill, so the focus ring fits the pill and a chip
 * does not move when it toggles.
 */
function chipBox(chip: HTMLElement): { height: number; offset: number; pill: number } {
  const button = chip.getBoundingClientRect();
  const pill = chip.firstElementChild?.getBoundingClientRect() ?? button;
  return {
    height: button.height,
    offset: pill.top - button.top,
    pill: pill.height,
  };
}

/**
 * Beginner and two topics are selected: each shows a check mark and reports
 * `aria-pressed`. The play function tabs from Advanced to the first topic and
 * toggles it with Space and the next topic with Enter.
 */
export const Selected: Story = {
  args: {
    currentDifficulty: "beginner",
    currentTags: ["React", "Tailwind"],
    onFilterChange: fn(),
  },
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getByRole("button", { name: "Beginner", pressed: true }),
    ).toBeVisible();
    const selected = chipBox(
      canvas.getByRole("button", { name: "React", pressed: true }),
    );
    const unselected = chipBox(
      canvas.getByRole("button", { name: "TypeScript", pressed: false }),
    );
    await expect(selected.height).toBeCloseTo(selected.pill, 1);
    await expect(unselected.height).toBeCloseTo(unselected.pill, 1);
    await expect(unselected.offset).toBeCloseTo(selected.offset, 1);
    canvas.getByRole("button", { name: "Advanced" }).focus();
    await userEvent.tab();
    await userEvent.tab();
    const react = canvas.getByRole("button", { name: "React", pressed: true });
    await expect(react).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onFilterChange).toHaveBeenLastCalledWith({
      tags: ["Tailwind"],
    });
    await userEvent.tab();
    const next = canvas.getByRole("button", { name: "TypeScript", pressed: false });
    await expect(next).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onFilterChange).toHaveBeenLastCalledWith({
      tags: ["React", "Tailwind", "TypeScript"],
    });
    next.blur();
  },
};
