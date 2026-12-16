"use client";

import { useState } from "react";

import { AlertCircle, CheckCircle2, Clock3, Wrench } from "lucide-react";

import { FOCUS_RING } from "../../../lib/focus-ring";
import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";
import { cva } from "../../../lib/variants";
import { Alert } from "../../atoms/alert/alert";
import { Badge } from "../../atoms/badge/badge";
import { Skeleton } from "../../atoms/skeleton/skeleton";

const statusVariants = /* @__PURE__ */ cva(
  "rounded-full px-2 py-0 text-[length:var(--font-size-label)] leading-[var(--line-height-label)] uppercase tracking-wide",
  {
    defaultVariants: {
      status: "queued",
    },
    variants: {
      status: {
        complete: "border-success/30 bg-success/10 text-foreground",
        denied: "bg-muted text-foreground",
        error: "border-destructive/30 bg-destructive/10 text-foreground",
        queued: "bg-muted text-muted-foreground",
        running: "border-info/30 bg-info/10 text-foreground",
      },
    },
  },
);

export type AIToolCallStatus = "complete" | "error" | "queued" | "running";

export type AIToolCallDisplayProps = React.ComponentPropsWithoutRef<"div"> & {
  /** Short description of the tool output. */
  description?: string;
  /** Optional execution duration label. */
  duration?: string;
  /** Serialized tool arguments or input payload. */
  input?: string;
  /** Serialized tool result or output payload. */
  output?: string;
  /** Current tool execution state. */
  status?: AIToolCallStatus;
  /** Name of the tool. */
  toolName: string;
};

export type StreamedAIToolCallDisplayProps = Omit<
  AIToolCallDisplayProps,
  "status"
> & {
  /** Set false when the host announces tool milestones itself. */
  announce?: boolean;
  /** Readable failure message for the streamed error phase. */
  errorMessage?: string;
  /** Host-rendered result for a ready frame or a completed call. */
  result?: React.ReactNode;
  /** Denial takes precedence over the phase. Supply other statuses without a phase. */
  status?: "denied" | AIToolCallStatus;
} & (
    | { output: string; phase: "ready" }
    | { phase?: "error" | "loading" | "streaming" }
  );

type DisplayStatus = NonNullable<StreamedAIToolCallDisplayProps["status"]>;
const failureIcon = <AlertCircle className="size-4" />;
const statusIconMap: Record<DisplayStatus, React.ReactNode> = {
  complete: <CheckCircle2 className="size-4" />,
  denied: failureIcon,
  error: failureIcon,
  queued: <Clock3 className="size-4" />,
  running: (
    <Wrench className="size-4 animate-pulse motion-reduce:animate-none" />
  ),
};

const cardClassName =
  "min-w-0 max-w-full rounded-2xl border border-border bg-card p-4 shadow-sm";
const summaryClassName = `cursor-pointer text-xs font-medium uppercase tracking-wide text-muted-foreground ${FOCUS_RING}`;
const payloadClassName = `mt-3 overflow-x-auto whitespace-pre-wrap text-xs leading-5 text-foreground ${FOCUS_RING}`;

const outputMessages = {
  denied: "Tool output was denied.",
  error: "The tool failed.",
  loading: "Waiting for tool output.",
  ready: "Tool output is ready.",
  streaming: "Tool output is streaming.",
};

const phaseStatus = {
  error: "error",
  loading: "queued",
  ready: "complete",
  streaming: "running",
} satisfies Record<
  NonNullable<StreamedAIToolCallDisplayProps["phase"]>,
  AIToolCallStatus
>;

function renderStreamedOutput({
  message,
  output,
  phase,
  result,
}: {
  message: string;
  output?: string;
  phase: keyof typeof outputMessages;
  result?: React.ReactNode;
}) {
  if (phase === "error") {
    return (
      <Alert role={undefined} variant="destructive">
        {message}
      </Alert>
    );
  }
  if (phase === "denied") return message;
  const text = output ? (
    <pre className="whitespace-pre-wrap">{output}</pre>
  ) : undefined;
  if (phase === "ready") return result ?? text ?? "No output returned.";
  return text ?? <Skeleton aria-hidden="true" className="h-5 w-full" />;
}

function PayloadScroll({
  busy,
  children,
  label,
}: {
  busy?: boolean;
  children: React.ReactNode;
  label: string;
}) {
  return (
    <section
      aria-busy={busy}
      aria-label={label}
      className={cn(
        "mt-3 min-h-5 max-h-48 overflow-auto text-xs leading-5 text-foreground [overflow-wrap:anywhere]",
        FOCUS_RING,
      )}
      tabIndex={0}
    >
      {children}
    </section>
  );
}

function ToolInput({
  input,
  open,
  streamed,
}: {
  input: string;
  open: boolean;
  streamed: boolean;
}) {
  return (
    <details
      className="mt-4 rounded-xl border border-border bg-muted/20 p-3"
      open={open}
    >
      <summary className={summaryClassName}>Tool input</summary>
      {streamed ? (
        <PayloadScroll label="Tool arguments">
          <pre className="whitespace-pre-wrap">{input}</pre>
        </PayloadScroll>
      ) : (
        <pre className={payloadClassName}>{input}</pre>
      )}
    </details>
  );
}

function ToolOutput({
  announce,
  errorMessage,
  output,
  phase,
  result,
  status,
  toolName,
}: {
  announce: boolean;
  errorMessage?: string;
  output?: string;
  phase?: keyof typeof outputMessages;
  result: React.ReactNode;
  status: DisplayStatus;
  toolName: string;
}) {
  const [userOpen, setUserOpen] = useState<boolean>();
  const open = userOpen ?? (phase !== undefined || status !== "complete");
  const message =
    phase === "error"
      ? errorMessage?.trim() || outputMessages.error
      : phase && outputMessages[phase];
  const finalResult = status === "complete" ? result : undefined;
  if (!phase && !output && finalResult == null) return null;

  return (
    <>
      <details
        className="mt-3 rounded-xl border border-border bg-muted/20 p-3"
        open={open}
      >
        <summary
          className={summaryClassName}
          onClick={(event) => {
            // A host update can arrive before the browser dispatches toggle.
            event.preventDefault();
            setUserOpen(!open);
          }}
        >
          Tool output
        </summary>
        {phase || finalResult != null ? (
          <PayloadScroll
            busy={phase === "loading" || phase === "streaming"}
            label="Tool result"
          >
            {phase && message
              ? renderStreamedOutput({ message, output, phase, result })
              : finalResult}
          </PayloadScroll>
        ) : (
          <pre className={payloadClassName}>{output}</pre>
        )}
      </details>
      {announce && message ? (
        <span className="sr-only" role="status">
          {toolName}: {message}
        </span>
      ) : null}
    </>
  );
}

const AIToolCallDisplay = /* @__PURE__ */ named(
  "AIToolCallDisplay",
  ({
    announce = true,
    className,
    description,
    duration,
    errorMessage,
    input,
    output,
    phase,
    ref,
    result,
    status: statusProperty,
    toolName,
    ...props
  }: StreamedAIToolCallDisplayProps & { ref?: React.Ref<HTMLDivElement> }) => {
    const status =
      phase && statusProperty !== "denied"
        ? phaseStatus[phase]
        : (statusProperty ?? "queued");
    const outputPhase = status === "denied" ? status : phase;

    return (
      <div className={cn(cardClassName, className)} ref={ref} {...props}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              {statusIconMap[status]}
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {toolName}
              </span>
            </div>
            {description ? (
              <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                {description}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {duration ? (
              <span className="text-xs text-muted-foreground">{duration}</span>
            ) : null}
            <Badge className={statusVariants({ status })} variant="secondary">
              {status}
            </Badge>
          </div>
        </div>

        {input ? (
          <ToolInput
            input={input}
            open={outputPhase !== undefined || status !== "complete"}
            streamed={outputPhase !== undefined}
          />
        ) : null}

        <ToolOutput
          announce={announce}
          errorMessage={errorMessage}
          output={output}
          phase={outputPhase}
          result={result}
          status={status}
          toolName={toolName}
        />
      </div>
    );
  },
);

export { AIToolCallDisplay };
