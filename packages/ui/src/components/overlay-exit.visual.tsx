import { expect, test as base } from "@playwright/experimental-ct-react";

import { ExitPreview, type ExitKind } from "./overlay-exit.visual.fixture";

/**
 * The exit of every overlay, in a real browser, with the classes the library
 * ships and no CSS of the test's own. ui-sdk writes `data-closed` when a popup
 * starts to close and asks the browser for its animations in the same tick,
 * before React has rendered `data-state="closed"`. An exit class that waits for
 * `data-state` finds no animation, and the popup is gone in a few
 * milliseconds. The jsdom tests of the exit cannot see this: jsdom loads no
 * CSS, so those tests hand ui-sdk an animation of their own.
 *
 * Assertions read the page, not screenshots, so the suite needs no baselines.
 */

type Opening = "click" | "contextmenu" | "hover";

type Case = {
  /** True when a veil covers the page while it is open. */
  modal: boolean;
  opening: Opening;
  kind: ExitKind;
};

const CASES: readonly Case[] = [
  { kind: "dialog", modal: true, opening: "click" },
  { kind: "dialog-controlled", modal: true, opening: "click" },
  { kind: "alert-dialog", modal: true, opening: "click" },
  { kind: "sheet", modal: true, opening: "click" },
  { kind: "popover", modal: false, opening: "click" },
  { kind: "dropdown-menu", modal: false, opening: "click" },
  { kind: "tooltip", modal: false, opening: "hover" },
  { kind: "hover-card", modal: false, opening: "hover" },
  { kind: "context-menu", modal: false, opening: "contextmenu" },
  { kind: "select", modal: false, opening: "click" },
  { kind: "keyboard-shortcuts-help", modal: true, opening: "click" },
  { kind: "table-of-contents-panel", modal: true, opening: "click" },
];

const CORNER = { x: 8, y: 8 };
/** The panel of the open overlay: a popup in the top layer that is not a veil. */
const PANEL = '[popover]:popover-open:not([data-slot$="-backdrop"])';

type Sample = {
  /** How many animations the panel runs, as `getAnimations()` reports. */
  animations: number;
  /** Milliseconds since the Escape key reached the page. */
  at: number;
  /** The `animation-name` the cascade gives the panel. */
  name: string;
  /** False once the panel has left the page or has stopped being an open popup. */
  present: boolean;
};

type Exit = {
  samples: Sample[];
  /** Milliseconds since Escape when the panel was gone, or null while it is open. */
  removedAt: number | null;
};

/**
 * Starts to watch the panel in the page: the moment Escape reaches the document
 * it samples the panel every 4 ms until the panel is gone. It runs in the
 * browser, so the numbers do not include a round trip per sample.
 */
function watchPanel(selector: string): void {
  const panel = document.querySelector(selector);
  if (!panel) {
    throw new Error(`nothing matches ${selector} while the overlay is open`);
  }
  const exit: Exit = { removedAt: null, samples: [] };
  Reflect.set(window, "exit", exit);
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape") {
        return;
      }
      const start = performance.now();
      const timer = setInterval(() => {
        const at = performance.now() - start;
        const present = panel.isConnected && panel.matches(":popover-open");
        exit.samples.push({
          animations: present ? panel.getAnimations().length : 0,
          at,
          name: present ? getComputedStyle(panel).animationName : "none",
          present,
        });
        if (!present || at > 2000) {
          exit.removedAt = present ? null : at;
          clearInterval(timer);
        }
      }, 4);
    },
    { capture: true, once: true },
  );
}

type Helpers = {
  /** Opens the overlay the way a user does. */
  open: (opening: Opening, kind: ExitKind) => Promise<void>;
  /** Presses Escape and returns what the panel did until it left the page. */
  closeWithEscape: () => Promise<Exit>;
};

const test = base.extend<Helpers>({
  closeWithEscape: async ({ page }, use) => {
    await use(async () => {
      await page.evaluate(watchPanel, PANEL);
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => {
        const exit: unknown = Reflect.get(window, "exit");
        return (
          typeof exit === "object" &&
          exit !== null &&
          "samples" in exit &&
          Array.isArray(exit.samples) &&
          exit.samples.length > 0 &&
          "removedAt" in exit &&
          (exit.removedAt !== null ||
            exit.samples.some((sample: { at: number }) => sample.at > 2000))
        );
      });

      return page.evaluate((): Exit => {
        const exit: Exit = Reflect.get(window, "exit");
        return exit;
      });
    });
  },
  open: async ({ page }, use) => {
    await use(async (opening, kind) => {
      const trigger =
        kind === "select"
          ? page.getByRole("combobox")
          : page.getByText("Open", { exact: true });
      if (opening === "click") {
        await trigger.click();
      } else if (opening === "hover") {
        await trigger.hover();
      } else {
        await trigger.click({ button: "right" });
      }
      await expect(page.locator(PANEL)).toBeVisible();
    });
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

/** The first sample taken at or after `milliseconds`. */
function sampleAt(exit: Exit, milliseconds: number): Sample | undefined {
  return exit.samples.find((sample) => sample.at >= milliseconds);
}

test.describe("an overlay closed with Escape", () => {
  test.use({ viewport: { height: 720, width: 1280 } });

  for (const { kind, opening } of CASES) {
    test(`${kind} is still there at 60 ms, runs an animation, and leaves within 600 ms`, async ({
      closeWithEscape,
      mount,
      open,
    }) => {
      await mount(<ExitPreview kind={kind} />);
      await open(opening, kind);

      const exit = await closeWithEscape();

      test.info().annotations.push({
        description: `${Math.round(exit.removedAt ?? Number.NaN)} ms`,
        type: "left the page after",
      });
      expect(exit.removedAt, "the panel never left the page").not.toBeNull();
      expect(
        exit.removedAt ?? 0,
        "milliseconds from Escape until the panel left the page",
      ).toBeGreaterThan(60);
      expect(
        exit.removedAt ?? Number.POSITIVE_INFINITY,
        "milliseconds from Escape until the panel left the page",
      ).toBeLessThan(600);
      const early = sampleAt(exit, 60);
      expect(
        early?.animations,
        "animations the panel runs at 60 ms",
      ).toBeGreaterThan(0);
      expect(early?.name, "animation-name of the panel at 60 ms").toBe("exit");
    });
  }

  for (const { kind, opening } of CASES.filter(({ modal }) => modal)) {
    test(`${kind}: a page button clicked 100 ms after Escape gets the first click`, async ({
      mount,
      open,
      page,
    }) => {
      await mount(<ExitPreview kind={kind} />);
      await open(opening, kind);

      await page.keyboard.press("Escape");
      await page.waitForTimeout(100);
      await page.mouse.click(CORNER.x, CORNER.y);

      await expect(page.getByTestId("clicks")).toHaveText("1");
      await expect(page.locator(PANEL)).toHaveCount(0);
      await expect(page.getByTestId("clicks")).toHaveText("1");
    });
  }

  test.describe("with reduced motion", () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
    });

    test("a dialog still leaves the page at once", async ({
      closeWithEscape,
      mount,
      open,
    }) => {
      await mount(<ExitPreview kind="dialog" />);
      await open("click", "dialog");

      const exit = await closeWithEscape();

      expect(exit.removedAt, "the panel never left the page").not.toBeNull();
      expect(
        exit.removedAt ?? Number.POSITIVE_INFINITY,
        "milliseconds from Escape until the panel left the page",
      ).toBeLessThan(150);
    });
  });
});
