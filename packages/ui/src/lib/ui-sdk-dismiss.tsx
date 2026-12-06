import * as React from "react";

/**
 * Radix's dismissal callbacks on ui-sdk popups.
 *
 * Radix put `onEscapeKeyDown`, `onPointerDownOutside` and the like on the
 * content, and `event.preventDefault()` kept the popup open. ui-sdk reports
 * every dismissal to the root's `onOpenChange(open, details)`, and
 * `details.cancel()` keeps it open. So the content hands its callbacks to the
 * root, and the root runs them when the popup closes:
 *
 *   // root
 *   const dismiss = useDismissRoot((open) => onOpenChange?.(open));
 *   <DismissContext value={dismiss.ref}>
 *     <PopupRoot onOpenChange={dismiss.handleOpenChange} />
 *   </DismissContext>
 *
 *   // content
 *   useRegisterDismissHandlers({ onEscapeKeyDown, onPointerDownOutside });
 *
 * A root that keeps its callbacks some other way (a menu also needs `loop`)
 * calls `runDismissHandlers` itself.
 */

/**
 * Radix's outside events: the DOM event that caused them sits in
 * `detail.originalEvent`.
 */
type PointerDownOutsideEvent = CustomEvent<{ originalEvent: PointerEvent }>;
type FocusOutsideEvent = CustomEvent<{ originalEvent: FocusEvent }>;

/** The Radix callbacks a content takes; each may call `preventDefault()`. */
type DismissHandlers = {
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  onFocusOutside?: (event: FocusOutsideEvent) => void;
  onInteractOutside?: (
    event: FocusOutsideEvent | PointerDownOutsideEvent,
  ) => void;
  onPointerDownOutside?: (event: PointerDownOutsideEvent) => void;
};

/**
 * The mouse press that each synthetic `pointerup` ends (see
 * {@link useEndPressAtOnce}). A Radix outside event carries the press that
 * started the dismissal, not the release that ui-sdk closes on.
 */
const endedPresses = new WeakMap<Event, PointerEvent>();

/** The presses that already got their synthetic `pointerup`, one per press whatever the number of dialogs. */
const releasedPresses = new WeakSet<Event>();

/**
 * The last touch press. ui-sdk closes a popup for a touch press on its click,
 * and Radix's outside event carried the pointer down of that press, so
 * {@link runDismissHandlers} gives the callbacks this one in place of the click.
 */
const touchPress: { current?: PointerEvent } = {};

/** The owners that want touch presses recorded; one listener serves them all. */
const touchWatchers = new Set<object>();

function recordTouchPress(press: PointerEvent): void {
  touchPress.current = press.pointerType === "touch" ? press : undefined;
}

/**
 * Records every touch press on the document while `owner` watches. When the
 * last owner stops, the record goes too, so it holds no detached target.
 *
 * @param owner - Whoever needs the record, like a popup root.
 * @returns A function that stops the watch.
 */
function watchTouchPresses(owner: object): () => void {
  touchWatchers.add(owner);
  document.addEventListener("pointerdown", recordTouchPress, { capture: true });

  return () => {
    touchWatchers.delete(owner);
    if (touchWatchers.size === 0) {
      document.removeEventListener("pointerdown", recordTouchPress, {
        capture: true,
      });
      touchPress.current = undefined;
    }
  };
}

/**
 * Records touch presses for as long as the calling component stays mounted, for a part
 * that passes outside events to {@link runDismissHandlers} without
 * {@link useDismissRoot}, like the navigation menu's root.
 *
 * Building block for the registry shim of `navigation-menu`, with no promise of
 * stability.
 */
function useTouchPressRecord(): void {
  const owner = React.useRef({});
  React.useEffect(() => watchTouchPresses(owner.current), []);
}

/**
 * The press an outside event reports in `detail.originalEvent`, as Radix
 * passed it: the pointer down of a touch press (ui-sdk reports its click),
 * the pointer down of a mouse press that {@link useEndPressAtOnce} released
 * (ui-sdk reports the release), and the event itself otherwise.
 */
function pressBehind(event: Event): Event {
  return (
    endedPresses.get(event) ??
    (event.type === "click" ? touchPress.current : undefined) ??
    event
  );
}

/** What ui-sdk hands `onOpenChange` besides the new state. */
type DismissDetails = {
  cancel: () => void;
  canceled: boolean;
  event?: Event;
  reason: string;
};

/**
 * Runs Radix-style `handlers` on `event` and tells whether one of them called
 * `preventDefault()`. ui-sdk calls it on the event itself first, so
 * `defaultPrevented` cannot tell. `overrides` replace properties the handlers
 * read, such as the `detail` of a Radix outside event.
 */
function callPreventDefault<Handled extends Event>(
  event: Handled,
  handlers: (((event: Handled) => void) | undefined)[],
  overrides: Record<string, unknown> = {},
): boolean {
  let prevented = false;
  const watched = new Proxy(event, {
    get(target, key) {
      if (typeof key === "string" && Object.hasOwn(overrides, key)) {
        return overrides[key];
      }
      if (key === "preventDefault") {
        return () => {
          prevented = true;
          target.preventDefault();
        };
      }
      const value: unknown = Reflect.get(target, key);

      return typeof value === "function"
        ? (value as (...arguments_: unknown[]) => unknown).bind(target)
        : value;
    },
  });
  handlers.forEach((handler) => handler?.(watched));

  return prevented;
}

/**
 * Runs the callbacks that match why the popup closes, with the DOM event
 * ui-sdk reports, and keeps the popup open when one calls `preventDefault()`.
 * Outside callbacks also find that event in `detail.originalEvent`, as Radix
 * passed it.
 */
function runDismissHandlers(
  handlers: DismissHandlers,
  {
    cancel,
    event,
    reason,
  }: Pick<DismissDetails, "cancel" | "event" | "reason">,
): void {
  if (!event) {
    return;
  }
  const matching = {
    "escape-key": [handlers.onEscapeKeyDown],
    "focus-out": [handlers.onFocusOutside, handlers.onInteractOutside],
    "outside-press": [
      handlers.onPointerDownOutside,
      handlers.onInteractOutside,
    ],
  }[reason as "escape-key" | "focus-out" | "outside-press"] as
    | ((event: Event) => void)[]
    | undefined;
  const overrides =
    reason === "escape-key"
      ? {}
      : { detail: { originalEvent: pressBehind(event) } };
  if (matching && callPreventDefault(event, matching, overrides)) {
    cancel();
  }
}

/** Where a content hands its callbacks to the root that owns the open state. */
const DismissContext =
  /* @__PURE__ */ React.createContext<null | React.RefObject<DismissHandlers>>(
    null,
  );

/**
 * The roots that asked to close in the current tick. ui-sdk returns focus to
 * the trigger while the panel still reads `data-state="open"`, and that focus
 * is no "focus outside".
 */
const closingRoots = new WeakSet<object>();

/**
 * Where a dialog root keeps its focus-move flag, for the popups under it to
 * read. Give it a `useRef(false)`. See {@link useDialogFocusMove}.
 */
const DialogFocusMoveContext =
  /* @__PURE__ */ React.createContext<null | React.RefObject<boolean>>(null);

/**
 * Raises a flag for the rest of the current task.
 *
 * @param flag - The flag to raise.
 * @returns A function that lowers the flag and cancels the timer.
 */
function raiseUntilTaskEnds(flag: React.RefObject<boolean>): () => void {
  flag.current = true;
  const timer = setTimeout(() => {
    flag.current = false;
  });

  return () => {
    clearTimeout(timer);
    flag.current = false;
  };
}

/**
 * Calls `onClose` once the panel stops reading `data-state="open"`.
 *
 * @param panel - The panel element.
 * @param onClose - What to run when the panel closes.
 * @returns A function that stops the watch.
 */
function watchPanelClose(panel: HTMLElement, onClose: () => void): () => void {
  const observer = new MutationObserver(() => {
    if (panel.getAttribute("data-state") !== "open") {
      observer.disconnect();
      onClose();
    }
  });
  observer.observe(panel, { attributeFilter: ["data-state"] });

  return () => {
    observer.disconnect();
  };
}

/**
 * Raises `moving` for the first focus that lands in the panel each time it
 * opens. A panel that stays mounted while closed (`forceMount`) opens again
 * with the same element, so closing it re-arms the flag. Focus that reaches a
 * closed panel raises nothing.
 *
 * @param panel - The panel element, once rendered.
 * @param moving - The flag the dialog root holds.
 * @returns A function that stops listening and lowers the flag.
 */
function raiseOnFirstFocus(
  panel: React.RefObject<HTMLElement | null>,
  moving: React.RefObject<boolean>,
): () => void {
  let flagged: HTMLElement | null = null;
  let lower: (() => void) | undefined;
  let unwatch: (() => void) | undefined;
  const flag = (event: FocusEvent): void => {
    const element = panel.current;
    if (
      !element ||
      element === flagged ||
      element.getAttribute("data-state") !== "open" ||
      !(event.target instanceof Node) ||
      !element.contains(event.target)
    ) {
      return;
    }
    flagged = element;
    lower = raiseUntilTaskEnds(moving);
    unwatch?.();
    unwatch = watchPanelClose(element, () => {
      flagged = null;
    });
  };
  document.addEventListener("focusin", flag, { capture: true });

  return () => {
    document.removeEventListener("focusin", flag, { capture: true });
    unwatch?.();
    lower?.();
  };
}

/**
 * The panel's side of {@link DialogFocusMoveContext}. A popup that is already
 * open when its dialog takes focus (`<Popover defaultOpen>` in a dialog) would
 * otherwise close on that first move, which lands outside the popup and is no
 * choice of the user. The first focus that lands in a panel, whoever moves it
 * (ui-sdk's own initial focus, a touch open, a caller's `initialFocus`, an
 * `autoFocus` field), flags the move until its event has gone through, and the
 * popups' roots keep their popup open meanwhile. A later focus move out of the
 * popup still closes it. A panel that stays mounted while closed flags again
 * each time it opens.
 *
 * The listener sits on the document in the capture phase, ahead of ui-sdk's
 * own. It starts in a layout effect, which runs before the microtask in which
 * ui-sdk moves focus. Unmounting the panel stops the listener and clears the
 * flag.
 *
 * @param panel - The panel element, once rendered.
 */
function useDialogFocusMove(panel: React.RefObject<HTMLElement | null>): void {
  const moving = React.use(DialogFocusMoveContext);
  React.useLayoutEffect(
    () => (moving ? raiseOnFirstFocus(panel, moving) : undefined),
    [moving, panel],
  );
}

/** Hands the content's callbacks to the root, which runs them on dismissal. */
function useRegisterDismissHandlers(handlers: DismissHandlers): void {
  const registryRef = React.use(DismissContext);
  React.useEffect(() => {
    if (registryRef) {
      registryRef.current = handlers;
    }
  });
}

/** The element {@link restoreFocus} gave focus back to, until it loses it. */
let restoredFocus: HTMLElement | undefined;

/**
 * Gives focus back to `element` as a closing popup does, the way ui-sdk
 * returns it: a tooltip or hover card around `element` does not open for it.
 * A plain `focus()` right after Enter counts as focus from the keyboard, which
 * opens them. This holds until `element` loses focus, so focus the keyboard
 * brings back later opens them as usual. Like a plain `focus()`, it scrolls
 * `element` into view when the page scrolled it out while the popup was open.
 *
 * @param element - Where focus goes back, like the popup's trigger.
 * @example
 * ```tsx
 * function close() {
 *   setOpen(false);
 *   if (triggerRef.current) restoreFocus(triggerRef.current);
 * }
 * ```
 */
function restoreFocus(element: HTMLElement): void {
  restoredFocus = element;
  element.addEventListener(
    "blur",
    () => {
      if (restoredFocus === element) {
        restoredFocus = undefined;
      }
    },
    { once: true },
  );
  element.focus();
  if (document.activeElement !== element) {
    restoredFocus = undefined;
  }
}

/**
 * The root's side: the `ref` for `DismissContext`, and an `onOpenChange` for
 * the ui-sdk root. It runs the registered callbacks when the popup closes and
 * calls `onOpenChange` unless one of them kept the popup open. A popup inside a
 * dialog also stays open when the dialog's own focus move closes it (see
 * {@link useDialogFocusMove}), and one that opens on focus stays closed for
 * focus that {@link restoreFocus} gave back.
 */
function useDismissRoot<Details extends DismissDetails = DismissDetails>(
  onOpenChange?: (open: boolean, details: Details) => void,
) {
  const ref = React.useRef<DismissHandlers>({});
  const dialogMove = React.use(DialogFocusMoveContext);
  useTouchPressRecord();

  return {
    handleOpenChange: (open: boolean, details: Details) => {
      const keepsOpen =
        !open && details.reason === "focus-out" && dialogMove?.current;
      const keepsClosed =
        open &&
        details.reason === "trigger-focus" &&
        restoredFocus !== undefined &&
        restoredFocus === document.activeElement;
      if (keepsOpen || keepsClosed) {
        details.cancel();

        return;
      }
      if (!open) {
        runDismissHandlers(ref.current, details);
      }
      if (!details.canceled) {
        if (!open) {
          closingRoots.add(ref);
          queueMicrotask(() => {
            closingRoots.delete(ref);
          });
        }
        onOpenChange?.(open, details);
      }
    },
    ref,
  };
}

/**
 * Calls `onFocusOutside` and the focus half of `onInteractOutside` when focus
 * moves out of an open modal panel, as Radix did. ui-sdk reports no such
 * dismissal for a dialog: its focus trap pulls focus back, and a modal never
 * closes on it, so the callbacks observe and nothing more.
 *
 * Give the panel the returned capture handler. It tells focus inside the
 * panel's React tree, a nested dialog in a portal included, from focus outside.
 * Each `focusin` starts from "outside" (a capture listener on the document
 * resets the flag before React runs the handler), so an element that left the
 * page with focus, which fires no `blur`, leaves nothing stale behind.
 *
 * @param handlers - The callbacks the panel took.
 * @param panel - The panel element, once rendered, with `data-state="open"` while open.
 */
function useFocusOutside(
  { onFocusOutside, onInteractOutside }: DismissHandlers,
  panel: () => HTMLElement | null,
): {
  onFocusCapture: () => void;
} {
  const registry = React.use(DismissContext);
  const inside = React.useRef(false);
  const latest = React.useRef({ onFocusOutside, onInteractOutside, panel });
  React.useEffect(() => {
    latest.current = { onFocusOutside, onInteractOutside, panel };
  });
  React.useEffect(() => {
    const reset = (): void => {
      inside.current = false;
    };
    const listen = (event: FocusEvent): void => {
      const { current } = latest;
      if (current.panel()?.getAttribute("data-state") !== "open") {
        return;
      }
      if (inside.current || (registry && closingRoots.has(registry))) {
        return;
      }
      const outside: FocusOutsideEvent = new CustomEvent(
        "dismissableLayer.focusOutside",
        { cancelable: true, detail: { originalEvent: event } },
      );
      current.onFocusOutside?.(outside);
      current.onInteractOutside?.(outside);
    };
    document.addEventListener("focusin", reset, { capture: true });
    document.addEventListener("focusin", listen);

    return () => {
      document.removeEventListener("focusin", reset, { capture: true });
      document.removeEventListener("focusin", listen);
    };
  }, [registry]);

  return {
    onFocusCapture: () => {
      inside.current = true;
    },
  };
}

/**
 * Closes a modal dialog as a mouse press outside it starts, as Radix did. A
 * touch press still closes it on its click, as in Radix. ui-sdk's dialog takes
 * no option for this: its layer records an outside press on the pointer down
 * and closes on the pointer up, so that a text selection dragged out of a
 * field does not close the dialog.
 *
 * The layer has seen the press by the time it reaches the document, and has
 * cancelled it when it records a modal outside press. This listener then
 * sends the layer the `pointerup` that ends that press. The layer closes the
 * dialog (or its handlers keep it open) the way it does for a real release,
 * which then finds no press left to end. A press on the panel gets nothing,
 * though a popup inside the dialog may have cancelled it: that press falls
 * inside the dialog. A press the layer ignores gets nothing either.
 *
 * The release goes to the root element of the page, without bubbling, so the
 * elements and the React handlers of the page never see it. The capture
 * listeners of the window and the document do, and ui-sdk's layer is one of
 * them. A listener on the `<html>` element itself hears it too, in the target
 * phase, as an untrusted `pointerup` ahead of the press. Where the browser has
 * no `PointerEvent`, the dialog closes on the real release.
 *
 * @param panel - The panel element, once rendered, with `data-state="open"` while open.
 */
function useEndPressAtOnce(panel: React.RefObject<HTMLElement | null>): void {
  React.useEffect(() => {
    const end = (press: PointerEvent): void => {
      const target = press.composedPath()[0];
      const element = panel.current;
      if (
        typeof PointerEvent === "undefined" ||
        !target ||
        !press.defaultPrevented ||
        press.pointerType === "touch" ||
        releasedPresses.has(press) ||
        element?.getAttribute("data-state") !== "open" ||
        (target instanceof Node && element.contains(target))
      ) {
        return;
      }
      releasedPresses.add(press);
      const release = new PointerEvent("pointerup", {
        button: press.button,
        clientX: press.clientX,
        clientY: press.clientY,
        isPrimary: press.isPrimary,
        pointerId: press.pointerId,
        pointerType: press.pointerType,
        view: press.view,
      });
      endedPresses.set(release, press);
      element.ownerDocument.documentElement.dispatchEvent(release);
    };
    document.addEventListener("pointerdown", end, { capture: true });

    return () => {
      document.removeEventListener("pointerdown", end, { capture: true });
    };
  }, [panel]);
}

/**
 * Keeps a modal dialog open for a Ctrl+left click, which opens the context
 * menu on macOS, as Radix's did. ui-sdk's dialog layer already ignores every
 * button but the left one, so a right click never reaches this. Call it from
 * the `onPointerDownOutside` of the dialog's panel.
 */
function keepOpenForCtrlClick(event: PointerDownOutsideEvent): void {
  const { button, ctrlKey } = event.detail.originalEvent;
  if (button === 0 && ctrlKey) {
    event.preventDefault();
  }
}

export {
  callPreventDefault,
  DialogFocusMoveContext,
  DismissContext,
  type DismissDetails,
  type DismissHandlers,
  type FocusOutsideEvent,
  keepOpenForCtrlClick,
  type PointerDownOutsideEvent,
  restoreFocus,
  runDismissHandlers,
  useDialogFocusMove,
  useDismissRoot,
  useEndPressAtOnce,
  useFocusOutside,
  useRegisterDismissHandlers,
  useTouchPressRecord,
};
