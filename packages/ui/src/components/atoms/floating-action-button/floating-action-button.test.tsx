import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { FloatingActionButton } from "./floating-action-button";

const FOCUS_RING = [
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring",
  "focus-visible:ring-offset-2",
];

it("FloatingActionButton renders a visible root that applies custom className", () => {
  const { container } = render(
    <FloatingActionButton className="custom-class" />,
  );
  expect(container.firstChild).toBeVisible();
  expect(container.firstChild).toHaveClass("custom-class");
});

it("FloatingActionButton shows the --ring focus ring on keyboard focus", () => {
  render(
    <FloatingActionButton aria-label="Add" onClick={vi.fn()}>
      +
    </FloatingActionButton>,
  );
  expect(screen.getByRole("button", { name: "Add" })).toHaveClass(
    ...FOCUS_RING,
  );
});
