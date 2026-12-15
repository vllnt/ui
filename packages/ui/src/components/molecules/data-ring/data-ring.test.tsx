import { createElement, createRef, Fragment } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { paletteClasses } from "../../../lib/__tests__/palette-classes";
import {
  GRAPHIC_CONTRAST,
  lowestContrast,
} from "../../../lib/__tests__/token-contrast";

import {
  DataRing,
  DataRingSeries,
  type DataRingSeriesProps,
} from "./data-ring";

/** Inner and outer radius of a notch, in px, with its round caps. */
function radialSpan(tick: Element): { inner: number; outer: number } {
  const size = Number(tick.closest("svg")?.getAttribute("width"));
  const reach = (x: string, y: string): number =>
    Math.hypot(
      Number(tick.getAttribute(x)) - size / 2,
      Number(tick.getAttribute(y)) - size / 2,
    );
  const cap =
    tick.getAttribute("stroke-linecap") === "round"
      ? Number(tick.getAttribute("stroke-width")) / 2
      : 0;
  const ends = [reach("x1", "y1"), reach("x2", "y2")];
  return {
    inner: Math.min(...ends) - cap,
    outer: Math.max(...ends) + cap,
  };
}

const widths = (): number[] =>
  screen
    .getAllByRole("meter")
    .map((meter) => Number(meter.getAttribute("width")));

const legendRows = (): HTMLElement[] =>
  screen.getAllByRole("listitem", { hidden: true });

/**
 * What a screen reader reads, in order: each meter as `name: value text`, and
 * every text node outside an `aria-hidden` subtree.
 */
function announced(node: Node): string[] {
  if (node instanceof Text) {
    const text = node.textContent?.trim() ?? "";
    return text ? [text] : [];
  }
  if (
    !(node instanceof Element) ||
    node.getAttribute("aria-hidden") === "true"
  ) {
    return [];
  }
  return node.getAttribute("role") === "meter"
    ? [
        `${node.getAttribute("aria-label")}: ${node.getAttribute("aria-valuetext")}`,
      ]
    : [...node.childNodes].flatMap((child) => announced(child));
}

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
    expect(credits).toHaveAttribute("aria-valuetext", "62%");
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
    expect(widths()).toEqual([160, 132, 104]);
  });

  it("follows size and stroke, and keeps every ring a valid size", () => {
    render(
      <DataRing label="Usage" size={60} stroke={10}>
        <DataRingSeries label="A" value={10} />
        <DataRingSeries label="B" value={20} />
        <DataRingSeries label="C" value={30} />
      </DataRing>,
    );
    expect(widths()).toEqual([60, 28, 20]);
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
    expect(legendRows()).toHaveLength(4);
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
    const rows = legendRows();
    expect(rows[0]).toHaveTextContent("Credits");
    expect(rows[0]).toHaveTextContent("62%");
    expect(rows[1]).toHaveTextContent("Storage");
    expect(rows[1]).toHaveTextContent("34%");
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
    expect(legendRows().map((row) => row.textContent)).toEqual([
      "Healthy20 of 100",
      "Close75 of 100",
      "Over95 of 100",
      "Plain50 of 100",
    ]);
  });

  it("renders no legend at all when legend is hidden, and the meters still say everything", () => {
    const { container } = render(
      <DataRing label="Usage" legend="hidden">
        <DataRingSeries label="Credits" value={62} />
      </DataRing>,
    );
    expect(container.querySelector("ul")).not.toBeInTheDocument();
    expect(screen.queryByText("62 of 100")).not.toBeInTheDocument();
    expect(screen.getByRole("meter", { name: "Credits" })).toHaveAttribute(
      "aria-valuetext",
      "62 of 100",
    );
  });

  it("shows the legend by default, hidden from assistive technology", () => {
    render(
      <DataRing label="Usage">
        <DataRingSeries label="Credits" value={62} />
      </DataRing>,
    );
    const list = screen.getByRole("list", { hidden: true });
    expect(list).toHaveAttribute("aria-hidden", "true");
    expect(list).not.toHaveClass("sr-only");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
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
    expect(legendRows().at(0)).toHaveTextContent("Requestsno data yet");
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
      rows: legendRows().length,
      widths: widths(),
    };
    rerender(
      <DataRing label="Usage">
        <DataRingSeries label="Credits" value={62} />
        <DataRingSeries label="Requests" value={40} />
      </DataRing>,
    );
    expect({
      rows: legendRows().length,
      widths: widths(),
    }).toEqual(before);
    expect(screen.getByRole("meter", { name: "Requests" })).toHaveAttribute(
      "aria-valuetext",
      "40 of 100",
    );
  });
});

describe("DataRing announces each series once", () => {
  it("reads each meter once and nothing from the visible legend", () => {
    const { container } = render(
      <DataRing centerLabel="62%" label="Usage">
        <DataRingSeries label="Credits" threshold={80} unit="%" value={62} />
        <DataRingSeries label="Storage" unit="%" value={34} />
        <DataRingSeries label="Requests" />
      </DataRing>,
    );
    expect(announced(container)).toEqual([
      "Credits: 62%, limit 80%",
      "Storage: 34%",
      "Requests: no data yet",
      "62%",
    ]);
  });

  it("reads the same once when the legend is hidden", () => {
    const { container } = render(
      <DataRing centerLabel="62%" label="Usage" legend="hidden">
        <DataRingSeries label="Credits" threshold={80} unit="%" value={62} />
        <DataRingSeries label="Storage" unit="%" value={34} />
        <DataRingSeries label="Requests" />
      </DataRing>,
    );
    expect(announced(container)).toEqual([
      "Credits: 62%, limit 80%",
      "Storage: 34%",
      "Requests: no data yet",
      "62%",
    ]);
  });

  it("counts a readable legend, so the check can fail", () => {
    const { container } = render(
      <div>
        <p>Credits</p>
        <svg aria-label="Credits" aria-valuetext="62%" role="meter" />
      </div>,
    );
    expect(
      announced(container).filter((text) => text.includes("Credits")),
    ).toHaveLength(2);
  });
});

describe("DataRing value text", () => {
  it.each<[Omit<DataRingSeriesProps, "label">, string]>([
    [{ unit: "%", value: 92 }, "92%"],
    [{ max: 200, unit: "%", value: 92 }, "92 of 200 %"],
    [{ unit: "credits", value: 62 }, "62 of 100 credits"],
    [{ value: 62 }, "62 of 100"],
    [{ threshold: 80, unit: "%", value: 92 }, "92%, limit 80%"],
    [
      { threshold: 80, unit: "credits", value: 62 },
      "62 of 100 credits, limit 80",
    ],
    [{ threshold: 80 }, "no data yet, limit 80"],
    [
      { threshold: 80, value: 62, valueText: "62 credits left" },
      "62 credits left",
    ],
  ])("words %j as %j in the meter and in the legend", (extra, expected) => {
    const { container } = render(
      <DataRing label="Usage">
        <DataRingSeries label="Credits" {...extra} />
      </DataRing>,
    );
    expect(screen.getByRole("meter", { name: "Credits" })).toHaveAttribute(
      "aria-valuetext",
      expected,
    );
    expect(container.querySelector("li")).toHaveTextContent(
      `Credits${expected}`,
    );
  });

  it("keeps the notches of neighbouring rings apart at the same threshold", () => {
    const { container } = render(
      <DataRing label="Usage">
        <DataRingSeries label="A" threshold={80} value={10} />
        <DataRingSeries label="B" threshold={80} value={20} />
        <DataRingSeries label="C" threshold={80} value={30} />
      </DataRing>,
    );
    const spans = [
      ...container.querySelectorAll("[data-threshold-ring-tick]"),
    ].map(radialSpan);
    expect(spans).toHaveLength(3);
    const gaps = spans
      .slice(0, -1)
      .map((outer, index) => outer.inner - (spans[index + 1]?.outer ?? 0));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(4);
  });
});

describe("DataRing layout", () => {
  it("keeps the rings and rows in place when a long value arrives", () => {
    const view = (extra: Omit<DataRingSeriesProps, "label">) => (
      <DataRing label="Usage">
        <DataRingSeries label="Credits" unit="%" value={62} />
        <DataRingSeries label="Requests" {...extra} />
      </DataRing>
    );
    const { container, rerender } = render(view({ value: 5 }));
    const place = () => ({
      chart: container.querySelector(".grid")?.getAttribute("style"),
      names: screen
        .getAllByRole("meter")
        .map((meter) => meter.getAttribute("aria-label")),
      rows: legendRows().length,
      widths: widths(),
    });
    const before = place();
    rerender(view({ max: 100_000, unit: "requests", value: 12_345 }));
    expect(screen.getByText("12345 of 100000 requests")).toBeInTheDocument();
    expect(place()).toEqual(before);
  });
});

const spy = () => vi.spyOn(console, "warn").mockImplementation(vi.fn());

describe("DataRing development warnings", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("warns once when a fifth series is dropped", () => {
    const warn = spy();
    const five = (
      <DataRing label="Five series">
        <DataRingSeries label="A" value={1} />
        <DataRingSeries label="B" value={2} />
        <DataRingSeries label="C" value={3} />
        <DataRingSeries label="D" value={4} />
        <DataRingSeries label="E" value={5} />
      </DataRing>
    );
    const { rerender } = render(five);
    rerender(five);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toMatch(/"Five series".*5 series.*first 4/);
  });

  it.each(["a Fragment", "a wrapper element"])(
    "warns once when %s hides a series",
    (name) => {
      const warn = spy();
      const series = <DataRingSeries label="A" value={1} />;
      render(
        <DataRing label={`Wrapped in ${name}`}>
          {name === "a Fragment" ? (
            createElement(Fragment, null, series)
          ) : (
            <div>{series}</div>
          )}
        </DataRing>,
      );
      expect(screen.queryAllByRole("meter")).toHaveLength(0);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0]?.[0]).toMatch(/not a DataRingSeries/);
    },
  );

  it.each([
    [
      1,
      "has 1 child that is not a DataRingSeries, so it is not drawn. Put each DataRingSeries directly inside DataRing, not in a Fragment or a wrapper.",
    ],
    [
      2,
      "has 2 children that are not a DataRingSeries, so they are not drawn. Put each DataRingSeries directly inside DataRing, not in a Fragment or a wrapper.",
    ],
    [
      3,
      "has 3 children that are not a DataRingSeries, so they are not drawn. Put each DataRingSeries directly inside DataRing, not in a Fragment or a wrapper.",
    ],
  ])("words %i hidden children in the right number", (count, words) => {
    const warn = spy();
    render(
      <DataRing label={`Hidden ${count}`}>
        {Array.from({ length: count }, (_, index) => (
          <div key={index}>
            <DataRingSeries label={`Series ${index}`} value={1} />
          </div>
        ))}
      </DataRing>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toBe(
      `[DataRing] "Hidden ${count}" ${words}`,
    );
  });

  it("warns once when the size is too small for the series", () => {
    const warn = spy();
    render(
      <DataRing label="Too small" size={60}>
        <DataRingSeries label="A" value={1} />
        <DataRingSeries label="B" value={2} />
        <DataRingSeries label="C" value={3} />
        <DataRingSeries label="D" value={4} />
      </DataRing>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toMatch(/"Too small".*size 60.*100/);
  });

  it("stays quiet when every series fits", () => {
    const warn = spy();
    render(
      <DataRing label="Fits">
        <DataRingSeries label="A" value={1} />
        <DataRingSeries label="B" value={2} />
        <DataRingSeries label="C" value={3} />
        <DataRingSeries label="D" value={4} />
      </DataRing>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it("stays quiet in production builds", () => {
    vi.stubEnv("NODE_ENV", "production");
    const warn = spy();
    render(
      <DataRing label="Quiet in production" size={40}>
        <div>
          <DataRingSeries label="A" value={1} />
        </div>
        <DataRingSeries label="B" value={2} />
        <DataRingSeries label="C" value={3} />
        <DataRingSeries label="D" value={4} />
        <DataRingSeries label="E" value={5} />
      </DataRing>,
    );
    expect(warn).not.toHaveBeenCalled();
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

  it("imports only what the public barrel exports from lib, so the registry copies no helper file", () => {
    const source = readFileSync(
      join(import.meta.dirname, "data-ring.tsx"),
      "utf8",
    );
    const imported = [
      ...source.matchAll(
        /import\s*\{([^}]*)\}\s*from\s*"[^"]*lib\/occurrence-keys"/g,
      ),
    ].flatMap(([, names = ""]) =>
      names.split(",").flatMap((name) => name.trim() || []),
    );
    expect(imported).toEqual(["keyByOccurrence"]);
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
