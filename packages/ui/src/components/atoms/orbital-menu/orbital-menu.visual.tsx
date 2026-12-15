import { createRequire } from "node:module";

import { expect } from "@playwright/experimental-ct-react";
import { polarRadius } from "@vllnt/ui-core/spatial";
import type { Page } from "playwright";

import { expectRendered, test } from "../../../../playwright/ct";

import { OrbitPreview, ToolbarPreview } from "./orbital-menu.visual.fixture";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

type Mode = "pointer" | "spatial" | "touch";

const MODES: readonly (readonly [Mode, number])[] = [
  ["pointer", 24],
  ["touch", 44],
  ["spatial", 60],
];

const GAP = 8;
const RING_SIZE = 8;
const BAND = 48;

type Geometry = {
  readonly items: readonly {
    readonly height: number;
    readonly width: number;
    readonly x: number;
    readonly y: number;
  }[];
  readonly origin: { readonly x: number; readonly y: number };
};

async function axeViolations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async () => {
    const results = await window.axe.run(document.body, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });
    return results.violations.map(
      (violation) =>
        `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`,
    );
  });
}

async function setMode(page: Page, mode: Mode): Promise<void> {
  await page.evaluate((value) => {
    document.documentElement.dataset.input = value;
  }, mode);
}

async function setDark(page: Page, dark: boolean): Promise<void> {
  await page.emulateMedia({ colorScheme: dark ? "dark" : "light" });
  await page.evaluate((isDark) => {
    document.documentElement.classList.toggle("dark", isDark);
  }, dark);
}

/** Measures every item's circle and the centre of the hub, which is where each ring is centred. */
async function measure(page: Page): Promise<Geometry> {
  return page.evaluate(() => {
    const hub = document.querySelector("[data-hub]");
    if (hub === null) throw new Error("no hub on the page");
    const centre = hub.getBoundingClientRect();
    return {
      items: [...document.querySelectorAll('[role="toolbar"] button')].map(
        (item) => {
          const box = item.getBoundingClientRect();
          return {
            height: box.height,
            width: box.width,
            x: box.x + box.width / 2,
            y: box.y + box.height / 2,
          };
        },
      ),
      origin: {
        x: centre.x + centre.width / 2,
        y: centre.y + centre.height / 2,
      },
    };
  });
}

type Box = {
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
};

/** The box of every item's circle and of every item's label, in list order. */
async function measureLabels(
  page: Page,
): Promise<{ readonly circles: Box[]; readonly labels: Box[] }> {
  return page.evaluate(() => {
    const buttons = [...document.querySelectorAll('[role="toolbar"] button')];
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
  });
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

/** Whether a press at the middle and at four points inside each item's circle lands on that item. */
async function pressesLand(page: Page): Promise<boolean[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[role="toolbar"] button')].map((item) => {
      const box = item.getBoundingClientRect();
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      const reach = (box.width / 2) * 0.8;
      return [
        [0, 0],
        [reach, 0],
        [-reach, 0],
        [0, reach],
        [0, -reach],
      ].every(([dx, dy]) => {
        const hit = document.elementFromPoint(x + (dx ?? 0), y + (dy ?? 0));
        return hit !== null && item.contains(hit);
      });
    }),
  );
}

/**
 * The radius each item should sit at, in list order: a ring of up to eight at
 * the larger of `polarRadius` for its size and one step beyond the ring inside
 * it, where a step is `targetMin` plus the gap. Each ring past the first adds
 * a band of 2rem (32 px) for the labels of the ring inside it.
 */
function expectedRadii(count: number, targetMin: number): number[] {
  const step = targetMin + GAP;
  return Array.from({ length: Math.ceil(count / RING_SIZE) }, (_, ring) =>
    Math.min(RING_SIZE, count - ring * RING_SIZE),
  ).reduce<{ inner: number; radii: number[] }>(
    ({ inner, radii }, size, ring) => {
      const radius = Math.max(
        inner + step + (ring === 0 ? 0 : BAND),
        polarRadius({ count: size, gap: GAP, targetMin }),
      );
      return {
        inner: radius,
        radii: [...radii, ...Array.from({ length: size }, () => radius)],
      };
    },
    { inner: 0, radii: [] },
  ).radii;
}

test.describe("OrbitalMenu Visual", () => {
  for (const [mode, targetMin] of MODES) {
    test(`each item is ${targetMin} px wide and takes a press across it at data-input ${mode}`, async ({
      mount,
      page,
    }) => {
      const component = await mount(<OrbitPreview count={10} />);
      await expectRendered(component);
      await setMode(page, mode);
      const { items } = await measure(page);
      expect(items).toHaveLength(10);
      for (const item of items) {
        expect(item.width).toBeCloseTo(targetMin, 0);
        expect(item.height).toBeCloseTo(targetMin, 0);
      }
      expect(await pressesLand(page)).toEqual(Array(10).fill(true));
    });
  }

  for (const [mode, targetMin] of MODES) {
    test(`the CSS radius is within half a pixel of polarRadius for 1 to 16 items at data-input ${mode}`, async ({
      mount,
      page,
    }) => {
      const component = await mount(<OrbitPreview count={1} />);
      await setMode(page, mode);
      for (let count = 1; count <= 16; count += 1) {
        await component.update(<OrbitPreview count={count} />);
        const { items, origin } = await measure(page);
        expect(items).toHaveLength(count);
        const expected = expectedRadii(count, targetMin);
        for (const [index, item] of items.entries()) {
          expect(Math.hypot(item.x - origin.x, item.y - origin.y)).toBeCloseTo(
            expected[index] ?? Number.NaN,
            0,
          );
        }
      }
    });
  }

  for (const [mode, targetMin] of MODES) {
    test(`no two circles overlap, 1 to 16 items, at data-input ${mode}`, async ({
      mount,
      page,
    }) => {
      const component = await mount(<OrbitPreview count={1} />);
      await setMode(page, mode);
      for (let count = 2; count <= 16; count += 1) {
        await component.update(<OrbitPreview count={count} />);
        const { items } = await measure(page);
        for (const [index, first] of items.entries()) {
          for (const second of items.slice(index + 1)) {
            expect(
              Math.hypot(first.x - second.x, first.y - second.y),
            ).toBeGreaterThanOrEqual(targetMin + GAP - 0.5);
          }
        }
      }
    });
  }

  for (const [mode] of MODES) {
    test(`no label touches a circle or another label, 1 to 16 items, at data-input ${mode}`, async ({
      mount,
      page,
    }) => {
      const component = await mount(<OrbitPreview count={1} />);
      await setMode(page, mode);
      for (let count = 1; count <= 2 * RING_SIZE; count += 1) {
        await component.update(<OrbitPreview count={count} />);
        const { circles, labels } = await measureLabels(page);
        expect(labels).toHaveLength(count);
        const clashes: string[] = [];
        for (const [index, label] of labels.entries()) {
          for (const [at, circle] of circles.entries()) {
            if (reachesCircle(label, circle))
              clashes.push(
                `${count} items: label ${index + 1} meets circle ${at + 1}`,
              );
          }
          for (const [at, other] of labels.entries()) {
            if (at > index && intersects(label, other))
              clashes.push(
                `${count} items: label ${index + 1} meets label ${at + 1}`,
              );
          }
        }
        expect(clashes).toEqual([]);
      }
    });
  }

  test("an item rises above the others while it is hovered, focused or waiting", async ({
    mount,
    page,
  }) => {
    const component = await mount(<OrbitPreview count={16} />);
    await expectRendered(component);
    await setMode(page, "touch");
    const item = (name: string) =>
      component.getByRole("button", { exact: true, name });
    await expect(item("Item 1")).toHaveCSS("z-index", "auto");
    await item("Item 1").hover();
    await expect(item("Item 1")).toHaveCSS("z-index", "10");
    await page.mouse.move(0, 0);
    await page.keyboard.press("Tab");
    await expect(item("Item 1")).toHaveCSS("z-index", "10");
    await page.keyboard.press("ArrowRight");
    await expect(item("Item 1")).toHaveCSS("z-index", "auto");
    await expect(item("Item 2")).toHaveCSS("z-index", "10");
  });

  test("a second ring starts when the ninth item arrives", async ({
    mount,
    page,
  }) => {
    const component = await mount(<OrbitPreview count={8} />);
    await expectRendered(component);
    const eight = await measure(page);
    await component.update(<OrbitPreview count={9} />);
    const nine = await measure(page);
    const outer = (geometry: Geometry): number =>
      Math.max(
        ...geometry.items.map((item) =>
          Math.hypot(item.x - geometry.origin.x, item.y - geometry.origin.y),
        ),
      );
    expect(outer(nine)).toBeGreaterThan(outer(eight) + 24);
  });

  test("Tab enters on one item, the arrow keys, Home and End move across rings and wrap", async ({
    mount,
    page,
  }) => {
    const component = await mount(<OrbitPreview count={10} />);
    await expectRendered(component);
    const item = (name: string) =>
      component.getByRole("button", { exact: true, name });
    await page.keyboard.press("Tab");
    await expect(item("Item 1")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(component.getByRole("toolbar").locator(":focus")).toHaveCount(
      0,
    );
    await item("Item 8").focus();
    await page.keyboard.press("ArrowRight");
    await expect(item("Item 9")).toBeFocused();
    await page.keyboard.press("End");
    await expect(item("Item 10")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(item("Item 1")).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(item("Item 10")).toBeFocused();
    await page.keyboard.press("Home");
    await expect(item("Item 1")).toBeFocused();
  });

  test("Enter and Space run the focused item and the toolbar stays", async ({
    mount,
    page,
  }) => {
    const component = await mount(<OrbitPreview count={4} />);
    await expectRendered(component);
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(component.getByText("Last action: item-2")).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press(" ");
    await expect(component.getByText("Last action: item-3")).toBeVisible();
    await expect(component.getByRole("toolbar")).toBeVisible();
  });

  test("Escape asks the app to dismiss and the toolbar stays on screen", async ({
    mount,
    page,
  }) => {
    const component = await mount(<OrbitPreview count={4} />);
    await expectRendered(component);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Escape");
    await expect(component.getByText("Dismissed: 1")).toBeVisible();
    await expect(component.getByRole("toolbar")).toBeVisible();
    await expect(
      component.getByRole("button", { exact: true, name: "Item 1" }),
    ).toBeFocused();
  });

  test("a click runs an item, a toggle flips and shows it, and a danger item runs at once", async ({
    mount,
    page,
  }) => {
    const component = await mount(<ToolbarPreview />);
    await expectRendered(component);
    await page.addStyleTag({
      content: "*, *::before, *::after { transition: none !important; }",
    });
    const item = (name: string) =>
      component.getByRole("button", { exact: true, name });
    const fill = (name: string) =>
      item(name).evaluate((node) => getComputedStyle(node).backgroundColor);
    await expect(item("Archive")).toBeDisabled();
    await expect(item("Pin")).toHaveAttribute("aria-pressed", "false");
    const rest = await fill("Pin");
    await item("Pin").click();
    await expect(item("Pin")).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => fill("Pin")).not.toBe(rest);
    const pressed = await fill("Pin");
    await page.mouse.move(0, 0);
    await expect.poll(() => fill("Pin")).toBe(pressed);
    await expect(component.getByText("Last action: pin")).toBeVisible();
    await item("Delete").click();
    await expect(component.getByText("Last action: delete")).toBeVisible();
    await expect(component.getByRole("toolbar")).toBeVisible();
  });

  test("the arrow keys skip a disabled item", async ({ mount, page }) => {
    const component = await mount(<ToolbarPreview />);
    await expectRendered(component);
    const item = (name: string) =>
      component.getByRole("button", { exact: true, name });
    await item("Paste").focus();
    await page.keyboard.press("ArrowRight");
    await expect(item("Pin")).toBeFocused();
  });

  for (const dark of [false, true]) {
    test(`the toolbar has no axe violations in the ${dark ? "dark" : "light"} theme`, async ({
      mount,
      page,
    }) => {
      const component = await mount(<ToolbarPreview />);
      await expectRendered(component);
      await setDark(page, dark);
      await expect(
        component.getByRole("toolbar", { name: "Canvas tools" }),
      ).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);
    });
  }
});

test.describe("OrbitalMenu Visual on a phone", () => {
  test.use({ hasTouch: true, viewport: { height: 667, width: 375 } });

  test("eight items and their labels fit a 375 px screen and a tap runs one", async ({
    mount,
    page,
  }) => {
    const component = await mount(<OrbitPreview count={8} />);
    await expectRendered(component);
    await setMode(page, "touch");
    const { circles, labels } = await measureLabels(page);
    for (const box of [...circles, ...labels]) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(375);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
    await component.getByRole("button", { exact: true, name: "Item 3" }).tap();
    await expect(component.getByText("Last action: item-3")).toBeVisible();
    await expect(component.getByRole("toolbar")).toBeVisible();
  });

  test("sixteen items fit a 375 px screen, though four labels pass its edge, and a tap runs an outer one", async ({
    mount,
    page,
  }) => {
    const component = await mount(<OrbitPreview count={16} />);
    await expectRendered(component);
    await setMode(page, "touch");
    const { circles, labels } = await measureLabels(page);
    expect(circles).toHaveLength(16);
    for (const box of circles) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(375);
    }
    const clipped = labels.flatMap((box, index) =>
      box.left < 0 || box.right > 375 ? [index + 1] : [],
    );
    expect(clipped).toEqual([10, 11, 14, 15]);
    await component
      .getByRole("button", { exact: true, name: "Item 12" })
      .tap();
    await expect(component.getByText("Last action: item-12")).toBeVisible();
  });
});
