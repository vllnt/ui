import { describe, expect, it } from "vitest";

import {
  type AgentUiEventV1,
  type AgentUiSnapshot,
  createAgentUiSnapshot,
  reduceAgentUiEvent,
} from "./agent";
import { type SceneNode, type SceneSpec, validateSceneSpec } from "./spatial";

type Body<TEvent> = TEvent extends AgentUiEventV1
  ? Omit<TEvent, "seq" | "streamId" | "version">
  : never;
type EventBody = Body<AgentUiEventV1>;

const streamId = "scene";

const menu: SceneNode = {
  id: "menu",
  intents: ["activate", "dismiss", "next", "previous"],
  kind: "panel",
  label: "Actions",
  placement: { depth: "z-2", position: [0, 1.5, -2] },
};

const initial: SceneSpec = { nodes: [menu], version: 1 };

const recorded: readonly EventBody[] = [
  { type: "state.snapshot", value: initial },
  {
    ops: [
      {
        op: "add",
        path: "/nodes/-",
        value: {
          id: "status",
          kind: "hud",
          label: "Status",
          placement: { anchor: "camera", position: [0, -0.2, -1] },
        },
      },
    ],
    type: "state.patch",
  },
  {
    ops: [
      {
        op: "replace",
        path: "/nodes/0/placement/position",
        value: [0.5, 1.5, -2],
      },
      { op: "replace", path: "/nodes/0/label", value: "Menu actions" },
      { op: "add", path: "/nodes/0/placement/billboard", value: true },
    ],
    type: "state.patch",
  },
  {
    ops: [
      { op: "test", path: "/nodes/1/id", value: "status" },
      { op: "remove", path: "/nodes/1" },
    ],
    type: "state.patch",
  },
];

function wire(body: EventBody, seq: number): AgentUiEventV1 {
  return { seq, streamId, version: 1, ...body };
}

function fold(bodies: readonly EventBody[]): readonly AgentUiSnapshot[] {
  return bodies.reduce<readonly AgentUiSnapshot[]>((steps, body, index) => {
    const result = reduceAgentUiEvent(
      steps.at(-1) ?? createAgentUiSnapshot(streamId),
      wire(body, index + 1),
    );
    if (!result.ok) throw new Error(result.error.message);
    return [...steps, result.snapshot];
  }, []);
}

function nodeCount(snapshot: AgentUiSnapshot | undefined): number {
  const { state } = snapshot ?? {};
  return typeof state === "object" &&
    state !== null &&
    "nodes" in state &&
    Array.isArray(state.nodes)
    ? state.nodes.length
    : -1;
}

describe("scene state in the agent event stream", () => {
  it("folds a recorded stream into a scene that validates", () => {
    const last = fold(recorded).at(-1);
    expect(last?.lastSeq).toBe(recorded.length);
    expect(validateSceneSpec(last?.state)).toEqual([]);
    expect(last?.state).toEqual({
      nodes: [
        {
          ...menu,
          label: "Menu actions",
          placement: {
            billboard: true,
            depth: "z-2",
            position: [0.5, 1.5, -2],
          },
        },
      ],
      version: 1,
    });
  });

  it("validates after every event, not at the end only", () => {
    fold(recorded).forEach((step) => {
      expect(validateSceneSpec(step.state)).toEqual([]);
    });
  });

  it("follows the node count through add and remove", () => {
    expect(fold(recorded).map((step) => nodeCount(step))).toEqual([1, 2, 2, 1]);
  });

  it("flags a patch that leaves the scene invalid, which the fold alone accepts", () => {
    const steps = fold([
      ...recorded.slice(0, 1),
      {
        ops: [
          { op: "replace", path: "/nodes/0/placement/depth", value: "z-9" },
          { op: "replace", path: "/nodes/0/label", value: "" },
        ],
        type: "state.patch",
      },
    ]);
    const problems = validateSceneSpec(steps.at(-1)?.state);
    expect(problems).toHaveLength(2);
    expect(
      problems.some((text) => text.startsWith("nodes[0].placement.depth")),
    ).toBe(true);
    expect(problems.some((text) => text.startsWith("nodes[0].label"))).toBe(
      true,
    );
  });

  it("keeps the last valid scene when a patch does not apply", () => {
    const [snapshot] = fold(recorded.slice(0, 1));
    if (snapshot === undefined) throw new Error("No snapshot.");
    const result = reduceAgentUiEvent(
      snapshot,
      wire(
        { ops: [{ op: "remove", path: "/nodes/7" }], type: "state.patch" },
        2,
      ),
    );
    expect(result.ok).toBe(false);
    expect(result.snapshot).toBe(snapshot);
    expect(validateSceneSpec(result.snapshot.state)).toEqual([]);
  });

  it("does not validate a stream that has not sent a scene yet", () => {
    expect(
      validateSceneSpec(createAgentUiSnapshot(streamId).state),
    ).not.toEqual([]);
  });
});
