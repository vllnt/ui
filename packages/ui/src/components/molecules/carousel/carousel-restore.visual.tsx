import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";

import {
  CarouselEffectPreview,
  CarouselRestorePreview,
} from "./carousel-restore.visual.fixture";

/**
 * What embla did in 0.3.0 that jsdom cannot show: slides in view from a real
 * IntersectionObserver, events from a real scroll and pointer, the arrow keys
 * on a vertical viewport, and breakpoints that follow the window. Assertions on
 * the api's answers and the events heard, not screenshots, so the suite needs
 * no baselines.
 */

const DESKTOP = { height: 800, width: 1280 };
const MOBILE = { height: 667, width: 375 };
const VIEWPORT = '[data-slot="carousel-viewport"]';
const BREAKPOINT = { breakpoints: { "(min-width: 800px)": { loop: true } } };

type State = {
  canPrevious: boolean;
  inView: number[];
  previous: number;
  progress: number;
  selected: number;
  snaps: number;
};

type Reader = {
  getByTestId: (id: string) => { textContent: () => Promise<null | string> };
};

async function stateOf(page: Reader): Promise<State | undefined> {
  const text = await page.getByTestId("state").textContent();
  return text ? (JSON.parse(text) as State) : undefined;
}

async function logOf(page: Reader): Promise<string[]> {
  const text = await page.getByTestId("log").textContent();
  return text ? text.split("|") : [];
}

const errors: string[] = [];

test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    errors.push(error.message);
  });
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

for (const [name, viewport] of [
  ["desktop", DESKTOP],
  ["mobile", MOBILE],
] as const) {
  test.describe(`Carousel restored, in a real browser at ${name} width`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(viewport);
    });

    test("slidesInView follows the slides that show, and inViewThreshold sets how much", async ({
      mount,
      page,
    }, testInfo) => {
      await mount(<CarouselRestorePreview opts={{ inViewThreshold: 0.5 }} />);
      await expect
        .poll(async () => (await stateOf(page))?.inView)
        .toEqual([0, 1]);
      await page.screenshot({
        path: testInfo.outputPath(`carousel-${name}.png`),
      });
      await page.getByRole("button", { name: /next/i }).click();
      await expect
        .poll(async () => (await stateOf(page))?.inView)
        .not.toContain(0);
    });

    test("next moves the page, and select, scroll and settle follow", async ({
      mount,
      page,
    }) => {
      await mount(<CarouselRestorePreview />);
      await expect
        .poll(async () => (await stateOf(page))?.snaps)
        .toBeGreaterThan(1);
      expect((await stateOf(page))?.progress).toBe(0);

      await page.getByRole("button", { name: /next/i }).click();
      await expect.poll(async () => (await stateOf(page))?.selected).toBe(1);
      await expect
        .poll(async () => logOf(page))
        .toEqual(expect.arrayContaining(["select", "scroll", "settle"]));
      const after = await stateOf(page);
      expect(after?.previous).toBe(0);
      expect(after?.progress).toBeGreaterThan(0);
    });

    test("pointerDown and pointerUp follow a real pointer on the viewport", async ({
      mount,
      page,
    }) => {
      await mount(<CarouselRestorePreview />);
      const box = await page.locator(VIEWPORT).boundingBox();
      if (!box) {
        throw new Error("The viewport has no box on the page");
      }
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.up();
      await expect
        .poll(async () => logOf(page))
        .toEqual(expect.arrayContaining(["pointerDown", "pointerUp"]));
    });

    test("a vertical carousel pages with ArrowRight and ArrowLeft, and ArrowDown", async ({
      mount,
      page,
    }) => {
      await mount(<CarouselRestorePreview orientation="vertical" />);
      await expect
        .poll(async () => (await stateOf(page))?.snaps)
        .toBeGreaterThan(1);
      await page.locator(VIEWPORT).focus();
      await page.keyboard.press("ArrowRight");
      await expect.poll(async () => (await stateOf(page))?.selected).toBe(1);
      await page.keyboard.press("ArrowLeft");
      await expect.poll(async () => (await stateOf(page))?.selected).toBe(0);
      await page.keyboard.press("ArrowDown");
      await expect.poll(async () => (await stateOf(page))?.selected).toBe(1);
    });
  });
}

test("an effect that waits for the api hears init, and one reInit follows a regrouping, after layout", async ({
  mount,
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await mount(<CarouselEffectPreview />);
  const events = async (): Promise<string[]> =>
    (await logOf(page)).map((entry) => entry.split(":")[0] ?? "");
  await expect.poll(events).toEqual(["init"]);

  await page.getByRole("button", { name: "Group by two" }).click();
  await expect.poll(events).toEqual(["init", "reInit"]);
  await page.waitForTimeout(300);
  expect(await events()).toEqual(["init", "reInit"]);

  const [first, second] = (await logOf(page)).map((entry) =>
    Number(entry.split(":")[1]),
  );
  expect(second).toBeLessThan(first ?? 0);
});

test("a breakpoint follows the window, and the change runs reInit", async ({
  mount,
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await mount(<CarouselRestorePreview opts={BREAKPOINT} />);
  await expect.poll(async () => (await stateOf(page))?.canPrevious).toBe(true);

  await page.setViewportSize(MOBILE);
  await expect.poll(async () => (await stateOf(page))?.canPrevious).toBe(false);
  await expect.poll(() => logOf(page)).toContain("reInit");

  await page.setViewportSize(DESKTOP);
  await expect.poll(async () => (await stateOf(page))?.canPrevious).toBe(true);
});
