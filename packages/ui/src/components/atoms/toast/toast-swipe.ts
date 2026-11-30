/**
 * Swipe to dismiss with the directions the `Toaster` gives, or the ones toward
 * the edge a toast sits on. This takes the press over from ui-sdk's own swipe
 * to use sonner's thresholds, and keeps the guards ui-sdk's swipe has: a press
 * on text a mouse can select does not swipe, and a swipe follows the pointer
 * that pressed and no other.
 */

type SwipeDirection = "bottom" | "left" | "right" | "top";

type SwipeStart = {
  directions: readonly SwipeDirection[];
  element: HTMLElement;
  /** Runs when a swipe goes far or fast enough in a listed direction. */
  onSwipe: () => void;
  /** The pointer that pressed. The moves and the release of another finger are not this swipe's. */
  pointerId: number;
  x: number;
  y: number;
};

type Move = {
  direction: SwipeDirection;
  distance: number;
  dx: number;
  dy: number;
  horizontal: boolean;
};

/** How far, in px, a swipe has to go to dismiss the toast: sonner 1.7.4's `SWIPE_THRESHOLD`. */
const DISTANCE = 20;
/** How fast, in px/ms, a swipe has to go to dismiss the toast over any distance. */
const SPEED = 0.11;

const INTERACTIVE = "a, button, input, textarea, select, [contenteditable]";

/** Whether a value has the shape of a DOM node, in any frame: `instanceof Node` fails for a node from another window. */
function isNode(value: unknown): value is Node {
  return (
    typeof value === "object" &&
    value !== null &&
    "nodeType" in value &&
    typeof value.nodeType === "number"
  );
}

/** The node a caret range starts in, read by shape for the same reason as `isNode`. */
function startOf(range: unknown) {
  return typeof range === "object" &&
    range !== null &&
    "startContainer" in range &&
    isNode(range.startContainer)
    ? range.startContainer
    : undefined;
}

/**
 * The node under a point, where the browser can say which one the caret would
 * land in. Safari has `caretRangeFromPoint` alone, which the lint rules mark as
 * deprecated, so the code looks it up by name. A browser that has both can
 * still answer `caretPositionFromPoint` with nothing, and then the older call
 * gets its turn.
 */
function nodeAt(owner: Document, x: number, y: number) {
  const position =
    typeof owner.caretPositionFromPoint === "function"
      ? owner.caretPositionFromPoint(x, y)
      : undefined;
  if (position) {
    return position.offsetNode;
  }
  const lookup: unknown = Reflect.get(owner, "caretRangeFromPoint");
  if (typeof lookup !== "function") {
    return;
  }
  return startOf(Reflect.apply(lookup, owner, [x, y]));
}

/** Whether the page lets a person select text at `element`: the nearest `user-select` that is not `auto` decides. */
function selectable(element: Element | null): boolean {
  if (!element) {
    return true;
  }
  const style = getComputedStyle(element);
  const value =
    style.getPropertyValue("user-select") ||
    style.getPropertyValue("-webkit-user-select");
  if (value === "none") {
    return false;
  }
  return value && value !== "auto" ? true : selectable(element.parentElement);
}

/** Whether the press lands on a glyph of text that the page lets a person select. */
function pressedText(event: PointerEvent): boolean {
  const { clientX: x, clientY: y, target } = event;
  const owner = target instanceof Element ? target.ownerDocument : document;
  const node = nodeAt(owner, x, y);
  if (node?.nodeType !== Node.TEXT_NODE || !selectable(node.parentElement)) {
    return false;
  }
  const range = owner.createRange();
  range.selectNodeContents(node);
  return [...range.getClientRects()].some(
    (rect) =>
      x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom,
  );
}

/** Whether the page has a text selection. Sonner let a selection stop a swipe. */
function hasSelection(): boolean {
  return (window.getSelection()?.toString() ?? "") !== "";
}

/**
 * Whether a press may start a swipe: not on a button, link or field, and, for a
 * mouse, not on text it could select, so a drag across the title selects it.
 */
function startsSwipe(event: PointerEvent): boolean {
  const { pointerType, target } = event;
  if (target instanceof Element && target.closest(INTERACTIVE)) {
    return false;
  }
  return !(pointerType === "mouse" && pressedText(event));
}

function directionOf(x: number, y: number): SwipeDirection {
  if (Math.abs(x) >= Math.abs(y)) {
    return x > 0 ? "right" : "left";
  }
  return y > 0 ? "bottom" : "top";
}

function measure(x: number, y: number, event: PointerEvent): Move {
  const dx = event.clientX - x;
  const dy = event.clientY - y;
  const direction = directionOf(dx, dy);
  const horizontal = direction === "left" || direction === "right";
  return {
    direction,
    distance: Math.abs(horizontal ? dx : dy),
    dx,
    dy,
    horizontal,
  };
}

function setOffset(element: HTMLElement, x: number, y: number): void {
  element.style.setProperty("--toast-swipe-x", `${x}px`);
  element.style.setProperty("--toast-swipe-y", `${y}px`);
}

function clearSwipe(element: HTMLElement): void {
  element.removeAttribute("data-swiping");
  element.style.removeProperty("--toast-swipe-x");
  element.style.removeProperty("--toast-swipe-y");
}

function dismisses(
  directions: readonly SwipeDirection[],
  move: Move,
  elapsed: number,
): boolean {
  return (
    directions.includes(move.direction) &&
    (move.distance >= DISTANCE || move.distance / Math.max(1, elapsed) > SPEED)
  );
}

/** The move listener of a swipe: the toast follows its pointer along a listed direction. */
function followWith({
  directions,
  element,
  pointerId,
  x,
  y,
}: SwipeStart): (event: PointerEvent) => void {
  return (event) => {
    if (event.pointerId !== pointerId || hasSelection()) {
      return;
    }
    const move = measure(x, y, event);
    const listed = directions.includes(move.direction);
    element.setAttribute("data-swiping", "");
    setOffset(
      element,
      listed && move.horizontal ? move.dx : 0,
      listed && !move.horizontal ? move.dy : 0,
    );
  };
}

/** Ends a swipe: the toast snaps back, unless the release went far or fast enough in a listed direction. */
function settle(
  { directions, element, onSwipe, x, y }: SwipeStart,
  event: PointerEvent,
  elapsed: number,
): void {
  clearSwipe(element);
  if (
    event.type === "pointerup" &&
    !hasSelection() &&
    dismisses(directions, measure(x, y, event), elapsed)
  ) {
    onSwipe();
  }
}

/** Follows the pointer to its release, then dismisses the toast or snaps it back. */
function startSwipe(start: SwipeStart): void {
  const startedAt = performance.now();
  const follow = followWith(start);

  const finish = (event: PointerEvent): void => {
    if (event.pointerId !== start.pointerId) {
      return;
    }
    window.removeEventListener("pointermove", follow);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", finish);
    settle(start, event, performance.now() - startedAt);
  };

  window.addEventListener("pointermove", follow);
  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", finish);
}

export { startsSwipe, startSwipe, type SwipeDirection };
