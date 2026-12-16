"use client";

import * as React from "react";

import { Minus, Plus } from "lucide-react";

import { named } from "../../../lib/named";
import { useControllableState } from "../../../lib/use-controllable-state";
import { cn } from "../../../lib/utils";
import { Button } from "../../atoms/button/button";

export type NumberInputProps = Omit<
  React.ComponentPropsWithoutRef<"input">,
  "defaultValue" | "onChange" | "type" | "value"
> & {
  /** Accessible name of the decrement button. Defaults to `"Decrease"`. */
  decrementLabel?: string;
  defaultValue?: number;
  /** Accessible name of the increment button. Defaults to `"Increase"`. */
  incrementLabel?: string;
  onValueChange?: (value?: number) => void;
  step?: number;
  value?: number;
};

function getNumericBound(bound: number | string | undefined) {
  if (bound === undefined) {
    return;
  }

  const parsedBound = Number(bound);
  return Number.isNaN(parsedBound) ? undefined : parsedBound;
}

function clampNumber(
  nextValue: number,
  min: number | undefined,
  max: number | undefined,
) {
  let result = nextValue;

  if (min !== undefined) {
    result = Math.max(min, result);
  }
  if (max !== undefined) {
    result = Math.min(max, result);
  }

  return result;
}

function StepButton({
  direction,
  disabled,
  label,
  onClick,
}: {
  direction: "decrement" | "increment";
  disabled?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      aria-label={label}
      className={cn(
        "h-full px-3",
        direction === "decrement"
          ? "rounded-r-none border-r"
          : "rounded-l-none border-l",
      )}
      disabled={disabled}
      onClick={onClick}
      tabIndex={-1}
      type="button"
      variant="ghost"
    >
      {direction === "decrement" ? (
        <Minus className="size-4" />
      ) : (
        <Plus className="size-4" />
      )}
    </Button>
  );
}

function NumberInputField({
  disabled,
  onValueChange,
  placeholder,
  reference,
  resolvedValue,
  ...props
}: React.ComponentPropsWithoutRef<"input"> & {
  onValueChange: (value?: number) => void;
  reference?: React.Ref<HTMLInputElement>;
  resolvedValue?: number;
}) {
  return (
    <input
      {...props}
      className="h-full w-full border-0 bg-transparent px-3 text-center text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
      disabled={disabled}
      inputMode="decimal"
      onChange={(event) => {
        if (event.target.value === "") {
          onValueChange();
          return;
        }

        const parsedValue = Number(event.target.value);
        if (!Number.isNaN(parsedValue)) {
          onValueChange(parsedValue);
        }
      }}
      placeholder={placeholder}
      ref={reference}
      type="number"
      value={resolvedValue ?? ""}
    />
  );
}

const NumberInputComponent = /* @__PURE__ */ named(
  "NumberInput",
  function NumberInputComponent({
    className,
    decrementLabel = "Decrease",
    defaultValue,
    disabled,
    incrementLabel = "Increase",
    max,
    min,
    onValueChange,
    placeholder,
    ref: reference,
    step = 1,
    value,
    ...props
  }: NumberInputProps & { ref?: React.Ref<HTMLInputElement> }) {
    const [resolvedValue, commitValue] = useControllableState<
      number | undefined
    >({ defaultValue, onChange: onValueChange, value });
    const parsedMin = getNumericBound(min);
    const parsedMax = getNumericBound(max);

    const handleStepChange = (direction: number) => {
      const baseValue = resolvedValue ?? parsedMin ?? 0;
      commitValue(
        clampNumber(baseValue + direction * step, parsedMin, parsedMax),
      );
    };

    return (
      <div
        className={cn(
          "flex h-10 w-full items-center rounded-md border border-input bg-background ring-offset-background has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring has-[input:focus-visible]:ring-offset-2",
          disabled && "cursor-not-allowed opacity-50",
          className,
        )}
        data-hit-row=""
      >
        <StepButton
          direction="decrement"
          disabled={disabled}
          label={decrementLabel}
          onClick={() => {
            handleStepChange(-1);
          }}
        />
        <NumberInputField
          {...props}
          disabled={disabled}
          onValueChange={(nextValue) => {
            commitValue(
              nextValue === undefined
                ? undefined
                : clampNumber(nextValue, parsedMin, parsedMax),
            );
          }}
          placeholder={placeholder}
          reference={reference}
          resolvedValue={resolvedValue}
        />
        <StepButton
          direction="increment"
          disabled={disabled}
          label={incrementLabel}
          onClick={() => {
            handleStepChange(1);
          }}
        />
      </div>
    );
  },
);

const NumberInput = NumberInputComponent;

export { NumberInput };
