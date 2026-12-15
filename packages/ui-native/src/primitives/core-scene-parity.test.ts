import {
  type SceneDepth,
  type SceneNode,
  sortByDepth as coreSortByDepth,
} from "@vllnt/ui-core/scene";

import { sortByDepth } from "./scene-depth";

const DEPTHS: readonly (SceneDepth | undefined)[] = [
  undefined,
  "z-0",
  "z-1",
  "z-2",
  "z-3",
  "z-4",
];

function depthLists(length: number): (SceneDepth | undefined)[][] {
  return length === 0
    ? [[]]
    : depthLists(length - 1).flatMap((rest) =>
        DEPTHS.map((depth) => [...rest, depth]),
      );
}

function nodesAt(depths: readonly (SceneDepth | undefined)[]): SceneNode[] {
  return depths.map((depth, index) => ({
    id: `node-${index.toString()}`,
    kind: "panel",
    label: `Node ${index.toString()}`,
    placement:
      depth === undefined
        ? { position: [0, 0, 0] }
        : { depth, position: [0, 0, 0] },
  }));
}

function idsOf(nodes: readonly SceneNode[]): string {
  return nodes.map((node) => node.id).join(",");
}

function everyScene(): SceneNode[][] {
  return [0, 1, 2, 3, 4].flatMap((length) =>
    depthLists(length).map((depths) => nodesAt(depths)),
  );
}

describe("sortByDepth against @vllnt/ui-core/scene", () => {
  it("orders every scene of up to four nodes as ui-core does", () => {
    const scenes = everyScene();

    expect(scenes).toHaveLength(1 + 6 + 36 + 216 + 1296);
    const different = scenes.filter(
      (nodes) => idsOf(sortByDepth(nodes)) !== idsOf(coreSortByDepth(nodes)),
    );
    expect(different).toEqual([]);
  });

  it("keeps the order of nodes at one depth, and counts a missing depth as z-0", () => {
    const nodes = nodesAt(["z-2", undefined, "z-0", "z-2", "z-1"]);

    expect(sortByDepth(nodes).map((node) => node.id)).toEqual([
      "node-1",
      "node-2",
      "node-4",
      "node-0",
      "node-3",
    ]);
  });

  it("returns a new list and leaves the input as it was", () => {
    const nodes = nodesAt(["z-4", "z-0"]);
    const sorted = sortByDepth(nodes);

    expect(sorted).not.toBe(nodes);
    expect(nodes.map((node) => node.id)).toEqual(["node-0", "node-1"]);
  });
});
