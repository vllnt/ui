"use client";

import * as React from "react";

import { Search, X } from "lucide-react";

import { named } from "../../../lib/named";
import { useControllableState } from "../../../lib/use-controllable-state";
import { cn } from "../../../lib/utils";

/** Search input with a leading icon and a clear button. */
export type SearchFieldProps = Omit<
  React.ComponentPropsWithoutRef<"input">,
  "defaultValue" | "onChange" | "type" | "value"
> & {
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  value?: string;
};

const SearchField = /* @__PURE__ */ named(
  "SearchField",
  ({
    className,
    defaultValue = "",
    onValueChange,
    placeholder = "Search...",
    ref,
    value,
    ...props
  }: SearchFieldProps & { ref?: React.Ref<HTMLInputElement> }) => {
    const [currentValue, setValue] = useControllableState({
      defaultValue,
      onChange: onValueChange,
      value,
    });

    return (
      <div className="relative w-full">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          {...props}
          className={cn(
            "flex h-10 min-h-[var(--target-min)] w-full rounded-md border border-input bg-background py-2 pl-9 pr-[max(2.25rem,calc(var(--target-min,1.5rem)_+_.375rem))] text-base ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm [&::-webkit-search-cancel-button]:appearance-none",
            className,
          )}
          onChange={(event) => {
            setValue(event.target.value);
          }}
          placeholder={placeholder}
          ref={ref}
          type="search"
          value={currentValue}
        />
        {currentValue ? (
          <button
            aria-label="Clear search"
            className="absolute right-1.5 top-1/2 inline-flex size-6 min-h-[var(--target-min)] min-w-[var(--target-min)] -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            onClick={() => {
              setValue("");
            }}
            type="button"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        ) : null}
      </div>
    );
  },
);

export { SearchField };
