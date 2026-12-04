"use client";

import { useId, useLayoutEffect, useRef } from "react";

import {
  Slider as SliderPrimitive,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/react/slider";
import type * as React from "react";

import { asChildRoot } from "../../../lib/as-child-root";
import { HIT_AREA_24 } from "../../../lib/hit-area";
import type { OmittedElementProps } from "../../../lib/html-props";
import { named } from "../../../lib/named";
import { useLazyElementRef } from "../../../lib/ui-sdk";
import { cn } from "../../../lib/utils";

type PrimitiveProps = React.ComponentProps<typeof SliderPrimitive>;

/**
 * Extra props for a thumb, plus `data-*`. No `aria-valuetext`: the root's
 * `format` sets the spoken value. No `children` or `ref`: the slider owns them.
 */
type SliderThumbProps = Omit<
  React.ComponentProps<typeof SliderThumb>,
  "aria-valuetext" | "children" | "className" | "index" | "ref" | "render"
> &
  Partial<Record<`data-${string}`, string>>;

type SliderProps = Omit<
  PrimitiveProps,
  | "children"
  | "controller"
  | "defaultValue"
  | "onValueChange"
  | "onValueCommit"
  | "ref"
  | "value"
> &
  Omit<OmittedElementProps<"div">, "defaultValue"> & {
    /** Renders the single child element as the slider, with the slider's props merged in. */
    asChild?: boolean;
    /** Read with `asChild`: the element that becomes the slider. Its own children stay inside it, after the track and thumbs. */
    children?: React.ReactNode;
    /** Classes merged into the control, the box around the track that takes presses. */
    controlClassName?: string;
    defaultValue?: number[];
    /** Runs the way `dir="rtl"` does: the slider reads from the end side. Works on a horizontal slider. */
    inverted?: boolean;
    onValueChange?: (value: number[]) => void;
    onValueCommit?: (value: number[]) => void;
    /**
     * Accepted as in Radix and always on: a thumb stops at its neighbour
     * instead of passing it, which ui-sdk does for every range.
     */
    preserveThumbOrder?: boolean;
    /** Classes merged into the filled part of the track. */
    rangeClassName?: string;
    /** The root is a `div`; a ref typed for the `span` Radix rendered still fits. */
    ref?: React.Ref<HTMLElement>;
    /** Classes merged into every thumb. */
    thumbClassName?: string;
    /**
     * Accessible name of each thumb, by index. A label replaces the whole name
     * of its thumb, `aria-label` and `aria-labelledby` included. Without labels,
     * the thumbs of a two-thumb range add a lower and an upper suffix to the
     * slider's name, so a screen reader can tell them apart.
     */
    thumbLabels?: string[];
    /**
     * Extra props for every thumb, such as `data-*` or `aria-describedby`, or
     * a function of the thumb's index for a range slider. Each one replaces
     * the same attribute the slider sets on that thumb. An `aria-label` here
     * does not win over the root's `aria-labelledby`, and an object gives
     * every thumb of a range the same name, so name thumbs with `thumbLabels`
     * or the function form. The spoken value comes from `format` on the root.
     */
    thumbProps?: ((index: number) => SliderThumbProps) | SliderThumbProps;
    /** Classes merged into the track. */
    trackClassName?: string;
    value?: number[];
  };

/** The props that style or extend a part of the slider rather than its root. */
type PartProps = Pick<
  SliderProps,
  | "controlClassName"
  | "rangeClassName"
  | "thumbClassName"
  | "thumbLabels"
  | "thumbProps"
  | "trackClassName"
>;

/** Splits the part props off the root's, so they do not reach the root element. */
function splitParts<Props extends PartProps>({
  controlClassName,
  rangeClassName,
  thumbClassName,
  thumbLabels,
  thumbProps,
  trackClassName,
  ...rest
}: Props) {
  return {
    parts: {
      controlClassName,
      rangeClassName,
      thumbClassName,
      thumbLabels,
      thumbProps,
      trackClassName,
    },
    rest,
  };
}

const thumbPropsAt = (
  thumbProps: SliderProps["thumbProps"],
  index: number,
): SliderThumbProps | undefined =>
  typeof thumbProps === "function" ? thumbProps(index) : thumbProps;

/** ui-sdk reports a lone value as a number; the Radix API is always a list. */
const toList = (value: number | number[]) =>
  Array.isArray(value) ? value : [value];

type ChangeDetails = Parameters<
  NonNullable<PrimitiveProps["onValueChange"]>
>[1];
type CommitDetails = Parameters<
  NonNullable<PrimitiveProps["onValueCommit"]>
>[1];

/**
 * Hands the Radix-style handlers the value as a list, and commits a key step
 * the moment it changes the value, as Radix did. ui-sdk waits for the key to
 * come up, so this drops its commit of a key step to report each step once.
 */
function listHandlers({
  onValueChange,
  onValueCommit,
}: Pick<SliderProps, "onValueChange" | "onValueCommit">) {
  return {
    onValueChange(next: number | number[], details: ChangeDetails) {
      onValueChange?.(toList(next));
      if (details.reason === "step-key") {
        onValueCommit?.(toList(next));
      }
    },
    onValueCommit(next: number | number[], details: CommitDetails) {
      if (details.reason !== "step-key") {
        onValueCommit?.(toList(next));
      }
    },
  };
}

/** Tells the two thumbs of a range apart. */
const RANGE_SUFFIXES = ["Minimum", "Maximum"];

/**
 * Names a thumb. Its own label wins; a two-thumb range adds its suffix to the
 * slider's name, through a hidden span when that name comes from
 * `aria-labelledby`.
 */
function getThumbName({
  ariaLabel,
  ariaLabelledBy,
  label,
  suffix,
  suffixId,
}: {
  ariaLabel?: string;
  ariaLabelledBy?: string;
  label?: string;
  suffix?: string;
  suffixId: string;
}) {
  if (label !== undefined) {
    return { "aria-label": label };
  }
  if (suffix === undefined) {
    return { "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy };
  }
  if (ariaLabelledBy !== undefined) {
    return { "aria-labelledby": `${ariaLabelledBy} ${suffixId}` };
  }
  return { "aria-label": ariaLabel ? `${ariaLabel} ${suffix}` : suffix };
}

type ThumbProps = {
  ariaDescribedBy?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  baseId: string;
  className?: string;
  count: number;
  extra?: SliderThumbProps;
  index: number;
  label?: string;
  max: number;
  min: number;
  now?: number;
};

/**
 * Writes `aria-valuenow`, and the slider's own `aria-valuemin` and
 * `aria-valuemax`, on the thumb's range input, as Radix's thumb carried them.
 * ui-sdk leaves them off, since a native range says its value and its bounds,
 * which stop at the neighbouring thumb. React does not manage these attributes,
 * so it leaves them alone.
 */
function useAriaValues(
  thumb: React.RefObject<HTMLElement | null>,
  { max, min, now }: Pick<ThumbProps, "max" | "min" | "now">,
) {
  useLayoutEffect(() => {
    const input = thumb.current?.querySelector("input[type='range']");
    if (now !== undefined) {
      input?.setAttribute("aria-valuenow", String(now));
    }
    input?.setAttribute("aria-valuemin", String(min));
    input?.setAttribute("aria-valuemax", String(max));
  }, [max, min, now, thumb]);
}

function Thumb({
  ariaDescribedBy,
  ariaLabel,
  ariaLabelledBy,
  baseId,
  className,
  count,
  extra,
  index,
  label,
  max,
  min,
  now,
}: ThumbProps) {
  const suffix = count === 2 ? RANGE_SUFFIXES[index] : undefined;
  const suffixId = `${baseId}-thumb-${index}`;
  const thumb = useRef<HTMLDivElement>(null);
  useAriaValues(thumb, { max, min, now });

  return (
    <SliderThumb
      aria-describedby={ariaDescribedBy}
      {...getThumbName({ ariaLabel, ariaLabelledBy, label, suffix, suffixId })}
      className={cn(
        HIT_AREA_24,
        "block size-5 rounded-full border-2 border-primary bg-background ring-offset-background transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 data-[orientation=horizontal]:[transform:translateX(calc(50%_-_var(--slider-thumb-position)))] data-[orientation=vertical]:[transform:translateY(calc(var(--slider-thumb-position)_-_50%))] forced-colors:border-[color:ButtonText] forced-colors:bg-[color:ButtonFace]",
        className,
      )}
      {...extra}
      index={index}
      ref={thumb}
    >
      {label === undefined &&
      ariaLabelledBy !== undefined &&
      suffix !== undefined ? (
        <span className="sr-only" id={suffixId}>
          {suffix}
        </span>
      ) : null}
    </SliderThumb>
  );
}

/**
 * The form inputs of a range: one per thumb, named `name[]`, as Radix posted
 * them. ui-sdk's own input would post the values as one text, `"20/80"`.
 */
function ThumbInputs({
  disabled,
  form,
  name,
  value,
}: {
  disabled: boolean;
  form?: string;
  name?: string;
  value: number | number[];
}) {
  return name === undefined
    ? null
    : toList(value).map((thumbValue, index) => (
        <input
          disabled={disabled}
          form={form}
          key={index}
          name={`${name}[]`}
          type="hidden"
          value={thumbValue}
        />
      ));
}

type BodyProps = Omit<
  ThumbProps,
  "className" | "extra" | "index" | "label" | "now"
> &
  Parameters<typeof ThumbInputs>[0] &
  PartProps;

/** The track, the thumbs and, for a range, the form inputs. */
function SliderBody({
  controlClassName,
  count,
  disabled,
  form,
  name,
  rangeClassName,
  thumbClassName,
  thumbLabels,
  thumbProps,
  trackClassName,
  value,
  ...thumb
}: BodyProps) {
  return (
    <>
      <SliderControl
        className={cn("relative flex w-full items-center", controlClassName)}
      >
        <SliderTrack
          className={cn(
            "relative h-2 w-full grow overflow-hidden rounded-full bg-secondary forced-colors:border forced-colors:border-[color:ButtonText]",
            trackClassName,
          )}
        >
          <SliderIndicator
            className={cn(
              "absolute h-full bg-primary forced-colors:bg-[color:Highlight]",
              rangeClassName,
            )}
          />
        </SliderTrack>
        {Array.from({ length: count }, (_, index) => (
          <Thumb
            {...thumb}
            className={thumbClassName}
            count={count}
            extra={thumbPropsAt(thumbProps, index)}
            index={index}
            key={index}
            label={thumbLabels?.[index]}
            now={toList(value)[index]}
          />
        ))}
      </SliderControl>
      {count > 1 ? (
        <ThumbInputs
          disabled={disabled}
          form={form}
          name={name}
          value={value}
        />
      ) : null}
    </>
  );
}

/**
 * Range input with one thumb per value. `aria-label`, `aria-labelledby` and
 * `aria-describedby` name each focusable thumb (`role="slider"`), not the
 * non-interactive root. In a form, a range posts one input per thumb, named
 * `name[]`; a single thumb posts `name`.
 */
const Slider = /* @__PURE__ */ named(
  "Slider",
  ({
    "aria-describedby": ariaDescribedBy,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    asChild,
    children,
    className,
    defaultValue,
    dir,
    form,
    inverted,
    max = 100,
    min = 0,
    name,
    onValueChange,
    onValueCommit,
    preserveThumbOrder: _preserveThumbOrder,
    ref,
    render,
    value,
    ...rootProps
  }: SliderProps) => {
    const { parts, rest: props } = splitParts(rootProps);
    const baseId = useId();
    const root = asChildRoot(asChild, children);
    const [, setElement] = useLazyElementRef<HTMLElement>(ref);
    const values = value ?? defaultValue ?? [min];
    const isRange = values.length > 1;
    const direction = inverted ? (dir === "rtl" ? "ltr" : "rtl") : dir;

    return (
      <SliderPrimitive
        className={cn(
          "relative flex w-full touch-none select-none items-center",
          className,
        )}
        defaultValue={value === undefined ? values : undefined}
        dir={direction}
        form={form}
        max={max}
        min={min}
        name={isRange ? undefined : name}
        {...listHandlers({ onValueChange, onValueCommit })}
        ref={setElement}
        render={root.render ?? render}
        value={value}
        {...props}
      >
        {(state) => (
          <>
            <SliderBody
              ariaDescribedBy={ariaDescribedBy}
              ariaLabel={ariaLabel}
              ariaLabelledBy={ariaLabelledBy}
              {...parts}
              baseId={baseId}
              count={values.length}
              disabled={state.disabled}
              form={form}
              max={max}
              min={min}
              name={name}
              value={state.value}
            />
            {asChild ? root.content : null}
          </>
        )}
      </SliderPrimitive>
    );
  },
);

export { Slider };
