/**
 * Stand-ins for the browser APIs ui-sdk reads on a popup, for environments
 * that lack them, like jsdom. Each stand-in goes on the one element that lacks
 * the API, so no global changes and a real browser pays one type check.
 */

const guarded = new WeakSet<Element>();

type StandInAnimation = {
  cancel: () => void;
  finished: Promise<void>;
  onfinish?: () => void;
};

/** An animation that has already finished: what a missing `animate` stands in for. */
function finishedAnimation(): StandInAnimation {
  const animation: StandInAnimation = {
    cancel: () => {
      animation.onfinish = undefined;
    },
    finished: Promise.resolve(),
  };
  queueMicrotask(() => animation.onfinish?.());
  return animation;
}

/**
 * Without the Popover API the browser's own rule never shows an open popup:
 * jsdom hides every `[popover]`. Show the element while it stays open (it has
 * the attribute and lacks `hidden`) and nothing else shows it.
 */
function showWhileOpen(element: HTMLElement): void {
  const sync = (): void => {
    element.style.removeProperty("display");
    if (
      element.hasAttribute("popover") &&
      !element.hidden &&
      getComputedStyle(element).display === "none"
    ) {
      element.style.display = "block";
    }
  };
  sync();
  new MutationObserver(sync).observe(element, {
    attributeFilter: ["hidden", "popover"],
  });
}

/**
 * Gives an element the Web Animations entry points ui-sdk reads when it opens
 * or closes a panel, if the environment has none. For a panel that is not a
 * popup, like an accordion's. Safe to call on every render.
 *
 * @param element - The element a part rendered, or `null` on unmount.
 */
export function guardAnimations(element: HTMLElement | null): void {
  if (!element) {
    return;
  }
  if (typeof element.getAnimations !== "function") {
    Object.defineProperty(element, "getAnimations", {
      configurable: true,
      value: () => [],
    });
  }
  if (typeof element.animate !== "function") {
    Object.defineProperty(element, "animate", {
      configurable: true,
      value: finishedAnimation,
      writable: true,
    });
  }
}

/**
 * Gives a popup element the Web Animations entry points and the visibility
 * ui-sdk relies on, when the environment has none. Safe to call on every
 * render: repeat calls on the same element do nothing.
 *
 * @param element - The element a popup part rendered, or `null` on unmount.
 */
export function guardElement(element: HTMLElement | null): void {
  if (!element || guarded.has(element)) {
    return;
  }
  guarded.add(element);
  guardAnimations(element);
  if (typeof element.showPopover !== "function") {
    showWhileOpen(element);
  }
}
