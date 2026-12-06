import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { expectUndefinedLabelsKeepDefaults } from "../../../lib/__tests__/undefined-labels";

import {
  type RuntimeMetric,
  RuntimeOverviewPanel,
} from "./runtime-overview-panel";

const sample: RuntimeMetric[] = [
  { id: "runs", label: "Active runs", tone: "success", value: 3 },
  {
    detail: "stable",
    id: "tps",
    label: "Throughput",
    tone: "success",
    trend: "up",
    value: "120 / s",
  },
];

describe("RuntimeOverviewPanel", () => {
  it("renders the empty state when metrics list is empty", () => {
    const { container } = render(<RuntimeOverviewPanel metrics={[]} />);
    expect(
      container.querySelector("[data-runtime-state='empty']"),
    ).toBeInTheDocument();
    expect(screen.getByText("No runtime metrics")).toBeInTheDocument();
  });

  it("renders the title and one toned tile per metric with its detail line", () => {
    const { container } = render(
      <RuntimeOverviewPanel metrics={sample} title="Live" />,
    );
    expect(container.querySelectorAll("[data-runtime-metric]")).toHaveLength(2);
    expect(
      container.querySelector("[data-runtime-metric='runs']"),
    ).toHaveAttribute("data-runtime-tone", "success");
    expect(screen.getByText("stable")).toBeInTheDocument();
    expect(screen.getByText("Live")).toBeInTheDocument();
  });
});

it("keeps the default labels when a label is undefined (#1055)", () => {
  expectUndefinedLabelsKeepDefaults(
    (labels) => <RuntimeOverviewPanel labels={labels} metrics={[]} />,
    { empty: undefined, region: undefined },
  );
});
