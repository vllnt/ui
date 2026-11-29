"use client";

import * as React from "react";

import {
  Command as CommandRoot,
  CommandEmpty as CommandEmptyPart,
  CommandGroup as CommandGroupPart,
  CommandGroupLabel,
  CommandInput as CommandInputPart,
  CommandItem as CommandItemPart,
  CommandList as CommandListPart,
} from "@ui-sdk/react/command";
import { renderElement, type RenderProp } from "@ui-sdk/react/primitive";
import { Search } from "lucide-react";

import { createCommandRanker } from "../../../lib/command-rank";
import { commandScore } from "../../../lib/command-score";
import { named } from "../../../lib/named";
import {
  type AsChildProps,
  asChildProps,
  type DataAttributes,
  type NarrowPartProps,
  useElementRef,
  withDataAttributes,
} from "../../../lib/ui-sdk";
import { cn } from "../../../lib/utils";
import { Dialog, DialogContent, DialogTitle } from "../../atoms/dialog/dialog";

type SearchHandler = (search: string) => void;

type ItemScore = (value: string, search: string, keywords?: string[]) => number;

type SearchBinding = {
  disablePointerSelection: boolean;
  /** Keeps `value` in the list while a search hides the other items. Returns the undo. */
  force: (value: string) => () => void;
  label?: string;
  query: string;
  score?: ItemScore;
  setQuery: (query: string) => void;
  setSearchHandler: (handler?: SearchHandler) => void;
  vimBindings: boolean;
};

const SearchContext = React.createContext<null | SearchBinding>(null);

/** True inside a `CommandGroup` with `forceMount`: its items stay in the list. */
const ForceContext = React.createContext(false);

type CommandProps = Omit<
  React.ComponentProps<"div">,
  "defaultValue" | "onChange" | "onSelect"
> & {
  asChild?: boolean;
  /** Highlighted item when uncontrolled. */
  defaultValue?: string;
  /** Set `true` to stop the pointer from moving the highlight. Clicking still runs an item. */
  disablePointerSelection?: boolean;
  /**
   * Replaces the built-in cmdk match. Return a score: `0` hides the item and
   * a higher score ranks first.
   */
  filter?: ItemScore;
  /** Accessible name of the search field and the list. */
  label?: string;
  /** Wraps the highlight from the last item to the first. */
  loop?: boolean;
  /** Runs when the highlight moves, with the highlighted item's value. */
  onValueChange?: (value: string) => void;
  /** Set `false` to keep every item, for results that are already filtered. */
  shouldFilter?: boolean;
  /** Highlighted item's value. Pass it to control the highlight. */
  value?: string;
  /** Set `false` to free Ctrl+J, Ctrl+K, Ctrl+N and Ctrl+P, which move the highlight by default. */
  vimBindings?: boolean;
};

/**
 * The values of the items that stay in the list while a search hides the
 * others, and the function an item calls to join them. It returns the undo.
 */
function useForcedValues() {
  const [forced, setForced] = React.useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const force = React.useCallback((value: string) => {
    setForced((current) => new Set(current).add(value));
    return () => {
      setForced((current) => {
        const next = new Set(current);
        next.delete(value);
        return next;
      });
    };
  }, []);

  return [forced, force] as const;
}

type SearchOptions = Pick<
  CommandProps,
  | "disablePointerSelection"
  | "filter"
  | "label"
  | "shouldFilter"
  | "vimBindings"
>;

/**
 * The search the parts share: its text, the binding the parts read, the
 * handler for typed text, and the filter ui-sdk calls for each item.
 */
function useSearch({
  disablePointerSelection = false,
  filter,
  label,
  shouldFilter = true,
  vimBindings = true,
}: SearchOptions) {
  const [query, setQuery] = React.useState("");
  const [forced, force] = useForcedValues();
  const onSearchChangeRef = React.useRef<SearchHandler | undefined>(undefined);
  const setSearchHandler = React.useCallback((handler?: SearchHandler) => {
    onSearchChangeRef.current = handler;
  }, []);
  const score = shouldFilter ? (filter ?? commandScore) : undefined;
  const binding = React.useMemo(
    () => ({
      disablePointerSelection,
      force,
      label,
      query,
      score,
      setQuery,
      setSearchHandler,
      vimBindings,
    }),
    [
      disablePointerSelection,
      force,
      label,
      query,
      score,
      setSearchHandler,
      vimBindings,
    ],
  );
  const rank: React.ComponentProps<typeof CommandRoot>["filter"] = score
    ? (item, search) =>
        forced.has(item.value) ? 1 : score(item.label, search, item.keywords)
    : false;
  const handleQueryChange = (next: string) => {
    setQuery(next);
    onSearchChangeRef.current?.(next);
  };

  return { binding, handleQueryChange, query, rank };
}

/**
 * Search field over a list of commands. The cmdk-style API (`shouldFilter`,
 * `onValueChange`, `value` on items) sits on top of the ui-sdk command, and
 * parts keep the `cmdk-*` attributes that styles and tests select on.
 */
const Command = /* @__PURE__ */ named(
  "Command",
  ({
    asChild,
    children,
    className,
    defaultValue,
    disablePointerSelection,
    filter,
    label,
    loop = false,
    onValueChange,
    ref,
    shouldFilter,
    value,
    vimBindings,
    ...props
  }: CommandProps) => {
    const slot = asChildProps({ asChild, children });
    const { binding, handleQueryChange, query, rank } = useSearch({
      disablePointerSelection,
      filter,
      label,
      shouldFilter,
      vimBindings,
    });

    return (
      <SearchContext value={binding}>
        <CommandRoot
          autoHighlight
          className={cn(
            "flex h-full w-full flex-col overflow-hidden rounded-md bg-popover text-popover-foreground",
            className,
          )}
          cmdk-root=""
          defaultValue={defaultValue}
          filter={rank}
          loop={loop}
          onQueryChange={handleQueryChange}
          onValueChange={(next) => {
            onValueChange?.(next ?? "");
          }}
          query={query}
          ref={ref}
          render={slot.render}
          value={value}
          {...props}
        >
          {slot.children}
        </CommandRoot>
      </SearchContext>
    );
  },
);

export type CommandDialogProps = React.ComponentProps<typeof Dialog> & {
  /** Accessible name of the dialog, announced but not shown. Defaults to `"Command Menu"`. */
  title?: string;
};

const CommandDialog = /* @__PURE__ */ named(
  "CommandDialog",
  ({ children, title = "Command Menu", ...props }: CommandDialogProps) => (
    <Dialog {...props}>
      <DialogContent className="overflow-hidden p-0 shadow-lg">
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <Command className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-2 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3 [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5">
          {children}
        </Command>
      </DialogContent>
    </Dialog>
  ),
);

type CommandInputProps = AsChildProps &
  Omit<
    React.ComponentProps<"input">,
    "className" | "defaultValue" | "onChange" | "value"
  > & {
    className?: string;
    /** Search text the field starts with. */
    defaultValue?: string;
    /** Runs with the search text as the user types. */
    onValueChange?: (search: string) => void;
    /** Search text. Pass it, with `onValueChange`, to control the field. */
    value?: string;
  };

/** The arrow key, and whether Meta is down, that moves the highlight as a key does. */
type Step = { key: "ArrowDown" | "ArrowUp"; metaKey: boolean };

const VIM_STEPS: Readonly<Partial<Record<string, Step>>> = {
  j: { key: "ArrowDown", metaKey: false },
  k: { key: "ArrowUp", metaKey: false },
  n: { key: "ArrowDown", metaKey: false },
  p: { key: "ArrowUp", metaKey: false },
};

const EDGE_STEPS: Readonly<Partial<Record<string, Step>>> = {
  End: { key: "ArrowDown", metaKey: true },
  Home: { key: "ArrowUp", metaKey: true },
};

/** Sends a key the ui-sdk command already handles, so it moves the highlight. */
function sendKey(input: HTMLInputElement, { key, metaKey }: Step) {
  input.dispatchEvent(
    new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key,
      metaKey,
    }),
  );
}

/**
 * Hands Escape to the dialog or popover around the search, with text typed
 * or not, as cmdk left it to them. The ui-sdk command would clear the text
 * first and stop the Escape. The caller keeps it from doing so, and this
 * passes a fresh Escape to the document, where the dialog or popover listens.
 */
function passEscape(input: HTMLInputElement) {
  input.ownerDocument.dispatchEvent(
    new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "Escape",
    }),
  );
}

const CommandInput = /* @__PURE__ */ named(
  "CommandInput",
  ({
    asChild,
    children,
    className,
    defaultValue,
    onKeyDown,
    onValueChange,
    ref,
    value,
    ...props
  }: CommandInputProps) => {
    const search = React.use(SearchContext);
    const slot = asChildProps({ asChild, children });
    const initial = React.useRef(defaultValue);
    const setQuery = search?.setQuery;
    const setSearchHandler = search?.setSearchHandler;

    React.useEffect(() => {
      setSearchHandler?.(onValueChange);
    });
    React.useEffect(() => {
      if (initial.current) {
        setQuery?.(initial.current);
      }
    }, [setQuery]);
    React.useEffect(() => {
      if (value !== undefined) {
        setQuery?.(value);
      }
    }, [setQuery, value]);

    const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented || event.nativeEvent.isComposing) {
        return;
      }
      const input = event.currentTarget;
      const vim = event.ctrlKey && search?.vimBindings !== false;
      const step =
        (vim ? VIM_STEPS[event.key] : undefined) ?? EDGE_STEPS[event.key];
      if (step) {
        event.preventDefault();
        sendKey(input, step);
      } else if (event.key === "Escape" && search?.query) {
        event.preventDefault();
        passEscape(input);
      }
    };

    return (
      <div
        className="flex items-center border-b px-3 focus-within:border-ring"
        cmdk-input-wrapper=""
      >
        <Search className="mr-2 size-4 shrink-0 opacity-50" />
        <CommandInputPart
          aria-label={search?.label}
          className={cn(
            "flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
          cmdk-input=""
          onKeyDown={handleKeyDown}
          ref={ref}
          render={slot.render}
          {...props}
        />
      </div>
    );
  },
);

type CommandListProps = AsChildProps &
  Omit<React.ComponentProps<typeof CommandListPart>, "className" | "render"> & {
    className?: string;
    /** Accessible name of the list. Defaults to `"Suggestions"`. */
    label?: string;
  };

const keywordSeparator = "\n";

const itemScore = (
  item: HTMLElement,
  query: string,
  score?: ItemScore,
): number => {
  if (!score || query.trim() === "") {
    return 0;
  }
  const value =
    item.dataset.value ?? (item.textContent ?? "").replaceAll(/\s+/g, " ");
  return score(
    value.trim(),
    query,
    item.dataset.keywords?.split(keywordSeparator),
  );
};

/** True inside `CommandList`: its listbox holds options and groups, nothing else. */
const InListContext = React.createContext(false);

const CommandList = /* @__PURE__ */ named(
  "CommandList",
  ({
    asChild,
    children,
    className,
    label,
    ref,
    ...props
  }: CommandListProps) => {
    const search = React.use(SearchContext);
    const slot = asChildProps({ asChild, children });
    const [list, listReference] = useElementRef(ref);
    const [ranker] = React.useState(createCommandRanker);
    const query = search?.query ?? "";
    const score = search?.score;

    React.useLayoutEffect(() => {
      if (!list) {
        return;
      }
      const arrange = () => {
        ranker.arrange(list, (item) => itemScore(item, query, score));
      };
      arrange();
      const observer = new MutationObserver(arrange);
      observer.observe(list, { childList: true, subtree: true });
      return () => {
        observer.disconnect();
      };
    }, [list, query, ranker, score]);

    return (
      <InListContext value>
        <CommandListPart
          aria-label={label ?? search?.label ?? "Suggestions"}
          className={cn(
            "max-h-[300px] overflow-y-auto overflow-x-hidden",
            className,
          )}
          cmdk-list=""
          ref={listReference}
          render={slot.render}
          {...props}
        >
          {slot.children}
        </CommandListPart>
      </InListContext>
    );
  },
);

type CommandEmptyProps = AsChildProps &
  Omit<
    React.ComponentProps<typeof CommandEmptyPart>,
    "className" | "render"
  > & {
    className?: string;
  };

/**
 * cmdk's empty state inside the list. A listbox may not hold a live region,
 * so cmdk rendered it as presentational, and so does this. `element` is the
 * caller's own element, with `asChild`.
 */
const presentational =
  (
    element?: React.ReactElement<Record<string, unknown>>,
  ): RenderProp<unknown> =>
  (props, state) =>
    renderElement(
      "div",
      {
        ...props,
        "aria-atomic": undefined,
        "aria-live": undefined,
        role: "presentation",
      },
      element,
      state,
    );

/**
 * Shown when no command matches. Outside `CommandList`, a live region
 * announces the message; inside the list, as with cmdk, the element is
 * presentational. With `asChild`, the child element stands for the empty
 * state and its content is the message.
 */
const CommandEmpty = /* @__PURE__ */ named(
  "CommandEmpty",
  ({ asChild, children, className, ref, ...props }: CommandEmptyProps) => {
    const inList = React.use(InListContext);
    const own =
      asChild && React.isValidElement<{ children?: React.ReactNode }>(children)
        ? children
        : undefined;
    const element = own && React.cloneElement(own, { children: undefined });

    return (
      <CommandEmptyPart
        className={cn("py-6 text-center text-sm empty:py-0", className)}
        cmdk-empty=""
        ref={ref}
        render={inList ? presentational(element) : element}
        {...props}
      >
        {own ? own.props.children : children}
      </CommandEmptyPart>
    );
  },
);

type CommandGroupProps = AsChildProps &
  Omit<
    React.ComponentProps<typeof CommandGroupPart>,
    "children" | "className" | "render"
  > & {
    children?: React.ReactNode;
    className?: string;
    /** Keeps the group, and every item in it, in the list while a search hides the others. */
    forceMount?: boolean;
    /** Title shown above the group. */
    heading?: React.ReactNode;
    /** Names the group in `data-value`. */
    value?: string;
  };

/**
 * A group of items under a heading. With `asChild`, the child element is the
 * group and the heading goes ahead of the child's own content.
 */
const CommandGroup = /* @__PURE__ */ named(
  "CommandGroup",
  ({
    asChild,
    children,
    className,
    forceMount = false,
    heading,
    ref,
    value,
    ...props
  }: CommandGroupProps) => {
    const label = heading ? (
      <CommandGroupLabel cmdk-group-heading="">{heading}</CommandGroupLabel>
    ) : null;
    const own =
      asChild && React.isValidElement<{ children?: React.ReactNode }>(children)
        ? children
        : undefined;

    return (
      <ForceContext value={forceMount}>
        <CommandGroupPart
          className={cn(
            "overflow-hidden p-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground",
            className,
          )}
          cmdk-group=""
          data-value={value?.trim()}
          ref={ref}
          render={
            own
              ? React.cloneElement(own, undefined, label, own.props.children)
              : undefined
          }
          {...props}
        >
          {own ? undefined : (
            <>
              {label}
              {children}
            </>
          )}
        </CommandGroupPart>
      </ForceContext>
    );
  },
);

type CommandSeparatorProps = AsChildProps &
  React.ComponentProps<"div"> & { alwaysRender?: boolean };

/**
 * Visual divider between groups. It renders as a hidden decoration rather
 * than `role="separator"`, which a listbox may not contain (WAI-ARIA 1.2).
 * Like cmdk's separator it hides while a search query is active unless you
 * pass `alwaysRender`.
 */
const CommandSeparator = /* @__PURE__ */ named(
  "CommandSeparator",
  ({
    alwaysRender = false,
    asChild,
    children,
    className,
    ref,
    ...props
  }: CommandSeparatorProps) => {
    const searching = React.use(SearchContext)?.query !== "";
    const slot = asChildProps({ asChild, children });
    if (searching && !alwaysRender) return null;
    return renderElement(
      "div",
      {
        "aria-hidden": "true",
        children: slot.children,
        className: cn("-mx-1 h-px bg-border", className),
        ref,
        ...props,
      },
      slot.render,
    );
  },
);

const itemAttributes = (state: {
  disabled: boolean;
  highlighted: boolean;
}): DataAttributes => ({
  "data-disabled": state.disabled ? "true" : "false",
  "data-selected": state.highlighted ? "true" : "false",
});

type CommandItemProps = Omit<
  AsChildProps & NarrowPartProps<React.ComponentProps<typeof CommandItemPart>>,
  "label" | "onChange" | "onSelect" | "value"
> & {
  /** Keeps the item in the list while a search hides the others. */
  forceMount?: boolean;
  /** Extra words the search matches. */
  keywords?: string[];
  /** Runs on a change event from the item's element, such as one from an input inside it. */
  onChange?: React.ComponentProps<"div">["onChange"];
  /** Runs on choice, with the item's value. */
  onSelect?: (value: string) => void;
  /**
   * Identifies the item and is the text the search matches. Without it, the
   * item's text content takes its place.
   */
  value?: string;
};

/** The text an element shows, or `undefined` while it shows none. */
const textOf = (element: HTMLElement | null): string | undefined => {
  const text = element?.textContent?.trim();
  return text === "" ? undefined : text;
};

const CommandItem = /* @__PURE__ */ named(
  "CommandItem",
  ({
    asChild,
    children,
    className,
    disabled,
    forceMount,
    keywords,
    onPointerMove,
    onSelect,
    ref,
    value,
    ...props
  }: CommandItemProps) => {
    const search = React.use(SearchContext);
    const inForcedGroup = React.use(ForceContext);
    const [item, itemReference] = useElementRef(ref);
    const [text, setText] = React.useState<string>();
    const slot = asChildProps({ asChild, children });
    const trimmed = value?.trim();
    const name = trimmed ?? text;
    const force = search?.force;
    const forced = forceMount ?? inForcedGroup;

    React.useLayoutEffect(() => {
      setText(textOf(item));
    }, [children, item]);
    React.useLayoutEffect(
      () => (forced && name !== undefined ? force?.(name) : undefined),
      [force, forced, name],
    );

    return (
      <CommandItemPart
        className={cn(
          "relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground data-[disabled=true]:opacity-50",
          disabled && "pointer-events-none",
          className,
        )}
        cmdk-item=""
        data-keywords={keywords?.join(keywordSeparator)}
        data-value={name}
        disabled={disabled}
        keywords={keywords}
        label={name}
        onPointerMove={(event: React.PointerEvent<HTMLDivElement>) => {
          onPointerMove?.(event);
          if (search?.disablePointerSelection) {
            event.preventDefault();
          }
        }}
        onSelect={() => {
          onSelect?.(trimmed ?? textOf(item) ?? "");
        }}
        ref={itemReference}
        render={withDataAttributes("div", itemAttributes, slot.render)}
        value={name}
        {...props}
      >
        {slot.children}
      </CommandItemPart>
    );
  },
);

const CommandShortcut = /* @__PURE__ */ named(
  "CommandShortcut",
  ({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) => {
    return (
      <span
        className={cn(
          "ml-auto text-xs tracking-widest text-muted-foreground",
          className,
        )}
        {...props}
      />
    );
  },
);

export {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
};
