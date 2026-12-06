"use client";

import {
  Children,
  type ComponentPropsWithoutRef,
  createContext,
  isValidElement,
  type ReactNode,
  use,
  useId,
  useMemo,
} from "react";

import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/react/collapsible";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Circle,
  Loader2,
  MinusCircle,
} from "lucide-react";

import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";

/**
 * Status state for a single {@link AgentStep}.
 *
 * @public
 */
export type AgentStepStatus =
  | "completed"
  | "error"
  | "pending"
  | "running"
  | "skipped";

/**
 * Status state for the parent {@link AgentActivity}.
 *
 * @public
 */
export type AgentActivityStatus = "completed" | "error" | "idle" | "running";

const STATUS_CLASSES: Record<
  AgentStepStatus,
  { iconClass: string; ringClass: string; rowClass: string }
> = {
  completed: {
    iconClass: "text-emerald-600 dark:text-emerald-400",
    ringClass: "ring-emerald-500/30",
    rowClass: "border-border bg-background",
  },
  error: {
    iconClass: "text-destructive",
    ringClass: "ring-destructive/40",
    rowClass: "border-destructive/40 bg-destructive/5",
  },
  pending: {
    iconClass: "text-muted-foreground",
    ringClass: "ring-border",
    rowClass: "border-border bg-muted/20 text-muted-foreground",
  },
  running: {
    iconClass: "text-primary",
    ringClass: "ring-primary/30",
    rowClass: "border-primary/30 bg-primary/5",
  },
  skipped: {
    iconClass: "text-muted-foreground/60",
    ringClass: "ring-border",
    rowClass: "border-border bg-background text-muted-foreground",
  },
};

const DEFAULT_STATUS_ICON: Record<AgentStepStatus, ReactNode> = {
  completed: <CheckCircle2 aria-hidden="true" className="size-4" />,
  error: <AlertTriangle aria-hidden="true" className="size-4" />,
  pending: <Circle aria-hidden="true" className="size-4" />,
  running: (
    <Loader2
      aria-hidden="true"
      className="size-4 animate-spin motion-reduce:[animation-duration:1.5s]"
      data-motion="essential"
    />
  ),
  skipped: <MinusCircle aria-hidden="true" className="size-4" />,
};

type StepContextValue = {
  status: AgentStepStatus;
  titleId?: string;
};

const StepContext = /* @__PURE__ */ createContext<StepContextValue>({
  status: "pending",
});

/**
 * Localizable strings.
 *
 * @public
 */
export type AgentActivityLabels = {
  /** Caption above the steps list. Defaults to `"Activity"`. */
  activity?: string;
  /**
   * No longer read: the toggle keeps the `expand` name and `aria-expanded`
   * carries the open state.
   *
   * @deprecated Delete it. Leaves no earlier than the next major.
   */
  collapse?: string;
  /** Aria-label for the elapsed-time region. Defaults to `"Elapsed"`. */
  elapsed?: string;
  /**
   * Start of each details toggle's accessible name; the step's
   * {@link AgentStepTitle} follows it. Defaults to `"Show details"`.
   */
  expand?: string;
};

type ResolvedLabels = Required<Omit<AgentActivityLabels, "collapse">>;

const DEFAULT_LABELS = {
  activity: "Activity",
  elapsed: "Elapsed",
  expand: "Show details",
} as const satisfies ResolvedLabels;

const AgentActivityLabelsContext =
  /* @__PURE__ */ createContext<ResolvedLabels>(DEFAULT_LABELS);

/**
 * Props for {@link AgentActivity}.
 *
 * @public
 */
export type AgentActivityProps = {
  /** Optional total elapsed time string shown in the header. */
  elapsed?: ReactNode;
  /** Localizable strings. */
  labels?: AgentActivityLabels;
  /** Top-level agent status. Defaults to `"idle"`. */
  status?: AgentActivityStatus;
} & ComponentPropsWithoutRef<"section">;

const ACTIVITY_LIVE_REGION_ROLE: Record<AgentActivityStatus, "log" | "status"> =
  {
    completed: "status",
    error: "status",
    idle: "status",
    running: "log",
  };

/**
 * Visual display of an AI agent's execution chain — steps taken, tools
 * called, decisions made, and current progress. Composes {@link AgentStep}
 * children. Use `aria-live="polite"` on the log so assistive tech reads
 * new steps as the agent progresses without stealing focus.
 *
 * @example
 * ```tsx
 * <AgentActivity status="running" elapsed="3.2s">
 *   <AgentStep status="completed" icon={<Search />}>
 *     <AgentStepTitle>Searching codebase</AgentStepTitle>
 *     <AgentStepDetail>Found 12 files matching "auth".</AgentStepDetail>
 *     <AgentStepDuration>1.2s</AgentStepDuration>
 *   </AgentStep>
 *   <AgentStep status="running" icon={<Code />}>
 *     <AgentStepTitle>Writing fix</AgentStepTitle>
 *     <AgentStepProgress value={60} />
 *   </AgentStep>
 * </AgentActivity>
 * ```
 *
 * @public
 */
export const AgentActivity = /* @__PURE__ */ named(
  "AgentActivity",
  ({
    ref,
    ...props
  }: AgentActivityProps & { ref?: React.Ref<HTMLElement> }) => {
    const {
      children,
      className,
      elapsed,
      labels,
      status = "idle",
      ...rest
    } = props;
    const activityLabel = labels?.activity ?? DEFAULT_LABELS.activity;
    const elapsedLabel = labels?.elapsed ?? DEFAULT_LABELS.elapsed;
    const expandLabel = labels?.expand ?? DEFAULT_LABELS.expand;
    const resolvedLabels = useMemo(
      () => ({
        activity: activityLabel,
        elapsed: elapsedLabel,
        expand: expandLabel,
      }),
      [activityLabel, elapsedLabel, expandLabel],
    );
    return (
      <AgentActivityLabelsContext.Provider value={resolvedLabels}>
        <section
          aria-live={status === "running" ? "polite" : "off"}
          className={cn(
            "flex flex-col gap-3 rounded-2xl border bg-background p-4",
            className,
          )}
          data-status={status}
          ref={ref}
          role={ACTIVITY_LIVE_REGION_ROLE[status]}
          {...rest}
        >
          <header className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold tracking-tight text-foreground">
              {resolvedLabels.activity}
            </h3>
            {elapsed ? (
              <span
                aria-label={resolvedLabels.elapsed}
                className="text-xs font-mono text-muted-foreground"
              >
                {elapsed}
              </span>
            ) : null}
          </header>
          <ol className="flex flex-col gap-2">{children}</ol>
        </section>
      </AgentActivityLabelsContext.Provider>
    );
  },
);

/**
 * Props for {@link AgentStep}.
 *
 * @public
 */
export type AgentStepProps = {
  /** When false, the step renders the toggle but starts collapsed. */
  defaultOpen?: boolean;
  /** Optional icon shown to the left of the title. */
  icon?: ReactNode;
  /** Called with the next state when a press toggles the details. */
  onOpenChange?: (open: boolean) => void;
  /** Controls whether the details are open. Pair it with `onOpenChange`. */
  open?: boolean;
  /** Step status. */
  status: AgentStepStatus;
} & ComponentPropsWithoutRef<"li">;

type ContentSplit = {
  body: ReactNode[];
  header: ReactNode[];
  /** Id of the first {@link AgentStepTitle}, which names the toggle. */
  titleId?: string;
};

function getDisplayName(value: unknown): string | undefined {
  if (
    value !== null &&
    (typeof value === "object" || typeof value === "function") &&
    "displayName" in value &&
    typeof value.displayName === "string"
  ) {
    return value.displayName;
  }
  return undefined;
}

function splitChildren(children: ReactNode, baseId: string): ContentSplit {
  // Flattens nested arrays, so `items.map(...)` children land in a slot.
  return Children.toArray(children).reduce<ContentSplit>(
    (split, child) => {
      const element = isValidElement<{ id?: unknown }>(child) ? child : null;
      const name = getDisplayName(element?.type);
      if (name === "AgentStepDetail") {
        split.body.push(child);
        return split;
      }
      if (name === "AgentStepTitle") {
        const id = element?.props.id;
        split.titleId ??= typeof id === "string" ? id : `${baseId}-title`;
      }
      split.header.push(child);
      return split;
    },
    { body: [], header: [] },
  );
}

/**
 * One row inside an {@link AgentActivity}. The component partitions
 * children into an always-visible header (title, duration, progress) and a
 * collapsible body (any number of {@link AgentStepDetail} blocks).
 *
 * @public
 */
type StepRowProps = {
  hasDetails: boolean;
  header: ReactNode;
  icon: ReactNode;
  iconClass: string;
  label: string;
  open: boolean;
  titleId?: string;
  toggleId: string;
};

function StepRow({
  hasDetails,
  header,
  icon,
  iconClass,
  label,
  open,
  titleId,
  toggleId,
}: StepRowProps): ReactNode {
  return (
    <div className="flex items-start gap-3 px-3 py-2">
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center",
          iconClass,
        )}
      >
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">{header}</div>
      {hasDetails ? (
        <CollapsibleTrigger
          aria-label={label}
          aria-labelledby={titleId ? `${toggleId} ${titleId}` : undefined}
          className="ml-auto inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          id={toggleId}
        >
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-4 transition-transform",
              open ? "rotate-180" : "rotate-0",
            )}
          />
        </CollapsibleTrigger>
      ) : null}
    </div>
  );
}

export const AgentStep = /* @__PURE__ */ named(
  "AgentStep",
  ({ ref, ...props }: AgentStepProps & { ref?: React.Ref<HTMLLIElement> }) => {
    const {
      children,
      className,
      defaultOpen = true,
      icon,
      onOpenChange,
      open: openProperty,
      status,
      ...rest
    } = props;
    const baseId = useId();
    const { body, header, titleId } = useMemo(
      () => splitChildren(children, baseId),
      [children, baseId],
    );
    const palette = STATUS_CLASSES[status];
    const hasDetails = body.length > 0;
    const labels = use(AgentActivityLabelsContext);

    const contextValue = useMemo<StepContextValue>(
      () => ({ status, titleId }),
      [status, titleId],
    );
    const resolvedIcon = icon ?? DEFAULT_STATUS_ICON[status];

    return (
      <li
        className={cn(
          "rounded-xl border ring-1",
          palette.rowClass,
          palette.ringClass,
          className,
        )}
        data-status={status}
        ref={ref}
        {...rest}
      >
        <StepContext.Provider value={contextValue}>
          <Collapsible
            className="contents"
            defaultOpen={defaultOpen}
            onOpenChange={onOpenChange}
            open={openProperty}
          >
            {({ open }) => (
              <>
                <StepRow
                  hasDetails={hasDetails}
                  header={header}
                  icon={resolvedIcon}
                  iconClass={palette.iconClass}
                  label={labels.expand}
                  open={open}
                  titleId={titleId}
                  toggleId={`${baseId}-toggle`}
                />
                {hasDetails ? (
                  <CollapsiblePanel
                    className="border-t border-border/60 px-3 py-2 text-xs"
                    keepMounted
                  >
                    <div className="flex flex-col gap-2 pl-8">{body}</div>
                  </CollapsiblePanel>
                ) : null}
              </>
            )}
          </Collapsible>
        </StepContext.Provider>
      </li>
    );
  },
);

/**
 * Props for {@link AgentStepTitle}.
 *
 * @public
 */
export type AgentStepTitleProps = ComponentPropsWithoutRef<"p">;

/**
 * Title slot for an {@link AgentStep}.
 *
 * @public
 */
export const AgentStepTitle = /* @__PURE__ */ named(
  "AgentStepTitle",
  ({
    className,
    id,
    ref,
    ...rest
  }: AgentStepTitleProps & { ref?: React.Ref<HTMLParagraphElement> }) => {
    const { titleId } = use(StepContext);
    return (
      <p
        className={cn(
          "text-sm font-medium leading-tight text-foreground",
          className,
        )}
        id={id ?? titleId}
        ref={ref}
        {...rest}
      />
    );
  },
);

/**
 * Props for {@link AgentStepDuration}.
 *
 * @public
 */
export type AgentStepDurationProps = ComponentPropsWithoutRef<"span">;

/**
 * Duration badge for an {@link AgentStep}.
 *
 * @public
 */
export const AgentStepDuration = /* @__PURE__ */ named(
  "AgentStepDuration",
  ({
    className,
    ref,
    ...rest
  }: AgentStepDurationProps & { ref?: React.Ref<HTMLSpanElement> }) => (
    <span
      className={cn("font-mono text-xs text-muted-foreground", className)}
      ref={ref}
      {...rest}
    />
  ),
);

/**
 * Props for {@link AgentStepProgress}.
 *
 * @public
 */
export type AgentStepProgressProps = {
  /** Optional aria-label override. Defaults to `"Step progress"`. */
  label?: string;
  /** Progress value, 0–100. */
  value: number;
} & Omit<ComponentPropsWithoutRef<"div">, "role">;

/**
 * Progress bar for a running {@link AgentStep}.
 *
 * @public
 */
export const AgentStepProgress = /* @__PURE__ */ named(
  "AgentStepProgress",
  ({
    className,
    label = "Step progress",
    ref,
    value,
    ...rest
  }: AgentStepProgressProps & { ref?: React.Ref<HTMLDivElement> }) => {
    const clamped = Math.max(0, Math.min(100, value));
    return (
      <div
        aria-label={label}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={clamped}
        className={cn("h-1.5 w-full rounded-full bg-secondary", className)}
        ref={ref}
        role="progressbar"
        {...rest}
      >
        <span
          className="block h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${clamped.toString()}%` }}
        />
      </div>
    );
  },
);

/**
 * Props for {@link AgentStepDetail}.
 *
 * @public
 */
export type AgentStepDetailProps = ComponentPropsWithoutRef<"div">;

/**
 * Collapsible detail block inside an {@link AgentStep} (tool output, log
 * snippet, anything secondary).
 *
 * @public
 */
export const AgentStepDetail = /* @__PURE__ */ named(
  "AgentStepDetail",
  ({
    className,
    ref,
    ...rest
  }: AgentStepDetailProps & { ref?: React.Ref<HTMLDivElement> }) => (
    <div
      className={cn("text-xs text-muted-foreground", className)}
      ref={ref}
      {...rest}
    />
  ),
);

/**
 * Hook for reading the current step's status from inside a custom child.
 *
 * @public
 */
export function useAgentStepStatus(): AgentStepStatus {
  return use(StepContext).status;
}
