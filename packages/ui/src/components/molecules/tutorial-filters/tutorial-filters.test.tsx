import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  TutorialFilters,
  type TutorialFiltersLabels,
} from "./tutorial-filters";

const FOCUS_RING_CLASSES = [
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring",
  "focus-visible:ring-offset-2",
];

function lacksRing(element: HTMLElement): boolean {
  return !FOCUS_RING_CLASSES.every((name) => element.classList.contains(name));
}

const labels: TutorialFiltersLabels = {
  activeFilters: "Active filters:",
  clear: "Clear",
  clearAll: "Clear all",
  difficulty: {
    advanced: "Advanced",
    all: "All",
    beginner: "Beginner",
    intermediate: "Intermediate",
  },
  difficultyLabel: "Difficulty",
  searchFilter: "Search",
  searchLabel: "Search tutorials",
  searchPlaceholder: "Search by topic",
  tagsLabel: "Tags",
};

const baseProps = {
  currentDifficulty: "",
  currentTags: [] as string[],
  labels,
  onFilterChange: vi.fn(),
  searchQuery: "",
  tags: ["React", "Design"],
};

function expectFocusableToggle(chip: HTMLElement): void {
  expect(chip.tagName).toBe("BUTTON");
  expect(chip).toHaveAttribute("type", "button");
  expect(chip).toHaveClass("focus-visible:ring-2", "focus-visible:ring-ring");
  chip.focus();
  expect(chip).toHaveFocus();
}

function marked(name: string): null | SVGElement {
  return screen.getByRole("button", { name }).querySelector("svg");
}

describe("TutorialFilters", () => {
  it("renders search, difficulty options, and tags", () => {
    render(<TutorialFilters {...baseProps} />);
    expect(screen.getByLabelText("Search tutorials")).toHaveAttribute(
      "placeholder",
      "Search by topic",
    );
    expect(screen.getByText("Beginner")).toBeInTheDocument();
    expect(screen.getByText("Advanced")).toBeInTheDocument();
    expect(screen.getByText("React")).toBeInTheDocument();
    expect(screen.getByText("Design")).toBeInTheDocument();
  });

  it("emits search and difficulty updates", () => {
    const handleFilterChange = vi.fn();
    render(
      <TutorialFilters {...baseProps} onFilterChange={handleFilterChange} />,
    );
    fireEvent.change(screen.getByLabelText("Search tutorials"), {
      target: { value: "state" },
    });
    fireEvent.click(screen.getByText("Intermediate"));
    expect(handleFilterChange).toHaveBeenCalledWith({ search: "state" });
    expect(handleFilterChange).toHaveBeenCalledWith({
      difficulty: "intermediate",
    });
  });

  it("toggles tags from the current selection", () => {
    const handleFilterChange = vi.fn();
    render(
      <TutorialFilters
        {...baseProps}
        currentTags={["React"]}
        onFilterChange={handleFilterChange}
      />,
    );
    const tagList = screen.getByTestId("tag-filter-list");
    const reactTag = within(tagList).getByText("React");
    fireEvent.click(reactTag);
    fireEvent.click(screen.getByText("Design"));
    expect(handleFilterChange).toHaveBeenCalledWith({ tags: [] });
    expect(handleFilterChange).toHaveBeenCalledWith({
      tags: ["React", "Design"],
    });
  });

  it("renders active filters and clears them", () => {
    const handleFilterChange = vi.fn();
    render(
      <TutorialFilters
        {...baseProps}
        currentDifficulty="advanced"
        currentTags={["React"]}
        onFilterChange={handleFilterChange}
        searchQuery="routing"
      />,
    );
    expect(screen.getByText("Active filters:")).toBeInTheDocument();
    expect(screen.getByText('Search "routing"')).toBeInTheDocument();
    fireEvent.click(screen.getByText("Clear"));
    fireEvent.click(screen.getByText("Clear all"));
    expect(handleFilterChange).toHaveBeenCalledWith({ tags: [] });
    expect(handleFilterChange).toHaveBeenCalledWith({
      difficulty: "all",
      search: "",
      tags: [],
    });
  });

  it("disables search and difficulty controls while pending", () => {
    render(<TutorialFilters {...baseProps} isPending />);
    expect(screen.getByLabelText("Search tutorials")).toBeDisabled();
    expect(screen.getByText("Beginner").closest("button")).toBeDisabled();
  });

  it("shows the --ring focus ring on the search field and every button", () => {
    render(
      <TutorialFilters
        {...baseProps}
        currentDifficulty="beginner"
        currentTags={["React"]}
        searchQuery="forms"
      />,
    );
    expect(screen.getByLabelText("Search tutorials")).toHaveClass(
      ...FOCUS_RING_CLASSES,
    );
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual(
      expect.arrayContaining(["All", "Beginner", "Clear", "Clear all"]),
    );
    expect(buttons.filter(lacksRing)).toEqual([]);
  });

  it("makes tag chips and difficulty options focusable toggle buttons", () => {
    const handleFilterChange = vi.fn();
    render(
      <TutorialFilters
        {...baseProps}
        currentDifficulty="beginner"
        currentTags={["React"]}
        onFilterChange={handleFilterChange}
      />,
    );
    const tagGroup = screen.getByRole("group", { name: "Tags" });
    const react = within(tagGroup).getByRole("button", {
      name: "React",
      pressed: true,
    });
    const design = within(tagGroup).getByRole("button", {
      name: "Design",
      pressed: false,
    });
    const difficulty = screen.getByRole("group", { name: "Difficulty" });
    expect(
      within(difficulty).getByRole("button", {
        name: "Beginner",
        pressed: true,
      }),
    ).toBeInTheDocument();
    expect(
      within(difficulty).getByRole("button", { name: "All", pressed: false }),
    ).toBeInTheDocument();
    expectFocusableToggle(react);
    expectFocusableToggle(design);
    fireEvent.click(react);
    expect(handleFilterChange).toHaveBeenCalledWith({ tags: [] });
  });

  it("marks selected chips with a check, not colour alone", () => {
    render(
      <TutorialFilters
        {...baseProps}
        currentDifficulty="advanced"
        currentTags={["React"]}
      />,
    );
    expect(marked("React")).not.toBeNull();
    expect(marked("Advanced")).not.toBeNull();
    expect(marked("Design")).toBeNull();
    expect(marked("Beginner")).toBeNull();
  });
});
