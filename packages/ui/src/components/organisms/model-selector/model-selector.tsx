"use client";

import {
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import { ArrowUpDown, Filter } from "lucide-react";

import { useControllableState } from "../../../lib/use-controllable-state";
import { cn } from "../../../lib/utils";
import { Badge } from "../../atoms/badge/badge";
import { Button } from "../../atoms/button/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../atoms/dialog/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../atoms/dropdown-menu/dropdown-menu";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../../molecules/command/command";

/** Model information for the selector. */
export type ModelInfo = {
  description?: string;
  id: string;
  name: string;
  pricing?: {
    input?: number; // per 1M tokens
    output?: number; // per 1M tokens
  };
};

export type ModelSelectorProps = {
  /** Model selected at first. Ignored once `selectedModelId` has a value. */
  defaultSelectedModelId?: string;
  /** Accessible name of the searchable model list. Defaults to `"Models"`. */
  listLabel?: string;
  models: ModelInfo[];
  onOpenChange: (open: boolean) => void;
  onSelectModel?: (modelId: string) => void;
  open: boolean;
  /** Accessible name of the search field. Defaults to `"Search models"`. */
  searchAriaLabel?: string;
  /** Selected model. Leave it out to let the selector keep the selection. */
  selectedModelId?: string;
};

type SortOption = "name" | "price-high" | "price-low" | "provider";
type SelectionGuardReference = { current: null | string };

function getProvider(modelId: string): string {
  const parts = modelId.split("/");
  return parts[0] || "unknown";
}

function getAveragePrice(model: ModelInfo): number {
  if (!model.pricing) return Number.POSITIVE_INFINITY;
  const inputPrice = model.pricing.input ?? 0;
  const outputPrice = model.pricing.output ?? inputPrice;
  return (inputPrice + outputPrice) / 2;
}

function formatPrice(price?: number): string {
  if (!price) return "N/A";
  return `$${price.toFixed(2)}/1M`;
}

function getProviders(models: ModelInfo[]): string[] {
  const { providers } = models.reduce<{
    providers: string[];
    seen: Set<string>;
  }>(
    (accumulator, model) => {
      const provider = getProvider(model.id);
      if (!accumulator.seen.has(provider)) {
        accumulator.seen.add(provider);
        accumulator.providers.push(provider);
      }
      return accumulator;
    },
    { providers: [], seen: new Set<string>() },
  );
  return providers.sort();
}

function applyProviderFilter(models: ModelInfo[], providerFilter: string) {
  if (providerFilter === "all") return models;
  return models.filter((model) => getProvider(model.id) === providerFilter);
}

function applySearchFilter(models: ModelInfo[], modelSearchQuery: string) {
  if (!modelSearchQuery.trim()) return models;
  const query = modelSearchQuery.toLowerCase();
  return models.filter(
    (model) =>
      model.name.toLowerCase().includes(query) ||
      model.id.toLowerCase().includes(query) ||
      model.description?.toLowerCase().includes(query) ||
      getProvider(model.id).toLowerCase().includes(query),
  );
}

function sortModelsBy(models: ModelInfo[], sortBy: SortOption) {
  const sorted = [...models];
  return sorted.sort((a, b) => {
    switch (sortBy) {
      case "name":
        return a.name.localeCompare(b.name);
      case "price-low":
        return getAveragePrice(a) - getAveragePrice(b);
      case "price-high":
        return getAveragePrice(b) - getAveragePrice(a);
      case "provider": {
        const providerA = getProvider(a.id);
        const providerB = getProvider(b.id);
        if (providerA !== providerB) return providerA.localeCompare(providerB);
        return a.name.localeCompare(b.name);
      }
      default:
        return 0;
    }
  });
}

function promoteSelected(models: ModelInfo[], selectedModelId: string) {
  const sorted = [...models];
  const selectedIndex = sorted.findIndex(
    (model) => model.id === selectedModelId,
  );
  if (selectedIndex > 0) {
    const [selected] = sorted.splice(selectedIndex, 1);
    if (selected) sorted.unshift(selected);
  }
  return sorted;
}

function resetFilters(
  setModelSearchQuery: (value: string) => void,
  setProviderFilter: (value: string) => void,
  setSortBy: (value: SortOption) => void,
) {
  setModelSearchQuery("");
  setProviderFilter("all");
  setSortBy("name");
}

type HandleModelSelectArguments = {
  handleClose: (nextOpen: boolean) => void;
  id: string;
  onSelectModel: (id: string) => void;
  releaseGuardLater: (id: string) => void;
  selectionGuardReference: SelectionGuardReference;
};

function handleModelSelect({
  handleClose,
  id,
  onSelectModel,
  releaseGuardLater,
  selectionGuardReference,
}: HandleModelSelectArguments) {
  if (selectionGuardReference.current === id) return;
  selectionGuardReference.current = id;
  onSelectModel(id);
  releaseGuardLater(id);
  handleClose(false);
}

type FilterAndSortArguments = {
  models: ModelInfo[];
  modelSearchQuery: string;
  providerFilter: string;
  selectedModelId: string;
  sortBy: SortOption;
};

function filterAndSortModels({
  models,
  modelSearchQuery,
  providerFilter,
  selectedModelId,
  sortBy,
}: FilterAndSortArguments): ModelInfo[] {
  const filtered = applySearchFilter(
    applyProviderFilter(models, providerFilter),
    modelSearchQuery,
  );
  return promoteSelected(sortModelsBy(filtered, sortBy), selectedModelId);
}

function useFilteredModels(options: FilterAndSortArguments) {
  const { models, modelSearchQuery, providerFilter, selectedModelId, sortBy } =
    options;
  return useMemo(
    () =>
      filterAndSortModels({
        models,
        modelSearchQuery,
        providerFilter,
        selectedModelId,
        sortBy,
      }),
    [models, modelSearchQuery, sortBy, providerFilter, selectedModelId],
  );
}

type ModelSelectorState = {
  filteredAndSortedModels: ModelInfo[];
  handleClose: (nextOpen: boolean) => void;
  handleSelect: (id: string) => void;
  modelSearchQuery: string;
  providerFilter: string;
  providers: string[];
  selectedModelId: string;
  setModelSearchQuery: (value: string) => void;
  setProviderFilter: (value: string) => void;
  setSortBy: (value: SortOption) => void;
  sortBy: SortOption;
};

function useModelSelectorState({
  defaultSelectedModelId = "",
  models,
  onOpenChange,
  onSelectModel,
  selectedModelId: selectedModelIdProperty,
}: ModelSelectorProps): ModelSelectorState {
  const [selectedModelId, selectModel] = useControllableState({
    defaultValue: defaultSelectedModelId,
    onChange: onSelectModel,
    value: selectedModelIdProperty,
  });
  const [modelSearchQuery, setModelSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("name");
  const [providerFilter, setProviderFilter] = useState<string>("all");
  const selectionGuardReference = useRef<null | string>(null);
  const guardReleaseTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    return () => {
      clearTimeout(guardReleaseTimer.current);
    };
  }, []);
  const releaseGuardLater = (id: string) => {
    clearTimeout(guardReleaseTimer.current);
    guardReleaseTimer.current = setTimeout(() => {
      if (selectionGuardReference.current === id)
        selectionGuardReference.current = null;
    }, 0);
  };
  const providers = useMemo(() => getProviders(models), [models]);
  const filteredAndSortedModels = useFilteredModels({
    models,
    modelSearchQuery,
    providerFilter,
    selectedModelId,
    sortBy,
  });
  const handleClose = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
    if (!nextOpen) {
      resetFilters(setModelSearchQuery, setProviderFilter, setSortBy);
    }
  };
  const handleSelect = (id: string) => {
    handleModelSelect({
      handleClose,
      id,
      onSelectModel: selectModel,
      releaseGuardLater,
      selectionGuardReference,
    });
  };
  return {
    filteredAndSortedModels,
    handleClose,
    handleSelect,
    modelSearchQuery,
    providerFilter,
    providers,
    selectedModelId,
    setModelSearchQuery,
    setProviderFilter,
    setSortBy,
    sortBy,
  };
}

type ProviderFilterMenuProps = {
  onChange: (value: string) => void;
  providerFilter: string;
  providers: string[];
};

function ProviderFilterMenu({
  onChange,
  providerFilter,
  providers,
}: ProviderFilterMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button className="h-9 gap-2" size="sm" variant="outline">
          <Filter className="size-4" />
          {providerFilter === "all" ? "All Providers" : providerFilter}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Filter by Provider</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup onValueChange={onChange} value={providerFilter}>
          <DropdownMenuRadioItem value="all">
            All Providers
          </DropdownMenuRadioItem>
          {providers.map((provider) => (
            <DropdownMenuRadioItem key={provider} value={provider}>
              {provider}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type SortMenuProps = {
  onChange: (value: SortOption) => void;
  sortBy: SortOption;
};

function SortMenu({ onChange, sortBy }: SortMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button className="h-9 gap-2" size="sm" variant="outline">
          <ArrowUpDown className="size-4" />
          Sort
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Sort by</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          onValueChange={(value) => {
            onChange(value as SortOption);
          }}
          value={sortBy}
        >
          <DropdownMenuRadioItem value="name">Name</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="provider">
            Provider
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="price-low">
            Price: Low to High
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="price-high">
            Price: High to Low
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type ModelSelectorFiltersProps = {
  modelSearchQuery: string;
  onProviderChange: (value: string) => void;
  onSearchChange: (value: string) => void;
  onSortChange: (value: SortOption) => void;
  providerFilter: string;
  providers: string[];
  sortBy: SortOption;
};

/**
 * Search box, filter menus and model list. The search box sits inside the
 * cmdk root so ArrowUp / ArrowDown / Enter drive the list (WAI-ARIA APG
 * combobox with listbox popup). The menus stay outside the cmdk root, in the
 * same grid row, so their own keys never reach the list.
 */
function ModelSelectorBody({
  children,
  listLabel,
  modelSearchQuery,
  onProviderChange,
  onSearchChange,
  onSortChange,
  providerFilter,
  providers,
  searchAriaLabel,
  sortBy,
}: ModelSelectorFiltersProps & {
  children: ReactNode;
  listLabel: string;
  searchAriaLabel: string;
}) {
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)] items-center gap-x-2">
      <Command className="contents" label={listLabel} shouldFilter={false}>
        <CommandInput
          aria-label={searchAriaLabel}
          onValueChange={onSearchChange}
          placeholder="Search models or providers..."
          value={modelSearchQuery}
        />
        {children}
      </Command>
      <div className="col-start-2 row-start-1 flex items-center gap-2">
        <ProviderFilterMenu
          onChange={onProviderChange}
          providerFilter={providerFilter}
          providers={providers}
        />
        <SortMenu onChange={onSortChange} sortBy={sortBy} />
      </div>
    </div>
  );
}

type ModelListProps = {
  label: string;
  models: ModelInfo[];
  onSelect: (id: string) => void;
  selectedModelId: string;
};

/**
 * The command list takes its name from the search field unless it points at
 * its own label, so a hidden element carries `label` for the list.
 */
function ModelList({
  label,
  models,
  onSelect,
  selectedModelId,
}: ModelListProps) {
  const labelId = useId();

  return (
    <>
      <span hidden id={labelId}>
        {label}
      </span>
      <CommandList
        aria-labelledby={labelId}
        className="col-span-2 row-start-2 max-h-[60vh]"
      >
        <CommandEmpty>No models found.</CommandEmpty>
        <CommandGroup>
          {models.map((model) => (
            <ModelListItem
              key={model.id}
              model={model}
              onSelect={onSelect}
              selectedModelId={selectedModelId}
            />
          ))}
        </CommandGroup>
      </CommandList>
    </>
  );
}

type ModelPricingProps = {
  pricing?: ModelInfo["pricing"];
};

function ModelPricing({ pricing }: ModelPricingProps) {
  if (!pricing) return null;

  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground pointer-events-none">
      {pricing.input ? <span>In: {formatPrice(pricing.input)}</span> : null}
      {pricing.output ? <span>Out: {formatPrice(pricing.output)}</span> : null}
    </div>
  );
}

type ModelListItemProps = {
  model: ModelInfo;
  onSelect: (id: string) => void;
  selectedModelId: string;
};

function ModelListItem({
  model,
  onSelect,
  selectedModelId,
}: ModelListItemProps) {
  const isSelected = selectedModelId === model.id;
  const provider = getProvider(model.id);

  return (
    <CommandItem
      className={cn(
        "flex flex-col items-start py-3",
        isSelected && "bg-accent",
      )}
      disabled={isSelected}
      onSelect={() => {
        onSelect(model.id);
      }}
      value={model.id}
    >
      <div className="flex items-center justify-between w-full pointer-events-none">
        <div className="flex items-center gap-2">
          <span className="font-medium">{model.name}</span>
          {isSelected ? (
            <Badge className="text-xs pointer-events-none" variant="secondary">
              Selected
            </Badge>
          ) : null}
          <Badge
            className="text-xs font-mono pointer-events-none"
            variant="outline"
          >
            {provider}
          </Badge>
        </div>
        <ModelPricing pricing={model.pricing} />
      </div>
      {model.description ? (
        <span className="text-xs text-muted-foreground mt-1 pointer-events-none">
          {model.description}
        </span>
      ) : null}
      <span className="text-xs text-muted-foreground mt-1 font-mono pointer-events-none">
        {model.id}
      </span>
    </CommandItem>
  );
}

/** Model selector dialog with search, filtering, and sorting. */
export function ModelSelector(props: ModelSelectorProps) {
  const {
    filteredAndSortedModels,
    handleClose,
    handleSelect,
    modelSearchQuery,
    providerFilter,
    providers,
    selectedModelId,
    setModelSearchQuery,
    setProviderFilter,
    setSortBy,
    sortBy,
  } = useModelSelectorState(props);

  return (
    <Dialog onOpenChange={handleClose} open={props.open}>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Select Model</DialogTitle>
          <DialogDescription className="sr-only">
            Search, filter, and select an AI model
          </DialogDescription>
        </DialogHeader>
        <ModelSelectorBody
          listLabel={props.listLabel ?? "Models"}
          modelSearchQuery={modelSearchQuery}
          onProviderChange={setProviderFilter}
          onSearchChange={setModelSearchQuery}
          onSortChange={setSortBy}
          providerFilter={providerFilter}
          providers={providers}
          searchAriaLabel={props.searchAriaLabel ?? "Search models"}
          sortBy={sortBy}
        >
          <ModelList
            label={props.listLabel ?? "Models"}
            models={filteredAndSortedModels}
            onSelect={handleSelect}
            selectedModelId={selectedModelId}
          />
        </ModelSelectorBody>
      </DialogContent>
    </Dialog>
  );
}
