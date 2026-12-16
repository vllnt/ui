import type { SceneDepth, SceneNode } from "@vllnt/ui-core/scene";

/**
 * The item at an index, or a failure that names the index. Tests read lists
 * the code under test built, and a missing item is a failed test.
 * @param items - The list.
 * @param index - Where to look.
 * @returns The item.
 */
export function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new Error(
      `Expected an item at index ${String(index)}, found ${String(items.length)} items.`,
    );
  }
  return item;
}

/**
 * A scene node for tests.
 * @param id - Also the label.
 * @param depth - The layer. Default `z-0`.
 * @param rest - Fields to add or replace.
 * @returns The node.
 */
export function node(
  id: string,
  depth: SceneDepth = "z-0",
  rest: Partial<SceneNode> = {},
): SceneNode {
  return {
    id,
    kind: "label",
    label: id,
    placement: { depth, position: [0, 0, 0] },
    ...rest,
  };
}
