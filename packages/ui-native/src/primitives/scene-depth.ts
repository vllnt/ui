import type { SceneDepth } from "@vllnt/ui-core/scene";

/**
 * Points a panel rises per depth role: the `depth.*.offset` tokens of
 * `@vllnt/ui-core/scene`. This is the one copy in ui-native, kept here because
 * Metro does not tree shake, so a value import from that module would bundle
 * its scene checks and their messages into every app. The `HoloPanel` depth
 * test fails if a value drifts.
 */
const DEPTH_LIFT = {
  "z-0": 0,
  "z-1": 2,
  "z-2": 8,
  "z-3": 16,
  "z-4": 32,
} as const satisfies Record<SceneDepth, number>;

/**
 * Points a panel rises for its depth role. No depth is flat, the same as `z-0`.
 * @param depth - The depth role, if the panel has one.
 * @returns The lift in points.
 */
export function depthLift(depth: SceneDepth | undefined): number {
  return depth === undefined ? 0 : DEPTH_LIFT[depth];
}
