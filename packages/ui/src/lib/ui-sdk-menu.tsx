import * as React from "react";

import {
  Menu as MenuRoot,
  MenuCheckboxItem as MenuCheckboxItemPart,
  MenuContent as MenuContentPart,
  MenuGroup as MenuGroupPart,
  MenuItem as MenuItemPart,
  MenuItemIndicator,
  MenuRadioGroup as MenuRadioGroupPart,
  MenuRadioItem as MenuRadioItemPart,
  MenuSub as MenuSubRoot,
  MenuSubTrigger as MenuSubTriggerPart,
} from "@ui-sdk/react/menu";
import { withSource } from "@ui-sdk/react/observe";
import {
  mergeProps,
  renderElement,
  type RenderProp,
} from "@ui-sdk/react/primitive";
import { Check, ChevronRight, Circle } from "lucide-react";

import type { MaterialProps } from "./material";
import type { PopperPoint } from "./popper";
import { resolveLabels } from "./resolve-labels";
import type { AsChildProps, ButtonValueProps, NarrowPartProps } from "./ui-sdk";
import {
  asChildProps,
  assignRef,
  checkedState,
  closeAutoFocus,
  type DataAttributes,
  openState,
  Slot,
  withDataAttributes,
} from "./ui-sdk";
import {
  type DismissDetails,
  type DismissHandlers,
  useDismissRoot,
} from "./ui-sdk-dismiss";
import { type PopperProps, splitPopperProps, usePopper } from "./use-popper";
import { cn } from "./utils";
import { guardElement } from "./web-platform";

/**
 * Radix menu parts on ui-sdk, shared by the dropdown menu, context menu and
 * menubar. Dismissal callbacks come from `ui-sdk-dismiss`.
 *
 * Each menu atom calls `createMenuParts` with its own class strings, so the
 * DOM stays what each Radix-based atom rendered. Class strings stay in the
 * atoms, where Tailwind sees them.
 */

/** Radix's `onSelect` on an item. `preventDefault()` keeps the menu open. */
type SelectHandler = (event: Event) => void;

type ValueChange = NonNullable<
  React.ComponentProps<typeof MenuRadioGroupPart>["onValueChange"]
>;

/** What a radio item gives a press that picks it. */
type RadioPick = {
  /** Reports the item's value to its group, as Radix did on every pick. */
  choose: (press: Event) => void;
  /** Whether a pick leaves the menu open (`closeOnSelect={false}`). */
  keepsOpen: boolean;
  select?: SelectHandler;
};

/**
 * ui-sdk has no `onSelect` on checkbox and radio items. It reports a change
 * with the press that caused it, and then closes the menu with that same press.
 * These records tie `onSelect` to the press, so a `preventDefault()` can keep
 * the menu open. DOM events and elements key them, so they need no cleanup and
 * no state per menu.
 */
const selections = {
  /** Presses whose `onSelect` already ran. */
  handled: new WeakSet<Event>(),
  /** Presses whose `onSelect` called `preventDefault()`. */
  kept: new WeakSet<Event>(),
  /** What each radio item does when a press picks it, by its element. */
  picks: new WeakMap<Element, RadioPick>(),
};

const MENU_ITEM =
  '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';
const HIGHLIGHTED_ITEM = `:is(${MENU_ITEM})[data-highlighted]`;
const RADIO_ITEM = '[role="menuitemradio"]';
const MENU = '[role="menu"]';
const ITEM_SELECT = "menu.itemSelect";

/**
 * The item a press picked: the one it hit, or the highlighted one when the
 * press is a key on the menu.
 */
function pickedItem(press: Event | undefined): Element | null {
  const target = press?.target;
  if (!(target instanceof Element)) {
    return null;
  }

  return (
    target.closest(MENU_ITEM) ??
    target.closest(MENU)?.querySelector(HIGHLIGHTED_ITEM) ??
    null
  );
}

/**
 * Runs `onSelect` for the press that picked `item`. Like Radix, it dispatches a
 * cancelable event on the item, so `target` and `currentTarget` are the item.
 * It notes whether the handler asked to keep the menu open.
 */
function runSelect(
  press: Event | undefined,
  onSelect: SelectHandler | undefined,
  item: Element | null,
): void {
  const selection = new Event(ITEM_SELECT, { bubbles: true, cancelable: true });
  if (onSelect && item) {
    item.addEventListener(ITEM_SELECT, onSelect, { once: true });
    item.dispatchEvent(selection);
  } else {
    onSelect?.(selection);
  }
  if (press) {
    selections.handled.add(press);
    if (selection.defaultPrevented) {
      selections.kept.add(press);
    }
  }
}

/**
 * The radio item a press picked. Another kind of item picked by the press means
 * no radio item did.
 */
function pickedRadio(press: Event | undefined): Element | null {
  const item = pickedItem(press);

  return item?.matches(RADIO_ITEM) ? item : null;
}

/** Runs the `onSelect` of the radio item a press picked. */
function selectRadio(press: Event | undefined): void {
  const radio = pickedRadio(press);
  const pick = radio ? selections.picks.get(radio) : undefined;
  runSelect(press, pick?.select, radio);
}

/**
 * A pick on the radio item that already holds the value. ui-sdk reports no
 * change, so it runs the item's `onSelect` and then its group's
 * `onValueChange`, as Radix did on every pick.
 */
function rechooseRadio(press: Event): void {
  const radio = pickedRadio(press);
  const pick = radio ? selections.picks.get(radio) : undefined;
  runSelect(press, pick?.select, radio);
  pick?.choose(press);
}

/**
 * Keeps the menu open when the `onSelect` of the item that closes it called
 * `preventDefault()`, or when the picked radio item keeps it open. A pick on
 * the chosen radio item reaches here without running anything yet, so it runs
 * here, after Enter or Space clicks the item as a pointer pick does. On a
 * radio item that keeps the menu open, that pick runs the click and nothing
 * more, as a pointer pick there runs no `onSelect` and no change.
 */
function keepOpenAfterSelect({
  cancel,
  event,
  reason,
}: Pick<DismissDetails, "cancel" | "event" | "reason">): void {
  if (reason !== "item-press" || !event) {
    return;
  }
  const radio = pickedRadio(event);
  const keepsOpen = radio ? selections.picks.get(radio)?.keepsOpen : false;
  if (!selections.handled.has(event)) {
    if (keyClickPrevented(event) || keepsOpen) {
      cancel();

      return;
    }
    rechooseRadio(event);
  }
  if (keepsOpen || selections.kept.has(event)) {
    cancel();
  }
}

/** The `cancel` of a pick that has no menu close left to cancel. */
function cancelNothing(): void {
  /* the menu close is already decided */
}

/**
 * Clicks the chosen radio item that Enter or Space picked, as a pointer pick
 * does. The click's own close does nothing inside the key's close, so the
 * key's close goes on. Says whether a handler prevented the click, so nothing
 * more runs.
 *
 * This relies on ui-sdk ignoring a second change to the same open state while
 * the first is still running (`@ui-sdk/core` foundation/kernel/change.js, the
 * `changing.has(key) && sameValue(...)` guard), which is internal, not public
 * API: recheck it, and the chosen-radio tests, on every ui-sdk upgrade.
 */
function keyClickPrevented(press: Event): boolean {
  const radio = pickedRadio(press);
  let click: Event | undefined;
  const keep = (event: Event) => {
    click = event;
  };
  radio?.addEventListener("click", keep);
  const clicked = clickOnSelectKey(press, radio, cancelNothing);
  radio?.removeEventListener("click", keep);

  return clicked && click?.defaultPrevented !== false;
}

/** What ui-sdk would report for a pick it saw no change in. */
function rechosenDetails(press: Event): Parameters<ValueChange>[1] {
  return {
    cancel: cancelNothing,
    canceled: false,
    event:
      press instanceof MouseEvent || press instanceof KeyboardEvent
        ? press
        : undefined,
    reason: "item-press",
    source: press instanceof KeyboardEvent ? "keyboard" : "mouse",
  };
}

/**
 * What typeahead matches. ui-sdk's menu lets typeahead and the arrow keys land
 * on disabled items, Radix skipped them: an empty label matches nothing.
 */
const typeaheadLabel = (disabled: boolean | undefined, textValue?: string) =>
  disabled ? "" : textValue;

const isEnabled = (item: HTMLElement) =>
  item.getAttribute("aria-disabled") !== "true";

/** The items a navigation key can move to, nearest first. */
function reach(
  key: string,
  items: HTMLElement[],
  current: number,
): HTMLElement[] {
  switch (key) {
    case "ArrowDown":
      return items.slice(current + 1);
    case "ArrowUp":
      return items.slice(0, current === -1 ? undefined : current).reverse();
    case "End":
    case "PageDown":
      return [...items].reverse();
    default:
      return items;
  }
}

const NAVIGATION_KEYS = new Set([
  "ArrowDown",
  "ArrowUp",
  "End",
  "Home",
  "PageDown",
  "PageUp",
]);

/**
 * Moves the highlight past disabled items on the keys that move through the
 * menu. ui-sdk highlights whatever comes next, disabled or not. A menu without
 * disabled items stays with ui-sdk. ui-sdk highlights the item that takes
 * focus. In the virtual model an item's `focus()` focuses the menu, so a
 * `focusin` on the item alone tells ui-sdk, which has no public way to set
 * the highlight. That event also reaches React `onFocus` handlers on the item
 * and the menu.
 */
function skipDisabledItems(
  event: React.KeyboardEvent<HTMLElement>,
  loop: boolean,
  virtual: boolean,
): void {
  const { currentTarget: popup, key, target } = event;
  if (
    !NAVIGATION_KEYS.has(key) ||
    !(target instanceof Element) ||
    target.closest(MENU) !== popup
  ) {
    return;
  }
  const items = [...popup.querySelectorAll<HTMLElement>(MENU_ITEM)].filter(
    (item) => item.closest(MENU) === popup,
  );
  if (items.every(isEnabled)) {
    return;
  }
  const { activeElement } = popup.ownerDocument;
  const focused =
    activeElement instanceof HTMLElement ? items.indexOf(activeElement) : -1;
  const current =
    focused === -1
      ? items.findIndex((item) => item.hasAttribute("data-highlighted"))
      : focused;
  const wraps = loop && (key === "ArrowDown" || key === "ArrowUp");
  const wrapKey = key === "ArrowDown" ? "Home" : "End";
  const next =
    reach(key, items, current).find(isEnabled) ??
    (wraps ? reach(wrapKey, items, -1).find(isEnabled) : undefined);
  event.preventDefault();
  if (virtual) {
    next?.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
  } else {
    next?.focus({ preventScroll: true });
  }
  next?.scrollIntoView({ block: "nearest" });
}

/**
 * How a menu moves focus. `"roving"` focuses each item in turn. `"virtual"`
 * keeps focus on the menu and names the highlighted item in its
 * `aria-activedescendant`, as in the WAI-ARIA APG menu button example that
 * uses it.
 */
type FocusModel = "roving" | "virtual";

type FocusModelProps = {
  /**
   * How the menu moves focus. `"roving"` (default) focuses each item.
   * `"virtual"` keeps focus on the menu and points `aria-activedescendant` at
   * the highlighted item. Submenus follow their menu.
   */
  focusModel?: FocusModel;
};

/**
 * The ring of a virtual-focus menu, which holds focus itself: the highlight
 * shows the item, the ring shows the menu has focus.
 */
const VIRTUAL_FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The focus model of the menu a part sits in. A submenu takes its parent's. */
const FocusModelContext =
  /* @__PURE__ */ React.createContext<FocusModel>("roving");

/**
 * Gives focus to the item's menu whenever something focuses the item. ui-sdk
 * focuses the item it highlights (on open from the keyboard, on each key, on
 * hover, and on the submenu trigger when a submenu closes); in the virtual
 * model the menu that holds the item takes that focus instead. Returns what
 * gives the item back its own `focus()`, so a menu switched to the roving
 * model focuses its items again.
 */
function focusMenuInstead(item: HTMLElement | null): (() => void) | undefined {
  if (!item) {
    return undefined;
  }
  item.focus = (options) => {
    item.closest<HTMLElement>(MENU)?.focus(options);
  };

  return () => {
    Reflect.deleteProperty(item, "focus");
  };
}

/**
 * The `render` of an item. In the virtual model the item's `focus()` focuses
 * its menu, so the item never takes focus while ui-sdk still moves the
 * highlight.
 */
function useItemRender<State>(
  render: RenderProp<State> | undefined,
): RenderProp<State> | undefined {
  if (React.use(FocusModelContext) === "roving") {
    return render;
  }

  return (props, state) =>
    renderElement(
      "div",
      {
        ...props,
        ref: mergeProps({ ref: props.ref }, { ref: focusMenuInstead }).ref,
      },
      render,
      state,
    );
}

/**
 * A press on an item of the menu leaves focus on the menu: without it, the
 * press would focus the item, as a link or a button rendered with `asChild`
 * does. The click still runs the item. A press on anything else in the menu,
 * such as a filter input, focuses it as usual.
 */
function keepFocusOnPress(event: MouseEvent): void {
  const { currentTarget: menu, target } = event;
  if (
    target instanceof Element &&
    target.closest(MENU_ITEM)?.closest(MENU) === menu
  ) {
    event.preventDefault();
  }
}

/**
 * Keeps a virtual-focus menu's `aria-activedescendant` on its highlighted
 * item, and clears it when the item loses the highlight or leaves the page,
 * or the menu stops following. It never moves focus: the items do that (see
 * `focusMenuInstead`). Returns what stops it.
 */
function followHighlight(menu: HTMLElement): () => void {
  const sync = () => {
    const item = [...menu.querySelectorAll(HIGHLIGHTED_ITEM)].find(
      (found) => found.closest(MENU) === menu,
    );
    if (item?.id) {
      menu.setAttribute("aria-activedescendant", item.id);
    } else {
      menu.removeAttribute("aria-activedescendant");
    }
  };
  const observer = new MutationObserver(sync);
  observer.observe(menu, {
    attributeFilter: ["data-highlighted"],
    childList: true,
    subtree: true,
  });
  menu.addEventListener("mousedown", keepFocusOnPress);
  sync();

  return () => {
    observer.disconnect();
    menu.removeEventListener("mousedown", keepFocusOnPress);
    menu.removeAttribute("aria-activedescendant");
  };
}

/**
 * Hands a Tab on the trigger of an open menu to the menu. Opened from the
 * keyboard, ui-sdk focuses the first item, so with none focus stays on the
 * trigger while a modal menu makes the rest of the page inert. ui-sdk
 * handles Tab from inside the menu alone (focus the trigger, close, let Tab
 * move on), so without this the Tab leaves the page and focus lands on the
 * body. Returns what stops it.
 */
function forwardTriggerTab(menu: HTMLElement): () => void {
  const forward = ({ key, shiftKey, target }: KeyboardEvent) => {
    if (
      key === "Tab" &&
      menu.id &&
      target instanceof Element &&
      target.getAttribute("aria-controls") === menu.id
    ) {
      menu.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key,
          shiftKey,
        }),
      );
    }
  };
  const { ownerDocument } = menu;
  ownerDocument.addEventListener("keydown", forward, true);

  return () => {
    ownerDocument.removeEventListener("keydown", forward, true);
  };
}

/**
 * The `ref` of a menu popup: `ref`, and in a root menu the Tab hand-off from
 * its trigger (see `forwardTriggerTab`).
 */
function useTriggerTab(
  ref: React.RefCallback<HTMLDivElement>,
  submenu: boolean,
): React.RefCallback<HTMLDivElement> {
  return React.useCallback(
    (menu: HTMLDivElement | null) => {
      ref(menu);
      const stop = menu && !submenu ? forwardTriggerTab(menu) : undefined;

      return () => {
        stop?.();
        ref(null);
      };
    },
    [ref, submenu],
  );
}

/**
 * The focus model of a menu popup: its own, or else its parent menu's. In the
 * virtual model the popup's `ref` also follows the highlight while the popup
 * is in the page.
 */
function useFocusModel(
  own: FocusModel | undefined,
  ref: React.RefCallback<HTMLDivElement>,
) {
  const focusModel = own ?? React.use(FocusModelContext);
  const stop = React.useRef<() => void>(undefined);
  const followRef = React.useCallback(
    (menu: HTMLDivElement | null) => {
      stop.current?.();
      stop.current = menu ? followHighlight(menu) : undefined;
      ref(menu);
    },
    [ref],
  );
  const virtual = focusModel === "virtual";

  return { focusModel, menuRef: virtual ? followRef : ref, virtual };
}

/**
 * The `onKeyDown` of a menu popup: the caller's handler, then the skip past
 * disabled items unless that handler called `preventDefault()`.
 */
const keyDownHandler =
  (
    onKeyDown: React.KeyboardEventHandler<HTMLDivElement> | undefined,
    loop: boolean,
    virtual: boolean,
  ): React.KeyboardEventHandler<HTMLDivElement> =>
  (event) => {
    onKeyDown?.(event);
    if (!event.defaultPrevented) {
      skipDisabledItems(event, loop, virtual);
    }
  };

type ContentOptions = { dismiss: DismissHandlers; loop?: boolean };

/** How a menu's content hands what Radix put on the content to its root. */
const MenuContentContext = /* @__PURE__ */ React.createContext<
  ((options: ContentOptions) => void) | null
>(null);

/**
 * Radix puts `loop` and the dismissal callbacks on the content, ui-sdk on the
 * root: the root keeps what its content reports, and applies it.
 */
function useMenuContentOptions(
  onOpenChange?: (open: boolean, details: DismissDetails) => void,
) {
  const { handleOpenChange: dismiss, ref } = useDismissRoot(onOpenChange);
  const handleOpenChange = (open: boolean, details: DismissDetails) => {
    if (!open) {
      keepOpenAfterSelect(details);
    }
    dismiss(open, details);
  };
  const [loop, setLoop] = React.useState<boolean>();
  const register = React.useCallback(
    (options: ContentOptions) => {
      ref.current = options.dismiss;
      setLoop(options.loop);
    },
    [ref],
  );

  return { handleOpenChange, loop, register };
}

/**
 * What differs between the menus: their class strings and icons.
 *
 * In the look given to `createMenuParts`, a key set to `undefined` or `null`
 * keeps the default. To clear a default, pass `false` for an icon (`check`,
 * `chevron`, `radio`) or `""` for a class string.
 */
type MenuLook = {
  check: React.ReactNode;
  checkable: string;
  chevron: React.ReactNode;
  item: string;
  label: string;
  /** Names the menu after its trigger, as Radix's dropdown menu and menubar did. */
  labelledByTrigger?: boolean;
  popup: string;
  radio: React.ReactNode;
  shortcut: string;
  subTrigger: string;
};

type WithLook<Props> = Props & { look: MenuLook };

type DivAttributes = React.ComponentPropsWithoutRef<"div">;

/**
 * Radix typed each part as the props of its HTML element, so consumers could
 * pass these. ui-sdk's part props leave them out. They reach the element, as
 * they did.
 */
type InheritedDivProps = Pick<
  DivAttributes,
  "defaultChecked" | "defaultValue" | "onChange"
>;

/** The same for the `button` a menu trigger renders. */
type InheritedButtonProps = ButtonValueProps &
  Pick<React.ComponentPropsWithoutRef<"button">, "defaultChecked" | "onSelect">;

type MenuRootProps = Omit<
  React.ComponentProps<typeof MenuRoot>,
  "modal" | "onOpenChange"
> & {
  /**
   * Reading direction of the menu and its submenus. It sets `dir` on each popup,
   * so a submenu opens on the end side and ArrowLeft opens it in `"rtl"`.
   */
  dir?: "ltr" | "rtl";
  /** Whether the menu locks the rest of the page while open. */
  modal?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/** Whether the content belongs to a submenu, which opens to the side. */
const SubmenuContext = /* @__PURE__ */ React.createContext(false);

/**
 * The `dir` the popups of a menu carry. ui-sdk reads the direction of the
 * popup, so the popup holds it: a portal can move the popup out of the tree
 * that set the direction.
 */
const MenuDirectionContext = /* @__PURE__ */ React.createContext<
  "ltr" | "rtl" | undefined
>(undefined);

/**
 * Where a context menu's last right-click landed. A context menu's content is
 * placed there when its popper props take over. Submenus clear it: they sit
 * against their own trigger.
 */
const PointerContext = /* @__PURE__ */ React.createContext<null | {
  current: null | PopperPoint;
}>(null);

/** Holds the open state. Renders no element. */
const Root = ({ dir, modal = true, onOpenChange, ...props }: MenuRootProps) => {
  const options = useMenuContentOptions((open) => {
    onOpenChange?.(open);
  });
  const pointer = React.useRef<null | PopperPoint>(null);
  const inherited = React.use(MenuDirectionContext);

  return (
    <MenuContentContext value={options.register}>
      <MenuDirectionContext value={dir ?? inherited}>
        <PointerContext value={pointer}>
          <MenuRoot
            loop={options.loop}
            modal={modal}
            onOpenChange={options.handleOpenChange}
            {...props}
          />
        </PointerContext>
      </MenuDirectionContext>
    </MenuContentContext>
  );
};

type MenuSubProps = Omit<
  React.ComponentProps<typeof MenuSubRoot>,
  "onOpenChange"
> & {
  onOpenChange?: (open: boolean) => void;
};

/** Holds the open state of a submenu. Renders no element. */
const Sub = ({ onOpenChange, ...props }: MenuSubProps) => {
  const options = useMenuContentOptions((open) => {
    onOpenChange?.(open);
  });

  return (
    <MenuContentContext value={options.register}>
      <SubmenuContext value>
        <PointerContext value={null}>
          <MenuSubRoot
            loop={options.loop}
            onOpenChange={options.handleOpenChange}
            {...props}
          />
        </PointerContext>
      </SubmenuContext>
    </MenuContentContext>
  );
};

type MenuGroupProps = AsChildProps &
  NarrowPartProps<React.ComponentProps<typeof MenuGroupPart>> & {
    ref?: React.Ref<HTMLDivElement>;
  };

const Group = ({ asChild, children, ...props }: MenuGroupProps) => {
  const slot = asChildProps({ asChild, children });

  return (
    <MenuGroupPart render={slot.render} {...props}>
      {slot.children}
    </MenuGroupPart>
  );
};

type MenuPortalProps = {
  children?: React.ReactNode;
  /** Radix-compatible: accepted, ui-sdk popups render in the top layer. */
  container?: unknown;
  /** Radix-compatible: accepted, use `forceMount` on the content. */
  forceMount?: true;
};

/** Renders its children. Radix needed a portal, ui-sdk popups use the top layer. */
const Portal = ({ children }: MenuPortalProps) => children;

type MenuContentProps = AsChildProps &
  DismissHandlers &
  MaterialProps &
  PopperProps &
  NarrowPartProps<
    Omit<
      React.ComponentProps<typeof MenuContentPart>,
      "collisionPadding" | "keepMounted"
    >
  > & {
    /** Keeps the content in the page while the menu stays closed. */
    forceMount?: boolean;
    /** Whether arrow keys wrap from the last item to the first. */
    loop?: boolean;
    onCloseAutoFocus?: (event: Event) => void;
    ref?: React.Ref<HTMLDivElement>;
  };

const contentState = (state: { open: boolean }): DataAttributes => ({
  "data-orientation": "vertical",
  ...openState(state),
});

/**
 * ui-sdk names a submenu after its trigger but not a root menu. The trigger's
 * id and the content's id share one base, so name the menu by it, as Radix did.
 */
const triggerLabel = (props: Record<string, unknown>): DataAttributes =>
  typeof props.id === "string" && !props["aria-labelledby"]
    ? { "aria-labelledby": props.id.replace(/-content$/, "-trigger") }
    : {};

/** Renders the element of a menu popup, with what Radix put on the content. */
const contentRenderer =
  (look: MenuLook, render: ReturnType<typeof asChildProps>["render"]) =>
  (renderProps: Record<string, unknown>, state: { open: boolean }) =>
    renderElement(
      "div",
      {
        ...renderProps,
        ...contentState(state),
        ...(look.labelledByTrigger ? triggerLabel(renderProps) : {}),
        ref: mergeProps({ ref: renderProps.ref }, { ref: guardElement }).ref,
      },
      render,
      state,
    );

/** The popup of a menu or submenu, with what Radix put on the content. */
const Popup = ({
  asChild,
  children,
  className,
  finalFocus,
  focusModel: own,
  forceMount,
  look,
  loop = false,
  material = "glass",
  onCloseAutoFocus,
  onEscapeKeyDown,
  onFocusOutside,
  onInteractOutside,
  onKeyDown,
  onPointerDownOutside,
  ref,
  ...props
}: WithLook<FocusModelProps & MenuContentProps>) => {
  const slot = asChildProps({ asChild, children });
  const register = React.use(MenuContentContext);
  const submenu = React.use(SubmenuContext);
  const pointer = React.use(PointerContext);
  const direction = React.use(MenuDirectionContext);
  const { popper: popperProps, rest } = splitPopperProps(props);
  const { collisionPadding, ref: contentRef } = usePopper(
    {
      ...popperProps,
      align: rest.align ?? "start",
      alignOffset: rest.alignOffset,
      anchor: () => pointer?.current,
      side: rest.side ?? (submenu ? "end" : "bottom"),
      sideOffset: rest.sideOffset ?? (submenu ? 0 : 4),
    },
    0,
    ref,
  );
  const { focusModel, menuRef, virtual } = useFocusModel(own, contentRef);
  const popupRef = useTriggerTab(menuRef, submenu);
  React.useEffect(() => {
    register?.({
      dismiss: {
        onEscapeKeyDown,
        onFocusOutside,
        onInteractOutside,
        onPointerDownOutside,
      },
      loop,
    });
  });

  return (
    <FocusModelContext value={focusModel}>
      <MenuContentPart
        className={cn(look.popup, virtual && VIRTUAL_FOCUS_RING, className)}
        collisionPadding={collisionPadding}
        data-material={material}
        dir={direction}
        finalFocus={finalFocus ?? closeAutoFocus(onCloseAutoFocus)}
        keepMounted={forceMount}
        onKeyDown={keyDownHandler(onKeyDown, loop, virtual)}
        ref={popupRef}
        render={contentRenderer(look, slot.render)}
        {...rest}
      >
        {slot.children}
      </MenuContentPart>
    </FocusModelContext>
  );
};

type MenuSubTriggerProps = AsChildProps &
  InheritedDivProps &
  NarrowPartProps<React.ComponentProps<typeof MenuSubTriggerPart>> &
  Pick<DivAttributes, "onSelect"> & {
    inset?: boolean;
    ref?: React.Ref<HTMLDivElement>;
    /**
     * Radix-compatible: accepted. ui-sdk's sub trigger has no label prop and
     * its typeahead reads the trigger's text, so this changes nothing.
     */
    textValue?: string;
  };

const SubTrigger = ({
  asChild,
  children,
  className,
  inset,
  look,
  textValue: _textValue,
  ...props
}: WithLook<MenuSubTriggerProps>) => {
  const slot = asChildProps({ asChild, children });
  const render = useItemRender(
    withDataAttributes("div", openState, slot.render),
  );

  return (
    <MenuSubTriggerPart
      className={cn(look.subTrigger, inset && "pl-8", className)}
      render={render}
      {...props}
    >
      {slot.children}
      {look.chevron}
    </MenuSubTriggerPart>
  );
};

type MenuItemProps = AsChildProps &
  InheritedDivProps &
  NarrowPartProps<React.ComponentProps<typeof MenuItemPart>> & {
    inset?: boolean;
    ref?: React.Ref<HTMLDivElement>;
    /** The text typeahead matches, when the children aren't plain text. */
    textValue?: string;
  };

type ItemSelect = NonNullable<MenuItemProps["onSelect"]>;

const SELECT_KEYS = new Set(["Enter", " "]);

/**
 * The `ref` of an item, and what clicks the item on Enter and Space. ui-sdk
 * runs the keys on an item without a click, so the `onClick` of an `asChild`
 * child never ran. As Radix did, the key clicks the item instead: the click
 * runs the child's `onClick`, then runs the item again, which selects or
 * changes it and closes the menu. `clickOnKey` stops the key's own run, so
 * each runs once.
 */
function useClickOnKey(ref: React.Ref<HTMLDivElement> | undefined) {
  const element = React.useRef<HTMLDivElement>(null);
  const itemRef = React.useCallback(
    (item: HTMLDivElement | null) => {
      element.current = item;
      assignRef(ref, item);
    },
    [ref],
  );
  const clickOnKey = (event: Event | undefined, stop?: () => void) =>
    clickOnSelectKey(event, element.current, stop);

  return { clickOnKey, itemRef };
}

/**
 * Clicks `item` when `event` is Enter or Space, after `stop` ends the key's
 * own run of the item. An item's run ends on `preventDefault()` on the key, a
 * change's or a menu close's on its `cancel`. Says whether it clicked.
 */
function clickOnSelectKey(
  event: Event | undefined,
  item: Element | null,
  stop = () => {
    event?.preventDefault();
  },
): boolean {
  if (
    !(
      event instanceof KeyboardEvent &&
      SELECT_KEYS.has(event.key) &&
      item instanceof HTMLElement
    )
  ) {
    return false;
  }
  stop();
  withSource("keyboard", () => {
    item.click();
  });

  return true;
}

const Item = ({
  asChild,
  children,
  className,
  disabled,
  inset,
  look,
  onSelect,
  ref,
  textValue,
  ...props
}: WithLook<MenuItemProps>) => {
  const slot = asChildProps({ asChild, children });
  const render = useItemRender(slot.render);
  const { clickOnKey, itemRef } = useClickOnKey(ref);
  const handleSelect: ItemSelect = (event) =>
    clickOnKey(event) ? undefined : onSelect?.(event);

  return (
    <MenuItemPart
      className={cn(look.item, inset && "pl-8", className)}
      disabled={disabled}
      label={typeaheadLabel(disabled, textValue)}
      onSelect={handleSelect}
      ref={itemRef}
      render={render}
      {...props}
    >
      {slot.children}
    </MenuItemPart>
  );
};

/**
 * What goes inside a checkbox or radio item: its indicator, then the caller's
 * children. With `asChild` ui-sdk keeps the child element's own children, so
 * the indicator goes inside the child.
 */
function withIndicator(
  asChild: boolean | undefined,
  children: React.ReactNode,
  indicator: React.ReactNode,
): {
  children?: React.ReactNode;
  render?: React.ReactElement<Record<string, unknown>>;
} {
  if (
    asChild &&
    React.isValidElement<{ children?: React.ReactNode }>(children)
  ) {
    return {
      render: React.cloneElement(
        children,
        undefined,
        indicator,
        children.props.children,
      ),
    };
  }

  return {
    children: (
      <>
        {indicator}
        {children}
      </>
    ),
  };
}

const INDICATOR_BOX =
  "absolute left-2 flex size-3.5 items-center justify-center";

type MenuCheckboxItemProps = AsChildProps &
  InheritedDivProps &
  NarrowPartProps<
    Omit<
      React.ComponentProps<typeof MenuCheckboxItemPart>,
      "checked" | "onSelect" | "value"
    >
  > & {
    checked?: "indeterminate" | boolean;
    /**
     * Runs when a user picks the item, before `onCheckedChange`. Calling
     * `preventDefault()` on its event keeps the menu open.
     */
    onSelect?: SelectHandler;
    ref?: React.Ref<HTMLDivElement>;
    /** The text typeahead matches, when the children aren't plain text. */
    textValue?: string;
  };

const MIXED: DataAttributes = { "aria-checked": "mixed" };

type CheckedChange = NonNullable<
  React.ComponentProps<typeof MenuCheckboxItemPart>["onCheckedChange"]
>;

/**
 * Runs the `onSelect` of a checkbox item for the press that changed it. A
 * change that is not a press (ui-sdk reports `imperative` for one made through
 * its api) picked no item, so no `onSelect` runs.
 */
function selectChecked(
  { event, reason }: Pick<Parameters<CheckedChange>[1], "event" | "reason">,
  onSelect: SelectHandler | undefined,
): void {
  if (reason === "item-press") {
    runSelect(event, onSelect, pickedItem(event));
  }
}

const CheckboxItem = ({
  asChild,
  checked,
  children,
  className,
  closeOnSelect = true,
  disabled,
  look,
  onCheckedChange,
  onSelect,
  ref,
  textValue,
  ...props
}: WithLook<MenuCheckboxItemProps>) => {
  const value = React.useId();
  const indeterminate = checked === "indeterminate";
  const slot = withIndicator(
    asChild,
    children,
    <span className={INDICATOR_BOX}>
      <MenuItemIndicator
        keepMounted={indeterminate}
        render={withDataAttributes("span", (state: { checked: boolean }) =>
          checkedState({ ...state, indeterminate }),
        )}
      >
        {look.check}
      </MenuItemIndicator>
    </span>,
  );
  const { clickOnKey, itemRef } = useClickOnKey(ref);
  const handleCheckedChange: CheckedChange = (next, details) => {
    if (clickOnKey(details.event, details.cancel)) {
      return;
    }
    selectChecked(details, onSelect);
    onCheckedChange?.(next, details);
  };
  const render = useItemRender(
    withDataAttributes(
      "div",
      (state: { checked: boolean }) => ({
        ...checkedState({ ...state, indeterminate }),
        ...(indeterminate ? MIXED : {}),
      }),
      slot.render,
    ),
  );

  return (
    <MenuCheckboxItemPart
      checked={indeterminate ? false : checked}
      className={cn(look.checkable, className)}
      closeOnSelect={closeOnSelect}
      disabled={disabled}
      label={typeaheadLabel(disabled, textValue)}
      onCheckedChange={handleCheckedChange}
      ref={itemRef}
      render={render}
      value={value}
      {...props}
    >
      {slot.children}
    </MenuCheckboxItemPart>
  );
};

type MenuRadioGroupProps = AsChildProps &
  Pick<DivAttributes, "defaultChecked" | "onChange" | "onSelect"> &
  NarrowPartProps<
    Omit<React.ComponentProps<typeof MenuRadioGroupPart>, "defaultValue">
  > & {
    /**
     * The value that starts selected. Radix typed it as the HTML `defaultValue`
     * and did nothing with it. A string selects that item, as ui-sdk does;
     * a number or a list selects nothing.
     */
    defaultValue?: DivAttributes["defaultValue"] | null;
    ref?: React.Ref<HTMLDivElement>;
  };

/** How a radio item reaches its group's `onValueChange`. */
const RadioGroupContext =
  /* @__PURE__ */ React.createContext<null | React.RefObject<
    undefined | ValueChange
  >>(null);

const RadioGroup = ({
  asChild,
  children,
  defaultValue,
  onValueChange,
  ...props
}: MenuRadioGroupProps) => {
  const slot = asChildProps({ asChild, children });
  const latest = React.useRef(onValueChange);
  React.useEffect(() => {
    latest.current = onValueChange;
  });
  const handleValueChange: ValueChange = (value, details) => {
    if (
      clickOnSelectKey(
        details.event,
        pickedRadio(details.event),
        details.cancel,
      )
    ) {
      return;
    }
    selectRadio(details.event);
    onValueChange?.(value, details);
  };

  return (
    <RadioGroupContext value={latest}>
      <MenuRadioGroupPart
        defaultValue={
          typeof defaultValue === "string" || defaultValue === null
            ? defaultValue
            : undefined
        }
        onValueChange={handleValueChange}
        render={slot.render}
        {...props}
      >
        {slot.children}
      </MenuRadioGroupPart>
    </RadioGroupContext>
  );
};

type MenuRadioItemProps = AsChildProps &
  InheritedDivProps &
  NarrowPartProps<
    Omit<React.ComponentProps<typeof MenuRadioItemPart>, "onSelect">
  > & {
    /**
     * Runs when a user picks the item, before the group's `onValueChange`.
     * That includes the item that holds the value already, unless
     * `closeOnSelect` is false. Calling `preventDefault()` on its event keeps
     * the menu open.
     */
    onSelect?: SelectHandler;
    ref?: React.Ref<HTMLDivElement>;
    /** The text typeahead matches, when the children aren't plain text. */
    textValue?: string;
  };

/**
 * The `ref` of a radio item. It keeps the item's element and what a pick does
 * where a press on the item can find them, and still passes the element on.
 *
 * ui-sdk closes the menu after a pick when `closeOnSelect` is true, and on the
 * item that holds the value it reports nothing else. So an item of a root menu
 * always asks ui-sdk to close, and `keepOpenAfterSelect` cancels the close of
 * an item that keeps the menu open: Enter and Space on the chosen item still
 * reach a callback that clicks it. An item of a submenu passes `closeOnSelect`
 * on as given: ui-sdk closes the submenu (reason `parent-close`) before it
 * asks the root, and the root's cancel can't reopen it.
 *
 * This relies on ui-sdk internals, not public API, in `@ui-sdk/core`:
 * `selectRadio` (components/menu/menu-parts.js) closing the menu for the
 * chosen item too; a cancelled `item-press` close doing nothing else, with
 * `hide` (foundation/popups/popup-steps.js) setting `returnFocus` back to
 * `true`; and the submenu-first close order (components/menu/menu-api.js).
 * Recheck them, and the keep-open radio tests, on every ui-sdk upgrade.
 */
function usePickRef(
  pick: RadioPick,
  ref: React.Ref<HTMLDivElement> | undefined,
) {
  const latest = React.useRef(pick);
  React.useEffect(() => {
    latest.current = pick;
  });

  return React.useCallback(
    (element: HTMLDivElement | null) => {
      if (element) {
        selections.picks.set(element, {
          choose: (press) => {
            latest.current.choose(press);
          },
          get keepsOpen() {
            return latest.current.keepsOpen;
          },
          select: (event) => {
            latest.current.select?.(event);
          },
        });
      }
      assignRef(ref, element);
    },
    [ref],
  );
}

const RadioItem = ({
  asChild,
  children,
  className,
  closeOnSelect = true,
  disabled,
  look,
  onSelect,
  ref,
  textValue,
  value,
  ...props
}: WithLook<MenuRadioItemProps>) => {
  const group = React.use(RadioGroupContext);
  const submenu = React.use(SubmenuContext);
  const slot = withIndicator(
    asChild,
    children,
    <span className={INDICATOR_BOX}>
      <MenuItemIndicator render={withDataAttributes("span", checkedState)}>
        {look.radio}
      </MenuItemIndicator>
    </span>,
  );
  const selectRef = usePickRef(
    {
      choose: (press) => {
        group?.current?.(value, rechosenDetails(press));
      },
      keepsOpen: !(submenu || closeOnSelect),
      select: onSelect,
    },
    ref,
  );
  const render = useItemRender(
    withDataAttributes("div", checkedState, slot.render),
  );

  return (
    <MenuRadioItemPart
      className={cn(look.checkable, className)}
      closeOnSelect={submenu ? closeOnSelect : true}
      disabled={disabled}
      label={typeaheadLabel(disabled, textValue)}
      ref={selectRef}
      render={render}
      value={value}
      {...props}
    >
      {slot.children}
    </MenuRadioItemPart>
  );
};

type MenuLabelProps = React.ComponentPropsWithoutRef<"div"> & {
  asChild?: boolean;
  inset?: boolean;
  ref?: React.Ref<HTMLDivElement>;
};

/** A heading inside the menu. Like Radix's, a plain element. */
const Label = ({
  asChild,
  className,
  inset,
  look,
  ref,
  ...props
}: WithLook<MenuLabelProps>) => {
  const Component = asChild ? Slot : "div";

  return (
    <Component
      className={cn(look.label, inset && "pl-8", className)}
      ref={ref}
      {...props}
    />
  );
};

type MenuSeparatorProps = React.ComponentPropsWithoutRef<"div"> & {
  asChild?: boolean;
  ref?: React.Ref<HTMLDivElement>;
};

/** A rule between items. Like Radix's, a plain element. */
const Separator = ({
  asChild,
  className,
  ref,
  ...props
}: MenuSeparatorProps) => {
  const Component = asChild ? Slot : "div";

  return (
    <Component
      aria-orientation="horizontal"
      className={cn("-m-1 h-px bg-border", className)}
      ref={ref}
      role="separator"
      {...props}
    />
  );
};

const Shortcut = ({
  className,
  look,
  ...props
}: WithLook<React.HTMLAttributes<HTMLSpanElement>>) => (
  <span className={cn(look.shortcut, className)} {...props} />
);

/** The look of the shadcn menus. A menu overrides what differs. */
const DEFAULT_LOOK = {
  check: <Check className="size-4" />,
  checkable:
    "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  chevron: <ChevronRight className="ml-auto size-4" />,
  item: "relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  label: "px-2 py-1.5 text-sm font-semibold text-foreground",
  radio: <Circle className="size-2 fill-current" />,
  shortcut: "ml-auto text-xs tracking-widest text-muted-foreground",
  subTrigger:
    "flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground",
};

type Named<Props extends object> = ((props: Props) => React.ReactNode) & {
  displayName: string;
};

/** The part as a component of its own, so each menu names its copy. */
function named<Props extends object>(
  Part: (props: Props) => React.ReactNode,
  displayName: string,
): Named<Props> {
  const Copy = (props: Props) => <Part {...props} />;
  Copy.displayName = displayName;

  return Copy;
}

/** `named`, with the menu's look filled in. */
function bind<Props extends object>(
  Part: (props: WithLook<Props>) => React.ReactNode,
  look: MenuLook,
  displayName: string,
): Named<Props> {
  const Bound = (props: Props) => <Part {...props} look={look} />;
  Bound.displayName = displayName;

  return Bound;
}

/**
 * The parts every menu shares, named after the menu (`name`) and wearing its
 * look. A menu must give `popup`; the rest falls back to `DEFAULT_LOOK`.
 */
function createMenuParts(
  name: string,
  look: Partial<MenuLook> & Pick<MenuLook, "popup">,
) {
  const merged = resolveLabels<Partial<MenuLook>>(
    { ...DEFAULT_LOOK, labelledByTrigger: false, popup: look.popup },
    look,
  );

  return {
    CheckboxItem: bind(CheckboxItem, merged, `${name}CheckboxItem`),
    Group: named(Group, `${name}Group`),
    Item: bind(Item, merged, `${name}Item`),
    Label: bind(Label, merged, `${name}Label`),
    Popup: bind(Popup, merged, `${name}Popup`),
    Portal: named(Portal, `${name}Portal`),
    RadioGroup: named(RadioGroup, `${name}RadioGroup`),
    RadioItem: bind(RadioItem, merged, `${name}RadioItem`),
    Root: named(Root, name),
    Separator: named(Separator, `${name}Separator`),
    Shortcut: bind(Shortcut, merged, `${name}Shortcut`),
    Sub: named(Sub, `${name}Sub`),
    SubTrigger: bind(SubTrigger, merged, `${name}SubTrigger`),
  };
}

export {
  createMenuParts,
  type FocusModelProps,
  type InheritedButtonProps,
  type MenuCheckboxItemProps,
  MenuContentContext,
  type MenuContentProps,
  MenuDirectionContext,
  type MenuGroupProps,
  type MenuItemProps,
  type MenuLabelProps,
  type MenuLook,
  type MenuPortalProps,
  type MenuRadioGroupProps,
  type MenuRadioItemProps,
  type MenuRootProps,
  type MenuSeparatorProps,
  type MenuSubProps,
  type MenuSubTriggerProps,
  PointerContext,
  selectChecked,
  useMenuContentOptions,
  type WithLook,
};
