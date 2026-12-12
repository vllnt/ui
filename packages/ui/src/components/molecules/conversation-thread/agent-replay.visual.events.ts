import {
  type AgentUiEventV1,
  type AgentUiSnapshot,
  createAgentUiSnapshot,
  type Decision,
  reduceAgentUiEvent,
} from "@vllnt/ui-core/agent";

type RecordedEvent<TEvent> = TEvent extends AgentUiEventV1
  ? Omit<TEvent, "seq" | "streamId" | "version"> & { announcement?: string }
  : never;

type Event = RecordedEvent<AgentUiEventV1>;

export const scenarios = {
  approval: "Approve export",
  edit: "Edit filename",
  failure: "Tool failure",
  rejection: "Host rejection",
  retry: "Retry export",
} as const;

export type ReplayScenario = keyof typeof scenarios;

export const filename = "field-notes.csv";
export const revisedFilename = "garden-notes.csv";
export const tool = { callId: "export" };
export const interruptId = "confirm-export";

const question = { messageId: "request", partId: "request-text" };
const answer = { messageId: "answer" };
const reasoning = { ...answer, partId: "plan" };
const text = { ...answer, partId: "reply" };
const preparedState = { preparedRows: 12 };

const prefix: readonly Event[] = [
  { ...question, role: "user", type: "message.start" },
  { ...question, type: "text.start" },
  {
    ...question,
    delta: "Export the community garden's planting notes.",
    type: "text.delta",
  },
  { ...question, type: "text.finish" },
  { ...question, status: "complete", type: "message.finish" },
  { ...answer, role: "assistant", type: "message.start" },
  { ...reasoning, type: "reasoning.start" },
  {
    ...reasoning,
    delta: "Use the spring planting log to prepare the CSV.",
    type: "reasoning.delta",
  },
  { ...reasoning, type: "reasoning.finish" },
  {
    ...answer,
    ...tool,
    announcement: "Preparing the export.",
    encoding: "json",
    name: "Export planting notes",
    type: "tool.start",
  },
  { ...tool, delta: '{"filename":"field-', type: "tool.args.delta" },
  { ...tool, delta: 'notes.csv"}', type: "tool.args.delta" },
  { ...tool, input: { filename }, type: "tool.args.ready" },
];

const decisions = {
  approval: { action: "approve" },
  edit: { action: "edit", input: { filename: revisedFilename } },
  rejection: { action: "approve" },
  retry: { action: "retry" },
} satisfies Record<Exclude<ReplayScenario, "failure">, Decision>;

const responseLabel: Record<Decision["action"], string> = {
  approve: "Export approved.",
  cancel: "Export cancelled.",
  deny: "Export denied.",
  edit: "Filename updated.",
  retry: "Export restarted.",
};

export const rejectionMessage =
  "The host could not verify your approval. Try again.";

function finish(textChunks: readonly string[], announcement: string): Event[] {
  return [
    { ...text, type: "text.start" },
    ...textChunks.map((delta) => ({
      ...text,
      delta,
      type: "text.delta" as const,
    })),
    { ...text, type: "text.finish" },
    {
      ...answer,
      announcement,
      status: "complete",
      type: "message.finish",
    },
  ];
}

function outcome(decision: Decision): readonly Event[] {
  if (decision.action === "deny") {
    return [
      { ...tool, type: "tool.denied" },
      ...finish(["The export was declined."], "Export declined."),
    ];
  }
  return [
    { ...tool, output: "12 planting notes exported.", type: "tool.result" },
    {
      ...answer,
      partId: "planting-log",
      title: "Spring planting log",
      type: "source.add",
    },
    ...finish(
      ["The CSV is ready. ", "It contains 12 planting notes."],
      "Export complete.",
    ),
  ];
}

type ReplayFrame = {
  announcement: string;
  event?: AgentUiEventV1;
  snapshot: AgentUiSnapshot;
};

const rejection: Event = {
  announcement: rejectionMessage,
  type: "state.snapshot",
  value: { ...preparedState, approvalError: rejectionMessage },
};

const preparation: readonly Event[] = [
  {
    ...tool,
    output: "Planting log checked.",
    preliminary: true,
    type: "tool.result",
  },
  {
    announcement: "The planting log is ready to export.",
    ops: [{ op: "add", path: "", value: preparedState }],
    type: "state.patch",
  },
];

function record(initial: ReplayFrame, events: readonly Event[]): ReplayFrame[] {
  return events.reduce(
    (frames, { announcement, ...body }, index) => {
      const current = frames[index] ?? initial;
      const { lastSeq, streamId } = current.snapshot;
      const event: AgentUiEventV1 = {
        ...body,
        seq: lastSeq + 1,
        streamId,
        version: 1,
      };
      const result = reduceAgentUiEvent(current.snapshot, event);
      if (!result.ok) throw new Error(result.error.message);
      frames.push({
        announcement: announcement ?? current.announcement,
        event,
        snapshot: result.snapshot,
      });
      return frames;
    },
    [initial],
  );
}

const initial = {
  announcement: "Ready to replay.",
  snapshot: createAgentUiSnapshot("garden-export"),
};
const sharedFrames = record(initial, prefix);

const failure: readonly Event[] = [
  {
    ...tool,
    announcement: "Export failed.",
    error: { message: "The planting log could not be read." },
    stage: "output",
    type: "tool.error",
  },
  ...finish(
    ["Check that the planting log is available before trying again."],
    "Export failed.",
  ),
];

export const toolStartFrame =
  prefix.findIndex((event) => event.type === "tool.start") + 1;

function approval(
  scenario: Exclude<ReplayScenario, "failure">,
  decision: Decision,
): Event[] {
  const actions: Decision["action"][] = ["approve", "deny"];
  if (scenario === "edit" || scenario === "retry") actions.push(scenario);
  if (scenario === "rejection") actions.push("edit");

  return [
    ...preparation,
    {
      ...tool,
      actions,
      announcement: "The export needs approval.",
      interruptId,
      prompt: "Approve the CSV export?",
      type: "interrupt",
    },
    ...(scenario === "rejection" ? [rejection] : []),
    {
      announcement: responseLabel[decision.action],
      decision,
      interruptId,
      type: "resume",
    },
    ...outcome(decision),
  ];
}

export function recordReplay(scenario: ReplayScenario, submitted?: Decision) {
  const suffix =
    scenario === "failure"
      ? failure
      : approval(scenario, submitted ?? decisions[scenario]);
  return [
    ...sharedFrames.slice(0, -1),
    ...record(sharedFrames[prefix.length] ?? initial, suffix),
  ];
}
