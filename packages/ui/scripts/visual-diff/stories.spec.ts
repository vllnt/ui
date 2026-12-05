/**
 * One screenshot per Storybook story, theme and state, for the visual diff
 * (`run.mjs`). Each capture freezes what moves on its own: the clock (timers,
 * animation frames, Date), React's scheduler, Math.random, CSS and Web
 * animations, SVG animations and user activation. Playwright grants the page
 * about 5 s of transient user activation on every call into it (evaluate,
 * waitForFunction, locators), so a component that reads
 * `navigator.userActivation`, like the focus on mount of InlineInput, would
 * depend on how fast its story mounted. A capture is a page load, not a
 * gesture, so the page reports none. Two captures of the same build are
 * pixel-identical.
 *
 * Every story gets a light and a dark shot. Stories whose component directory
 * is listed in VISUAL_DIFF_DEEP (comma-separated, or `all`) also get an open,
 * hover, focus and phone-width shot in each theme.
 *
 * To leave a story out, give it the `visual-skip` tag and a comment saying why.
 *
 * VISUAL_DIFF_TITLES names a JSON file listing shot titles: only those shots
 * are taken. `run.mjs` uses it to capture the base of each changed shot again.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, type Page, test } from "playwright/test";

type Entry = { id: string; importPath: string; tags?: string[]; type: string };

const storybook = process.env.VISUAL_DIFF_STORYBOOK ?? "storybook-static";
const index = JSON.parse(
  readFileSync(join(storybook, "index.json"), "utf8"),
) as { entries: Record<string, Entry> };
const list = (value: string | undefined) =>
  (value ?? "").split(",").filter(Boolean);
const only = list(process.env.VISUAL_DIFF_ONLY);
const deep = list(process.env.VISUAL_DIFF_DEEP);
const titles = process.env.VISUAL_DIFF_TITLES
  ? new Set(
      JSON.parse(readFileSync(process.env.VISUAL_DIFF_TITLES, "utf8")) as string[],
    )
  : undefined;
/** Declares a shot unless VISUAL_DIFF_TITLES leaves it out. */
const shot = (
  title: string,
  body: (fixtures: { page: Page }) => Promise<void>,
) => {
  if (!titles || titles.has(title)) test(title, body);
};
const [shardIndex = 1, shardCount = 1] = (
  process.env.VISUAL_DIFF_SHARD ?? "1/1"
)
  .split("/")
  .map(Number);

/** Shards by story id, so both builds split their stories the same way. */
const shardOf = (id: string) => {
  let hash = 0;
  for (const char of id) {
    hash = (Math.imul(hash, 31) + char.codePointAt(0)!) >>> 0;
  }
  return (hash % shardCount) + 1;
};
const directoryOf = (entry: Entry) => entry.importPath.split("/").at(-2) ?? "";

/**
 * Stories tagged `visual-skip` in either build: run.mjs points
 * VISUAL_DIFF_SKIP_INDEX at the head build, so a story skipped by the change
 * is left out of the base capture too, instead of showing as removed.
 */
const skipped = new Set(
  [index, ...(process.env.VISUAL_DIFF_SKIP_INDEX
    ? [
        JSON.parse(readFileSync(process.env.VISUAL_DIFF_SKIP_INDEX, "utf8")) as {
          entries: Record<string, Entry>;
        },
      ]
    : [])]
    .flatMap((built) => Object.values(built.entries))
    .filter((entry) => entry.tags?.includes("visual-skip"))
    .map((entry) => entry.id),
);

const stories = Object.values(index.entries).filter(
  (entry) =>
    entry.type === "story" &&
    !skipped.has(entry.id) &&
    shardOf(entry.id) === shardIndex &&
    (only.length === 0 || only.some((part) => entry.id.includes(part))),
);

/** Every capture sees the same date, so "today" markers never move. */
const FIXED_TIME = new Date("2026-01-15T10:00:00Z").getTime();
const THEMES = ["light", "dark"] as const;
const STATES = ["open", "hover", "focus", "mobile"] as const;

/**
 * Moves the frozen clock forward in steps. Between steps the page gets a
 * moment of real time, so work that real time drives (resize and
 * intersection observers, message channels) runs and its timers and
 * animation frames run in the next step. Each step also ends the finite CSS
 * and Web animations, which `render()` holds at their start, so code that
 * measures the page in the next step sees them ended. Then SVG animations
 * are pinned.
 */
const settle = async (page: Page, milliseconds: number) => {
  for (let step = 0; step < 4; step++) {
    await page.clock.runFor(milliseconds / 4);
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        const end = animation.effect?.getComputedTiming().endTime;
        if (!Number.isFinite(end)) continue;
        // An animation a script paused, even through a pending
        // updatePlaybackRate(0), throws InvalidStateError and is left as is.
        try {
          animation.finish();
        } catch {}
      }
    });
    await page.waitForTimeout(50);
  }
  await page.evaluate(() => {
    for (const svg of document.querySelectorAll("svg")) {
      svg.pauseAnimations();
      svg.setCurrentTime(2);
    }
  });
};

/**
 * Waits until no request has been open for 150 ms of real time, so lazily
 * loaded code and data have arrived before the clock moves.
 */
const networkQuiet = async (page: Page, pending: Set<unknown>) => {
  let quietSince = Date.now();
  while (Date.now() - quietSince < 150) {
    await page.waitForTimeout(25);
    if (pending.size > 0) quietSince = Date.now();
  }
};

/**
 * Loads a story with everything frozen and waits until it has rendered.
 * Returns the set of open requests, so `enter()` can wait for the ones its
 * action starts.
 */
const render = async (page: Page, id: string, theme: string) => {
  const pending = new Set<unknown>();
  page.on("request", (request) => pending.add(request));
  page.on("requestfailed", (request) => pending.delete(request));
  page.on("requestfinished", (request) => pending.delete(request));
  await page.addInitScript(() => {
    // React's scheduler posts its work through a MessageChannel, a real-time
    // task that races the fake clock's timers. As a microtask, the work runs
    // right after the timer or event that caused it, the same way every run.
    class Port {
      onmessage: ((event: { data: unknown }) => void) | null = null;
      other: Port | undefined;
      addEventListener(type: string, listener: (event: { data: unknown }) => void) {
        if (type === "message") this.onmessage = listener;
      }
      close() {}
      postMessage(data: unknown) {
        queueMicrotask(() => this.other?.onmessage?.({ data }));
      }
      removeEventListener() {}
      start() {}
    }
    class Channel {
      port1 = new Port();
      port2 = new Port();
      constructor() {
        this.port1.other = this.port2;
        this.port2.other = this.port1;
      }
    }
    Object.defineProperty(globalThis, "MessageChannel", { value: Channel });
    let seed = 1;
    Math.random = () => {
      seed = Math.trunc(seed + 0x6d_2b_79_f5);
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    };
    Object.defineProperty(navigator, "userActivation", {
      value: { hasBeenActive: false, isActive: false },
    });
  });
  // CSS and Web animations run on the document timeline, which real time
  // drives, not the fake clock. Code that measures an element while it
  // animates got a value that depended on load: a popover that opens with a
  // scale-in was placed at 16 px on some loads and 16.015625 px on others,
  // and its search field's placeholder moved by a fraction of a pixel.
  // Stopping the timeline holds every animation at its start until settle()
  // ends it.
  const devtools = await page.context().newCDPSession(page);
  await devtools.send("Animation.enable");
  await devtools.send("Animation.setPlaybackRate", { playbackRate: 0 });
  // Time stands still until settle() moves it, so every run sees the same frames.
  await page.clock.install({ time: FIXED_TIME });
  await page.clock.pauseAt(FIXED_TIME + 5000);
  await page.goto(
    `/iframe.html?id=${id}&viewMode=story&globals=theme:${theme}`,
  );
  await page.waitForFunction(
    () =>
      ["sb-show-main", "sb-show-errordisplay", "sb-show-nopreview"].some(
        (name) => document.body.classList.contains(name),
      ),
    undefined,
    { polling: 100 },
  );
  // A story that throws shows Storybook's error screen. Saving a shot of that
  // screen would let a broken new story pass as "new", so the shot fails.
  if (
    !(await page.evaluate(() =>
      document.body.classList.contains("sb-show-main"),
    ))
  ) {
    throw new Error("The story did not render: Storybook shows its error screen.");
  }
  for (let round = 0; round < 2; round++) {
    await networkQuiet(page, pending);
    await page.evaluate(async () => document.fonts.ready);
    await settle(page, 1000);
  }
  return pending;
};

/**
 * Puts the story in one interaction state. When the story has nothing to act
 * on, the shot shows it as rendered, so a lost trigger still shows as a diff.
 * An action can load code, like a popover whose content is a lazy chunk, so
 * it waits for the network as `render()` does: otherwise the shot could show
 * the Suspense fallback, depending on how fast the chunk arrived.
 */
const enter = async (
  page: Page,
  state: (typeof STATES)[number],
  pending: Set<unknown>,
) => {
  // Searches the whole page, not only #storybook-root: a dialog may render in
  // place or in a portal at the end of <body>, and both should pick the same
  // control. Storybook's own elements are left out.
  const storybookChrome = ":not(.sb-wrapper *, #storybook-highlights-root *)";
  // Tries each selector in turn, so a button wins over a focusable wrapper.
  const act = async (selectors: string[], action: "click" | "hover") => {
    for (const selector of selectors) {
      const target = page
        .locator(`body ${selector}${storybookChrome}:visible`)
        .first();
      if ((await target.count()) === 0) continue;
      await target[action]({ timeout: 3000 }).catch(() => undefined);
      return;
    }
  };
  if (state === "open") {
    await act(["[aria-haspopup]", '[aria-expanded="false"]'], "click");
  } else if (state === "hover") {
    await act(["button", "a[href]", '[tabindex="0"]'], "hover");
  } else if (state === "focus") {
    await page.keyboard.press("Tab");
  } else {
    await page.setViewportSize({ height: 780, width: 390 });
  }
  for (let round = 0; round < 2; round++) {
    await networkQuiet(page, pending);
    await settle(page, 1000);
  }
};

for (const entry of stories) {
  const states =
    deep.includes("all") || deep.includes(directoryOf(entry)) ? STATES : [];
  for (const theme of THEMES) {
    shot(`${entry.id} ${theme}`, async ({ page }) => {
      await render(page, entry.id, theme);
      await expect(page).toHaveScreenshot(`${entry.id}--${theme}.png`);
    });
    for (const state of states) {
      shot(`${entry.id} ${theme} ${state}`, async ({ page }) => {
        const pending = await render(page, entry.id, theme);
        await enter(page, state, pending);
        await expect(page).toHaveScreenshot(
          `${entry.id}--${theme}--${state}.png`,
        );
      });
    }
  }
}
