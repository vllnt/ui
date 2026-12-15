import { expectTypeOf, it } from "vitest";

import type { AgentUiProblem } from "./agent-types";
import {
  type StreamedProps,
  type StreamedTextData,
  type StreamedToolData,
  type TextDisplayData,
  textPartialKeys,
  type ToolDisplayData,
  toolPartialKeys,
} from "./streamed-props";

type Data = { id: string; text: string; title: string };
type Props = StreamedProps<Data, "text" | "title">;
type Ready = Extract<Props, { phase: "ready" }>;
type Progressive = Extract<Props, { phase: "loading" | "streaming" }>;
type Failed = Extract<Props, { phase: "error" }>;

it("offers the four phases", () => {
  expectTypeOf<Props["phase"]>().toEqualTypeOf<
    "error" | "loading" | "ready" | "streaming"
  >();
});

it("requires every key once the data is ready", () => {
  expectTypeOf<Ready["data"]>().toEqualTypeOf<Data>();
  expectTypeOf<{ id: string }>().not.toExtend<Ready["data"]>();
});

it("makes only the partial keys optional while the data streams", () => {
  expectTypeOf<Progressive["data"]["id"]>().toEqualTypeOf<string>();
  expectTypeOf<Progressive["data"]["text"]>().toEqualTypeOf<
    string | undefined
  >();
  expectTypeOf<Progressive["data"]["title"]>().toEqualTypeOf<
    string | undefined
  >();
  expectTypeOf<{ id: string }>().toExtend<Progressive["data"]>();
  expectTypeOf<{ text: string }>().not.toExtend<Progressive["data"]>();
});

it("carries the problem only in the error phase", () => {
  expectTypeOf<Failed["error"]>().toEqualTypeOf<AgentUiProblem>();
  expectTypeOf<Failed["data"]>().toEqualTypeOf<Progressive["data"]>();
  expectTypeOf<Ready>().not.toHaveProperty("error");
  expectTypeOf<Progressive>().not.toHaveProperty("error");
});

it("narrows by the phase discriminant", () => {
  const read = (props: Props) => {
    if (props.phase === "ready") {
      expectTypeOf(props.data.text).toEqualTypeOf<string>();
    } else {
      expectTypeOf(props.data.text).toEqualTypeOf<string | undefined>();
    }
    if (props.phase === "error") {
      expectTypeOf(props.error).toEqualTypeOf<AgentUiProblem>();
    }
  };
  expectTypeOf(read).parameter(0).toEqualTypeOf<Props>();
});

it("ties the display projections to their partial-key lists", () => {
  expectTypeOf(toolPartialKeys).toEqualTypeOf<readonly ["output"]>();
  expectTypeOf(textPartialKeys).toEqualTypeOf<readonly ["text"]>();
  expectTypeOf<StreamedToolData>().toEqualTypeOf<
    StreamedProps<ToolDisplayData, "output">
  >();
  expectTypeOf<StreamedTextData>().toEqualTypeOf<
    StreamedProps<TextDisplayData, "text">
  >();
});
