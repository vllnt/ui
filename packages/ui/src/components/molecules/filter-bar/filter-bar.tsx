"use client";

import { memo, useCallback, useTransition } from "react";

import { Check } from "lucide-react";
import type { TransitionStartFunction } from "react";

import { named } from "../../../lib/named";
import { keyByOccurrence } from "../../../lib/occurrence-keys";
import { cn } from "../../../lib/utils";
import { Badge } from "../../atoms/badge/badge";

// Same classes as the shared focus ring (FOCUS_RING, #901).
const CHIP_FOCUS_RING =
  "ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

// Selected chips show a check mark, so the state does not rely on colour.
const SELECTED_MARK = <Check aria-hidden="true" className="size-3" />;

export type FilterOption = {
  label: string;
  value: string;
};

export type FilterBarLabels = {
  activeFilters?: string;
  clearAll?: string;
  clearTags?: string;
  difficultyLabel?: string;
  searchLabel?: string;
  searchPlaceholder?: string;
  tagsLabel?: string;
};

export type FilterBarProps = {
  className?: string;
  /** Current active difficulty filter */
  currentDifficulty: string;
  /** Current active tags */
  currentTags: string[];
  /** Difficulty filter options */
  difficultyOptions: readonly FilterOption[];
  /** Labels for i18n */
  labels?: FilterBarLabels;
  /** Callback when filters change */
  onFiltersChange: (filters: {
    difficulty?: string;
    search?: string;
    tags?: string[];
  }) => void;
  /** Search query */
  searchQuery: string;
  /** Available tags */
  tags: string[];
};

// Search input sub-component
function SearchInput({
  disabled,
  label,
  onChange,
  placeholder,
  value,
}: {
  disabled: boolean;
  label: string;
  onChange: (value: string) => void;
  placeholder: string;
  value: string;
}): React.ReactNode {
  return (
    <div>
      <label className="sr-only" htmlFor="filter-search">
        {label}
      </label>
      <input
        className={cn(
          "w-full px-4 py-2 border border-input rounded-lg",
          "bg-background text-foreground placeholder:text-muted-foreground",
          "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
        )}
        defaultValue={value}
        disabled={disabled}
        id="filter-search"
        onChange={(event) => {
          onChange(event.target.value);
        }}
        placeholder={placeholder}
        type="text"
      />
    </div>
  );
}

// Difficulty filter sub-component
function DifficultyFilter({
  activeDifficulty,
  disabled,
  label,
  onChange,
  options,
}: {
  activeDifficulty: string;
  disabled: boolean;
  label: string;
  onChange: (value: string) => void;
  options: readonly FilterOption[];
}): React.ReactNode {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-sm font-medium">{label}</span>
      </div>
      <div aria-label={label} className="flex flex-wrap gap-2" role="group">
        {options.map((option) => {
          const isActive = option.value === activeDifficulty;
          return (
            <button
              aria-pressed={isActive}
              className={cn(
                "inline-flex items-center gap-1 px-3 py-1 text-sm rounded-lg border transition-colors",
                CHIP_FOCUS_RING,
                isActive
                  ? "bg-primary text-primary-foreground border-transparent"
                  : "bg-background text-foreground border-border hover:bg-secondary",
              )}
              disabled={disabled}
              key={option.value}
              onClick={() => {
                onChange(option.value);
              }}
              type="button"
            >
              {isActive ? SELECTED_MARK : null}
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Tag filter sub-component
function TagFilter({
  clearLabel,
  currentTags,
  label,
  onClearTags,
  onTagToggle,
  tags,
}: {
  clearLabel: string;
  currentTags: string[];
  label: string;
  onClearTags: () => void;
  onTagToggle: (tag: string) => void;
  tags: string[];
}): React.ReactNode {
  if (tags.length === 0) return null;

  const activeTags = new Set(currentTags);

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-sm font-medium">{label}</span>
        {currentTags.length > 0 ? (
          <button
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            onClick={onClearTags}
            type="button"
          >
            {clearLabel}
          </button>
        ) : null}
      </div>
      <div aria-label={label} className="flex flex-wrap gap-2" role="group">
        {keyByOccurrence(tags, (tag) => tag).map(({ item: tag, key }) => {
          const isActive = activeTags.has(tag);
          return (
            <button
              aria-pressed={isActive}
              className={cn("inline-flex rounded-full", CHIP_FOCUS_RING)}
              key={key}
              onClick={() => {
                onTagToggle(tag);
              }}
              type="button"
            >
              <Badge
                className={cn(
                  "gap-1 cursor-pointer transition-all",
                  isActive
                    ? "bg-primary text-primary-foreground border-transparent"
                    : "hover:bg-secondary",
                )}
                variant={isActive ? "default" : "outline"}
              >
                {isActive ? SELECTED_MARK : null}
                {tag}
              </Badge>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Active filters summary sub-component
function ActiveFiltersSummary({
  clearAllLabel,
  currentDifficulty,
  currentTags,
  difficultyOptions,
  label,
  onClearAll,
  searchLabel,
  searchQuery,
}: {
  clearAllLabel: string;
  currentDifficulty: string;
  currentTags: string[];
  difficultyOptions: readonly FilterOption[];
  label: string;
  onClearAll: () => void;
  searchLabel: string;
  searchQuery: string;
}): React.ReactNode {
  if (!currentDifficulty && currentTags.length === 0 && !searchQuery)
    return null;

  const difficultyLabel = difficultyOptions.find(
    (o) => o.value === currentDifficulty,
  )?.label;

  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground">
      <span>{label}</span>
      {difficultyLabel ? (
        <Badge className="capitalize" variant="secondary">
          {difficultyLabel}
        </Badge>
      ) : null}
      {keyByOccurrence(currentTags, (tag) => tag).map(({ item: tag, key }) => (
        <Badge key={key} variant="secondary">
          {tag}
        </Badge>
      ))}
      {searchQuery ? (
        <Badge variant="secondary">
          {searchLabel} &quot;{searchQuery}&quot;
        </Badge>
      ) : null}
      <button
        className="text-xs hover:underline"
        onClick={onClearAll}
        type="button"
      >
        {clearAllLabel}
      </button>
    </div>
  );
}

const DEFAULT_LABELS: Required<FilterBarLabels> = {
  activeFilters: "Active filters:",
  clearAll: "Clear all",
  clearTags: "Clear",
  difficultyLabel: "Difficulty:",
  searchLabel: "Search",
  searchPlaceholder: "Search...",
  tagsLabel: "Tags:",
};

const EMPTY_FILTER_BAR_LABELS: FilterBarLabels = {};

function resolveLabels(labels: FilterBarLabels): Required<FilterBarLabels> {
  return {
    activeFilters: labels.activeFilters ?? DEFAULT_LABELS.activeFilters,
    clearAll: labels.clearAll ?? DEFAULT_LABELS.clearAll,
    clearTags: labels.clearTags ?? DEFAULT_LABELS.clearTags,
    difficultyLabel: labels.difficultyLabel ?? DEFAULT_LABELS.difficultyLabel,
    searchLabel: labels.searchLabel ?? DEFAULT_LABELS.searchLabel,
    searchPlaceholder:
      labels.searchPlaceholder ?? DEFAULT_LABELS.searchPlaceholder,
    tagsLabel: labels.tagsLabel ?? DEFAULT_LABELS.tagsLabel,
  };
}

type FilterBarHandlerOptions = {
  currentTags: string[];
  onFiltersChange: FilterBarProps["onFiltersChange"];
  startTransition: TransitionStartFunction;
};

function useFilterBarHandlers({
  currentTags,
  onFiltersChange,
  startTransition,
}: FilterBarHandlerOptions) {
  const handleDifficultyChange = useCallback(
    (difficulty: string): void => {
      startTransition(() => {
        onFiltersChange({ difficulty });
      });
    },
    [onFiltersChange, startTransition],
  );

  const handleSearchChange = useCallback(
    (search: string): void => {
      onFiltersChange({ search });
    },
    [onFiltersChange],
  );

  const handleTagToggle = useCallback(
    (tag: string): void => {
      const newTags = currentTags.includes(tag)
        ? currentTags.filter((t) => t !== tag)
        : [...currentTags, tag];
      onFiltersChange({ tags: newTags });
    },
    [currentTags, onFiltersChange],
  );

  const handleClearAll = useCallback((): void => {
    onFiltersChange({ difficulty: "all", search: "", tags: [] });
    const input = document.querySelector<HTMLInputElement>("#filter-search");
    if (input) input.value = "";
  }, [onFiltersChange]);

  return {
    handleClearAll,
    handleDifficultyChange,
    handleSearchChange,
    handleTagToggle,
  };
}

function FilterBarImpl({
  className,
  currentDifficulty,
  currentTags,
  difficultyOptions,
  labels = EMPTY_FILTER_BAR_LABELS,
  onFiltersChange,
  searchQuery,
  tags,
}: FilterBarProps): React.ReactNode {
  const [isPending, startTransition] = useTransition();
  const mergedLabels = resolveLabels(labels);

  const {
    handleClearAll,
    handleDifficultyChange,
    handleSearchChange,
    handleTagToggle,
  } = useFilterBarHandlers({ currentTags, onFiltersChange, startTransition });

  const activeDifficulty = currentDifficulty || "all";

  return (
    <div className={cn("space-y-4 mb-8", className)}>
      <SearchInput
        disabled={isPending}
        label={mergedLabels.searchLabel}
        onChange={handleSearchChange}
        placeholder={mergedLabels.searchPlaceholder}
        value={searchQuery}
      />
      <DifficultyFilter
        activeDifficulty={activeDifficulty}
        disabled={isPending}
        label={mergedLabels.difficultyLabel}
        onChange={handleDifficultyChange}
        options={difficultyOptions}
      />
      <TagFilter
        clearLabel={mergedLabels.clearTags}
        currentTags={currentTags}
        label={mergedLabels.tagsLabel}
        onClearTags={() => {
          onFiltersChange({ tags: [] });
        }}
        onTagToggle={handleTagToggle}
        tags={tags}
      />
      <ActiveFiltersSummary
        clearAllLabel={mergedLabels.clearAll}
        currentDifficulty={currentDifficulty}
        currentTags={currentTags}
        difficultyOptions={difficultyOptions}
        label={mergedLabels.activeFilters}
        onClearAll={handleClearAll}
        searchLabel={mergedLabels.searchLabel}
        searchQuery={searchQuery}
      />
    </div>
  );
}

export const FilterBar = /* @__PURE__ */ named(
  "FilterBar",
  /* @__PURE__ */ memo(FilterBarImpl),
);
