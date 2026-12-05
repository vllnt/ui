"use client";

import * as React from "react";

import { X } from "lucide-react";

import { HIT_AREA, HIT_AREA_DENSE } from "../../../lib/hit-area";
import { named } from "../../../lib/named";
import { useControllableState } from "../../../lib/use-controllable-state";
import { cn } from "../../../lib/utils";

/** Selection behaviour for a TagGroup. */
export type TagSelectionMode = "multiple" | "none" | "single";

/** Localizable strings for a TagGroup. */
export type TagGroupLabels = {
  /** Accessible name of a tag's remove button. Defaults to `` (tag) => `Remove ${tag}` ``. */
  remove?: (tag: string) => string;
};

function defaultRemoveLabel(tag: string): string {
  return `Remove ${tag}`;
}

type TagGroupContextValue = {
  disabled: boolean;
  removeLabel: (tag: string) => string;
  select: (value: string) => void;
  selectedValues: string[];
  selectionMode: TagSelectionMode;
};

const TagGroupContext =
  /* @__PURE__ */ React.createContext<null | TagGroupContextValue>(null);

function useTagGroupContext(): TagGroupContextValue {
  const context = React.use(TagGroupContext);
  if (!context) {
    throw new Error("TagGroupItem must be used within a TagGroup");
  }
  return context;
}

type TagSelectionOptions = {
  defaultValue: string[];
  onValueChange?: (value: string[]) => void;
  selectionMode: TagSelectionMode;
  value?: string[];
};

function nextSelection(
  current: string[],
  item: string,
  selectionMode: TagSelectionMode,
): string[] {
  if (selectionMode === "single") {
    return current.includes(item) ? [] : [item];
  }

  return current.includes(item)
    ? current.filter((entry) => entry !== item)
    : [...current, item];
}

function useTagSelection({
  defaultValue,
  onValueChange,
  selectionMode,
  value,
}: TagSelectionOptions) {
  const [selectedValues, setSelectedValues] = useControllableState({
    defaultValue,
    onChange: onValueChange,
    value,
  });

  const select = (item: string) => {
    if (selectionMode === "none") {
      return;
    }

    setSelectedValues(nextSelection(selectedValues, item, selectionMode));
  };

  return { select, selectedValues };
}

/** Labelled set of tags supporting selection and removal. */
export type TagGroupProps = {
  children: React.ReactNode;
  className?: string;
  defaultValue?: string[];
  disabled?: boolean;
  label?: string;
  /** Localizable strings. */
  labels?: TagGroupLabels;
  onValueChange?: (value: string[]) => void;
  selectionMode?: TagSelectionMode;
  value?: string[];
};

const TagGroup = /* @__PURE__ */ named(
  "TagGroup",
  ({
    children,
    className,
    defaultValue = [],
    disabled = false,
    label,
    labels,
    onValueChange,
    ref,
    selectionMode = "none",
    value,
  }: TagGroupProps & { ref?: React.Ref<HTMLDivElement> }) => {
    const { select, selectedValues } = useTagSelection({
      defaultValue,
      onValueChange,
      selectionMode,
      value,
    });
    const removeLabel = labels?.remove ?? defaultRemoveLabel;
    const context = React.useMemo<TagGroupContextValue>(
      () => ({ disabled, removeLabel, select, selectedValues, selectionMode }),
      [disabled, removeLabel, select, selectedValues, selectionMode],
    );

    return (
      <TagGroupContext.Provider value={context}>
        <div
          aria-label={label}
          className={cn(
            HIT_AREA_DENSE,
            "flex flex-wrap items-center gap-2",
            className,
          )}
          ref={ref}
          role="group"
        >
          {children}
        </div>
      </TagGroupContext.Provider>
    );
  },
);

/** Single chip within a TagGroup, optionally selectable and removable. */
export type TagGroupItemProps = {
  children: React.ReactNode;
  className?: string;
  onRemove?: () => void;
  value: string;
};

const TagGroupItem = /* @__PURE__ */ named(
  "TagGroupItem",
  ({
    children,
    className,
    onRemove,
    ref,
    value,
  }: TagGroupItemProps & { ref?: React.Ref<HTMLSpanElement> }) => {
    const { disabled, removeLabel, select, selectedValues, selectionMode } =
      useTagGroupContext();
    const selectable = selectionMode !== "none";
    const selected = selectedValues.includes(value);

    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors",
          selected
            ? "border-transparent bg-primary text-primary-foreground"
            : "border-border bg-muted text-foreground",
          disabled && "pointer-events-none opacity-50",
          className,
        )}
        data-selected={selected || undefined}
        ref={ref}
      >
        {selectable ? (
          <button
            aria-pressed={selected}
            className={cn(HIT_AREA, "outline-none focus-visible:underline")}
            disabled={disabled}
            onClick={() => {
              select(value);
            }}
            type="button"
          >
            {children}
          </button>
        ) : (
          <span>{children}</span>
        )}
        {onRemove ? (
          <button
            aria-label={removeLabel(value)}
            className={cn(
              HIT_AREA,
              "-m-1 inline-flex size-6 shrink-0 items-center justify-center rounded-sm opacity-70 outline-none transition-opacity hover:opacity-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            )}
            disabled={disabled}
            onClick={onRemove}
            type="button"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </span>
    );
  },
);

export { TagGroup, TagGroupItem };
