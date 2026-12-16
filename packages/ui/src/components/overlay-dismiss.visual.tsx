import { expect } from "@playwright/experimental-ct-react";
import { test as base } from "../../playwright/ct";

import { DismissPreview } from "./overlay-dismiss.visual.fixture";

/**
 * How a press outside an open dialog, sheet or drawer lands in a real browser,
 * the part jsdom cannot show. The press is a mouse down and up or a tap at the
 * page's top-left corner, where a button sits behind the veil. Assertions read
 * what the page logged, not screenshots, so the suite needs no baselines.
 */

const KINDS = ["dialog", "sheet", "drawer"] as const;
const CORNER = { x: 8, y: 8 };
const DESKTOP = { height: 800, width: 1280 };
const MOBILE = { height: 667, width: 375 };

type Helpers = {
  /** What a hit test finds at the corner: the veil while the layer is open, the page behind once it is closed. */
  hitAtCorner: () => Promise<string | null>;
  /** Waits long enough for a late click or a late close to have shown up. */
  settle: () => Promise<void>;
};

const test = base.extend<Helpers>({
  hitAtCorner: async ({ page }, use) => {
    await use(() =>
      page.evaluate(({ x, y }) => {
        const element = document.elementFromPoint(x, y);

        return (
          element?.getAttribute("data-testid") ??
          element?.tagName.toLowerCase() ??
          null
        );
      }, CORNER),
    );
  },
  settle: async ({ page }, use) => {
    await use(() =>
      page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            setTimeout(resolve, 300);
          }),
      ),
    );
  },
});

const problems: string[] = [];

test.beforeEach(({ page }) => {
  problems.length = 0;
  page.on("console", (message) => {
    if (message.type() === "error") {
      problems.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    problems.push(error.message);
  });
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test.describe("a mouse press outside at desktop width", () => {
  test.use({ viewport: DESKTOP });

  for (const kind of KINDS) {
    test(`closes the ${kind} before the release, and the page behind gets no click`, async ({
      hitAtCorner,
      mount,
      page,
      settle,
    }) => {
      await mount(<DismissPreview kind={kind} />);
      const log = page.getByTestId("log");
      await expect(page.getByRole("dialog", { name: "Title" })).toBeVisible();
      expect(await hitAtCorner()).not.toBe("behind");

      await page.mouse.move(CORNER.x, CORNER.y);
      await page.mouse.down();
      await expect(log).toContainText("close");
      expect(await hitAtCorner()).toBe("behind");
      await page.mouse.up();
      await settle();

      await expect(log).not.toContainText("behind-click");
      await expect(log).toContainText("outside:pointerdown");
    });
  }

  test("a press inside the panel keeps it open, with one pointer down and one pointer up", async ({
    mount,
    page,
    settle,
  }) => {
    await mount(<DismissPreview kind="dialog" />);
    await page.getByRole("button", { name: "Inside" }).click();
    await settle();

    await expect(page.getByTestId("log")).toHaveText("inside-click");
    await expect(page.getByTestId("pointers")).toHaveText(
      "pointerdown,pointerup",
    );
    await expect(page.getByRole("dialog", { name: "Title" })).toBeVisible();
  });

  test("with overlay none, the page's own listeners hear the pointer events the browser sent and no others", async ({
    mount,
    page,
    settle,
  }) => {
    await mount(<DismissPreview kind="dialog" overlay="none" />);
    const log = page.getByTestId("log");
    const pointers = page.getByTestId("pointers");
    await expect(page.getByRole("dialog", { name: "Title" })).toBeVisible();

    await page.mouse.move(CORNER.x, CORNER.y);
    await page.mouse.down();
    await expect(log).toContainText("close");
    await expect(pointers).toHaveText("pointerdown");
    await page.mouse.up();
    await settle();

    await expect(pointers).toHaveText("pointerdown,pointerup");
    await expect(log).not.toContainText("behind-click");
  });

  test("a right-click outside keeps it open", async ({
    mount,
    page,
    settle,
  }) => {
    await mount(<DismissPreview kind="dialog" />);
    await page.mouse.click(CORNER.x, CORNER.y, { button: "right" });
    await settle();

    await expect(page.getByTestId("log")).not.toContainText("close");
    await expect(page.getByRole("dialog", { name: "Title" })).toBeVisible();
  });

  test("a Ctrl+left-click outside keeps it open", async ({
    mount,
    page,
    settle,
  }) => {
    await mount(<DismissPreview kind="dialog" />);
    await page.keyboard.down("Control");
    await page.mouse.click(CORNER.x, CORNER.y);
    await page.keyboard.up("Control");
    await settle();

    await expect(page.getByTestId("log")).not.toContainText("close");
    await expect(page.getByRole("dialog", { name: "Title" })).toBeVisible();
  });

  test("a middle-click outside keeps it open, where Radix closed it", async ({
    mount,
    page,
    settle,
  }) => {
    await mount(<DismissPreview kind="dialog" />);
    await page.mouse.click(CORNER.x, CORNER.y, { button: "middle" });
    await settle();

    await expect(page.getByTestId("log")).not.toContainText("close");
    await expect(page.getByRole("dialog", { name: "Title" })).toBeVisible();
  });
});

test.describe("a tap outside at mobile width", () => {
  test.use({ hasTouch: true, viewport: MOBILE });

  for (const kind of KINDS) {
    test(`closes the ${kind} on its click, and onPointerDownOutside gets the touch pointer down`, async ({
      mount,
      page,
      settle,
    }) => {
      await mount(<DismissPreview kind={kind} />);
      const log = page.getByTestId("log");
      await expect(page.getByRole("dialog", { name: "Title" })).toBeVisible();

      await page.touchscreen.tap(CORNER.x, CORNER.y);
      await expect(log).toContainText("close");
      await settle();

      await expect(log).not.toContainText("behind-click");
      await expect(log).toContainText("outside:pointerdown");
      await expect(log).not.toContainText("outside:click");
    });
  }

  test("a tap inside the panel keeps it open", async ({
    mount,
    page,
    settle,
  }) => {
    await mount(<DismissPreview kind="dialog" />);
    await page.getByRole("button", { name: "Inside" }).tap();
    await settle();

    await expect(page.getByTestId("log")).toHaveText("inside-click");
    await expect(page.getByRole("dialog", { name: "Title" })).toBeVisible();
  });
});
