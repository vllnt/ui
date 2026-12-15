import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { named } from "../../../lib/named";
import { resolveLabels } from "../../../lib/resolve-labels";
import { cn } from "../../../lib/utils";

/**
 * Tone of the active arc — drives its stroke color.
 *
 * Prefer `"warning"`. The older `"warn"` still renders the same tone.
 *
 * @public
 */
export type ThresholdRingTone =
  | "danger"
  | "neutral"
  | "success"
  | "warn"
  | "warning";

const TONE_STROKE: Record<ThresholdRingTone, string> = {
  danger: "stroke-destructive",
  neutral: "stroke-foreground",
  success: "stroke-success",
  warn: "stroke-warning",
  warning: "stroke-warning",
};

/**
 * Localizable strings.
 *
 * @public
 */
export type ThresholdRingLabels = {
  /** Aria-label override. Defaults to `"Threshold ring"`. */
  region?: string;
};

const DEFAULT_LABELS = {
  region: "Threshold ring",
} as const satisfies Required<ThresholdRingLabels>;

/**
 * Props for {@link ThresholdRing}.
 *
 * @public
 */
export type ThresholdRingProps = {
  /** Optional center label (formatted by host — e.g. `"82%"`). */
  centerLabel?: ReactNode;
  /** Localizable strings. */
  labels?: ThresholdRingLabels;
  /** Upper bound of the ring's value range. Defaults to `1`. */
  max?: number;
  /** Outer diameter in pixels. Defaults to `64`. */
  size?: number;
  /** Stroke width in pixels. Defaults to `6`. */
  stroke?: number;
  /** Optional threshold marker `0..max` rendered as a small notch. */
  threshold?: number;
  /** Tone of the active arc. Defaults to `"neutral"`. */
  tone?: ThresholdRingTone;
  /** Current value `0..max`. */
  value: number;
} & Omit<ComponentPropsWithoutRef<"svg">, "stroke">;

const clamp = (v: number, min: number, max: number): number => {
  if (v < min) {
    return min;
  }
  if (v > max) {
    return max;
  }
  return v;
};

const polar = (input: {
  angle: number;
  cx: number;
  cy: number;
  r: number;
}): { x: number; y: number } => {
  const rad = (input.angle - 90) * (Math.PI / 180);
  return {
    x: input.cx + input.r * Math.cos(rad),
    y: input.cy + input.r * Math.sin(rad),
  };
};

type Geometry = {
  circumference: number;
  cx: number;
  cy: number;
  max: number;
  now: number;
  r: number;
  ratio: number;
  size: number;
  stroke: number;
  tickAngle: null | number;
};

const computeGeometry = ({
  max,
  size,
  stroke,
  threshold,
  value,
}: {
  max: number;
  size: number;
  stroke: number;
  threshold?: number;
  value: number;
}): Geometry => {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 1;
  const now = Number.isFinite(value) ? clamp(value, 0, safeMax) : 0;
  const ratio = now / safeMax;
  const cx = size / 2;
  const cy = size / 2;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const tickAngle =
    threshold === undefined || !Number.isFinite(threshold)
      ? null
      : clamp(threshold / safeMax, 0, 1) * 360;
  return {
    circumference,
    cx,
    cy,
    max: safeMax,
    now,
    r,
    ratio,
    size,
    stroke,
    tickAngle,
  };
};

const ARC =
  "transition-all duration-300 forced-colors:stroke-[color:Highlight]";
const TRACK = "stroke-border forced-colors:stroke-[color:GrayText]";
const NOTCH_GAP = "stroke-background forced-colors:stroke-[color:Canvas]";
const NOTCH_MARK = "stroke-foreground forced-colors:stroke-[color:CanvasText]";

/** The meter's range and text for assistive technology; `aria-valuenow` stays on the element. */
const meterRange = (geom: Geometry) => ({
  "aria-valuemax": geom.max,
  "aria-valuemin": 0,
  "aria-valuetext": `${Math.round(geom.ratio * 100)}%`,
});

const Tick = (props: { geom: Geometry }): null | React.ReactElement => {
  const { geom } = props;
  if (geom.tickAngle === null) {
    return null;
  }
  const inner = polar({
    angle: geom.tickAngle,
    cx: geom.cx,
    cy: geom.cy,
    r: geom.r - geom.stroke / 2,
  });
  const outer = polar({
    angle: geom.tickAngle,
    cx: geom.cx,
    cy: geom.cy,
    r: geom.r + geom.stroke / 2,
  });
  const line = { x1: inner.x, x2: outer.x, y1: inner.y, y2: outer.y };
  return (
    <>
      <line
        className={NOTCH_GAP}
        data-threshold-ring-tick-gap
        strokeWidth={6}
        {...line}
      />
      <line
        className={NOTCH_MARK}
        data-threshold-ring-tick
        strokeLinecap="round"
        strokeWidth={2}
        {...line}
      />
    </>
  );
};

/**
 * Compact ring gauge expressing how close a value is to a threshold.
 * Pure presentation; the host supplies the value, threshold, and tone.
 * Use to overlay budget / quota / SLA indicators on canvas objects
 * without consuming card real-estate.
 *
 * The root is a `role="meter"`: assistive technology hears the clamped value,
 * the `0..max` range and a percentage (`"68%"`). Name it with `labels.region`
 * (default `"Threshold ring"`), and word the value with `aria-valuetext`
 * when a percentage is not what the host means (`"68 of 100 credits"`).
 *
 * Distinct from `MetricGauge`: this primitive is small, headless, and
 * meant to attach to a runtime object — not a dashboard tile.
 *
 * @example
 * ```tsx
 * <ThresholdRing value={0.82} threshold={0.7} tone="warning" centerLabel="82%" />
 * ```
 *
 * @public
 */
export const ThresholdRing = /* @__PURE__ */ named(
  "ThresholdRing",
  ({
    ref,
    ...props
  }: ThresholdRingProps & { ref?: React.Ref<SVGSVGElement> }) => {
    const {
      centerLabel,
      className,
      labels,
      max = 1,
      size = 64,
      stroke = 6,
      threshold,
      tone = "neutral",
      value,
      ...rest
    } = props;
    const resolvedLabels = resolveLabels(DEFAULT_LABELS, labels);
    const geom = computeGeometry({ max, size, stroke, threshold, value });
    const dash = `${geom.ratio * geom.circumference} ${geom.circumference}`;
    return (
      <svg
        aria-label={resolvedLabels.region}
        aria-valuenow={geom.now}
        className={cn("inline-block", className)}
        data-threshold-ring
        data-threshold-tone={tone}
        height={geom.size}
        ref={ref}
        role="meter"
        viewBox={`0 0 ${geom.size} ${geom.size}`}
        width={geom.size}
        {...meterRange(geom)}
        {...rest}
      >
        <circle
          className={TRACK}
          cx={geom.cx}
          cy={geom.cy}
          fill="none"
          r={geom.r}
          strokeWidth={geom.stroke}
        />
        <circle
          className={cn(ARC, TONE_STROKE[tone])}
          cx={geom.cx}
          cy={geom.cy}
          data-threshold-ring-arc
          fill="none"
          r={geom.r}
          strokeDasharray={dash}
          strokeLinecap="round"
          strokeWidth={geom.stroke}
          transform={`rotate(-90 ${geom.cx} ${geom.cy})`}
        />
        <Tick geom={geom} />
        {centerLabel ? (
          <text
            className="fill-foreground text-[10px] font-semibold"
            data-threshold-ring-label
            dominantBaseline="central"
            textAnchor="middle"
            x={geom.cx}
            y={geom.cy}
          >
            {centerLabel}
          </text>
        ) : null}
      </svg>
    );
  },
);
