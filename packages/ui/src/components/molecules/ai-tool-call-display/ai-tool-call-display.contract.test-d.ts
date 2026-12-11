import type { StreamedTextData, StreamedToolData } from "@vllnt/ui-core/agent";
import { expectTypeOf, it } from "vitest";

import type { AIToolCallDisplayProps } from "./ai-tool-call-display";

it("matches core tool data and requires ready output", () => {
  type ReadyProps = Extract<AIToolCallDisplayProps, { phase: "ready" }>;
  type ReadyData = Extract<StreamedToolData, { phase: "ready" }>["data"];
  expectTypeOf<Pick<ReadyProps, keyof ReadyData>>().toEqualTypeOf<ReadyData>();

  type MissingOutput = { phase: "ready"; toolName: "search" };
  type IncompleteReady = { data: { toolName: "search" }; phase: "ready" };
  // @ts-expect-error A ready tool frame requires its validated output.
  expectTypeOf<IncompleteReady>().toExtend<StreamedToolData>();
  // @ts-expect-error The explicit ready phase also requires output on the web.
  expectTypeOf<MissingOutput>().toExtend<AIToolCallDisplayProps>();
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
  // @ts-expect-error Loading keeps tool identity.
  expectTypeOf<Loading>().toExtend<StreamedToolData>();
  // @ts-expect-error Streaming keeps tool identity.
  expectTypeOf<Streaming>().toExtend<StreamedToolData>();
  // @ts-expect-error Ready keeps tool identity.
  expectTypeOf<Ready>().toExtend<StreamedToolData>();
  // @ts-expect-error Error keeps tool identity.
  expectTypeOf<ErrorWithoutTool>().toExtend<StreamedToolData>();
});

it("allows partial text and requires ready text", () => {
  type PartialText = { data: { text?: string }; phase: "streaming" };
  type IncompleteText = { data: { text?: string }; phase: "ready" };
  expectTypeOf<PartialText>().toExtend<StreamedTextData>();
  // @ts-expect-error Ready text must be present, even when empty.
  expectTypeOf<IncompleteText>().toExtend<StreamedTextData>();
});
