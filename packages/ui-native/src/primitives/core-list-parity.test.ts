import {
  keyByOccurrence as coreKeyByOccurrence,
  rovingTarget as coreRovingTarget,
} from "@vllnt/ui-core/list";

import { keyByOccurrence } from "./occurrence-keys";
import {
  type RovingOrientation,
  rovingTarget,
  type RovingTargetOptions,
} from "./roving-focus";

const KEYS = [
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "End",
  "Home",
  "PageDown",
  "PageUp",
  "Tab",
];
const ORIENTATIONS: readonly (RovingOrientation | undefined)[] = [
  undefined,
  "horizontal",
  "vertical",
];
const ALPHABET = ["a", "b", "a-1"];

function enabledPatterns(count: number): boolean[][] {
  return Array.from({ length: 2 ** count }, (_, mask) =>
    Array.from(
      { length: count },
      (_unused, index) => Math.floor(mask / 2 ** index) % 2 === 1,
    ),
  );
}

function optionsFor(
  enabled: readonly boolean[],
  current: number,
): RovingTargetOptions[] {
  return KEYS.flatMap((key) =>
    [true, false].flatMap((loop) =>
      ORIENTATIONS.map((orientation) =>
        orientation === undefined
          ? { current, enabled, key, loop }
          : { current, enabled, key, loop, orientation },
      ),
    ),
  );
}

function everyOption(): RovingTargetOptions[] {
  return [0, 1, 2, 3, 4].flatMap((count) =>
    enabledPatterns(count).flatMap((enabled) =>
      Array.from({ length: count + 2 }, (_, offset) => offset - 1).flatMap(
        (current) => optionsFor(enabled, current),
      ),
    ),
  );
}

function itemLists(length: number): string[][] {
  return length === 0
    ? [[]]
    : itemLists(length - 1).flatMap((rest) =>
        ALPHABET.map((text) => [...rest, text]),
      );
}

/**
 * Core answers `current` when a key applies but focus stays; native answers `undefined` for that.
 * Native leaves the orientation out for both axes, where core names them `"both"`.
 */
function coreMove(options: RovingTargetOptions): number | undefined {
  const target = coreRovingTarget({
    ...options,
    orientation: options.orientation ?? "both",
  });
  return target === options.current ? undefined : target;
}

const identity = (text: string): string => text;

describe("the native copies against @vllnt/ui-core/list", () => {
  const options = everyOption();

  it("rovingTarget moves focus where the core function does, for every key, axis and wrap rule", () => {
    const differences = options.filter(
      (option) => rovingTarget(option) !== coreMove(option),
    );
    expect(differences).toEqual([]);
  });

  it("ignores PageUp and PageDown, as core does without a pageStep", () => {
    const pageKeys = options.filter((option) => option.key.startsWith("Page"));
    expect(pageKeys.length).toBeGreaterThan(1000);
    expect(
      pageKeys.filter(
        (option) =>
          rovingTarget(option) !== undefined ||
          coreRovingTarget(option) !== undefined,
      ),
    ).toEqual([]);
  });

  it("keeps core reading a missing orientation as both, the axes native uses when it leaves orientation out", () => {
    const withoutOrientation = options.filter(
      (option) => option.orientation === undefined,
    );
    expect(withoutOrientation.length).toBeGreaterThan(1000);
    expect(
      withoutOrientation.filter(
        (option) =>
          coreRovingTarget(option) !==
          coreRovingTarget({ ...option, orientation: "both" }),
      ),
    ).toEqual([]);
  });

  it("checks both kinds of answer: a move and a stay", () => {
    const moves = options.filter(
      (option) => rovingTarget(option) !== undefined,
    );
    const stays = options.filter(
      (option) => coreRovingTarget(option) === option.current,
    );
    expect(moves.length).toBeGreaterThan(1000);
    expect(stays.length).toBeGreaterThan(100);
  });

  it("keyByOccurrence keys every list of repeated items as the core function does", () => {
    const lists = [0, 1, 2, 3, 4].flatMap(itemLists);
    expect(lists.map((items) => keyByOccurrence(items, identity))).toEqual(
      lists.map((items) => coreKeyByOccurrence(items, identity)),
    );
  });
});
