import { render, screen } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it } from "vitest";

import { expectUndefinedLabelsKeepDefaults } from "../../../lib/__tests__/undefined-labels";

import { ThresholdRing } from "./threshold-ring";

describe("ThresholdRing", () => {
  it("renders the SVG with tone data attribute", () => {
    const { container } = render(<ThresholdRing tone="warn" value={0.5} />);
    const svg = container.querySelector("[data-threshold-ring]");
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute("data-threshold-tone", "warn");
  });

  it("clamps value into 0..max", () => {
    const { container } = render(<ThresholdRing max={1} value={5} />);
    const arc = container.querySelector("[data-threshold-ring-arc]");
    const dash = arc?.getAttribute("stroke-dasharray") ?? "";
    const [filled, total] = dash.split(" ").map(Number);
    expect(filled).toBeCloseTo(total ?? 0);
  });

  it("renders the threshold tick when threshold prop is provided", () => {
    const { container } = render(<ThresholdRing threshold={0.7} value={0.5} />);
    expect(
      container.querySelector("[data-threshold-ring-tick]"),
    ).toBeInTheDocument();
  });

  it("omits the threshold tick when threshold is undefined", () => {
    const { container } = render(<ThresholdRing value={0.5} />);
    expect(
      container.querySelector("[data-threshold-ring-tick]"),
    ).not.toBeInTheDocument();
  });

  it("renders the center label when provided", () => {
    const { getByText } = render(
      <ThresholdRing centerLabel="82%" value={0.82} />,
    );
    expect(getByText("82%")).toBeInTheDocument();
  });

  it("falls back to max=1 when given a non-positive max", () => {
    const { container } = render(<ThresholdRing max={0} value={0.5} />);
    const arc = container.querySelector("[data-threshold-ring-arc]");
    const dash = arc?.getAttribute("stroke-dasharray") ?? "";
    const [filled, total] = dash.split(" ").map(Number);
    expect(filled).toBeCloseTo((total ?? 0) * 0.5);
  });
});

describe("ThresholdRing assistive technology value", () => {
  it("is a meter that exposes its value, range, text and name", () => {
    render(<ThresholdRing tone="warn" value={0.68} />);
    const meter = screen.getByRole("meter", { name: "Threshold ring" });
    expect(meter).toHaveAttribute("aria-valuenow", "0.68");
    expect(meter).toHaveAttribute("aria-valuemin", "0");
    expect(meter).toHaveAttribute("aria-valuemax", "1");
    expect(meter).toHaveAttribute("aria-valuetext", "68%");
  });

  it("reports the value against a custom max", () => {
    render(<ThresholdRing max={200} value={50} />);
    const meter = screen.getByRole("meter");
    expect(meter).toHaveAttribute("aria-valuenow", "50");
    expect(meter).toHaveAttribute("aria-valuemax", "200");
    expect(meter).toHaveAttribute("aria-valuetext", "25%");
  });

  it("clamps the exposed value into 0..max like the arc", () => {
    const { rerender } = render(<ThresholdRing max={10} value={25} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "10");
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "100%");
    rerender(<ThresholdRing max={10} value={-3} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "0");
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "0%");
  });

  it("exposes max 1 when given a non-positive max, like the arc", () => {
    render(<ThresholdRing max={0} value={0.5} />);
    const meter = screen.getByRole("meter");
    expect(meter).toHaveAttribute("aria-valuemax", "1");
    expect(meter).toHaveAttribute("aria-valuenow", "0.5");
  });

  it("lets the host name the meter and word its value", () => {
    render(
      <ThresholdRing
        aria-valuetext="68 of 100 credits"
        labels={{ region: "Credits" }}
        value={0.68}
      />,
    );
    const meter = screen.getByRole("meter", { name: "Credits" });
    expect(meter).toHaveAttribute("aria-valuetext", "68 of 100 credits");
  });

  it("passes axe, and has its name checked by hand because axe skips an svg meter", async () => {
    const { container } = render(
      <ThresholdRing
        centerLabel="68%"
        threshold={0.7}
        tone="warn"
        value={0.68}
      />,
    );
    const results = await axe.run(container);
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
    const applied = new Set(results.passes.map((pass) => pass.id));
    expect(applied.has("aria-allowed-attr")).toBe(true);
    expect(applied.has("aria-required-attr")).toBe(true);
    expect(applied.has("aria-valid-attr-value")).toBe(true);
    expect(screen.getByRole("meter")).toHaveAccessibleName("Threshold ring");
  });
});

it("keeps the default labels when a label is undefined (#1055)", () => {
  expectUndefinedLabelsKeepDefaults(
    (labels) => <ThresholdRing labels={labels} tone="warn" value={0.5} />,
    { region: undefined },
  );
});
