import {
  Children,
  type ComponentPropsWithoutRef,
  isValidElement,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";

import { cx } from "../../../lib/cx";
import { named } from "../../../lib/named";
import { keyByOccurrence } from "../../../lib/occurrence-keys";
import {
  ThresholdRing,
  type ThresholdRingTone,
} from "../../atoms/threshold-ring/threshold-ring";

/**
 * One series of a {@link DataRing}: a ring and its legend row.
 *
 * @public
 */
export type DataRingSeriesProps = {
  /** Names the series for assistive technology and in the legend. */
  readonly label: string;
  /** Upper bound of the series. Defaults to `100`. */
  readonly max?: number;
  /** Optional threshold marker `0..max`, drawn as a small notch and said in the value text as `, limit 80`. */
  readonly threshold?: number;
  /** Tone of the arc. Defaults to `"neutral"`. Say what it means in `valueText`. */
  readonly tone?: ThresholdRingTone;
  /** Unit after the default value text, as in `62 of 100 credits`. With `max` at `100`, `"%"` reads `62%`. */
  readonly unit?: string;
  /** Current value `0..max`. Leave it out, or pass a number that is not finite, until it arrives: the ring stays empty and reads "no data yet". */
  readonly value?: number;
  /** Replaces the default value text (`62 of 100`, `62%`, or "no data yet" without a value). It also replaces the `, limit` text. */
  readonly valueText?: string;
};

/**
 * Props for {@link DataRing}.
 *
 * @public
 */
export type DataRingProps = {
  /** Optional text in the middle of the innermost ring. */
  readonly centerLabel?: ReactNode;
  /** `DataRingSeries` parts, outermost ring first, as direct children. A fifth series and later ones draw nothing, and neither does a series inside a Fragment or a wrapper. Development builds warn about both. */
  readonly children: ReactNode;
  /** Names the whole chart for assistive technology. */
  readonly label: string;
  /** `"hidden"` renders no legend at all; each ring still says its name and value to assistive technology. A visible legend has `aria-hidden`, so nothing reads twice. Defaults to `"visible"`. */
  readonly legend?: "hidden" | "visible";
  /** Outer diameter in pixels. Defaults to `160`. Below `2 × (series − 1) × (stroke + 6) + 2 × stroke` (100 for four series at the default stroke) the inner rings overlap, and development builds warn. */
  readonly size?: number;
  /** Stroke width of each ring in pixels. Defaults to `8`. */
  readonly stroke?: number;
} & Omit<ComponentPropsWithoutRef<"div">, "children">;

const MAX_SERIES = 4;
const RING_GAP = 6;
const NO_DATA = "no data yet";

const TONE_DOT: Record<ThresholdRingTone, string> = {
  danger: "bg-destructive",
  neutral: "bg-foreground",
  success: "bg-success",
  warn: "bg-warning",
  warning: "bg-warning",
};

/**
 * One ring of a {@link DataRing}. It draws nothing itself: `DataRing` reads
 * its props and draws the ring and the legend row.
 *
 * @example
 * ```tsx
 * <DataRingSeries label="Credits" value={62} unit="%" />
 * ```
 *
 * @public
 */
export const DataRingSeries = /* @__PURE__ */ named(
  "DataRingSeries",
  (_props: DataRingSeriesProps): null => null,
);

type Row = { readonly item: DataRingSeriesProps; readonly key: string };

type Geometry = { readonly size: number; readonly stroke: number };

const isSeries = (
  child: ReactNode,
): child is ReactElement<DataRingSeriesProps> =>
  isValidElement(child) && child.type === DataRingSeries;

const isNumber = (value: number | undefined): value is number =>
  value !== undefined && Number.isFinite(value);

const seriesText = ({
  max = 100,
  threshold,
  unit,
  value,
  valueText,
}: DataRingSeriesProps): string => {
  const percent = unit === "%" && max === 100;
  const limit = isNumber(threshold)
    ? `, limit ${threshold}${percent ? "%" : ""}`
    : "";
  const words = percent
    ? `${value}%`
    : `${value} of ${max}${unit ? ` ${unit}` : ""}`;
  return valueText ?? `${isNumber(value) ? words : NO_DATA}${limit}`;
};

const minSize = (count: number, stroke: number): number =>
  2 * (count - 1) * (stroke + RING_GAP) + 2 * stroke;

const warned = /* @__PURE__ */ new Set<string>();

const warn = (message: string): void => {
  if (!warned.has(message)) {
    warned.add(message);
    console.warn(`[DataRing] ${message}`);
  }
};

const diagnose = (
  label: string,
  found: readonly ReactNode[],
  { size, stroke }: Geometry,
): void => {
  const series = found.filter((child) => isSeries(child)).length;
  const drawn = Math.min(series, MAX_SERIES);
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
  if (drawn > 0 && size < minSize(drawn, stroke)) {
    warn(
      `"${label}" has size ${size}, below the ${minSize(drawn, stroke)} that ${drawn} series at stroke ${stroke} need; the inner rings overlap.`,
    );
  }
};

const ring = (
  { item, key }: Row,
  index: number,
  { size, stroke }: Geometry,
): ReactElement => (
  <ThresholdRing
    aria-label={item.label}
    aria-valuetext={seriesText(item)}
    className={cx(
      "col-start-1 row-start-1",
      !isNumber(item.value) && "[&_[data-threshold-ring-arc]]:hidden",
    )}
    key={key}
    max={item.max ?? 100}
    size={Math.max(size - 2 * index * (stroke + RING_GAP), stroke * 2)}
    stroke={stroke}
    threshold={item.threshold}
    tone={item.tone}
    value={item.value ?? 0}
  />
);

const legendRow = ({ item, key }: Row): ReactElement => (
  <li className="flex items-center gap-2" key={key}>
    <span
      aria-hidden
      className={cx(
        "size-2 shrink-0 rounded-full",
        TONE_DOT[item.tone ?? "neutral"],
      )}
    />
    <span className="text-muted-foreground">{item.label}</span>
    <span className="ml-auto pl-2 font-medium tabular-nums">
      {seriesText(item)}
    </span>
  </li>
);

/**
 * Concentric rings, one per series, with a legend that says each value in
 * words. Built on `ThresholdRing`, so each ring is a `role="meter"` named by
 * its label, with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and
 * `aria-valuetext`. A tone is a colour, so the legend always says the label
 * and the value in text beside it.
 *
 * The meters carry every name and value to assistive technology, so the
 * visible legend has `aria-hidden` and each series reads once. With
 * `legend="hidden"` there is no legend at all.
 *
 * A series without a `value` keeps its ring and its legend row, so the rings
 * and rows keep their place when the value arrives. Its ring stays empty and
 * reads "no data yet". A `threshold` draws as a notch, and the value text
 * says it too, as in `92%, limit 80%`.
 *
 * @example
 * ```tsx
 * <DataRing label="Usage" centerLabel="62%">
 *   <DataRingSeries label="Credits" value={62} threshold={80} unit="%" />
 *   <DataRingSeries label="Storage" value={34} unit="%" />
 *   <DataRingSeries label="Requests" />
 * </DataRing>
 * ```
 *
 * @public
 */
export const DataRing = /* @__PURE__ */ named(
  "DataRing",
  ({
    centerLabel,
    children,
    className,
    label,
    legend,
    size = 160,
    stroke = 8,
    ...rest
  }: DataRingProps & { ref?: Ref<HTMLDivElement> }): ReactElement => {
    const found = Children.toArray(children);
    if (process.env.NODE_ENV !== "production") {
      diagnose(label, found, { size, stroke });
    }
    const rows: readonly Row[] = keyByOccurrence(
      found
        .filter(isSeries)
        .slice(0, MAX_SERIES)
        .map((child) => child.props),
      (item) => item.label,
    );
    return (
      <div
        aria-label={label}
        className={cx("inline-flex flex-wrap items-center gap-4", className)}
        role="group"
        {...rest}
      >
        <div
          className="grid shrink-0 place-items-center"
          style={{ height: size, width: size }}
        >
          {rows.map((row, index) => ring(row, index, { size, stroke }))}
          {centerLabel ? (
            <div className="col-start-1 row-start-1 text-sm font-semibold tabular-nums">
              {centerLabel}
            </div>
          ) : null}
        </div>
        {legend === "hidden" ? null : (
          <ul aria-hidden className="min-w-40 space-y-1.5 text-sm">
            {rows.map(legendRow)}
          </ul>
        )}
      </div>
    );
  },
);
