import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ObjectHandle } from "./object-handle";

const FOCUS_RING_CLASSES = [
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring",
  "focus-visible:ring-offset-2",
];

describe("ObjectHandle", () => {
  it("renders label and hint", () => {
    render(<ObjectHandle hint="⌘ drag" label="Reposition" />);

    expect(
      screen.getByRole("button", { name: /reposition/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("⌘ drag")).toBeInTheDocument();
  });
});

it("ObjectHandle shows the --ring focus ring", () => {
  render(<ObjectHandle />);
  expect(screen.getByRole("button", { name: "Move" })).toHaveClass(
    ...FOCUS_RING_CLASSES,
  );
});
