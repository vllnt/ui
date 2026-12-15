import { expectTypeOf, it } from "vitest";

import type {
  AgentUiFoldErrorCode,
  AgentUiMessage,
  AgentUiPart,
  AgentUiProblem,
  AgentUiSourceDetails,
  AgentUiTerminalStatus,
  AgentUiTextPart,
  AgentUiToolFailure,
  AgentUiToolPart,
  FoldResult,
} from "./agent";

it("types the code of a rejected fold", () => {
  type Rejected = Extract<FoldResult, { ok: false }>;
  expectTypeOf<
    Rejected["error"]["code"]
  >().toEqualTypeOf<AgentUiFoldErrorCode>();
  expectTypeOf<Rejected["error"]>().toExtend<AgentUiProblem>();
});

it("freezes the fold error codes", () => {
  expectTypeOf<AgentUiFoldErrorCode>().toEqualTypeOf<
    | "invalid-patch"
    | "invalid-sequence"
    | "invalid-transition"
    | "sequence-gap"
    | "stream-mismatch"
    | "unsupported-event"
    | "unsupported-version"
  >();
});

it("exports the part types that callers used to rebuild with Extract", () => {
  expectTypeOf<AgentUiToolPart>().toEqualTypeOf<
    Extract<AgentUiPart, { kind: "tool" }>
  >();
  expectTypeOf<AgentUiTextPart>().toEqualTypeOf<
    Extract<AgentUiPart, { kind: "reasoning" | "text" }>
  >();
  expectTypeOf<
    Extract<AgentUiPart, { kind: "source" }>
  >().toExtend<AgentUiSourceDetails>();
  expectTypeOf<
    Extract<AgentUiToolPart["result"], { status: "error" }>
  >().toExtend<AgentUiToolFailure>();
  expectTypeOf<AgentUiTerminalStatus>().toEqualTypeOf<
    Exclude<AgentUiMessage["status"], "streaming">
  >();
});
