import type { AIToolCallDisplayProps } from "../../src/components/molecules/ai-tool-call-display/ai-tool-call-display";

export interface ToolCallConsumerProps extends AIToolCallDisplayProps {
  traceId: string;
}
