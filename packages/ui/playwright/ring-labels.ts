import type { Page } from "playwright";

/** The edges of an element's box, in viewport pixels. */
export type Box = {
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
};

/** The box of every ring item's circle and of its label, in list order. */
export type RingBoxes = {
  readonly circles: readonly Box[];
  readonly labels: readonly Box[];
};

/**
 * Measures the circle and the label of every ring item, in list order. The
 * label is the last `span` inside the item's button.
 *
 * @param page - The page that holds the open menu.
 * @param items - A selector for the item buttons, such as `[role="menuitem"]`.
 */
export async function measureLabels(
  page: Page,
  items: string,
): Promise<{ circles: Box[]; labels: Box[] }> {
  return page.evaluate((selector) => {
    const buttons = [...document.querySelectorAll(selector)];
    const box = (element: Element): Box => {
      const { bottom, left, right, top } = element.getBoundingClientRect();
      return { bottom, left, right, top };
    };
    return {
      circles: buttons.map(box),
      labels: buttons.map((button) => {
        const label = [...button.querySelectorAll("span")].at(-1);
        if (label === undefined) throw new Error("an item has no label");
        return box(label);
      }),
    };
  }, items);
}

const intersects = (first: Box, second: Box): boolean =>
  first.left < second.right &&
  second.left < first.right &&
  first.top < second.bottom &&
  second.top < first.bottom;

/** Whether a label's box reaches into the round face of an item, whose box is its bounding square. */
function reachesCircle(label: Box, circle: Box): boolean {
  const radius = (circle.right - circle.left) / 2;
  const x = circle.left + radius;
  const y = circle.top + radius;
  const nearestX = Math.min(Math.max(x, label.left), label.right);
  const nearestY = Math.min(Math.max(y, label.top), label.bottom);
  return Math.hypot(x - nearestX, y - nearestY) < radius;
}

/**
 * Lists every label that meets a circle or another label. An empty list means
 * each label can be read and no neighbour covers it.
 *
 * @param boxes - What {@link measureLabels} returned.
 * @param context - Starts each message, such as `"5 items"`.
 */
export function labelClashes(
  { circles, labels }: RingBoxes,
  context: string,
): string[] {
  const clashes: string[] = [];
  for (const [index, label] of labels.entries()) {
    for (const [at, circle] of circles.entries()) {
      if (reachesCircle(label, circle))
        clashes.push(`${context}: label ${index + 1} meets circle ${at + 1}`);
    }
    for (const [at, other] of labels.entries()) {
      if (at > index && intersects(label, other))
        clashes.push(`${context}: label ${index + 1} meets label ${at + 1}`);
    }
  }
  return clashes;
}
