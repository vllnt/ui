import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { expectUndefinedLabelsKeepDefaults } from "../../../lib/__tests__/undefined-labels";

import { LiveCursor } from "./live-cursor";

describe("LiveCursor", () => {
  it("positions the cursor at the given coordinates", () => {
    const { container } = render(<LiveCursor x={120} y={80} />);
    expect(container.querySelector("[data-live-cursor]")).toHaveStyle({
      left: "120px",
      top: "80px",
    });
  });

  it("hides the chip when name is null", () => {
    const { container } = render(<LiveCursor name={null} x={0} y={0} />);
    expect(
      container.querySelector("[data-live-cursor-chip]"),
    ).not.toBeInTheDocument();
  });

  it("renders the name chip and includes the user name in the aria-label", () => {
    render(<LiveCursor name="Bea" x={0} y={0} />);
    expect(screen.getByText("Bea")).toBeInTheDocument();
    expect(screen.getByLabelText("Live cursor: Bea")).toBeInTheDocument();
  });

  it("applies the color to the pointer and chip and renders the status line", () => {
    const { container } = render(
      <LiveCursor color="#5b8def" name="Bea" status="editing" x={0} y={0} />,
    );
    expect(screen.getByText("editing")).toBeInTheDocument();
    expect(
      container.querySelector("[data-live-cursor-pointer]"),
    ).toHaveAttribute("fill", "#5b8def");
    expect(
      container.querySelector("[data-live-cursor-chip]")?.getAttribute("style"),
    ).toMatch(
      /color-mix\((in oklab, )?(#5b8def|rgb\(91, 141, 239\)) 55%, oklch\(0 0 0\)( 45%)?\)/,
    );
  });
});

describe("LiveCursor default colour", () => {
  it("uses the foreground token pair for the chip when no colour is given", () => {
    const { container } = render(<LiveCursor name="Ana" x={0} y={0} />);
    const chip = container.querySelector("[data-live-cursor-chip]");
    expect(chip).toHaveClass("bg-foreground", "text-background");
    expect(chip).not.toHaveAttribute("style");
    expect(
      container.querySelector("[data-live-cursor-pointer]"),
    ).toHaveAttribute("fill", "oklch(var(--foreground))");
  });
});

it("keeps the default labels when a label is undefined (#1055)", () => {
  expectUndefinedLabelsKeepDefaults(
    (labels) => <LiveCursor labels={labels} x={120} y={80} />,
    { region: undefined },
  );
});
