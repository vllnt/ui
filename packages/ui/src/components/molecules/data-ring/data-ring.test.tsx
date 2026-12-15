import { createRef } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it } from "vitest";

import { paletteClasses } from "../../../lib/__tests__/palette-classes";
import {
  GRAPHIC_CONTRAST,
  lowestContrast,
} from "../../../lib/__tests__/token-contrast";

import { DataRing, DataRingSeries } from "./data-ring";

const widths = (): number[] =>
  screen
    .getAllByRole("meter")
    .map((meter) => Number(meter.getAttribute("width")));

describe("DataRing meters", () => {
  it("names the chart and gives each series a meter with a range and text", () => {
    render(
      <DataRing label="Usage">
        <DataRingSeries label="Credits" unit="%" value={62} />
        <DataRingSeries label="Storage" max={500} unit="GB" value={120} />
      </DataRing>,
    );
    const group = screen.getByRole("group", { name: "Usage" });
    const credits = within(group).getByRole("meter", { name: "Credits" });
    expect(credits).toHaveAttribute("aria-valuenow", "62");
    expect(credits).toHaveAttribute("aria-valuemin", "0");
    expect(credits).toHaveAttribute("aria-valuemax", "100");
    expect(credits).toHaveAttribute("aria-valuetext", "62 of 100 %");
    const storage = within(group).getByRole("meter", { name: "Storage" });
    expect(storage).toHaveAttribute("aria-valuemax", "500");
    expect(storage).toHaveAttribute("aria-valuetext", "120 of 500 GB");
  });

  it("lets valueText replace the default words, with or without a value", () => {
    render(
      <DataRing label="Usage">
        <DataRingSeries
          label="Credits"
          value={62}
          valueText="62 credits left"
        />
        <DataRingSeries label="Requests" valueText="aucune donnée" />
      </DataRing>,
    );
    expect(screen.getByRole("meter", { name: "Credits" })).toHaveAttribute(
      "aria-valuetext",
      "62 credits left",
    );
    expect(screen.getByRole("meter", { name: "Requests" })).toHaveAttribute(
      "aria-valuetext",
      "aucune donnée",
    );
    expect(screen.getByText("aucune donnée")).toBeInTheDocument();
  });

  it("draws the first series outermost and steps each ring inward", () => {
    render(
      <DataRing label="Usage">
        <DataRingSeries label="A" value={10} />
        <DataRingSeries label="B" value={20} />
        <DataRingSeries label="C" value={30} />
      </DataRing>,
    );
    expect(widths()).toEqual([160, 136, 112]);
  });

  it("follows size and stroke, and keeps every ring a valid size", () => {
    render(
      <DataRing label="Usage" size={60} stroke={10}>
        <DataRingSeries label="A" value={10} />
        <DataRingSeries label="B" value={20} />
        <DataRingSeries label="C" value={30} />
      </DataRing>,
    );
    expect(widths()).toEqual([60, 32, 20]);
  });

  it("draws at most four series and ignores anything that is not a series", () => {
    render(
      <DataRing label="Usage">
        <DataRingSeries label="A" value={1} />
        <p>not a series</p>
        {null}
        <DataRingSeries label="B" value={2} />
        <DataRingSeries label="C" value={3} />
        <DataRingSeries label="D" value={4} />
        <DataRingSeries label="E" value={5} />
      </DataRing>,
    );
    expect(
      screen
        .getAllByRole("meter")
        .map((meter) => meter.getAttribute("aria-label")),
    ).toEqual(["A", "B", "C", "D"]);
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.queryByText("not a series")).not.toBeInTheDocument();
  });

  it("passes the threshold, tone and max to the ring", () => {
    const { container } = render(
      <DataRing label="Usage">
        <DataRingSeries
          label="Credits"
          threshold={80}
          tone="danger"
          value={92}
        />
      </DataRing>,
    );
    expect(
      container.querySelector("[data-threshold-ring-tick]"),
    ).toBeInTheDocument();
    expect(container.querySelector("[data-threshold-tone]")).toHaveAttribute(
      "data-threshold-tone",
      "danger",
    );
  });
});

describe("DataRing legend and tone", () => {
  it("says every series label and value in text", () => {
    render(
      <DataRing label="Usage">
        <DataRingSeries label="Credits" unit="%" value={62} />
        <DataRingSeries label="Storage" unit="%" value={34} />
      </DataRing>,
    );
    const rows = screen.getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Credits");
    expect(rows[0]).toHaveTextContent("62 of 100 %");
    expect(rows[1]).toHaveTextContent("Storage");
    expect(rows[1]).toHaveTextContent("34 of 100 %");
  });

  it("pairs every tone with its label and value in text, so colour is never alone", () => {
    render(
      <DataRing label="Usage">
        <DataRingSeries label="Healthy" tone="success" value={20} />
        <DataRingSeries label="Close" tone="warning" value={75} />
        <DataRingSeries label="Over" tone="danger" value={95} />
        <DataRingSeries label="Plain" tone="neutral" value={50} />
      </DataRing>,
    );
    const rows = screen.getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "Healthy20 of 100",
      "Close75 of 100",
      "Over95 of 100",
      "Plain50 of 100",
    ]);
  });

  it("hides the legend visually and keeps it in the page when legend is hidden", () => {
    render(
      <DataRing label="Usage" legend="hidden">
        <DataRingSeries label="Credits" value={62} />
      </DataRing>,
    );
    expect(screen.getByRole("list")).toHaveClass("sr-only");
    expect(screen.getByRole("list")).not.toHaveClass("min-w-40");
    expect(screen.getByText("62 of 100")).toBeInTheDocument();
  });

  it("shows the legend by default", () => {
    render(
      <DataRing label="Usage">
        <DataRingSeries label="Credits" value={62} />
      </DataRing>,
    );
    expect(screen.getByRole("list")).not.toHaveClass("sr-only");
  });

  it("renders the centre label", () => {
    render(
      <DataRing centerLabel="62%" label="Usage">
        <DataRingSeries label="Credits" value={62} />
      </DataRing>,
    );
    expect(screen.getByText("62%")).toBeInTheDocument();
  });
});

describe("DataRing tone colour", () => {
  it.each([
    ["danger", "bg-destructive"],
    ["neutral", "bg-foreground"],
    ["success", "bg-success"],
    ["warn", "bg-warning"],
    ["warning", "bg-warning"],
  ] as const)(
    "draws the %s dot in the theme token %s, which reads at 3:1 on the page",
    (tone, expected) => {
      const { container } = render(
        <DataRing label="Usage">
          <DataRingSeries label="Credits" tone={tone} value={50} />
        </DataRing>,
      );
      expect(container.querySelector("li [aria-hidden]")).toHaveClass(expected);
      expect(
        lowestContrast(expected.replace("bg-", "")),
      ).toBeGreaterThanOrEqual(GRAPHIC_CONTRAST);
    },
  );

  it("uses theme tokens, never a literal palette class", () => {
    const source = readFileSync(
      join(import.meta.dirname, "data-ring.tsx"),
      "utf8",
    );
    expect(paletteClasses(source)).toEqual([]);
  });
});

describe("DataRing with a value that is not a number", () => {
  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "treats %s as no data, in the meter and in the legend",
    (value) => {
      const { container } = render(
        <DataRing label="Usage">
          <DataRingSeries label="Requests" value={value} />
        </DataRing>,
      );
      const meter = screen.getByRole("meter", { name: "Requests" });
      expect(meter).toHaveAttribute("aria-valuenow", "0");
      expect(meter).toHaveAttribute("aria-valuetext", "no data yet");
      expect(meter).toHaveClass("[&_[data-threshold-ring-arc]]:hidden");
      expect(container.querySelector("li")).toHaveTextContent(
        "Requestsno data yet",
      );
      expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
    },
  );
});

describe("DataRing without a value", () => {
  it("draws an empty ring and says no data yet in the meter and the legend", () => {
    render(
      <DataRing label="Usage">
        <DataRingSeries label="Requests" />
        <DataRingSeries label="Credits" value={0} />
      </DataRing>,
    );
    const meter = screen.getByRole("meter", { name: "Requests" });
    expect(meter).toHaveAttribute("aria-valuetext", "no data yet");
    expect(meter).toHaveAttribute("aria-valuemin", "0");
    expect(meter).toHaveAttribute("aria-valuemax", "100");
    expect(meter).toHaveAttribute("aria-valuenow", "0");
    expect(screen.getAllByRole("listitem").at(0)).toHaveTextContent(
      "Requestsno data yet",
    );
    expect(meter).toHaveClass("[&_[data-threshold-ring-arc]]:hidden");
    expect(screen.getByRole("meter", { name: "Credits" })).not.toHaveClass(
      "[&_[data-threshold-ring-arc]]:hidden",
    );
  });

  it("keeps the same rings and rows when the value arrives", () => {
    const { rerender } = render(
      <DataRing label="Usage">
        <DataRingSeries label="Credits" value={62} />
        <DataRingSeries label="Requests" />
      </DataRing>,
    );
    const before = {
      rows: screen.getAllByRole("listitem").length,
      widths: widths(),
    };
    rerender(
      <DataRing label="Usage">
        <DataRingSeries label="Credits" value={62} />
        <DataRingSeries label="Requests" value={40} />
      </DataRing>,
    );
    expect({
      rows: screen.getAllByRole("listitem").length,
      widths: widths(),
    }).toEqual(before);
    expect(screen.getByRole("meter", { name: "Requests" })).toHaveAttribute(
      "aria-valuetext",
      "40 of 100",
    );
  });
});

describe("DataRing element", () => {
  it("forwards ref, className and host props to the root", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <DataRing className="mx-auto" data-testid="ring" label="Usage" ref={ref}>
        <DataRingSeries label="Credits" value={62} />
      </DataRing>,
    );
    const root = screen.getByTestId("ring");
    expect(ref.current).toBe(root);
    expect(root).toHaveClass("mx-auto", "inline-flex");
  });

  it("has display names for DevTools and slot lookups", () => {
    expect(DataRing.displayName).toBe("DataRing");
    expect(DataRingSeries.displayName).toBe("DataRingSeries");
  });

  it("joins classes with cx, not cn", () => {
    const source = readFileSync(
      join(import.meta.dirname, "data-ring.tsx"),
      "utf8",
    );
    expect(source).toContain("lib/cx");
    expect(source).not.toMatch(/lib\/utils|\bcn\(/);
  });
});

describe("DataRing accessibility", () => {
  it("passes axe with toned, thresholded and empty series, and names each meter", async () => {
    const { container } = render(
      <DataRing centerLabel="62%" label="Usage">
        <DataRingSeries
          label="Credits"
          threshold={80}
          tone="warning"
          unit="%"
          value={62}
        />
        <DataRingSeries label="Storage" tone="success" unit="%" value={34} />
        <DataRingSeries label="Errors" tone="danger" unit="%" value={91} />
        <DataRingSeries label="Requests" />
      </DataRing>,
    );
    const results = await axe.run(container);
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
    const applied = new Set(results.passes.map((pass) => pass.id));
    expect(applied.has("aria-required-attr")).toBe(true);
    expect(applied.has("aria-valid-attr-value")).toBe(true);
    const named = ["Credits", "Storage", "Errors", "Requests"].map((name) =>
      screen.getByRole("meter", { name }),
    );
    expect(named).toHaveLength(4);
    expect(screen.getByRole("group")).toHaveAccessibleName("Usage");
  });
});
