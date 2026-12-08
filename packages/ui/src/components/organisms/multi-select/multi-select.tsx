"use client";

import * as React from "react";

import { createTypeahead, isTypeaheadKey } from "@ui-sdk/core";
import { Check, ChevronDown } from "lucide-react";

import { FOCUS_RING_INSET } from "../../../lib/focus-ring";
import { named } from "../../../lib/named";
import { useControllableState } from "../../../lib/use-controllable-state";
import { cn } from "../../../lib/utils";
import { Badge } from "../../atoms/badge/badge";
import { Button } from "../../atoms/button/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../atoms/popover/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../../molecules/command/command";

export type MultiSelectOption = {
  disabled?: boolean;
  label: string;
  value: string;
};

export type MultiSelectProps = Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "defaultValue" | "onChange" | "value"
> & {
  /** Whether the list is open at first. Ignored once `open` has a value. */
  defaultOpen?: boolean;
  defaultValue?: string[];
  emptyText?: string;
  onOpenChange?: (open: boolean) => void;
  onValueChange?: (value: string[]) => void;
  /** Controls whether the list is open. */
  open?: boolean;
  options: MultiSelectOption[];
  placeholder?: string;
  /**
   * Accessible name of the popover dialog. Defaults to `aria-label`, then
   * `placeholder`.
   */
  popoverLabel?: string;
  searchable?: boolean;
  /** Accessible name of the search field. Defaults to `"Search options"`. */
  searchAriaLabel?: string;
  searchPlaceholder?: string;
  value?: string[];
};

type TriggerContentProps = {
  placeholder: string;
  selectedOptions: MultiSelectOption[];
};

type OptionListProps = {
  disabled: boolean;
  emptyText: string;
  label: string;
  onSelect: (value: string) => void;
  options: MultiSelectOption[];
  searchable: boolean;
  searchAriaLabel: string;
  searchPlaceholder: string;
  selectedValues: string[];
};

type MultiSelectStateOptions = {
  defaultOpen: boolean;
  defaultValue: string[];
  onOpenChange?: (open: boolean) => void;
  onValueChange?: (value: string[]) => void;
  open?: boolean;
  value?: string[];
};

type MultiSelectTriggerProps = Omit<
  MultiSelectProps,
  | "defaultOpen"
  | "defaultValue"
  | "emptyText"
  | "onOpenChange"
  | "onValueChange"
  | "open"
  | "options"
  | "popoverLabel"
  | "searchable"
  | "searchPlaceholder"
  | "value"
> & {
  contentId: string;
  open: boolean;
  selectedOptions: MultiSelectOption[];
};

type MultiSelectContentProps = {
  contentId: string;
  disabled: boolean;
  emptyText: string;
  label: string;
  onSelect: (value: string) => void;
  options: MultiSelectOption[];
  searchable: boolean;
  searchAriaLabel: string;
  searchPlaceholder: string;
  selectedValues: string[];
};

function getUniqueValues(values: string[]) {
  return values.filter((value, index) => values.indexOf(value) === index);
}

function shouldOpenFromKey(key: string) {
  return key === " " || key === "ArrowDown" || key === "Enter";
}

function TriggerContent({ placeholder, selectedOptions }: TriggerContentProps) {
  if (selectedOptions.length === 0) {
    return <span>{placeholder}</span>;
  }

  return (
    <>
      {selectedOptions.map((option) => (
        <Badge className="max-w-full" key={option.value} variant="secondary">
          <span className="truncate">{option.label}</span>
        </Badge>
      ))}
    </>
  );
}

/**
 * The ring of the open list when it takes focus itself, as it does without a
 * search field: the highlight shows the option, the ring shows the list has
 * focus. Inset, so the popover around the list does not clip it. The scroll
 * padding keeps the highlighted option off the ring at the list's edges.
 */
const LIST_FOCUS_RING =
  "scroll-py-1 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

/** Where each list key moves the highlight, from `current` among `count` options. */
const LIST_STEPS: Readonly<
  Partial<Record<string, (current: number, count: number) => number>>
> = {
  ArrowDown: (current, count) => Math.min(current + 1, count - 1),
  ArrowUp: (current) => Math.max(current - 1, 0),
  End: (_current, count) => count - 1,
  Home: () => 0,
};

/** The id `aria-activedescendant` names for the option at `index`. */
const optionId = (listId: string, index: number) => `${listId}-${index}`;

/**
 * The command item's value. A searchable list matches on the label, so the
 * label names the item there. Without search the option's value names it:
 * values stay unique when two labels match, so the highlight tells those
 * options apart.
 */
const itemValue = (option: MultiSelectOption, searchable: boolean) =>
  (searchable ? option.label : option.value).trim();

/**
 * Keyboard of the list when there is no search field, and the list takes
 * focus itself: the arrows, Home and End move the highlight, Enter and Space
 * toggle the highlighted option, and `aria-activedescendant` names it.
 * Typing moves the highlight to the next option whose label starts with the
 * typed text (keys within 500 ms build one prefix; the same letter again
 * steps through its matches). Space toggles, unless it continues a prefix
 * that still matches, like "dragon f". The search field gets these keys from
 * the command itself, so a searchable list gets nothing from here.
 */
function useListKeys(
  { disabled, label, onSelect, options, searchable }: OptionListProps,
  listId: string,
) {
  const [highlight, setHighlight] = React.useState<string>();
  const [typeahead] = React.useState(createTypeahead);
  if (searchable) {
    return {
      command: undefined,
      list: { className: FOCUS_RING_INSET },
    };
  }
  const enabled = options.filter((option) => !disabled && !option.disabled);
  const index = Math.max(
    enabled.findIndex((option) => itemValue(option, false) === highlight),
    0,
  );
  const active = enabled[index];
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = LIST_STEPS[event.key];
    const typed =
      step || !isTypeaheadKey(event.nativeEvent)
        ? -1
        : typeahead(
            event.key,
            enabled.map((option) => option.label),
            index,
          );
    const next = step ? enabled[step(index, enabled.length)] : enabled[typed];
    if (step || next) {
      event.preventDefault();
      if (next) {
        setHighlight(itemValue(next, false));
      }
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      typeahead.reset();
      if (active) {
        onSelect(active.value);
      }
    }
  };

  return {
    command: {
      onValueChange: setHighlight,
      value: active && itemValue(active, false),
    },
    list: {
      "aria-activedescendant":
        active && optionId(listId, options.indexOf(active)),
      className: LIST_FOCUS_RING,
      label,
      onKeyDown,
      tabIndex: 0,
    },
  };
}

function OptionList(props: OptionListProps) {
  const {
    disabled,
    emptyText,
    onSelect,
    options,
    searchable,
    searchAriaLabel,
    searchPlaceholder,
    selectedValues,
  } = props;
  const selectedSet = new Set(selectedValues);
  const listId = React.useId();
  const keys = useListKeys(props, listId);

  return (
    <Command {...keys.command}>
      {searchable ? (
        <CommandInput
          aria-label={searchAriaLabel}
          className={`px-1.5 ${FOCUS_RING_INSET}`}
          placeholder={searchPlaceholder}
        />
      ) : null}
      <CommandList aria-multiselectable="true" {...keys.list}>
        <CommandEmpty>{emptyText}</CommandEmpty>
        <CommandGroup>
          <div>
            {options.map((option, index) => {
              const isSelected = selectedSet.has(option.value);

              return (
                <CommandItem
                  aria-disabled={option.disabled || undefined}
                  aria-selected={isSelected}
                  className="gap-2"
                  disabled={disabled || option.disabled}
                  id={searchable ? undefined : optionId(listId, index)}
                  key={option.value}
                  onSelect={() => {
                    onSelect(option.value);
                  }}
                  role="option"
                  value={itemValue(option, searchable)}
                >
                  <span
                    className={cn(
                      "flex size-4 items-center justify-center rounded-sm border border-input bg-background text-primary transition-opacity",
                      isSelected ? "opacity-100" : "opacity-50",
                    )}
                  >
                    {isSelected ? <Check className="size-3.5" /> : null}
                  </span>
                  <span className="flex-1">{option.label}</span>
                </CommandItem>
              );
            })}
          </div>
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

/** Without a search field, the list takes focus when the popover opens. */
function focusList(event: Event) {
  const list =
    event.currentTarget instanceof HTMLElement
      ? event.currentTarget.querySelector("[cmdk-list]")
      : null;
  if (list instanceof HTMLElement) {
    event.preventDefault();
    list.focus();
  }
}

function MultiSelectContent({
  contentId,
  disabled,
  emptyText,
  label,
  onSelect,
  options,
  searchable,
  searchAriaLabel,
  searchPlaceholder,
  selectedValues,
}: MultiSelectContentProps) {
  return (
    <PopoverContent
      align="start"
      aria-label={label}
      className="w-[var(--radix-popover-trigger-width)] p-0"
      id={contentId}
      onOpenAutoFocus={searchable ? undefined : focusList}
    >
      <OptionList
        disabled={disabled}
        emptyText={emptyText}
        label={label}
        onSelect={onSelect}
        options={options}
        searchable={searchable}
        searchAriaLabel={searchAriaLabel}
        searchPlaceholder={searchPlaceholder}
        selectedValues={selectedValues}
      />
    </PopoverContent>
  );
}

function useMultiSelectState({
  defaultOpen,
  defaultValue,
  onOpenChange,
  onValueChange,
  open: openProperty,
  value,
}: MultiSelectStateOptions) {
  const [open, handleOpenChange] = useControllableState({
    defaultValue: defaultOpen,
    onChange: onOpenChange,
    value: openProperty,
  });
  const [values, setValues] = useControllableState({
    defaultValue,
    onChange: onValueChange,
    value,
  });
  const selectedValues = React.useMemo(() => getUniqueValues(values), [values]);

  const handleSelect = React.useCallback(
    (nextValue: string) => {
      const nextSelectedValues = selectedValues.includes(nextValue)
        ? selectedValues.filter((valueItem) => valueItem !== nextValue)
        : [...selectedValues, nextValue];

      setValues(getUniqueValues(nextSelectedValues));
    },
    [selectedValues, setValues],
  );

  return {
    handleOpenChange,
    handleSelect,
    open,
    selectedValues,
  };
}

const MultiSelectTrigger = /* @__PURE__ */ named(
  "MultiSelectTrigger",
  ({
    className,
    contentId,
    disabled = false,
    onKeyDown,
    open,
    placeholder = "Select options",
    ref,
    selectedOptions,
    ...props
  }: MultiSelectTriggerProps & { ref?: React.Ref<HTMLButtonElement> }) => (
    <Button
      aria-controls={contentId}
      aria-expanded={open}
      aria-haspopup="listbox"
      className={cn(
        "min-h-10 w-full justify-between px-3 py-2 text-sm font-normal",
        selectedOptions.length === 0 && "text-muted-foreground",
        className,
      )}
      disabled={disabled}
      onKeyDown={onKeyDown}
      ref={ref}
      role="combobox"
      type="button"
      variant="outline"
      {...props}
    >
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1 text-left">
        <TriggerContent
          placeholder={placeholder}
          selectedOptions={selectedOptions}
        />
      </span>
      <ChevronDown
        aria-hidden="true"
        className="ml-2 size-4 shrink-0 opacity-50"
      />
    </Button>
  ),
);

/**
 * Opens the list from the keys `shouldOpenFromKey` accepts, after the
 * caller's `onKeyDown`. A disabled trigger, or a handler that prevents the
 * default, keeps it closed.
 */
function useTriggerKeyDown(
  onOpenChange: (open: boolean) => void,
  onKeyDown?: React.KeyboardEventHandler<HTMLButtonElement>,
  disabled?: boolean,
) {
  return React.useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>) => {
      onKeyDown?.(event);

      if (event.defaultPrevented || disabled) {
        return;
      }

      if (shouldOpenFromKey(event.key)) {
        event.preventDefault();
        onOpenChange(true);
      }
    },
    [disabled, onKeyDown, onOpenChange],
  );
}

function resolvePopoverLabel(
  popoverLabel: string | undefined,
  props: Pick<MultiSelectProps, "aria-label" | "placeholder">,
): string {
  return (
    popoverLabel ?? props["aria-label"] ?? props.placeholder ?? "Select options"
  );
}

const MultiSelect = /* @__PURE__ */ named(
  "MultiSelect",
  ({
    defaultOpen = false,
    defaultValue = [],
    emptyText = "No options found.",
    onKeyDown,
    onOpenChange,
    onValueChange,
    open: openProperty,
    options,
    popoverLabel,
    ref,
    searchable = false,
    searchAriaLabel = "Search options",
    searchPlaceholder = "Search options...",
    value,
    ...props
  }: MultiSelectProps & { ref?: React.Ref<HTMLButtonElement> }) => {
    const contentId = React.useId();
    const { handleOpenChange, handleSelect, open, selectedValues } =
      useMultiSelectState({
        defaultOpen,
        defaultValue,
        onOpenChange,
        onValueChange,
        open: openProperty,
        value,
      });
    const selectedOptions = React.useMemo(() => {
      const selectedSet = new Set(selectedValues);

      return options.filter((option) => selectedSet.has(option.value));
    }, [options, selectedValues]);

    const handleTriggerKeyDown = useTriggerKeyDown(
      handleOpenChange,
      onKeyDown,
      props.disabled,
    );

    return (
      <Popover onOpenChange={handleOpenChange} open={open}>
        <PopoverTrigger asChild>
          <MultiSelectTrigger
            {...props}
            contentId={contentId}
            onKeyDown={handleTriggerKeyDown}
            open={open}
            ref={ref}
            selectedOptions={selectedOptions}
          />
        </PopoverTrigger>
        <MultiSelectContent
          contentId={contentId}
          disabled={props.disabled || false}
          emptyText={emptyText}
          label={resolvePopoverLabel(popoverLabel, props)}
          onSelect={handleSelect}
          options={options}
          searchable={searchable}
          searchAriaLabel={searchAriaLabel}
          searchPlaceholder={searchPlaceholder}
          selectedValues={selectedValues}
        />
      </Popover>
    );
  },
);

export { MultiSelect };
