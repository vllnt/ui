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
    /** The root is a `div`; a ref typed for the `span` Radix rendered still fits. */
    ref?: React.Ref<HTMLElement>;
    /**
     * Accessible name of each thumb, by index. A label replaces the whole name
     * of its thumb, `aria-label` and `aria-labelledby` included. Without labels,
     * the thumbs of a two-thumb range add a lower and an upper suffix to the
     * slider's name, so a screen reader can tell them apart.
     */
    thumbLabels?: string[];
    value?: number[];
  };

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
  count: number;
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
  count,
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
      )}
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

type BodyProps = Omit<ThumbProps, "index" | "label" | "now"> &
  Parameters<typeof ThumbInputs>[0] & { thumbLabels?: string[] };

/** The track, the thumbs and, for a range, the form inputs. */
function SliderBody({
  count,
  disabled,
  form,
  name,
  thumbLabels,
  value,
  ...thumb
}: BodyProps) {
  return (
    <>
      <SliderControl className="relative flex w-full items-center">
        <SliderTrack className="relative h-2 w-full grow overflow-hidden rounded-full bg-secondary forced-colors:border forced-colors:border-[color:ButtonText]">
          <SliderIndicator className="absolute h-full bg-primary forced-colors:bg-[color:Highlight]" />
        </SliderTrack>
        {Array.from({ length: count }, (_, index) => (
          <Thumb
            {...thumb}
            count={count}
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
    thumbLabels,
    value,
    ...props
  }: SliderProps) => {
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
              baseId={baseId}
              count={values.length}
              disabled={state.disabled}
              form={form}
              max={max}
              min={min}
              name={name}
              thumbLabels={thumbLabels}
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
