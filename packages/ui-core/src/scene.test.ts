import { describe, expect, it } from "vitest";

import { nativeTokens } from "./index";
import {
  depthOffset,
  type SceneDepth,
  type ScenePlacement,
  type SceneSpec,
  sortByDepth,
  validateSceneSpec,
} from "./scene";

const depths: readonly SceneDepth[] = ["z-0", "z-1", "z-2", "z-3", "z-4"];
const nothing: unknown = JSON.parse("null");

/**
 * A linear check of 20,000 nodes takes tens of milliseconds, and the quadratic
 * one took 800 ms. The best of three runs must beat this, so a busy CI host
 * does not fail the test but a repeated scan of all ids still does.
 */
const TWENTY_THOUSAND_NODES_MS = 300;

/** An object that holds `own` itself and reaches `inherited` through its prototype. */
function inheriting(
  own: Record<string, unknown>,
  inherited: Record<string, unknown>,
): unknown {
  return Object.setPrototypeOf({ ...own }, inherited);
}

/** An array with values at the listed positions and holes everywhere else. */
function withHoles(items: Record<number, unknown>, length: number): unknown {
  return Object.assign([], items, { length });
}

describe("depthOffset", () => {
  it("is 0 for the base layer and grows with each step", () => {
    const offsets = depths.map((depth) => depthOffset(depth));
    expect(offsets[0]).toBe(0);
    expect([...offsets].sort((a, b) => a - b)).toEqual(offsets);
    expect(new Set(offsets).size).toBe(depths.length);
  });

  it("converts pixels to metres at 1000 px per metre by default", () => {
    expect(depthOffset("z-4")).toBeCloseTo(0.032, 12);
  });

  it("scales by metresPerPx", () => {
    expect(depthOffset("z-3", 0.01)).toBeCloseTo(0.16, 12);
    expect(depthOffset("z-3", 0)).toBe(0);
  });

  it.each(depths)("matches the %s offset of the depth tokens", (depth) => {
    expect(depthOffset(depth, 1)).toBe(nativeTokens.depth.dark[depth].offset);
    expect(depthOffset(depth, 1)).toBe(nativeTokens.depth.light[depth].offset);
  });
});

type Item = { readonly name: string; readonly placement: ScenePlacement };

function at(name: string, depth?: SceneDepth): Item {
  return {
    name,
    placement: {
      position: [0, 0, 0],
      ...(depth === undefined ? {} : { depth }),
    },
  };
}

describe("sortByDepth", () => {
  it("orders back to front", () => {
    const sorted = sortByDepth([
      at("front", "z-4"),
      at("back", "z-0"),
      at("middle", "z-2"),
    ]);
    expect(sorted.map((item) => item.name)).toEqual([
      "back",
      "middle",
      "front",
    ]);
  });

  it("keeps the input order within one depth", () => {
    const items = [
      at("a", "z-2"),
      at("b", "z-1"),
      at("c", "z-2"),
      at("d", "z-1"),
      at("e", "z-2"),
    ];
    expect(sortByDepth(items).map((item) => item.name)).toEqual([
      "b",
      "d",
      "a",
      "c",
      "e",
    ]);
  });

  it("treats a missing depth as the base layer", () => {
    const sorted = sortByDepth([
      at("raised", "z-1"),
      at("flat"),
      at("base", "z-0"),
    ]);
    expect(sorted.map((item) => item.name)).toEqual(["flat", "base", "raised"]);
  });

  it("returns a new array and leaves the input alone", () => {
    const items = [at("b", "z-1"), at("a", "z-0")];
    const sorted = sortByDepth(items);
    expect(sorted).not.toBe(items);
    expect(items.map((item) => item.name)).toEqual(["b", "a"]);
  });

  it("returns an empty list for no items", () => {
    expect(sortByDepth([])).toEqual([]);
  });
});

describe("validateSceneSpec", () => {
  const valid: SceneSpec = {
    nodes: [
      {
        id: "menu",
        intents: ["activate", "dismiss"],
        kind: "panel",
        label: "Actions",
        placement: {
          anchor: "world",
          billboard: true,
          depth: "z-2",
          position: [0, 1.5, -2],
          rotation: [0, Math.PI, 0],
        },
      },
      {
        id: "status",
        kind: "hud",
        label: "Status",
        placement: { anchor: "camera", position: [0, -0.2, -1] },
      },
    ],
    version: 1,
  };
  const node = valid.nodes[0];
  const withoutId = {
    kind: "panel",
    label: "Actions",
    placement: node?.placement,
  };

  function change(patch: Record<string, unknown>): unknown {
    return { nodes: [{ ...node, ...patch }], version: 1 };
  }

  function placed(patch: Record<string, unknown>): unknown {
    return change({ placement: { ...node?.placement, ...patch } });
  }

  it("returns no problems for a valid scene", () => {
    expect(validateSceneSpec(valid)).toEqual([]);
  });

  it("accepts a scene with no nodes", () => {
    expect(validateSceneSpec({ nodes: [], version: 1 })).toEqual([]);
  });

  it("accepts a scene that went through JSON", () => {
    expect(validateSceneSpec(JSON.parse(JSON.stringify(valid)))).toEqual([]);
  });

  const invalid: readonly (readonly [string, unknown, string])[] = [
    ["a string", "scene", "scene"],
    ["null", nothing, "scene"],
    ["an array", [], "scene"],
    ["no version", { nodes: [] }, "version"],
    ["version 2", { nodes: [], version: 2 }, "version"],
    ["version as a string", { nodes: [], version: "1" }, "version"],
    ["no nodes", { version: 1 }, "nodes"],
    ["nodes as an object", { nodes: {}, version: 1 }, "nodes"],
    ["a node that is a string", { nodes: ["x"], version: 1 }, "nodes[0]"],
    ["a node that is null", { nodes: [nothing], version: 1 }, "nodes[0]"],
    ["an empty id", change({ id: "" }), "nodes[0].id"],
    ["a numeric id", change({ id: 7 }), "nodes[0].id"],
    ["an unknown kind", change({ kind: "window" }), "nodes[0].kind"],
    ["an inherited kind", change({ kind: "constructor" }), "nodes[0].kind"],
    ["an empty label", change({ label: "" }), "nodes[0].label"],
    ["a blank label", change({ label: "   " }), "nodes[0].label"],
    ["a label that is not text", change({ label: 1 }), "nodes[0].label"],
    ["no placement", change({ placement: undefined }), "nodes[0].placement"],
    [
      "a placement that is null",
      change({ placement: nothing }),
      "nodes[0].placement",
    ],
    [
      "no position",
      placed({ position: undefined }),
      "nodes[0].placement.position",
    ],
    [
      "a short position",
      placed({ position: [0, 1] }),
      "nodes[0].placement.position",
    ],
    [
      "a long position",
      placed({ position: [0, 1, 2, 3] }),
      "nodes[0].placement.position",
    ],
    [
      "a position with a string",
      placed({ position: [0, "1", 2] }),
      "nodes[0].placement.position",
    ],
    [
      "a position with NaN",
      placed({ position: [0, Number.NaN, 2] }),
      "nodes[0].placement.position",
    ],
    [
      "a position with Infinity",
      placed({ position: [0, 1, Number.POSITIVE_INFINITY] }),
      "nodes[0].placement.position",
    ],
    [
      "a short rotation",
      placed({ rotation: [0, 1] }),
      "nodes[0].placement.rotation",
    ],
    [
      "a rotation with NaN",
      placed({ rotation: [Number.NaN, 0, 0] }),
      "nodes[0].placement.rotation",
    ],
    [
      "an unknown anchor",
      placed({ anchor: "floor" }),
      "nodes[0].placement.anchor",
    ],
    [
      "a billboard that is not a boolean",
      placed({ billboard: "yes" }),
      "nodes[0].placement.billboard",
    ],
    ["an unknown depth", placed({ depth: "z-5" }), "nodes[0].placement.depth"],
    [
      "an inherited depth",
      placed({ depth: "toString" }),
      "nodes[0].placement.depth",
    ],
    [
      "intents that are not a list",
      change({ intents: "activate" }),
      "nodes[0].intents",
    ],
    [
      "an unknown intent",
      change({ intents: ["activate", "delete"] }),
      "nodes[0].intents",
    ],
    [
      "an inherited intent",
      change({ intents: ["constructor"] }),
      "nodes[0].intents",
    ],
    [
      "an intent twice",
      change({ intents: ["next", "next"] }),
      "nodes[0].intents",
    ],
    [
      "intents with a hole",
      change({ intents: withHoles({ 0: "next" }, 2) }),
      "nodes[0].intents",
    ],
    [
      "a position with a hole",
      placed({ position: withHoles({ 0: 0, 2: 2 }, 3) }),
      "nodes[0].placement.position",
    ],
    [
      "a rotation with a hole",
      placed({ rotation: withHoles({ 0: 0, 1: 0 }, 3) }),
      "nodes[0].placement.rotation",
    ],
    [
      "nodes with a hole",
      { nodes: withHoles({ 0: node, 2: { ...node, id: "b" } }, 3), version: 1 },
      "nodes[1]",
    ],
    [
      "an id that comes from the prototype",
      { nodes: [inheriting(withoutId, { id: "a" })], version: 1 },
      "nodes[0].id",
    ],
    ["an unknown node key", change({ colour: "red" }), "nodes[0].colour"],
    [
      "a misspelt placement key",
      placed({ billbord: true }),
      "nodes[0].placement.billbord",
    ],
    ["an unknown scene key", { extra: true, nodes: [], version: 1 }, "extra"],
    ["an inherited key", change({ constructor: 1 }), "nodes[0].constructor"],
  ];

  it.each(invalid)("reports %s", (_name, value, path) => {
    const problems = validateSceneSpec(value);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.some((problem) => problem.startsWith(path))).toBe(true);
  });

  it.each([
    [
      change({ kind: "window" }),
      'nodes[0].kind is "window"; use one of hud, label, panel.',
    ],
    [
      placed({ depth: "z-5" }),
      'nodes[0].placement.depth is "z-5"; use one of z-0, z-1, z-2, z-3, z-4.',
    ],
    [
      change({ intents: ["next", "next"] }),
      "nodes[0].intents is a list of 2 items; use a list of unique names from activate, dismiss, next, previous.",
    ],
    [
      placed({ billbord: true }),
      "nodes[0].placement.billbord is not a placement field; remove it, or use one of anchor, billboard, depth, position, rotation.",
    ],
    [
      change({ colour: "red" }),
      "nodes[0].colour is not a node field; remove it, or use one of id, intents, kind, label, placement.",
    ],
    [
      { extra: true, nodes: [], version: 1 },
      "extra is not a scene field; remove it, or use one of nodes, version.",
    ],
    [
      change({ placement: nothing }),
      "nodes[0].placement is null; use an object with a position.",
    ],
    [
      { nodes: withHoles({ 0: node, 2: { ...node, id: "b" } }, 3), version: 1 },
      "nodes[1] is missing; use an object with id, kind, label, placement.",
    ],
    [
      { nodes: [inheriting(withoutId, { id: "a" })], version: 1 },
      "nodes[0].id is missing; use text that is not blank and that no earlier node uses.",
    ],
    [
      change({ placement: inheriting({}, { position: [0, 0, 0] }) }),
      "nodes[0].placement.position is missing; use [x, y, z], three finite numbers.",
    ],
    [
      {
        nodes: [
          inheriting(
            { id: "a", kind: "panel", label: "A" },
            { placement: node?.placement },
          ),
        ],
        version: 1,
      },
      "nodes[0].placement is missing; use an object with a position.",
    ],
    [
      change({ id: "" }),
      'nodes[0].id is ""; use text that is not blank and that no earlier node uses.',
    ],
    [
      change({ id: "  " }),
      'nodes[0].id is "  "; use text that is not blank and that no earlier node uses.',
    ],
    [
      change({ label: "" }),
      'nodes[0].label is ""; use text that is not blank (it becomes the accessible name).',
    ],
    [
      change({ label: "  " }),
      'nodes[0].label is "  "; use text that is not blank (it becomes the accessible name).',
    ],
    [
      change({ label: 7 }),
      "nodes[0].label is 7; use text that is not blank (it becomes the accessible name).",
    ],
    [
      placed({ position: [0, 0] }),
      "nodes[0].placement.position is a list of 2 items; use [x, y, z], three finite numbers.",
    ],
    [
      placed({ billboard: "yes" }),
      'nodes[0].placement.billboard is "yes"; use true or false.',
    ],
    [{ nodes: [], version: 2 }, "version is 2; use 1."],
    ["text", 'scene is "text"; use an object with nodes, version.'],
  ])("words the problem %#", (value, message) => {
    expect(validateSceneSpec(value)).toEqual([message]);
  });

  it("names the repeated id of a later node", () => {
    expect(validateSceneSpec({ nodes: [node, node], version: 1 })).toEqual([
      'nodes[1].id is "menu"; use text that is not blank and that no earlier node uses.',
    ]);
  });

  it.each([
    [
      (name: string) => ({ [name]: true, nodes: [], version: 1 }),
      "is not a scene field; remove it, or use one of nodes, version.",
      "",
    ],
    [
      (name: string) => change({ [name]: true }),
      "is not a node field; remove it, or use one of id, intents, kind, label, placement.",
      "nodes[0].",
    ],
  ])(
    "cuts a long unknown field name in the path, as it cuts a long value %#",
    (build, advice, prefix) => {
      const name = "x".repeat(500);
      const [problem] = validateSceneSpec(build(name));
      expect(problem).toBe(`${prefix}${"x".repeat(60)}… ${advice}`);
    },
  );

  it("reads the fields of the scene itself, not of its prototype", () => {
    expect(
      validateSceneSpec(inheriting({}, { nodes: [], version: 1 })),
    ).toEqual([
      "nodes is missing; use a list of nodes.",
      "version is missing; use 1.",
    ]);
  });

  it("checks 20,000 nodes in linear time", () => {
    const nodes = Array.from({ length: 20_000 }, (_, index) => ({
      ...node,
      id: `node-${String(index)}`,
    }));
    const times = Array.from({ length: 3 }, () => {
      const start = performance.now();
      const result = validateSceneSpec({ nodes, version: 1 });
      expect(result).toEqual([]);
      return performance.now() - start;
    });
    expect(Math.min(...times)).toBeLessThan(TWENTY_THOUSAND_NODES_MS);
  });

  it("names the node that is wrong", () => {
    const problems = validateSceneSpec({
      nodes: [valid.nodes[1], { ...node, label: "" }],
      version: 1,
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^nodes\[1\]\.label/);
  });

  it("reports every problem in one pass", () => {
    const problems = validateSceneSpec({
      nodes: [{ id: "", kind: "x", label: "", placement: { position: [] } }],
      version: 1,
    });
    expect(problems).toHaveLength(4);
  });

  it("rejects two nodes with one id", () => {
    const problems = validateSceneSpec({
      nodes: [valid.nodes[0], valid.nodes[0]],
      version: 1,
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^nodes\[1\]\.id/);
  });

  it("does not change its input", () => {
    const copy: unknown = JSON.parse(JSON.stringify(valid));
    validateSceneSpec(valid);
    expect(valid).toEqual(copy);
  });
});
