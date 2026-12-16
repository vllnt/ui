import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { describe, expect, it } from "vitest";

/*
 * Motion rules from docs/foundations/SPATIAL.md §4.4 as source scans.
 * Each scan drops comments first, so prose never counts.
 */

const COMPONENTS_ROOT = import.meta.dirname;
const TESTS = /\.test\.tsx?$|\.test-d\.tsx?$|(?:^|[/\\])__tests__[/\\]/;
const NOT_SHIPPED =
  /\.(?:stories|visual|visual\.fixture|spec)\.tsx?$|\.definition\.ts$/;

function listFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      return listFiles(path);
    }
    return /\.tsx?$/.test(path) && !TESTS.test(path) ? [path] : [];
  });
}

/** Source without comments; a `//` right after `:` (a URL) stays. */
function code(source: string): string {
  return source
    .replaceAll(/\/\*[\s\S]*?\*\//g, "")
    .replaceAll(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
}

/** Every non-test file, stories included, as `{ file, code }`. */
const ALL_FILES = listFiles(COMPONENTS_ROOT).map((path) => ({
  code: code(readFileSync(path, "utf8")),
  file: relative(COMPONENTS_ROOT, path).split(sep).join("/"),
}));
const SHIPPED_FILES = ALL_FILES.filter(({ file }) => !NOT_SHIPPED.test(file));

const CLASS_DELIMITERS = /[\s"'`{}()]+/;

/* ------------------------------------------------- self-starting motion --- */

const TIMER_CALL = /\b(?:requestAnimationFrame|setInterval|setTimeout)\s*\(/;

/**
 * Motion from script that runs with no user input: auto-rotation, auto-play,
 * loops, effects that play on mount. Each one reads `usePrefersReducedMotion`
 * and holds still, or (a loader, whose motion is the feedback) slows down
 * (SPATIAL.md §4.4, "Loaders slow down instead").
 */
const STARTS_BY_ITSELF: Readonly<Record<string, string>> = {
  "atoms/animated-testimonials/animated-testimonials.tsx":
    "autoplay advances to the next entry every 5 s",
  "atoms/animated-text/animated-text.tsx":
    "reveal and scramble effects play when the text becomes active",
  "atoms/number-ticker/number-ticker.tsx": "counts up on mount",
  "atoms/scramble-text/scramble-text.tsx": "scrambles the text on mount",
  "atoms/spinner/unicode-spinner.tsx":
    "steps loader frames on an interval (a loader: it slows, like Spinner)",
  "atoms/typewriter/typewriter.tsx": "types the text on mount",
  "organisms/globe-3d/globe-3d.tsx":
    "auto-rotates by requestAnimationFrame, on by default",
};

/**
 * Motion the user drives (a followed pointer, scroll, playback the user
 * starts), or a timer that moves nothing by itself (a delay, a debounce, a
 * focus move, a state reset). Each entry says which.
 */
const USER_DRIVEN: Readonly<Record<string, string>> = {
  "atoms/cursor/cursor.tsx": "follows the pointer",
  "atoms/dock/dock.tsx": "magnifies the items under the pointer",
  "atoms/radial-menu/radial-menu.tsx":
    "ends the five-second window for a second danger activate; it moves nothing",
  "atoms/reasoning/reasoning.tsx":
    "a frame opens the panel when streaming starts; the open animation is CSS",
  "atoms/scroll-progress/scroll-progress.tsx": "follows the scroll position",
  "atoms/select/select.tsx":
    "scrolls the list while the pointer rests on a scroll button",
  "atoms/spotlight-card/spotlight-card.tsx": "follows the pointer",
  "atoms/text-reveal/text-reveal.tsx": "follows the scroll position",
  "atoms/thinking-block/thinking-block.tsx":
    "a frame opens the panel when streaming starts; the open animation is CSS",
  "atoms/tldr-section/tldr-section.tsx":
    "shows a skeleton for 800 ms after the user expands the section",
  "atoms/toast/toast-hidden.ts": "a dismiss timer; it moves nothing",
  "atoms/video-embed/video-embed.tsx":
    "checks which player owns keyboard focus after Tab",
  "molecules/ai-artifact/ai-artifact.tsx":
    "resets the copied state after a copy",
  "molecules/calendar/calendar.tsx": "a frame moves focus to today",
  "molecules/carousel/carousel-api.ts": "batches carousel events",
  "molecules/carousel/carousel.tsx":
    "defers start-up by one tick; slides move only on user input or a plugin the app passes",
  "molecules/cookie-consent/cookie-consent.tsx":
    "toggles the enter and exit classes; the motion is CSS",
  "molecules/copy-button/use-copy-to-clipboard.ts":
    "resets the copied state after a copy",
  "molecules/progress-card/progress-card.tsx":
    "a frame reads saved progress after hydration",
  "molecules/search-bar/search-bar.tsx":
    "a frame moves focus; timers debounce typing",
  "molecules/theme-toggle/theme-toggle.tsx":
    "a close delay after the pointer leaves the menu",
  "molecules/tutorial-card/tutorial-card.tsx":
    "a frame reads saved progress after hydration",
  "organisms/flow-diagram/use-flow-diagram.ts":
    "resets a state after a user action",
  "organisms/geography-quiz-map/geography-quiz-map.tsx":
    "moves to the next question after the user answers",
  "organisms/interactive-timeline/interactive-timeline.tsx":
    "re-reads the clock once a minute; the today marker jumps to the new time with no animation",
  "organisms/map-timeline/map-timeline.tsx":
    "plays the years only after the user presses Play",
  "organisms/model-selector/model-selector.tsx":
    "releases a click guard after the menu opens",
  "organisms/slideshow/slideshow.tsx":
    "finishes a slide change the user started",
};

const LISTS_FIX =
  "Put each file on one list in motion-guards.test.ts: STARTS_BY_ITSELF if its motion runs with no user input (it must then read usePrefersReducedMotion and hold still), or USER_DRIVEN if the user drives it or the timer moves nothing. Say why in the entry.";

function timerCallers(): string[] {
  return SHIPPED_FILES.filter(({ code: source }) =>
    TIMER_CALL.test(source),
  ).map(({ file }) => file);
}

describe("motion that starts by itself", () => {
  it("finds a timer call and ignores a type or a comment", () => {
    expect(TIMER_CALL.test("frame = window.requestAnimationFrame(step);")).toBe(
      true,
    );
    expect(TIMER_CALL.test("ReturnType<typeof setTimeout>")).toBe(false);
    expect(TIMER_CALL.test(code("/** setInterval(tick) */"))).toBe(false);
  });

  it("puts every timer caller on exactly one list", () => {
    const unlisted = timerCallers().filter(
      (file) => !(file in STARTS_BY_ITSELF) && !(file in USER_DRIVEN),
    );
    const both = Object.keys(STARTS_BY_ITSELF).filter(
      (file) => file in USER_DRIVEN,
    );
    expect([...unlisted, ...both], LISTS_FIX).toEqual([]);
  });

  it("reads usePrefersReducedMotion in every component that starts by itself", () => {
    const deaf = Object.keys(STARTS_BY_ITSELF).filter(
      (file) =>
        !SHIPPED_FILES.some(
          (entry) =>
            entry.file === file &&
            entry.code.includes("usePrefersReducedMotion("),
        ),
    );
    expect(
      deaf,
      "Motion that starts by itself must read usePrefersReducedMotion (lib/use-prefers-reduced-motion) and hold still under reduced motion (SPATIAL.md §4.4).",
    ).toEqual([]);
  });

  it("lists only files that still call a timer", () => {
    const callers = new Set(timerCallers());
    const stale = [
      ...Object.keys(STARTS_BY_ITSELF),
      ...Object.keys(USER_DRIVEN),
    ].filter(
      (file) => !existsSync(join(COMPONENTS_ROOT, file)) || !callers.has(file),
    );
    expect(
      stale,
      "Remove these files from the motion lists in motion-guards.test.ts: they no longer call requestAnimationFrame, setInterval or setTimeout.",
    ).toEqual([]);
  });
});

/* ---------------------------------------------------------- exit classes --- */

describe("exit classes", () => {
  it("finds a data-[state=closed]: variant anywhere in a class", () => {
    expect(
      "group-data-[state=closed]:hidden".includes("data-[state=closed]:"),
    ).toBe(true);
    expect("data-[closed]:animate-out".includes("data-[state=closed]:")).toBe(
      false,
    );
  });

  it("uses data-[closed]: for every exit, never data-[state=closed]:", () => {
    const offenders = ALL_FILES.filter(({ code: source }) =>
      source.includes("data-[state=closed]:"),
    ).map(({ file }) => file);
    expect(
      offenders,
      "Write exits as data-[closed]: classes. ui-sdk sets data-closed one frame before React sets data-state=closed, so a data-[state=closed]: class misses the exit (CHANGELOG 0.4.0, SPATIAL.md §4.4).",
    ).toEqual([]);
  });
});

/* ----------------------------------------------------------- press scale --- */

/** Variants that mean "while pressed". */
const PRESS_VARIANTS = new Set([
  "[&:active]",
  "active",
  "data-[pressed]",
  "data-pressed",
  "group-active",
  "peer-active",
]);

const SCALE = /^-?(scale(?:-[xy])?)-/;

type ClassToken = { utility: string; variants: string[] };

/** `motion-reduce:active:scale-100` → variants and utility; `[...]` kept whole. */
function parseClass(token: string): ClassToken {
  const parts = token.match(/(?:\[[^\]]*\]|[^:[])+/g) ?? [token];
  return { utility: parts.at(-1) ?? "", variants: parts.slice(0, -1) };
}

function sameSet(left: readonly string[], right: readonly string[]): boolean {
  return (
    left.length === right.length && left.every((item) => right.includes(item))
  );
}

/** Press scales in a source with no matching `motion-reduce:` reset to 100. */
function pressScalesWithoutReset(source: string): string[] {
  const tokens = source.split(CLASS_DELIMITERS).map((token) => ({
    parsed: parseClass(token),
    token,
  }));
  return tokens
    .filter(
      ({ parsed }) =>
        SCALE.test(parsed.utility) &&
        parsed.variants.some((variant) => PRESS_VARIANTS.has(variant)) &&
        !parsed.variants.includes("motion-safe") &&
        !parsed.variants.includes("motion-reduce"),
    )
    .filter(({ parsed }) => {
      const axis = SCALE.exec(parsed.utility)?.[1] ?? "scale";
      return !tokens.some(
        ({ parsed: other }) =>
          (other.utility === `${axis}-100` || other.utility === "scale-none") &&
          sameSet(other.variants, [...parsed.variants, "motion-reduce"]),
      );
    })
    .map(({ token }) => token);
}

describe("press scale under reduced motion", () => {
  it("wants a motion-reduce reset next to each press scale", () => {
    expect(pressScalesWithoutReset('"active:scale-[0.98]"')).toEqual([
      "active:scale-[0.98]",
    ]);
    expect(
      pressScalesWithoutReset(
        '"active:scale-[0.98] motion-reduce:active:scale-100"',
      ),
    ).toEqual([]);
    expect(
      pressScalesWithoutReset(
        '"data-[pressed]:scale-x-95 data-[pressed]:motion-reduce:scale-x-100"',
      ),
    ).toEqual([]);
    expect(pressScalesWithoutReset('"motion-safe:active:scale-95"')).toEqual(
      [],
    );
    expect(pressScalesWithoutReset('"hover:scale-105"')).toEqual([]);
  });

  it("drops every press scale under reduced motion", () => {
    const offenders = ALL_FILES.flatMap(({ code: source, file }) =>
      pressScalesWithoutReset(source).map((token) => `${file}: ${token}`),
    );
    expect(
      offenders,
      "A press scale must not move under reduced motion: add motion-reduce:<same variants>:scale-100 next to it (for active:scale-[0.98], add motion-reduce:active:scale-100). The state still shows through fill, hairline and ring (SPATIAL.md §4.4).",
    ).toEqual([]);
  });
});
