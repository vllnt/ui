import type { StreamedTextData, StreamedToolData } from "@vllnt/ui-core/agent";
import { expectTypeOf, it } from "vitest";

import type { ToolCallConsumerProps } from "../../../../test/fixtures/ai-tool-call-display-consumer";

import type {
  AIToolCallDisplay,
  AIToolCallStatus,
  StreamedAIToolCallDisplayProps,
} from "./ai-tool-call-display";

it("keeps the legacy props extendable and the optional status unchanged", () => {
  expectTypeOf<ToolCallConsumerProps>().toExtend<
    Parameters<typeof AIToolCallDisplay>[0]
  >();
  expectTypeOf<ToolCallConsumerProps["status"]>().toEqualTypeOf<
    AIToolCallStatus | undefined
  >();
});

it("matches core tool data and requires ready output", () => {
  type ReadyProps = Extract<StreamedAIToolCallDisplayProps, { phase: "ready" }>;
  type ReadyData = Extract<StreamedToolData, { phase: "ready" }>["data"];
  expectTypeOf<Pick<ReadyProps, keyof ReadyData>>().toEqualTypeOf<ReadyData>();

  type MissingOutput = { phase: "ready"; toolName: "search" };
  type IncompleteReady = { data: { toolName: "search" }; phase: "ready" };
  expectTypeOf<IncompleteReady>().not.toExtend<StreamedToolData>();
  expectTypeOf<MissingOutput>().not.toExtend<StreamedAIToolCallDisplayProps>();
});

it("keeps the tool name required in every phase", () => {
  type Loading = { data: { input: "query" }; phase: "loading" };
  type Streaming = { data: { output: "partial" }; phase: "streaming" };
  type Ready = { data: { output: "" }; phase: "ready" };
  type ErrorWithoutTool = {
    data: { input: "query" };
    error: { message: "Unavailable" };
    phase: "error";
  };
  expectTypeOf<Loading>().not.toExtend<StreamedToolData>();
  expectTypeOf<Streaming>().not.toExtend<StreamedToolData>();
  expectTypeOf<Ready>().not.toExtend<StreamedToolData>();
  expectTypeOf<ErrorWithoutTool>().not.toExtend<StreamedToolData>();
});

it("allows partial text and requires ready text", () => {
  type PartialText = { data: { text?: string }; phase: "streaming" };
  type IncompleteText = { data: { text?: string }; phase: "ready" };
  expectTypeOf<PartialText>().toExtend<StreamedTextData>();
  expectTypeOf<IncompleteText>().not.toExtend<StreamedTextData>();
});
