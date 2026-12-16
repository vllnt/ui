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
  createCommandController,
} from "@ui-sdk/react/command";
import { renderElement, type RenderProp } from "@ui-sdk/react/primitive";
import { Search } from "lucide-react";

import {
  type CommandItemEntry,
  type CommandItems,
  createCommandItems,
} from "../../../lib/command-items";
import { arrangeCommandList } from "../../../lib/command-rank";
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
import {
  Dialog,
  DialogContent,
  type DialogLabels,
  DialogTitle,
} from "../../atoms/dialog/dialog";

type SearchHandler = (search: string) => void;

type ItemScore = (value: string, search: string, keywords?: string[]) => number;

type SearchBinding = {
  /** Sets the search text as typing does, and tells the field's `onValueChange`. */
  change: SearchHandler;
  controller: CommandController;
  disablePointerSelection: boolean;
  items: CommandItems;
  label?: string;
  query: string;
  score?: ItemScore;
  setQuery: (query: string) => void;
  setSearchHandler: (handler?: SearchHandler) => void;
  vimBindings: boolean;
};

const SearchContext = /* @__PURE__ */ React.createContext<null | SearchBinding>(
  null,
);

/**
 * An empty search matches every item, so a `filter` of your own never has to
 * answer it. As in cmdk, a search of spaces is still a search.
 */
const isBlank = (search: string): boolean => search === "";

/** True inside a `CommandGroup` with `forceMount`: its items stay in the list. */
const ForceContext = /* @__PURE__ */ React.createContext(false);

/**
 * True inside a `CommandItem` whose `aria-keyshortcuts` names its keys, so a
 * `CommandShortcut` there hides from screen readers instead of reading them twice.
 */
const AnnouncedShortcutContext = /* @__PURE__ */ React.createContext(false);

type CommandController = ReturnType<typeof createCommandController>;

type CommandProps = Omit<React.ComponentProps<"div">, "defaultValue"> & {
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
  const [items] = React.useState(createCommandItems);
  const [controller] = React.useState(createCommandController);
  const onSearchChangeRef = React.useRef<SearchHandler | undefined>(undefined);
  const setSearchHandler = React.useCallback((handler?: SearchHandler) => {
    onSearchChangeRef.current = handler;
  }, []);
  const change = React.useCallback((next: string) => {
    setQuery(next);
    onSearchChangeRef.current?.(next);
  }, []);
  const score = shouldFilter ? (filter ?? commandScore) : undefined;
  const binding = React.useMemo(
    () => ({
      change,
      controller,
      disablePointerSelection,
      items,
      label,
      query,
      score,
      setQuery,
      setSearchHandler,
      vimBindings,
    }),
    [
      change,
      controller,
      disablePointerSelection,
      items,
      label,
      query,
      score,
      setSearchHandler,
      vimBindings,
    ],
  );
  const rank: React.ComponentProps<typeof CommandRoot>["filter"] = score
    ? (item, search) =>
        items.isForced(item.value) || isBlank(search)
          ? 1
          : score(item.label, search, item.keywords)
    : false;

  return { binding, rank };
}

type HighlightOptions = Pick<
  CommandProps,
  "defaultValue" | "onValueChange" | "value"
>;

/**
 * The highlighted item by name, as cmdk gave it. ui-sdk keys items by an id of
 * its own, so this turns a name into that key, for `value` and `defaultValue`,
 * and a key back into its name, for `onValueChange`.
 */
function useHighlight(
  { controller, items }: Pick<SearchBinding, "controller" | "items">,
  { defaultValue, onValueChange, value }: HighlightOptions,
) {
  React.useSyncExternalStore(items.subscribe, items.version, items.version);
  const seeded = React.useRef(defaultValue === undefined);

  React.useEffect(() => {
    const key = seeded.current ? undefined : items.keyOf(defaultValue ?? "");
    if (key !== undefined) {
      seeded.current = true;
      controller.setValue(key);
    }
  });

  return {
    onValueChange: (key: null | string) => {
      const name = key === null ? "" : items.nameOf(key);
      if (name !== undefined) {
        onValueChange?.(name);
      }
    },
    value: value === undefined ? undefined : (items.keyOf(value) ?? value),
  };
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
    const { binding, rank } = useSearch({
      disablePointerSelection,
      filter,
      label,
      shouldFilter,
      vimBindings,
    });
    const highlight = useHighlight(binding, {
      defaultValue,
      onValueChange,
      value,
    });
    const handleQueryChange = binding.change;
    const handleValueChange = highlight.onValueChange;

    return (
      <SearchContext value={binding}>
        <CommandRoot
          autoHighlight
          className={cn(
            "flex h-full w-full flex-col overflow-hidden rounded-md bg-popover text-popover-foreground",
            className,
          )}
          cmdk-root=""
          controller={binding.controller}
          defaultValue={defaultValue}
          filter={rank}
          loop={loop}
          onQueryChange={handleQueryChange}
          onValueChange={handleValueChange}
          query={binding.query}
          ref={ref}
          render={slot.render}
          value={highlight.value}
          {...props}
        >
          {slot.children}
        </CommandRoot>
      </SearchContext>
    );
  },
);

/**
 * Pins the card's top edge at 20% of the viewport, so the search stays put
 * while the list grows and shrinks, and keeps a short drop in place of the
 * centred card's slide.
 */
const UPPER_THIRD =
  "top-[20%] translate-y-0 [&[data-closed]]:slide-out-to-top-2 [&[data-state=open]]:slide-in-from-top-2";

type DialogProps = React.ComponentProps<typeof Dialog>;

/** Where the palette sits while it presents as a dialog. */
type CommandDialogPlacement = {
  /**
   * Viewport width in px below which the dialog fills the screen: 640, 768 or
   * 1024 (Tailwind's `sm`, `md` and `lg`). Below it the list scrolls inside
   * the screen, the content clears the safe areas and the on-screen keyboard,
   * and the close button grows to a 44 px target. Above it, and when unset,
   * the palette is the centred card. The `styles.css` media queries pick the
   * look, so the server and the client render the same markup.
   */
  fullScreenBelow?: 640 | 768 | 1024;
  /**
   * Where the card sits: `"center"` (default) centres it, `"upper-third"`
   * pins its top edge at 20% of the viewport so the search does not move as
   * results filter.
   */
  top?: "center" | "upper-third";
};

export type CommandDialogProps = Omit<DialogProps, "presentation"> & {
  /** Draws the close button in the corner. Defaults to `true`. */
  closeButton?: boolean;
  /** Localizable strings of the dialog, such as the close button's name. */
  labels?: DialogLabels;
  /**
   * Accessible name of the dialog, announced but not shown, and of its search
   * field and list. Defaults to `"Command Menu"`.
   */
  title?: string;
} & (
    | (CommandDialogPlacement & {
        /** How the dialog presents, as on `Dialog`. Defaults to `"dialog"`. */
        presentation?: "dialog";
      })
    | {
        fullScreenBelow?: never;
        /**
         * `"sheet"` and `"auto"` present as on `Dialog`; `fullScreenBelow`
         * and `top` do not apply to them.
         */
        presentation: "auto" | "sheet";
        top?: never;
      }
  );

const CommandDialog = /* @__PURE__ */ named(
  "CommandDialog",
  ({
    children,
    closeButton,
    fullScreenBelow,
    labels,
    presentation,
    title = "Command Menu",
    top,
    ...props
  }: CommandDialogProps) => {
    const placed = presentation === undefined || presentation === "dialog";

    return (
      <Dialog {...props} presentation={presentation}>
        <DialogContent
          className={cn(
            "overflow-hidden p-0 shadow-lg",
            placed && top === "upper-third" && UPPER_THIRD,
          )}
          closeButton={closeButton}
          data-command-dialog=""
          data-fullscreen-below={placed ? fullScreenBelow : undefined}
          labels={labels}
        >
          <DialogTitle className="sr-only">{title}</DialogTitle>
          <Command
            className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-2 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3 [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5"
            label={title}
          >
            {children}
          </Command>
        </DialogContent>
      </Dialog>
    );
  },
);

type CommandInputProps = AsChildProps &
  Omit<
    React.ComponentProps<"input">,
    "className" | "defaultValue" | "onChange" | "value"
  > & {
    className?: string;
    /** Accepted, as cmdk accepted it, and ignored: the search starts empty. Pass `value` to start it. */
    defaultValue?: React.ComponentProps<"input">["defaultValue"];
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
 * The fresh event has the document as its target and carries no modifier.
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

const GROUP_STEPS: Readonly<Partial<Record<string, -1 | 1>>> = {
  ArrowDown: 1,
  ArrowUp: -1,
};

const groupSelector = "[cmdk-group]";

const enabledItemSelector = "[cmdk-item]:not([aria-disabled='true'])";

/** The group next to `from`, after it or before it with `-1`, skipping what is not a group. */
function siblingGroup(from: Element, direction: -1 | 1): Element | null {
  const sibling =
    direction === 1 ? from.nextElementSibling : from.previousElementSibling;
  return sibling && !sibling.matches(groupSelector)
    ? siblingGroup(sibling, direction)
    : sibling;
}

/** The first enabled item of the group after `group`, or before it with `-1`. */
function firstItemBeyond(
  group: Element | null,
  direction: -1 | 1,
): Element | undefined {
  const next = group ? siblingGroup(group, direction) : null;
  return next
    ? (next.querySelector(enabledItemSelector) ??
        firstItemBeyond(next, direction))
    : undefined;
}

/**
 * Alt+Arrow, as in cmdk: highlights the first item of the next group, or of
 * the one before it. Without such a group it moves one item, as the bare
 * arrow does.
 */
function stepByGroup(
  input: HTMLInputElement,
  search: SearchBinding,
  direction: -1 | 1,
) {
  const { controller, items } = search;
  const current = items.elementOf(controller.getValue() ?? "");
  const target = firstItemBeyond(
    current?.closest(groupSelector) ?? null,
    direction,
  );
  const key = target && items.keyOfElement(target);
  if (key === undefined) {
    sendKey(input, {
      key: direction === 1 ? "ArrowDown" : "ArrowUp",
      metaKey: false,
    });
  } else {
    controller.setValue(key);
  }
}

/**
 * The keys ui-sdk's command lacks: Home and End, the Vim keys, Alt+Arrow, and
 * Escape inside a dialog. Each one moves the highlight or hands Escape on.
 */
function handleSearchKey(
  event: React.KeyboardEvent<HTMLInputElement>,
  search: SearchBinding,
) {
  const input = event.currentTarget;
  const vim = event.ctrlKey && search.vimBindings;
  const step =
    (vim ? VIM_STEPS[event.key] : undefined) ?? EDGE_STEPS[event.key];
  const direction = event.altKey ? GROUP_STEPS[event.key] : undefined;
  if (step) {
    event.preventDefault();
    sendKey(input, step);
  } else if (direction) {
    event.preventDefault();
    stepByGroup(input, search, direction);
  } else if (
    event.key === "Escape" &&
    search.query &&
    input.closest("[role='dialog'], [role='alertdialog']")
  ) {
    event.preventDefault();
    passEscape(input);
  }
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
    const setQuery = search?.setQuery;
    const setSearchHandler = search?.setSearchHandler;

    React.useEffect(() => {
      setSearchHandler?.(onValueChange);
    });
    React.useEffect(() => {
      if (value !== undefined) {
        setQuery?.(value);
      }
    }, [setQuery, value]);

    const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(event);
      if (search && !event.defaultPrevented && !event.nativeEvent.isComposing) {
        handleSearchKey(event, search);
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
    /**
     * Accessible name of the list. This overrides the search field name,
     * the `Command` label, and the `"Suggestions"` fallback.
     */
    label?: string;
  };

const keywordSeparator = "\n";

const itemScore = (
  item: HTMLElement,
  query: string,
  score: ItemScore,
): number => {
  const value =
    item.dataset.value ?? (item.textContent ?? "").replaceAll(/\s+/g, " ");
  return score(
    value.trim(),
    query,
    item.dataset.keywords?.split(keywordSeparator),
  );
};

/** True inside `CommandList`: its listbox holds options and groups, nothing else. */
const InListContext = /* @__PURE__ */ React.createContext(false);

/** The items of a part used outside any `Command`: there are none. */
const noItems = createCommandItems();

type RankedList = {
  items: CommandItems;
  query: string;
  score?: ItemScore;
};

/**
 * Puts the items of the list in the order a search ranks them, as cmdk does:
 * groups and disabled items keep their place, the other items follow best
 * score first, and an item that `forceMount` keeps ranks as if it scored `0`.
 * With nothing to rank by, `shouldFilter` off or an empty search, the page
 * keeps the order you render, and the command reads that order from it. An
 * order a search left behind comes back once the search is empty and every
 * item on the page has registered.
 */
function useRankedList(
  list: HTMLElement | null,
  { items, query, score }: RankedList,
): void {
  const registered = React.useSyncExternalStore(
    items.subscribe,
    items.version,
    items.version,
  );
  const ranked = React.useRef(false);

  React.useLayoutEffect(() => {
    if (!list) {
      return;
    }
    const arrange = () => {
      const orders = items.orders();
      const written = (item: HTMLElement) =>
        orders.get(item) ?? Number.MAX_SAFE_INTEGER;
      const onPage = list.querySelectorAll<HTMLElement>("[cmdk-item]");
      if (score && !isBlank(query)) {
        ranked.current = true;
        const forced = items.forcedElements();
        arrangeCommandList(
          list,
          (item) => (forced.has(item) ? 0 : itemScore(item, query, score)),
          written,
        );
      } else if (!ranked.current) {
        items.record(onPage);
      } else if ([...onPage].every((item) => orders.has(item))) {
        ranked.current = false;
        arrangeCommandList(list, () => 0, written);
      }
    };
    arrange();
    const observer = new MutationObserver(arrange);
    observer.observe(list, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
    };
  }, [items, list, query, registered, score]);
}

/**
 * Scrolls the list so its highlighted item shows whole, keeping the list's
 * scroll padding clear, as ui-sdk does. ui-sdk measures the item with
 * `getBoundingClientRect`, which a scale on an ancestor shrinks, such as a
 * popover or dialog opening with `zoom-in-95`, yet scrolls in the list's own
 * pixels: End right after opening stops short and the last item stays
 * hidden. Dividing by the list's scale measures in the list's own pixels.
 */
function revealHighlighted(list: HTMLElement): void {
  const item = list.querySelector<HTMLElement>(
    "[cmdk-item][data-selected='true']",
  );
  if (!item) {
    return;
  }
  const box = list.getBoundingClientRect();
  const scale = box.height / list.offsetHeight || 1;
  const style = getComputedStyle(list);
  const before = Number.parseFloat(style.scrollPaddingTop) || 0;
  const after = Number.parseFloat(style.scrollPaddingBottom) || 0;
  const top =
    (item.getBoundingClientRect().top - box.top) / scale -
    list.clientTop +
    list.scrollTop;
  const bottom = top + item.offsetHeight;
  if (top - before < list.scrollTop) {
    list.scrollTop = top - before;
  } else if (bottom + after > list.scrollTop + list.clientHeight) {
    list.scrollTop = bottom + after - list.clientHeight;
  }
}

/** Corrects the scroll each time the highlight moves, after ui-sdk's own. */
function useRevealHighlighted(list: HTMLElement | null): void {
  React.useEffect(() => {
    if (!list) {
      return;
    }
    const observer = new MutationObserver(() => {
      revealHighlighted(list);
    });
    observer.observe(list, {
      attributeFilter: ["data-selected"],
      subtree: true,
    });
    return () => {
      observer.disconnect();
    };
  }, [list]);
}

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
    useRankedList(list, {
      items: search?.items ?? noItems,
      query: search?.query ?? "",
      score: search?.score,
    });
    useRevealHighlighted(list);

    return (
      <InListContext value>
        <CommandListPart
          className={cn(
            "max-h-[300px] overflow-y-auto overflow-x-hidden",
            className,
          )}
          cmdk-list=""
          ref={listReference}
          render={(partProps, state) => {
            return renderElement(
              "div",
              {
                ...partProps,
                "aria-label":
                  label ??
                  partProps["aria-label"] ??
                  search?.label ??
                  "Suggestions",
                "aria-labelledby":
                  label === undefined
                    ? partProps["aria-labelledby"]
                    : undefined,
              },
              slot.render,
              state,
            );
          }}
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
 * state and its content is the message. As in cmdk, items kept with
 * `forceMount` do not count as matches.
 */
const CommandEmpty = /* @__PURE__ */ named(
  "CommandEmpty",
  ({ asChild, children, className, ref, ...props }: CommandEmptyProps) => {
    const inList = React.use(InListContext);
    const items = React.use(SearchContext)?.items ?? noItems;
    const shown = React.useSyncExternalStore(
      items.subscribe,
      items.shown,
      items.shown,
    );
    const own =
      asChild && React.isValidElement<{ children?: React.ReactNode }>(children)
        ? children
        : undefined;
    const element = own && React.cloneElement(own, { children: undefined });
    const message = own ? own.props.children : children;

    return (
      <CommandEmptyPart
        className={cn("py-6 text-center text-sm empty:py-0", className)}
        cmdk-empty=""
        ref={ref}
        render={inList ? presentational(element) : element}
        {...props}
      >
        {(state) => {
          if (shown !== 0) {
            return null;
          }
          return typeof message === "function" ? message(state) : message;
        }}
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
    const content = own ? own.props.children : children;
    const empty = React.Children.toArray(content).length === 0;

    return (
      <ForceContext value={forceMount}>
        <CommandGroupPart
          className={cn(
            "overflow-hidden p-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground",
            className,
          )}
          cmdk-group=""
          data-value={value?.trim()}
          hidden={forceMount && empty ? true : undefined}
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
 * Visual divider between groups. As in cmdk it has `role="separator"` and
 * `cmdk-separator`, so selectors and styles keep working. Unlike cmdk's, it
 * also carries `aria-hidden`: WAI-ARIA 1.2 does not list a separator among the
 * children of a listbox, and axe fails `aria-required-children` on one. Pass
 * `aria-hidden={false}` or your own `role` to opt out. Like cmdk's separator, it
 * hides while a search query is active unless you pass `alwaysRender`.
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
        "aria-hidden": true,
        children: slot.children,
        className: cn("-mx-1 h-px bg-border", className),
        "cmdk-separator": "",
        ref,
        role: "separator",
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
  /**
   * The keys that run the item, for screen readers, in WAI-ARIA form such as
   * `"Meta+P"` or `"Control+Shift+S"`. The item announces them and binds no
   * key: bind the keys yourself. A `CommandShortcut` inside then shows the
   * keys, and screen readers skip it, so they hear the keys once.
   */
  "aria-keyshortcuts"?: React.AriaAttributes["aria-keyshortcuts"];
  /**
   * Whether the user picked the item, in a list with `aria-multiselectable`.
   * Without it, `aria-selected` follows the highlight, as in cmdk. With it,
   * the item keeps this value while the highlight moves, and the highlight
   * shows in `data-selected` and `data-highlighted` alone.
   */
  "aria-selected"?: React.AriaAttributes["aria-selected"];
  /** Passed on to the item's element, as cmdk did. It has no effect on a `div`. */
  defaultValue?: React.ComponentProps<"div">["defaultValue"];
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

/**
 * False while the search leaves the item out. As in cmdk, such an item
 * renders nothing; `arrangeCommandList` puts it back in its written place
 * when it returns.
 */
const matchesSearch = (
  search: null | SearchBinding,
  name: string | undefined,
  keywords?: string[],
): boolean =>
  !search?.score ||
  name === undefined ||
  isBlank(search.query) ||
  search.score(name, search.query, keywords) > 0;

/**
 * Runs the caller's `onPointerMove`, then stops ui-sdk from moving the
 * highlight when the command sets `disablePointerSelection`.
 */
const itemPointerMove =
  (
    search: null | SearchBinding,
    onPointerMove: CommandItemProps["onPointerMove"],
  ) =>
  (event: React.PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(event);
    if (search?.disablePointerSelection) {
      event.preventDefault();
    }
  };

/** Tells the command about an item, and what a search makes of it. */
function useRegisterItem(
  items: CommandItems | undefined,
  key: string,
  { element, forced, matches, name }: CommandItemEntry,
): void {
  React.useLayoutEffect(
    () => items?.register(key, { element, forced, matches, name }),
    [element, forced, items, key, matches, name],
  );
}

/**
 * Keeps the `aria-selected` the caller gave an item. ui-sdk writes the
 * highlight there each time the highlight moves, outside React, so this
 * puts the caller's value back after each such write.
 */
function useKeptSelection(
  item: HTMLElement | null,
  selected: React.AriaAttributes["aria-selected"],
): void {
  React.useLayoutEffect(() => {
    if (!item || selected === undefined) {
      return;
    }
    const value = String(selected);
    const keep = () => {
      if (item.getAttribute("aria-selected") !== value) {
        item.setAttribute("aria-selected", value);
      }
    };
    keep();
    const observer = new MutationObserver(keep);
    observer.observe(item, {
      attributeFilter: ["aria-selected"],
      attributes: true,
    });
    return () => {
      observer.disconnect();
    };
  }, [item, selected]);
}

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
    const key = React.useId();
    const trimmed = value?.trim();
    const name = trimmed ?? text;
    const forced = forceMount ?? inForcedGroup;
    const matches = matchesSearch(search, name, keywords);
    const announced = Boolean(props["aria-keyshortcuts"]?.trim());

    React.useLayoutEffect(() => {
      const shown = textOf(item);
      if (shown !== undefined) {
        setText(shown);
      }
    }, [children, item]);
    useRegisterItem(search?.items, key, {
      element: item,
      forced,
      matches,
      name,
    });
    useKeptSelection(item, props["aria-selected"]);

    if (!matches && !forced) {
      return null;
    }

    return (
      <AnnouncedShortcutContext value={announced}>
        <CommandItemPart
          className={cn(
            "relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground data-[disabled=true]:opacity-50",
            disabled && "pointer-events-none",
            className,
          )}
          cmdk-item=""
          data-keywords={keywords?.join(keywordSeparator)}
          data-value={name}
          disabled={disabled}
          keywords={keywords}
          label={name}
          onPointerMove={itemPointerMove(search, onPointerMove)}
          onSelect={() => {
            onSelect?.(trimmed ?? textOf(item) ?? "");
          }}
          ref={itemReference}
          render={withDataAttributes("div", itemAttributes, slot.render)}
          value={key}
          {...props}
        >
          {slot.children}
        </CommandItemPart>
      </AnnouncedShortcutContext>
    );
  },
);

/**
 * The keys of an item's shortcut, as text such as `⌘P`. Inside a `CommandItem`
 * with `aria-keyshortcuts`, it gets `aria-hidden`, since the item announces
 * the keys. Elsewhere screen readers read it as text.
 */
const CommandShortcut = /* @__PURE__ */ named(
  "CommandShortcut",
  ({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) => {
    const announced = React.use(AnnouncedShortcutContext);
    return (
      <span
        aria-hidden={announced || undefined}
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
