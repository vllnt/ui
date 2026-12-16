import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FilterBar, type FilterBarProps } from "./filter-bar";

const FOCUS_RING_CLASSES = [
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring",
  "focus-visible:ring-offset-2",
];

function lacksRing(element: HTMLElement): boolean {
  return !FOCUS_RING_CLASSES.every((name) => element.classList.contains(name));
}

const defaultProps: FilterBarProps = {
  currentDifficulty: "",
  currentTags: [],
  difficultyOptions: [
    { label: "All", value: "all" },
    { label: "Beginner", value: "beginner" },
    { label: "Advanced", value: "advanced" },
  ],
  onFiltersChange: vi.fn(),
  searchQuery: "",
  tags: ["React", "TypeScript"],
};

function renderFilterBar(props: Partial<FilterBarProps> = {}) {
  const onFiltersChange = vi.fn();
  const view = render(
    <FilterBar
      {...defaultProps}
      {...props}
      onFiltersChange={onFiltersChange}
    />,
  );
  return { onFiltersChange, ...view };
}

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

describe("FilterBar", () => {
  it("renders filters and emits search, difficulty, and tag-on changes", () => {
    const { onFiltersChange } = renderFilterBar();
    expect(screen.getByText("Difficulty:")).toBeInTheDocument();
    expect(screen.getByText("Tags:")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search"), {
      target: { value: "forms" },
    });
    expect(onFiltersChange).toHaveBeenCalledWith({ search: "forms" });
    fireEvent.click(screen.getByRole("button", { name: "Advanced" }));
    expect(onFiltersChange).toHaveBeenCalledWith({ difficulty: "advanced" });
    fireEvent.click(screen.getByText("React"));
    expect(onFiltersChange).toHaveBeenCalledWith({ tags: ["React"] });
  });

  it.each([
    [
      "toggles a selected tag off",
      () => fireEvent.click(screen.getAllByText("React")[0]),
    ],
    [
      "clears selected tags",
      () => fireEvent.click(screen.getByRole("button", { name: "Clear" })),
    ],
  ])("%s", (_name, act) => {
    const { onFiltersChange } = renderFilterBar({ currentTags: ["React"] });
    act();
    expect(onFiltersChange).toHaveBeenCalledWith({ tags: [] });
  });

  it("summarizes active filters and clears all values", () => {
    const { onFiltersChange } = renderFilterBar({
      currentDifficulty: "advanced",
      currentTags: ["React"],
      searchQuery: "buttons",
    });
    const input = screen.getByLabelText("Search");
    expect(screen.getByText("Active filters:")).toBeInTheDocument();
    expect(screen.getByText('Search "buttons"')).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(onFiltersChange).toHaveBeenCalledWith({
      difficulty: "all",
      search: "",
      tags: [],
    });
    expect(input).toHaveValue("");
  });

  it("shows the --ring focus ring on the search field and every button", () => {
    renderFilterBar({
      currentDifficulty: "beginner",
      currentTags: ["React"],
      searchQuery: "forms",
    });
    expect(screen.getByLabelText("Search")).toHaveClass(...FOCUS_RING_CLASSES);
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual(
      expect.arrayContaining(["All", "Beginner", "Clear", "Clear all"]),
    );
    expect(buttons.filter(lacksRing)).toEqual([]);
  });

  it("makes tag chips and difficulty options focusable toggle buttons", () => {
    const { onFiltersChange } = renderFilterBar({
      currentDifficulty: "beginner",
      currentTags: ["React"],
    });
    const tagGroup = screen.getByRole("group", { name: "Tags:" });
    const react = within(tagGroup).getByRole("button", {
      name: "React",
      pressed: true,
    });
    const typeScript = within(tagGroup).getByRole("button", {
      name: "TypeScript",
      pressed: false,
    });
    const difficulty = screen.getByRole("group", { name: "Difficulty:" });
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
    expectFocusableToggle(typeScript);
    fireEvent.click(typeScript);
    expect(onFiltersChange).toHaveBeenCalledWith({
      tags: ["React", "TypeScript"],
    });
  });

  it("marks selected chips with a check, not colour alone", () => {
    renderFilterBar({ currentDifficulty: "advanced", currentTags: ["React"] });
    expect(marked("React")).not.toBeNull();
    expect(marked("Advanced")).not.toBeNull();
    expect(marked("TypeScript")).toBeNull();
    expect(marked("Beginner")).toBeNull();
  });
});
