"use client";

import * as React from "react";

import { CalendarDays } from "lucide-react";

import { FOCUS_RING } from "../../../lib/focus-ring";
import { named } from "../../../lib/named";
import { useControllableState } from "../../../lib/use-controllable-state";
import { cn } from "../../../lib/utils";

/** Native date input styled to match the design system. */
export type DateFieldProps = Omit<
  React.ComponentPropsWithoutRef<"input">,
  "defaultValue" | "onChange" | "type" | "value"
> & {
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  value?: string;
};

const DateField = /* @__PURE__ */ named(
  "DateField",
  ({
    className,
    defaultValue = "",
    onValueChange,
    ref,
    value,
    ...props
  }: DateFieldProps & { ref?: React.Ref<HTMLInputElement> }) => {
    const [currentValue, setValue] = useControllableState({
      defaultValue,
      onChange: onValueChange,
      value,
    });

    return (
      <div className="relative w-full">
        <CalendarDays className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          {...props}
          className={cn(
            "flex h-10 min-h-[var(--target-min)] w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-base placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 md:text-sm [&::-webkit-calendar-picker-indicator]:opacity-60",
            FOCUS_RING,
            className,
          )}
          onChange={(event) => {
            setValue(event.target.value);
          }}
          ref={ref}
          type="date"
          value={currentValue}
        />
      </div>
    );
  },
);

export { DateField };
