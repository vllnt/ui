import type { SceneDepth, ScenePlacement } from "@vllnt/ui-core/scene";

/**
 * Points per depth role, which is the order of the roles. These are the
 * `depth.*.offset` tokens that `sortByDepth` in `@vllnt/ui-core/scene` ranks
 * by. A test fails if the two drift.
 */
const DEPTH_RANK = {
  "z-0": 0,
  "z-1": 2,
  "z-2": 8,
  "z-3": 16,
  "z-4": 32,
} as const satisfies Record<SceneDepth, number>;

/**
 * Orders items back to front by depth. An item with no depth counts as `z-0`,
 * and items at one depth keep their order.
 *
 * This is a copy of `sortByDepth` in `@vllnt/ui-core/scene`, on purpose: Metro
 * does not tree shake, so a value import from that module would bundle the
 * whole module, with its scene checks and their messages, into every app that
 * uses SceneList. This file imports types, which cost nothing. A test runs both
 * over the same scenes and fails on any difference.
 * @param items - Anything with a placement.
 * @returns A new list.
 */
export function sortByDepth<T extends { readonly placement: ScenePlacement }>(
  items: readonly T[],
): readonly T[] {
  const rank = (item: T): number => DEPTH_RANK[item.placement.depth ?? "z-0"];
  return [...items].sort((a, b) => rank(a) - rank(b));
}
