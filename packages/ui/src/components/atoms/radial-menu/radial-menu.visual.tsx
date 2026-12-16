import { createRequire } from "node:module";

import { expect } from "@playwright/experimental-ct-react";
import { polarRadius } from "@vllnt/ui-core/spatial";
import type { Locator, Page } from "playwright";

import { expectRendered, test } from "../../../../playwright/ct";
import {
  labelClashes,
  measureLabels,
} from "../../../../playwright/ring-labels";

import {
  DangerPreview,
  RingPreview,
  TriggerPreview,
} from "./radial-menu.visual.fixture";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

type Mode = "pointer" | "spatial" | "touch";

const MODES: readonly (readonly [Mode, number])[] = [
  ["pointer", 24],
  ["touch", 44],
  ["spatial", 60],
];

const GAP = 8;
const MAX_ITEMS = 8;
const ITEMS = '[role="menuitem"]';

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

/** Waits for the enter animation, which scales the whole ring, so a measure reads the settled ring. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    void document.body.offsetWidth;
    await Promise.all(
      document
        .getAnimations()
        .map((animation) => animation.finished.catch(() => undefined)),
    );
  });
}

/**
 * Sends the spoken "delete" from the fixture once the menu has run its mount effects. `mount`
 * can resolve before they run, and an intent that comes first has no target, so the item never
 * arms. The menu moves focus to its first item in the same effect pass that registers the
 * target, so a focused item says the target is there.
 */
async function sayDelete(component: Locator): Promise<void> {
  await expect(component.getByRole("menuitem", { name: "Copy" })).toBeFocused();
  await component
    .getByRole("button", { name: "Say delete" })
    .dispatchEvent("click");
}

async function setMode(page: Page, mode: Mode): Promise<void> {
  await page.evaluate((value) => {
    document.documentElement.dataset.input = value;
  }, mode);
  await settle(page);
}

async function measure(page: Page): Promise<Geometry> {
  return page.evaluate(() => {
    const menu = document.querySelector('[role="menu"]');
    if (menu === null) throw new Error("no menu on the page");
    const { x, y } = menu.getBoundingClientRect();
    return {
      items: [...document.querySelectorAll('[role="menuitem"]')].map((item) => {
        const box = item.getBoundingClientRect();
        return {
          height: box.height,
          width: box.width,
          x: box.x + box.width / 2,
          y: box.y + box.height / 2,
        };
      }),
      origin: { x, y },
    };
  });
}

/** Whether a press at the middle and at four points inside each item's circle lands on that item. */
async function pressesLand(page: Page): Promise<boolean[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[role="menuitem"]')].map((item) => {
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

test.describe("RadialMenu Visual", () => {
  for (const [mode, targetMin] of MODES) {
    test(`each item is ${targetMin} px wide and takes a press across it at data-input ${mode}`, async ({
      mount,
      page,
    }) => {
      const component = await mount(<RingPreview count={6} />);
      await expectRendered(component);
      await setMode(page, mode);
      const { items } = await measure(page);
      expect(items).toHaveLength(6);
      for (const item of items) {
        expect(item.width).toBeCloseTo(targetMin, 0);
        expect(item.height).toBeCloseTo(targetMin, 0);
      }
      expect(await pressesLand(page)).toEqual(Array(6).fill(true));
    });
  }

  for (const [mode, targetMin] of MODES) {
    test(`the CSS radius equals polarRadius for 1 to 8 items at data-input ${mode}`, async ({
      mount,
      page,
    }) => {
      const component = await mount(<RingPreview count={1} />);
      await setMode(page, mode);
      for (let count = 1; count <= 8; count += 1) {
        await component.update(<RingPreview count={count} />);
        await settle(page);
        const { items, origin } = await measure(page);
        expect(items).toHaveLength(count);
        const expected = polarRadius({ count, gap: GAP, targetMin });
        for (const item of items) {
          expect(Math.hypot(item.x - origin.x, item.y - origin.y)).toBeCloseTo(
            expected,
            0,
          );
        }
      }
    });
  }

  test("an arc keeps the radius polarRadius gives for its sweep", async ({
    mount,
    page,
  }) => {
    const component = await mount(
      <RingPreview count={4} startAngle={-60} sweep={180} />,
    );
    await expectRendered(component);
    await settle(page);
    const { items, origin } = await measure(page);
    const expected = polarRadius({
      count: 4,
      gap: GAP,
      sweep: 180,
      targetMin: 24,
    });
    for (const item of items) {
      expect(Math.hypot(item.x - origin.x, item.y - origin.y)).toBeCloseTo(
        expected,
        0,
      );
    }
  });

  for (const [mode, targetMin] of MODES) {
    test(`no two circles overlap, 1 to 8 items, at data-input ${mode}`, async ({
      mount,
      page,
    }) => {
      const component = await mount(<RingPreview count={1} />);
      await setMode(page, mode);
      for (let count = 2; count <= 8; count += 1) {
        await component.update(<RingPreview count={count} />);
        await settle(page);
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
    test(`no label touches a circle or another label, 1 to 8 items, at data-input ${mode}`, async ({
      mount,
      page,
    }) => {
      const component = await mount(<RingPreview count={1} />);
      await setMode(page, mode);
      for (let count = 1; count <= MAX_ITEMS; count += 1) {
        await component.update(<RingPreview count={count} />);
        await settle(page);
        const boxes = await measureLabels(page, ITEMS);
        expect(boxes.labels).toHaveLength(count);
        expect(labelClashes(boxes, `${count} items`)).toEqual([]);
      }
    });
  }

  for (const sweep of [270, 180, 90]) {
    test(`no label touches a circle or another label on a ${sweep}° arc, 2 to 8 items`, async ({
      mount,
      page,
    }) => {
      const component = await mount(
        <RingPreview count={2} startAngle={-sweep / 2} sweep={sweep} />,
      );
      await setMode(page, "touch");
      for (let count = 2; count <= MAX_ITEMS; count += 1) {
        await component.update(
          <RingPreview count={count} startAngle={-sweep / 2} sweep={sweep} />,
        );
        await settle(page);
        const boxes = await measureLabels(page, ITEMS);
        expect(labelClashes(boxes, `${count} items`)).toEqual([]);
      }
    });
  }

  test("the arrow keys, Home, End and Enter drive the ring", async ({
    mount,
    page,
  }) => {
    const component = await mount(<RingPreview count={4} />);
    await expectRendered(component);
    const item = (name: string) => component.getByRole("menuitem", { name });
    await expect(item("Item 1")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(item("Item 2")).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(item("Item 4")).toBeFocused();
    await page.keyboard.press("Home");
    await expect(item("Item 1")).toBeFocused();
    await page.keyboard.press("End");
    await expect(item("Item 4")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(component.getByRole("menu")).toHaveCount(0);
    await expect(component.getByText("Last action: item-1")).toBeVisible();
  });

  test("Space runs the focused item", async ({ mount, page }) => {
    const component = await mount(<RingPreview count={3} />);
    await expectRendered(component);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press(" ");
    await expect(component.getByText("Last action: item-2")).toBeVisible();
  });

  test("a click runs an item and closes the menu", async ({ mount }) => {
    const component = await mount(<RingPreview count={3} />);
    await expectRendered(component);
    await component.getByRole("menuitem", { name: "Item 3" }).click();
    await expect(component.getByText("Last action: item-3")).toBeVisible();
    await expect(component.getByRole("menu")).toHaveCount(0);
  });

  test("it opens from a trigger, skips a disabled item, and gives focus back", async ({
    mount,
    page,
  }) => {
    const component = await mount(<TriggerPreview />);
    const trigger = component.getByRole("button", { name: "Open menu" });
    await trigger.click();
    await expect(
      component.getByRole("menuitem", { name: "Copy" }),
    ).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(
      component.getByRole("menuitem", { name: "Cut" }),
    ).toBeFocused();
    await expect(
      component.getByRole("menuitem", { name: "Archive" }),
    ).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(component.getByRole("menu")).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("Tab closes the menu and a press outside closes it", async ({
    mount,
    page,
  }) => {
    const component = await mount(<TriggerPreview />);
    const trigger = component.getByRole("button", { name: "Open menu" });
    await trigger.click();
    await page.keyboard.press("Tab");
    await expect(component.getByRole("menu")).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(component.getByRole("menu")).toBeAttached();
    await expect(
      component.getByRole("menuitem", { name: "Copy" }),
    ).toBeVisible();
    await component.getByText("Last action: none").click();
    await expect(component.getByRole("menu")).toHaveCount(0);
  });

  test("an armed danger item is described and, in forced colours, outlined with a dash", async ({
    mount,
    page,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    const component = await mount(<DangerPreview />);
    await settle(page);
    const item = component.getByRole("menuitem", { name: "Delete" });
    await expect(item).toHaveAccessibleDescription("");
    await expect(item).not.toHaveCSS("outline-style", "dashed");
    await sayDelete(component);
    await expect(item).toHaveAccessibleDescription(
      "Activate again to confirm.",
    );
    await expect(item).toHaveAccessibleName("Delete");
    await expect(item).toHaveCSS("outline-style", "dashed");
    await expect(item).toHaveCSS("outline-width", "2px");
    await expect(item).toHaveCSS("outline-offset", "2px");
    await expect(component.getByText("Last action: none")).toBeVisible();
  });

  test("an armed danger item keeps its colours, with no dashed outline, when forced colours are off", async ({
    mount,
    page,
  }) => {
    await page.emulateMedia({ forcedColors: "none" });
    const component = await mount(<DangerPreview />);
    await settle(page);
    const item = component.getByRole("menuitem", { name: "Delete" });
    await sayDelete(component);
    await expect(item).toHaveAccessibleDescription(
      "Activate again to confirm.",
    );
    await expect(item).not.toHaveCSS("outline-style", "dashed");
  });

  test("an open menu has no axe violations", async ({ mount, page }) => {
    const component = await mount(<TriggerPreview />);
    await component.getByRole("button", { name: "Open menu" }).click();
    await expect(
      component.getByRole("menu", { name: "Quick actions" }),
    ).toBeAttached();
    await expect(
      component.getByRole("menuitem", { name: "Copy" }),
    ).toBeVisible();
    await settle(page);
    expect(await axeViolations(page)).toEqual([]);
  });
});

test.describe("RadialMenu Visual on a phone", () => {
  test.use({ hasTouch: true, viewport: { height: 667, width: 375 } });

  test("eight items and their labels fit a 375 px screen and a tap runs one", async ({
    mount,
    page,
  }) => {
    const component = await mount(<RingPreview count={MAX_ITEMS} />);
    await expectRendered(component);
    await setMode(page, "touch");
    const boxes = await measureLabels(page, ITEMS);
    for (const box of [...boxes.circles, ...boxes.labels]) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(375);
    }
    expect(labelClashes(boxes, "8 items")).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
    await component.getByRole("menuitem", { name: "Item 3" }).tap();
    await expect(component.getByText("Last action: item-3")).toBeVisible();
    await expect(component.getByRole("menu")).toHaveCount(0);
  });
});
