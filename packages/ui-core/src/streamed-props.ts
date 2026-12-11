import type { AgentUiProblem } from "./agent-types";

/** A display can receive the selected data keys progressively. */
export type StreamedProps<TData, TPartialKeys extends keyof TData> =
  | {
      data: Omit<TData, TPartialKeys> & Partial<Pick<TData, TPartialKeys>>;
      error: AgentUiProblem;
      phase: "error";
    }
  | {
      data: Omit<TData, TPartialKeys> & Partial<Pick<TData, TPartialKeys>>;
      phase: "loading" | "streaming";
    }
  | { data: TData; phase: "ready" };

export type ToolDisplayData = {
  input?: string;
  output: string;
  toolName: string;
};
export type TextDisplayData = { text: string };

export const toolPartialKeys = [
  "output",
] as const satisfies readonly (keyof ToolDisplayData)[];
export const textPartialKeys = [
  "text",
] as const satisfies readonly (keyof TextDisplayData)[];

export type StreamedToolData = StreamedProps<
  ToolDisplayData,
  (typeof toolPartialKeys)[number]
>;
export type StreamedTextData = StreamedProps<
  TextDisplayData,
  (typeof textPartialKeys)[number]
>;
