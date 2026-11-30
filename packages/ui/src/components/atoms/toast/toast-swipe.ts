/**
 * Swipe to dismiss with the directions the `Toaster`'s `swipeDirections` lists.
 * ui-sdk swipes toward the edge of the region by itself, so a `Toaster` that
 * lists directions takes the swipe over, with sonner's thresholds.
 */

type SwipeDirection = "bottom" | "left" | "right" | "top";

type SwipeStart = {
  directions: readonly SwipeDirection[];
  element: HTMLElement;
  /** Runs when a swipe goes far or fast enough in a listed direction. */
  onSwipe: () => void;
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

/** Whether a press at `target` may start a swipe: not on a button, link or field. */
function startsSwipe(target: EventTarget | null): boolean {
  return !(target instanceof Element && target.closest(INTERACTIVE));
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

/** Follows the pointer to its release, then dismisses the toast or snaps it back. */
function startSwipe({ directions, element, onSwipe, x, y }: SwipeStart): void {
  const startedAt = performance.now();

  const follow = (event: PointerEvent): void => {
    const move = measure(x, y, event);
    const listed = directions.includes(move.direction);
    element.setAttribute("data-swiping", "");
    setOffset(
      element,
      listed && move.horizontal ? move.dx : 0,
      listed && !move.horizontal ? move.dy : 0,
    );
  };

  const finish = (event: PointerEvent): void => {
    window.removeEventListener("pointermove", follow);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", finish);
    clearSwipe(element);
    const elapsed = performance.now() - startedAt;
    if (
      event.type === "pointerup" &&
      dismisses(directions, measure(x, y, event), elapsed)
    ) {
      onSwipe();
    }
  };

  window.addEventListener("pointermove", follow);
  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", finish);
}

export { startsSwipe, startSwipe, type SwipeDirection };
