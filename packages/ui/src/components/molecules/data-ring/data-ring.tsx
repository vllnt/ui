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
import {
  keyByOccurrence,
  type OccurrenceKeyed,
} from "../../../lib/occurrence-keys";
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
  /** Optional threshold marker `0..max`, drawn as a small notch. */
  readonly threshold?: number;
  /** Tone of the arc. Defaults to `"neutral"`. Say what it means in `valueText`. */
  readonly tone?: ThresholdRingTone;
  /** Unit after the default value text, as in `62 of 100 %`. */
  readonly unit?: string;
  /** Current value `0..max`. Leave it out until it arrives: the ring stays empty and reads "no data yet". */
  readonly value?: number;
  /** Replaces the default value text (`62 of 100 %`, or "no data yet" without a value). */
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
  /** `DataRingSeries` parts, outermost ring first. A fifth series and later ones draw nothing. */
  readonly children: ReactNode;
  /** Names the whole chart for assistive technology. */
  readonly label: string;
  /** `"hidden"` hides the legend visually and keeps it for assistive technology. Defaults to `"visible"`. */
  readonly legend?: "hidden" | "visible";
  /** Outer diameter in pixels. Defaults to `160`. */
  readonly size?: number;
  /** Stroke width of each ring in pixels. Defaults to `8`. */
  readonly stroke?: number;
} & Omit<ComponentPropsWithoutRef<"div">, "children">;

const MAX_SERIES = 4;
const RING_GAP = 4;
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

const isSeries = (
  child: ReactNode,
): child is ReactElement<DataRingSeriesProps> =>
  isValidElement(child) && child.type === DataRingSeries;

const hasValue = (value: number | undefined): value is number =>
  value !== undefined && Number.isFinite(value);

const seriesText = ({
  max = 100,
  unit,
  value,
  valueText,
}: DataRingSeriesProps): string =>
  valueText ??
  (hasValue(value) ? `${value} of ${max}${unit ? ` ${unit}` : ""}` : NO_DATA);

type Geometry = { readonly size: number; readonly stroke: number };

const ring = (
  { item, key }: OccurrenceKeyed<DataRingSeriesProps>,
  index: number,
  { size, stroke }: Geometry,
): ReactElement => (
  <ThresholdRing
    aria-label={item.label}
    aria-valuetext={seriesText(item)}
    className={cx(
      "col-start-1 row-start-1",
      !hasValue(item.value) && "[&_[data-threshold-ring-arc]]:hidden",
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

const legendRow = ({
  item,
  key,
}: OccurrenceKeyed<DataRingSeriesProps>): ReactElement => (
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
 * A series without a `value` keeps its ring and its legend row, so nothing
 * shifts when the value arrives. Its ring is empty and reads "no data yet".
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
    const rows = keyByOccurrence(
      Children.toArray(children)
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
        <ul
          className={cx(
            "space-y-1.5 text-sm",
            legend === "hidden" ? "sr-only" : "min-w-40",
          )}
        >
          {rows.map(legendRow)}
        </ul>
      </div>
    );
  },
);
