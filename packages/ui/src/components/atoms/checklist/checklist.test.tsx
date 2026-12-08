import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Checklist, type ChecklistItem } from "./checklist";

const FOCUS_RING_CLASSES = [
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring",
  "focus-visible:ring-offset-2",
];

const items: ChecklistItem[] = [
  { id: "a", label: "Step A" },
  { description: "explain", id: "b", label: "Step B" },
  { id: "c", label: "Step C" },
];

describe("Checklist", () => {
  it("renders one entry per item with the optional description", () => {
    render(<Checklist items={items} />);
    expect(screen.getByText("Step A")).toBeInTheDocument();
    expect(screen.getByText("Step B")).toBeInTheDocument();
    expect(screen.getByText("Step C")).toBeInTheDocument();
    expect(screen.getByText("explain")).toBeInTheDocument();
  });

  it("renders the title + progress and toggles an item when its row is clicked", () => {
    render(<Checklist items={items} title="Onboarding" />);
    expect(screen.getByText("Onboarding")).toBeInTheDocument();
    expect(screen.getByText(/0\/3/)).toBeInTheDocument();
    fireEvent.click(screen.getByText("Step A"));
    expect(screen.getByText(/1\/3/)).toBeInTheDocument();
  });

  it("invokes onComplete when every item is checked", () => {
    const onComplete = vi.fn();
    render(<Checklist items={items} onComplete={onComplete} title="t" />);
    fireEvent.click(screen.getByText("Step A"));
    fireEvent.click(screen.getByText("Step B"));
    fireEvent.click(screen.getByText("Step C"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(screen.getByText("All items completed!")).toBeInTheDocument();
  });

  it("exposes each row as a checkbox with its checked state", () => {
    render(<Checklist items={items} />);
    const rows = screen.getAllByRole("checkbox");
    expect(rows).toHaveLength(3);
    expect(screen.getAllByRole("checkbox", { checked: false })).toHaveLength(3);

    fireEvent.click(screen.getByRole("checkbox", { name: "Step A" }));

    expect(
      screen.getByRole("checkbox", { checked: true, name: "Step A" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox", { checked: false })).toHaveLength(2);

    fireEvent.click(screen.getByRole("checkbox", { name: "Step A" }));

    expect(screen.getAllByRole("checkbox", { checked: false })).toHaveLength(3);
  });
});

it("Checklist shows the --ring focus ring on every item row", () => {
  render(<Checklist items={items} />);
  const rows = screen.getAllByRole("checkbox");
  expect(rows).toHaveLength(items.length);
  rows.forEach((row) => {
    expect(row).toHaveClass(...FOCUS_RING_CLASSES);
  });
});
