import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";

import { StyleSheet, View, type ViewProps } from "react-native";

import { keyByOccurrence } from "../../../primitives/occurrence-keys";
import { statusToneColor } from "../../../primitives/status-tone";
import { useTheme } from "../../../theme/theme-provider";
import { Meter } from "../../atoms/meter/meter";
import { Text } from "../../atoms/text/text";

/** Tone of one series, the same words as web `ThresholdRing`. `"danger"` also colours the bar. */
export type DataRingTone =
  | "danger"
  | "neutral"
  | "success"
  | "warn"
  | "warning";

/** One series of a native data ring: a `Meter` bar with its words above it. */
export type DataRingSeriesProps = {
  /** Names the series for assistive technology and in the legend. */
  readonly label: string;
  /** Upper bound of the series. Defaults to `100`. */
  readonly max?: number;
  /** Tone of the dot beside the label. `"danger"` also colours the bar. */
  readonly tone?: DataRingTone;
  /** Unit after the default value text, as in `62 of 100 credits`. With `max` at `100`, `"%"` reads `62%`. */
  readonly unit?: string;
  /** Current value `0..max`. Leave it out, or pass a number that is not finite, until it arrives: the bar stays empty and reads "no data yet". */
  readonly value?: number;
  /** Replaces the default value text (`62 of 100`, `62%`, or "no data yet" without a value). */
  readonly valueText?: string;
};

/** Props for the native data ring, a stack of `Meter` rows. */
export type DataRingProps = Omit<ViewProps, "children"> & {
  /** Text beside the chart name, such as a total. */
  readonly centerLabel?: ReactNode;
  /** `DataRingSeries` parts, first row first, as direct children. A fifth series and later ones draw nothing, and neither does a series inside a Fragment or a wrapper. Development builds warn about both. */
  readonly children: ReactNode;
  /** Names the whole chart. It stays visible, because React Native has no visually hidden text. */
  readonly label: string;
  /** `"hidden"` drops the words above each bar. Each bar still says its label and value to a screen reader. */
  readonly legend?: "hidden" | "visible";
  readonly ref?: Ref<View>;
};

const MAX_SERIES = 4;
const NO_DATA = "no data yet";

const styles = StyleSheet.create({
  dot: { height: 8, width: 8 },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  line: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  name: { alignItems: "center", flexDirection: "row" },
});

const isSeries = (
  child: ReactNode,
): child is ReactElement<DataRingSeriesProps> =>
  isValidElement(child) && child.type === DataRingSeries;

const hasValue = (value: number | undefined): value is number =>
  value !== undefined && Number.isFinite(value);

function seriesText(series: DataRingSeriesProps): string {
  if (series.valueText !== undefined) return series.valueText;
  if (!hasValue(series.value)) return NO_DATA;
  const max = series.max ?? 100;
  if (series.unit === "%" && max === 100) return `${series.value}%`;
  const unit = series.unit === undefined ? "" : ` ${series.unit}`;
  return `${series.value} of ${max}${unit}`;
}

const warned = /* @__PURE__ */ new Set<string>();

function warn(message: string): void {
  if (!warned.has(message)) {
    warned.add(message);
    console.warn(`[DataRing] ${message}`);
  }
}

function diagnose(label: string, found: readonly ReactNode[]): void {
  const series = found.filter(isSeries).length;
  if (series > MAX_SERIES) {
    warn(
      `"${label}" has ${series} series; only the first ${MAX_SERIES} are drawn.`,
    );
  }
  const hidden = found.length - series;
  if (hidden > 0) {
    const one = hidden === 1;
    warn(
      `"${label}" has ${hidden} ${one ? "child that is" : "children that are"} not a DataRingSeries, so ${one ? "it is" : "they are"} not drawn. Put each DataRingSeries directly inside DataRing, not in a Fragment or a wrapper.`,
    );
  }
}

function SeriesRow({
  legend,
  series,
}: {
  readonly legend: boolean;
  readonly series: DataRingSeriesProps;
}) {
  const theme = useTheme();
  const text = seriesText(series);
  const tone = series.tone ?? "neutral";
  const dot = statusToneColor(theme, tone === "warn" ? "warning" : tone);
  return (
    <View style={{ gap: theme.spacing[1] }}>
      {legend ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.line}
        >
          <View style={[styles.name, { gap: theme.spacing[1] }]}>
            <View
              style={[
                styles.dot,
                {
                  backgroundColor: dot,
                  borderRadius: theme.radius.full,
                },
              ]}
            />
            <Text size="caption" tone="muted">
              {series.label}
            </Text>
          </View>
          <Text
            size="caption"
            tone={hasValue(series.value) ? "default" : "muted"}
            weight="medium"
          >
            {text}
          </Text>
        </View>
      ) : null}
      <Meter
        label={series.label}
        max={series.max ?? 100}
        value={hasValue(series.value) ? series.value : 0}
        valueText={text}
        variant={series.tone === "danger" ? "destructive" : "default"}
      />
    </View>
  );
}

/**
 * One row of a {@link DataRing}. It draws nothing itself: `DataRing` reads its
 * props and draws the row.
 */
function DataRingSeries(_props: DataRingSeriesProps): null {
  return null;
}
DataRingSeries.displayName = "DataRingSeries";

/**
 * Native-adapted data ring: one `Meter` row per series, stacked, with the same
 * props and names as web. Web draws concentric rings; native needs
 * `react-native-svg` for that, and this package takes no such dependency, so
 * each series is a bar. A bar reads as a `progressbar` with its label, value
 * and text. Nothing in a row reacts to a press, so there are no
 * `accessibilityActions`. Web `size`, `stroke` and series `threshold` have no
 * native counterpart.
 *
 * @example
 * ```tsx
 * <DataRing label="Usage" centerLabel="62%">
 *   <DataRingSeries label="Credits" value={62} unit="%" />
 *   <DataRingSeries label="Requests" />
 * </DataRing>
 * ```
 */
function DataRing({
  centerLabel,
  children,
  label,
  legend = "visible",
  ref,
  style,
  ...props
}: DataRingProps) {
  const theme = useTheme();
  const found = Children.toArray(children);
  if (process.env.NODE_ENV !== "production") {
    diagnose(label, found);
  }
  const series = found
    .filter(isSeries)
    .slice(0, MAX_SERIES)
    .map((child) => child.props);
  return (
    <View {...props} ref={ref} style={[{ gap: theme.spacing[3] }, style]}>
      <View style={styles.header}>
        <Text accessibilityRole="header" weight="semibold">
          {label}
        </Text>
        {centerLabel ? <Text tone="muted">{centerLabel}</Text> : null}
      </View>
      {keyByOccurrence(series, (item) => item.label).map(({ item, key }) => (
        <SeriesRow key={key} legend={legend === "visible"} series={item} />
      ))}
    </View>
  );
}
DataRing.displayName = "DataRing";

export { DataRing, DataRingSeries };
