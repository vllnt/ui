import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { expectUndefinedLabelsKeepDefaults } from "../../../lib/__tests__/undefined-labels";

import {
  type RoutingAssignment,
  RoutingAssignmentPanel,
} from "./routing-assignment-panel";

const sample: RoutingAssignment[] = [
  { agent: "researcher", id: "1", load: 0.82, role: "primary" },
  { agent: "researcher-mini", id: "2", load: 0.04, role: "fallback" },
  { agent: "shadow-eval", id: "3", role: "shadow" },
];

describe("RoutingAssignmentPanel", () => {
  it("renders the empty state when no assignments are provided", () => {
    const { container } = render(<RoutingAssignmentPanel assignments={[]} />);
    expect(
      container.querySelector("[data-routing-state='empty']"),
    ).toBeInTheDocument();
    expect(screen.getByText("No assignments")).toBeInTheDocument();
  });

  it("renders one plain row per assignment with the role chip", () => {
    const { container } = render(
      <RoutingAssignmentPanel assignments={sample} />,
    );
    expect(
      container.querySelectorAll("[data-routing-assignment]"),
    ).toHaveLength(3);
    expect(screen.getByText("Primary")).toBeInTheDocument();
    expect(screen.getByText("Fallback")).toBeInTheDocument();
    expect(screen.getByText("Shadow")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it.each([
    ["Primary", "text-success"],
    ["Fallback", "text-warning"],
    ["Shadow", "text-muted-foreground"],
  ] as const)(
    "role chip %s puts its colour on the dot and keeps a neutral surface",
    (label, dotClass) => {
      render(<RoutingAssignmentPanel assignments={sample} />);
      const chip = screen.getByText(label);
      expect(chip.querySelector("[data-routing-role-dot]")).toHaveClass(
        dotClass,
      );
      expect(chip).toHaveClass("bg-secondary");
      expect(chip.className).not.toMatch(
        /(?:bg|border)-(?:amber|emerald|red|sky|slate)-|\/(?:5|10|40)\b/,
      );
    },
  );

  it("invokes onActivate when an interactive row is clicked", () => {
    const handleActivate = vi.fn();
    render(
      <RoutingAssignmentPanel
        assignments={[
          {
            agent: "researcher",
            id: "x",
            onActivate: handleActivate,
            role: "primary",
          },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(handleActivate).toHaveBeenCalledTimes(1);
  });

  it("clamps load values into the 0..1 range", () => {
    const { container } = render(
      <RoutingAssignmentPanel
        assignments={[{ agent: "x", id: "x", load: 5, role: "primary" }]}
      />,
    );
    expect(container.querySelector("[style*='width']")).toHaveAttribute(
      "style",
      expect.stringContaining("100%"),
    );
  });
});

it("keeps the default labels when a label is undefined (#1055)", () => {
  expectUndefinedLabelsKeepDefaults(
    (labels) => <RoutingAssignmentPanel assignments={[]} labels={labels} />,
    { empty: undefined, region: undefined },
  );
});
