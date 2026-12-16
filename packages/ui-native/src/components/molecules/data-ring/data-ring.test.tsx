import { createElement, createRef, Fragment } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { screen } from "@testing-library/react-native";
import { darkTheme, lightTheme } from "@vllnt/ui-core/theme";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";

import { renderThemed, themed } from "../../../tests/test-utils";

import { DataRing, DataRingSeries } from "./data-ring";

const hidden = { includeHiddenElements: true } as const;

function fillColor(name: string): unknown {
  const [fill] = screen.getByRole("progressbar", { name }).children;
  if (fill === undefined || typeof fill === "string") {
    throw new Error(`Meter "${name}" has no fill`);
  }
  return StyleSheet.flatten(fill.props.style).backgroundColor;
}

const DOT_SIZE = 8;

type Probe = {
  readonly props: { readonly style?: StyleProp<ViewStyle> };
  readonly type: unknown;
};

const isProbe = (value: unknown): value is Probe =>
  typeof value === "object" && value !== null && "props" in value;

function isDot(node: Probe): boolean {
  const style = StyleSheet.flatten(node.props.style);
  return (
    typeof node.type === "string" &&
    style?.width === DOT_SIZE &&
    style.height === DOT_SIZE
  );
}

function dotColours(): unknown[] {
  const found: unknown[] = screen.UNSAFE_root.findAll(isDot);
  return found
    .filter(isProbe)
    .map(
      (dot): unknown => StyleSheet.flatten(dot.props.style)?.backgroundColor,
    );
}

describe("DataRing meters", () => {
  it("names the chart and gives each series a bar with a range and text", () => {
    renderThemed(
      <DataRing label="Usage">
        <DataRingSeries label="Credits" unit="%" value={62} />
        <DataRingSeries label="Storage" max={500} unit="GB" value={120} />
      </DataRing>,
    );
    expect(screen.getByRole("header", { name: "Usage" })).toBeOnTheScreen();
    expect(
      screen.getByRole("progressbar", { name: "Credits" }).props
        .accessibilityValue,
    ).toEqual({ max: 100, min: 0, now: 62, text: "62%" });
    expect(
      screen.getByRole("progressbar", { name: "Storage" }).props
        .accessibilityValue,
    ).toEqual({ max: 500, min: 0, now: 120, text: "120 of 500 GB" });
  });

  it("reads a percent only when the unit is % and the max is 100, like web", () => {
    renderThemed(
      <DataRing label="Usage">
        <DataRingSeries label="Quota" max={200} unit="%" value={50} />
        <DataRingSeries label="Credits" unit="credits" value={62} />
      </DataRing>,
    );
    expect(
      screen.getByRole("progressbar", { name: "Quota" }).props
        .accessibilityValue.text,
    ).toBe("50 of 200 %");
    expect(
      screen.getByRole("progressbar", { name: "Credits" }).props
        .accessibilityValue.text,
    ).toBe("62 of 100 credits");
  });

  it("lets valueText replace the default words, with or without a value", () => {
    renderThemed(
      <DataRing label="Usage">
        <DataRingSeries label="Credits" value={62} valueText="62 left" />
        <DataRingSeries label="Requests" valueText="aucune donnée" />
      </DataRing>,
    );
    expect(
      screen.getByRole("progressbar", { name: "Credits" }).props
        .accessibilityValue.text,
    ).toBe("62 left");
    expect(
      screen.getByRole("progressbar", { name: "Requests" }).props
        .accessibilityValue.text,
    ).toBe("aucune donnée");
    expect(screen.getByText("aucune donnée", hidden)).toBeOnTheScreen();
  });

  it("draws at most four series, in order, and ignores anything else", () => {
    renderThemed(
      <DataRing label="Usage">
        <DataRingSeries label="A" value={1} />
        {null}
        <DataRingSeries label="B" value={2} />
        <DataRingSeries label="C" value={3} />
        <DataRingSeries label="D" value={4} />
        <DataRingSeries label="E" value={5} />
      </DataRing>,
    );
    const bars = screen.getAllByRole("progressbar");
    expect(bars).toHaveLength(4);
    ["A", "B", "C", "D"].forEach((name, index) => {
      expect(bars[index]).toHaveProp("accessibilityLabel", name);
    });
    expect(screen.queryByText("E", hidden)).not.toBeOnTheScreen();
  });

  it("keeps two series with the same label apart", () => {
    renderThemed(
      <DataRing label="Usage">
        <DataRingSeries label="Same" value={1} />
        <DataRingSeries label="Same" value={2} />
      </DataRing>,
    );
    const bars = screen.getAllByRole("progressbar");
    expect(bars).toHaveLength(2);
    expect(bars[0]).toHaveProp("accessibilityValue", {
      max: 100,
      min: 0,
      now: 1,
      text: "1 of 100",
    });
    expect(bars[1]).toHaveProp("accessibilityValue", {
      max: 100,
      min: 0,
      now: 2,
      text: "2 of 100",
    });
  });
});

describe("DataRing legend and tone", () => {
  it("says each label and value in text and hides that copy from screen readers", () => {
    renderThemed(
      <DataRing centerLabel="62%" label="Usage">
        <DataRingSeries label="Credits" tone="danger" unit="%" value={91} />
        <DataRingSeries label="Storage" tone="success" unit="%" value={34} />
      </DataRing>,
    );
    expect(screen.getByText("91%", hidden)).toBeOnTheScreen();
    expect(screen.getByText("34%", hidden)).toBeOnTheScreen();
    expect(screen.queryByText("91%")).not.toBeOnTheScreen();
    expect(screen.getByText("62%")).toBeOnTheScreen();
  });

  it("drops the legend text and keeps every bar named when legend is hidden", () => {
    renderThemed(
      <DataRing label="Usage" legend="hidden">
        <DataRingSeries label="Credits" unit="%" value={62} />
      </DataRing>,
    );
    expect(screen.queryByText("62%", hidden)).not.toBeOnTheScreen();
    expect(
      screen.getByRole("progressbar", { name: "Credits" }).props
        .accessibilityValue.text,
    ).toBe("62%");
  });

  it.each([
    ["danger", lightTheme.colors.destructive],
    ["neutral", lightTheme.colors.mutedForeground],
    ["success", lightTheme.colors.success],
    ["warn", lightTheme.colors.warning],
    ["warning", lightTheme.colors.warning],
  ] as const)(
    "draws the %s legend dot in the theme colour of that tone",
    (tone, colour) => {
      renderThemed(
        <DataRing label="Usage">
          <DataRingSeries label="Credits" tone={tone} value={50} />
        </DataRing>,
      );
      expect(dotColours()).toEqual([colour]);
    },
  );

  it("draws the success and warning dots in the dark theme colours", () => {
    renderThemed(
      <DataRing label="Usage">
        <DataRingSeries label="Credits" tone="success" value={50} />
        <DataRingSeries label="Storage" tone="warning" value={50} />
      </DataRing>,
      "dark",
    );
    expect(dotColours()).toEqual([
      darkTheme.colors.success,
      darkTheme.colors.warning,
    ]);
  });

  it("draws one dot per visible series and none when the legend is hidden", () => {
    const chart = (legend: "hidden" | "visible") => (
      <DataRing label="Usage" legend={legend}>
        <DataRingSeries label="Credits" value={50} />
        <DataRingSeries label="Storage" value={50} />
      </DataRing>
    );
    const { rerender } = renderThemed(chart("visible"));
    expect(dotColours()).toHaveLength(2);
    rerender(themed(chart("hidden")));
    expect(dotColours()).toHaveLength(0);
  });

  it("colours only the danger bar and says the tone in text beside it", () => {
    renderThemed(
      <DataRing label="Usage">
        <DataRingSeries label="Over" tone="danger" value={95} />
        <DataRingSeries label="Close" tone="warning" value={75} />
        <DataRingSeries label="Plain" value={50} />
      </DataRing>,
    );
    expect(fillColor("Over")).toBe(lightTheme.colors.destructive);
    expect(fillColor("Close")).toBe(lightTheme.colors.primary);
    expect(fillColor("Plain")).toBe(lightTheme.colors.primary);
    expect(screen.getByText("Over", hidden)).toBeOnTheScreen();
    expect(screen.getByText("95 of 100", hidden)).toBeOnTheScreen();
  });
});

describe("DataRing without a value", () => {
  it("shows an empty bar that says no data yet", () => {
    renderThemed(
      <DataRing label="Usage">
        <DataRingSeries label="Requests" />
      </DataRing>,
    );
    expect(
      screen.getByRole("progressbar", { name: "Requests" }).props
        .accessibilityValue,
    ).toEqual({ max: 100, min: 0, now: 0, text: "no data yet" });
    expect(screen.getByText("no data yet", hidden)).toBeOnTheScreen();
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "treats %s as no data, in the bar and in the legend",
    (value) => {
      renderThemed(
        <DataRing label="Usage">
          <DataRingSeries label="Requests" value={value} />
        </DataRing>,
      );
      expect(
        screen.getByRole("progressbar", { name: "Requests" }).props
          .accessibilityValue,
      ).toEqual({ max: 100, min: 0, now: 0, text: "no data yet" });
      expect(screen.getByText("no data yet", hidden)).toBeOnTheScreen();
    },
  );

  it("keeps the same rows when the value arrives", () => {
    const { rerender } = renderThemed(
      <DataRing label="Usage">
        <DataRingSeries label="Credits" value={62} />
        <DataRingSeries label="Requests" />
      </DataRing>,
    );
    const before = screen.getAllByRole("progressbar").length;
    rerender(
      themed(
        <DataRing label="Usage">
          <DataRingSeries label="Credits" value={62} />
          <DataRingSeries label="Requests" value={40} />
        </DataRing>,
      ),
    );
    expect(screen.getAllByRole("progressbar")).toHaveLength(before);
    expect(screen.getByText("40 of 100", hidden)).toBeOnTheScreen();
  });
});

const spy = () => jest.spyOn(console, "warn").mockImplementation(jest.fn());

describe("DataRing development warnings", () => {
  afterEach(() => {
    jest.restoreAllMocks();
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
    const { rerender } = renderThemed(five);
    rerender(themed(five));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toMatch(/"Five series".*5 series.*first 4/);
  });

  it.each(["a Fragment", "a wrapper element"])(
    "warns once when %s hides a series",
    (name) => {
      const warn = spy();
      const series = <DataRingSeries label="A" value={1} />;
      renderThemed(
        <DataRing label={`Wrapped in ${name}`}>
          {name === "a Fragment" ? (
            createElement(Fragment, null, series)
          ) : (
            <View>{series}</View>
          )}
        </DataRing>,
      );
      expect(screen.queryAllByRole("progressbar")).toHaveLength(0);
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
    renderThemed(
      <DataRing label={`Hidden ${count}`}>
        {Array.from({ length: count }, (_, index) => (
          <View key={index}>
            <DataRingSeries label={`Series ${index}`} value={1} />
          </View>
        ))}
      </DataRing>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toBe(
      `[DataRing] "Hidden ${count}" ${words}`,
    );
  });

  it("stays quiet when every series is a direct child", () => {
    const warn = spy();
    renderThemed(
      <DataRing label="Fits">
        <DataRingSeries label="A" value={1} />
        {null}
        <DataRingSeries label="B" value={2} />
        <DataRingSeries label="C" value={3} />
        <DataRingSeries label="D" value={4} />
      </DataRing>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it("stays quiet in production builds", () => {
    jest.replaceProperty(process.env, "NODE_ENV", "production");
    const warn = spy();
    renderThemed(
      <DataRing label="Quiet in production">
        <View>
          <DataRingSeries label="A" value={1} />
        </View>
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
  it("forwards ref and host props to the root", () => {
    const ref = createRef<View>();
    renderThemed(
      <DataRing label="Usage" ref={ref} testID="ring">
        <DataRingSeries label="Credits" value={62} />
      </DataRing>,
    );
    expect(ref.current).not.toBeNull();
    expect(screen.getByTestId("ring")).toBeOnTheScreen();
  });

  it("has display names for DevTools and slot lookups", () => {
    expect(DataRing.displayName).toBe("DataRing");
    expect(DataRingSeries.displayName).toBe("DataRingSeries");
  });

  it("does not import react-native-svg", () => {
    const source = readFileSync(join(__dirname, "data-ring.tsx"), "utf8");
    expect(source).not.toMatch(/from\s+["']react-native-svg/);
  });

  it("marks its module-level Set as pure, so a bundler can drop it with the component", () => {
    const source = readFileSync(join(__dirname, "data-ring.tsx"), "utf8");
    expect(source).toMatch(/\/\* @__PURE__ \*\/ new Set</);
  });
});
