import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { expectUndefinedLabelsKeepDefaults } from "../../../lib/__tests__/undefined-labels";

import { type PropertyEntry, PropertySection } from "./property-section";

const FOCUS_RING_CLASSES = [
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring",
  "focus-visible:ring-offset-2",
];

const ENTRIES: PropertyEntry[] = [
  { id: "x", label: "X", value: "120" },
  { id: "y", label: "Y", value: "80" },
  {
    id: "size",
    label: "Size",
    sublabel: "px",
    value: "240 × 120",
  },
];

describe("PropertySection", () => {
  it("renders one row per entry with value and sublabel", () => {
    const { container } = render(<PropertySection entries={ENTRIES} />);
    expect(container.querySelector("[data-property-id='x']")).toBeVisible();
    expect(container.querySelector("[data-property-id='y']")).toBeVisible();
    expect(container.querySelector("[data-property-id='size']")).toBeVisible();
    expect(screen.getByText("240 × 120")).toBeInTheDocument();
    expect(screen.getByText("px")).toBeInTheDocument();
  });

  it("renders the title as a header by default", () => {
    const { container } = render(
      <PropertySection entries={ENTRIES} title="Layout" />,
    );
    expect(container.querySelector("[data-property-header]")).toHaveTextContent(
      "Layout",
    );
  });

  it("renders the title as a collapsible summary when collapsible is true", () => {
    const { container } = render(
      <PropertySection collapsible entries={ENTRIES} title="Layout" />,
    );
    expect(
      container.querySelector("[data-property-summary]"),
    ).toBeInTheDocument();
    expect(container.querySelector("details")).toHaveAttribute("open");
  });
});

it("PropertySection shows the --ring focus ring on the collapsible summary", () => {
  const { container } = render(
    <PropertySection collapsible entries={ENTRIES} title="Layout" />,
  );
  expect(container.querySelector("summary")).toHaveClass(...FOCUS_RING_CLASSES);
});

it("keeps the default labels when a label is undefined (#1055)", () => {
  expectUndefinedLabelsKeepDefaults(
    (labels) => <PropertySection entries={ENTRIES} labels={labels} />,
    { region: undefined },
  );
});
