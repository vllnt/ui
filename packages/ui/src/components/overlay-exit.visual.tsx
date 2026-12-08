import { expect } from "@playwright/experimental-ct-react";
import { test as base } from "../../playwright/ct";

import {
  type BusyKind,
  BusyPreview,
  ExitPreview,
  type ExitKind,
} from "./overlay-exit.visual.fixture";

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
  { kind: "navigation-menu", modal: false, opening: "click" },
];

/** The overlays whose exit duration differs from their enter duration. */
const SLIDING: readonly ExitKind[] = ["sheet", "table-of-contents-panel"];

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

/** What the cascade gives the panel in the tick ui-sdk writes `data-closed`. */
type Closing = {
  /** `animation-duration` of the panel. */
  duration: string;
  /** `animation-name` of the panel. */
  name: string;
  /** `data-state` of the panel: React has not always rendered "closed" yet. */
  state: null | string;
};

type Exit = {
  /** Read from a mutation observer, before React renders `data-state`. */
  closing: Closing | null;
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
  const exit: Exit = { closing: null, removedAt: null, samples: [] };
  Reflect.set(window, "exit", exit);
  new MutationObserver(() => {
    if (exit.closing === null && panel.hasAttribute("data-closed")) {
      const style = getComputedStyle(panel);
      exit.closing = {
        duration: style.animationDuration,
        name: style.animationName,
        state: panel.getAttribute("data-state"),
      };
    }
  }).observe(panel, { attributeFilter: ["data-closed"], attributes: true });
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

/**
 * Resolves once the open overlay has finished entering. Runs in the browser.
 *
 * ui-sdk marks an opening popup `data-starting-style` and clears the mark a
 * frame and a timeout later. A drawer then starts its spring in the next
 * frame, as script animations on the parts inside the panel and on its veil,
 * not on the panel itself. Escape before the spring starts closes a drawer
 * that has not moved: there is nothing to animate back, and the panel leaves
 * in 6–27 ms. A fast CI runner pressed Escape that early (#945); a loaded
 * local host does not.
 *
 * So: wait for the mark to clear, then return only after a frame in which no
 * entering motion runs. Entering motion is any finite animation on the panel
 * or its veil, and any script animation inside the panel. CSS animations
 * inside the panel are its content (the 20 s bar), not its entrance.
 */
async function entered(panelSelector: string): Promise<void> {
  const panel = document.querySelector(panelSelector);
  if (!panel) {
    throw new Error(`nothing matches ${panelSelector} while the overlay is open`);
  }
  while (panel.hasAttribute("data-starting-style")) {
    await new Promise<void>((resolve) => {
      new MutationObserver((_records, observer) => {
        observer.disconnect();
        resolve();
      }).observe(panel, {
        attributeFilter: ["data-starting-style"],
        attributes: true,
      });
    });
  }
  const veils = document.querySelectorAll('[data-slot$="-backdrop"]');
  const entering = (animation: Animation): boolean => {
    if (
      animation.playState !== "running" ||
      animation.effect?.getTiming().iterations === Infinity
    ) {
      return false;
    }
    const target =
      animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
    if (!target) {
      return false;
    }
    if (target === panel || [...veils].includes(target)) {
      return true;
    }
    return (
      panel.contains(target) &&
      !(animation instanceof CSSAnimation) &&
      !(animation instanceof CSSTransition)
    );
  };
  for (;;) {
    await new Promise(requestAnimationFrame);
    const running = document.getAnimations().filter(entering);
    if (running.length === 0) {
      return;
    }
    await Promise.all(
      running.map((animation) => animation.finished.catch(() => undefined)),
    );
  }
}

type Helpers = {
  /** Opens the overlay the way a user does, and waits until it has entered. */
  open: (opening: Opening, kind: BusyKind | ExitKind) => Promise<void>;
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
      await page.evaluate(entered, PANEL);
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

  /*
   * The case this fix exists for. ui-sdk writes `data-closed` and asks for the
   * panel's animations in the same tick, while the panel still reads
   * `data-state="open"` for a few milliseconds more. The cascade has to give
   * the panel its exit animation right then; an exit class that waits for
   * `data-state="closed"` gives it the enter animation, which has finished and
   * is not an animation to wait for.
   */
  for (const { kind, opening } of CASES) {
    test(`${kind} has its exit animation in the tick ui-sdk writes data-closed`, async ({
      closeWithEscape,
      mount,
      open,
    }) => {
      await mount(<ExitPreview kind={kind} />);
      await open(opening, kind);

      const exit = await closeWithEscape();

      test.info().annotations.push({
        description: String(exit.closing?.state),
        type: "data-state at that moment",
      });
      expect(
        exit.closing?.name,
        "animation-name of the panel when data-closed was written",
      ).toBe("exit");
    });
  }

  /*
   * A sheet's exit lasts 300 ms and its enter 500 ms. For the moment above both
   * duration classes match, and the exit one has to win.
   */
  for (const { kind, opening } of CASES.filter(({ kind: name }) =>
    SLIDING.includes(name),
  )) {
    test(`${kind} exits in 300 ms and not in the 500 ms of its enter`, async ({
      closeWithEscape,
      mount,
      open,
    }) => {
      await mount(<ExitPreview kind={kind} />);
      await open(opening, kind);

      const exit = await closeWithEscape();

      expect(
        exit.closing?.duration,
        "animation-duration of the panel when data-closed was written",
      ).toBe("0.3s");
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

      expect(
        exit.closing?.name,
        "the exit class still applies, and the rule shortens it",
      ).toBe("exit");
      expect(
        Number.parseFloat(exit.closing?.duration ?? "1"),
        "animation-duration of the panel in seconds",
      ).toBeLessThan(0.001);
      // "At once" is the duration above, a fact of the cascade. How long the
      // removal takes after it is event-loop latency: a loaded host took
      // 275 ms, so a bound under the 150 ms exit only flaked. The 600 ms bound
      // of the other modals still catches an exit that runs at full length.
      expect(exit.removedAt, "the panel never left the page").not.toBeNull();
      expect(
        exit.removedAt ?? Number.POSITIVE_INFINITY,
        "milliseconds from Escape until the panel left the page",
      ).toBeLessThan(600);
    });
  });
});

/*
 * ui-sdk waits for every animation in a closing popup's subtree. A modal waits
 * for its own exit only, as with Radix: a bar that fills over 20 s inside the
 * panel must not hold the panel and its veil in the page (#826).
 */
test.describe("a modal closed with Escape while its content animates", () => {
  test.use({ viewport: { height: 720, width: 1280 } });

  /** The modals whose panel runs an exit of its own; the fullscreen flow has none. */
  const BUSY_KINDS: readonly { exits: boolean; kind: BusyKind }[] = [
    { exits: true, kind: "dialog" },
    { exits: true, kind: "alert-dialog" },
    { exits: true, kind: "sheet" },
    { exits: true, kind: "drawer" },
    { exits: true, kind: "command-dialog" },
    { exits: false, kind: "flow-fullscreen" },
  ];

  for (const { exits, kind } of BUSY_KINDS) {
    test(`${kind} leaves with its veil within 600 ms, not after the 20 s bar inside`, async ({
      closeWithEscape,
      mount,
      open,
      page,
    }) => {
      await mount(<BusyPreview kind={kind} />);
      await open("click", kind);
      const fillTime = await page
        .getByTestId("filling")
        .evaluate((bar: Element) =>
          Number(bar.getAnimations()[0]?.effect?.getComputedTiming().endTime),
        );
      expect(fillTime, "the bar inside fills over 20 s").toBe(20_000);

      const exit = await closeWithEscape();

      expect(exit.removedAt, "the panel never left the page").not.toBeNull();
      expect(
        exit.removedAt ?? Number.POSITIVE_INFINITY,
        "milliseconds from Escape until the panel left the page",
      ).toBeLessThan(600);
      if (exits) {
        expect(
          exit.removedAt ?? 0,
          "the panel's own exit still runs",
        ).toBeGreaterThan(60);
      }
      await expect(page.locator("[popover]")).toHaveCount(0);
    });
  }

  test("a dialog with reduced motion still leaves at once", async ({
    closeWithEscape,
    mount,
    open,
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mount(<BusyPreview kind="dialog" />);
    await open("click", "dialog");

    const exit = await closeWithEscape();

    // "At once" is the shortened exit duration, as in the test above; the 20 s
    // bar inside is excluded by the same 600 ms bound as the other modals.
    expect(
      Number.parseFloat(exit.closing?.duration ?? "1"),
      "animation-duration of the panel in seconds",
    ).toBeLessThan(0.001);
    expect(exit.removedAt, "the panel never left the page").not.toBeNull();
    expect(
      exit.removedAt ?? Number.POSITIVE_INFINITY,
      "milliseconds from Escape until the panel left the page",
    ).toBeLessThan(600);
    await expect(page.locator("[popover]")).toHaveCount(0);
  });
});
