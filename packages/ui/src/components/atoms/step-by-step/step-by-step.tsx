"use client";

import { Children, isValidElement, useState } from "react";

import type { ReactElement, ReactNode } from "react";

import { named } from "../../../lib/named";
import type { HeadingTag } from "../../../lib/types";
import { cn } from "../../../lib/utils";

export type StepProps = {
  children: ReactNode;
  className?: string;
  number?: number;
  title: string;
};

function Step({
  children,
  className,
  number,
  title,
}: StepProps): React.ReactNode {
  return (
    <div className={cn("flex gap-4", className)}>
      <div className="flex flex-col items-center">
        <div className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
          {number}
        </div>
        <div className="w-px flex-1 bg-border mt-2" />
      </div>
      <div className="flex-1 pb-8 last:pb-0">
        <h4 className="font-semibold text-foreground mb-2">{title}</h4>
        <div className="text-sm text-muted-foreground [&>p]:mb-2 [&>pre]:my-2">
          {children}
        </div>
      </div>
    </div>
  );
}

function StepCompletedIcon(): React.ReactNode {
  return (
    <svg
      aria-hidden="true"
      className="size-4"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        d="M5 13l4 4L19 7"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
      />
    </svg>
  );
}

/**
 * Localizable strings for interactive mode.
 *
 * @public
 */
export type StepByStepLabels = {
  /**
   * Hidden text appended to a completed step's heading, so screen readers
   * hear the state. Defaults to `", completed"`.
   */
  completed?: string;
  /** Progress counter text. Defaults to `"N/M completed"`. */
  progress?: (completed: number, total: number) => string;
  /**
   * Accessible name of a step toggle button. Defaults to `"Step N, Title"`.
   * `aria-pressed` carries the completed state.
   */
  toggleStep?: (title: string, stepNumber: number) => string;
};

const DEFAULT_LABELS = {
  completed: ", completed",
  progress: (completed, total) => `${completed}/${total} completed`,
  toggleStep: (title, stepNumber) => `Step ${stepNumber}, ${title}`,
} as const satisfies Required<StepByStepLabels>;

type InteractiveStepProps = {
  children: ReactNode;
  completedLabel: string;
  isCompleted: boolean;
  isLast: boolean;
  label: string;
  onToggle: () => void;
  stepNumber: number;
  title: string;
};

function InteractiveStep({
  children,
  completedLabel,
  isCompleted,
  isLast,
  label,
  onToggle,
  stepNumber,
  title,
}: InteractiveStepProps): React.ReactNode {
  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center">
        <button
          aria-pressed={isCompleted}
          className={cn(
            "flex size-8 items-center justify-center rounded-full text-sm font-bold transition-colors",
            isCompleted
              ? "bg-green-700 text-white"
              : "bg-primary text-primary-foreground",
          )}
          onClick={onToggle}
          type="button"
        >
          {isCompleted ? (
            <StepCompletedIcon />
          ) : (
            <span aria-hidden="true">{stepNumber}</span>
          )}
          <span className="sr-only">{label}</span>
        </button>
        {!isLast && (
          <div
            className={cn(
              "w-px flex-1 mt-2",
              isCompleted ? "bg-green-500" : "bg-border",
            )}
          />
        )}
      </div>
      <div className="flex-1 pb-8">
        <h4
          className={cn(
            "font-semibold mb-2",
            isCompleted
              ? "text-muted-foreground line-through"
              : "text-foreground",
          )}
        >
          {title}
          {isCompleted ? (
            <span className="sr-only">{completedLabel}</span>
          ) : null}
        </h4>
        <div className="text-sm text-muted-foreground [&>p]:mb-2 [&>pre]:my-2">
          {children}
        </div>
      </div>
    </div>
  );
}

function StepByStepTitleIcon(): React.ReactNode {
  return (
    <svg
      aria-hidden="true"
      className="size-5 text-primary"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        d="m9 18 6-6-6-6"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
      />
    </svg>
  );
}

/** The `Step` elements among `children`; empty, boolean and text nodes drop out. */
function collectSteps(children: ReactNode): ReactElement<StepProps>[] {
  return Children.toArray(children).filter(isValidElement<StepProps>);
}

function StaticStepList({
  steps,
}: {
  steps: ReactElement<StepProps>[];
}): React.ReactNode {
  return (
    <div className="space-y-0">
      {steps.map((step, index) => (
        <Step key={step.key} number={index + 1} title={step.props.title}>
          {step.props.children}
        </Step>
      ))}
    </div>
  );
}

export type StepByStepProps = {
  /** Heading tag for the main title. Defaults to `h3`. */
  as?: HeadingTag;
  children: ReactNode;
  className?: string;
  interactive?: boolean;
  /** Localizable strings for interactive mode. */
  labels?: StepByStepLabels;
  title?: string;
};

// `named` with `{ Step }` (not `StepByStep.Step = Step`) keeps the emitted d.ts
// free of a namespace member that shadows `Step` (TS2502 under skipLibCheck: false).
const StepByStep = /* @__PURE__ */ named(
  "StepByStep",
  function StepByStep({
    as: Heading = "h3",
    children,
    className,
    interactive = false,
    labels,
    title,
  }: StepByStepProps): React.ReactNode {
    const [completedSteps, setCompletedSteps] = useState<Set<number>>(
      new Set(),
    );
    const steps = collectSteps(children);
    const completedLabel = labels?.completed ?? DEFAULT_LABELS.completed;
    const progress = labels?.progress ?? DEFAULT_LABELS.progress;
    const toggleStepLabel = labels?.toggleStep ?? DEFAULT_LABELS.toggleStep;

    const toggleStep = (index: number): void => {
      const newCompleted = new Set(completedSteps);
      if (newCompleted.has(index)) newCompleted.delete(index);
      else newCompleted.add(index);
      setCompletedSteps(newCompleted);
    };

    if (!interactive) {
      return (
        <div className={cn("my-6", className)}>
          {title ? (
            <div className="flex items-center gap-2 mb-4">
              <StepByStepTitleIcon />
              <Heading className="font-semibold text-lg">{title}</Heading>
            </div>
          ) : null}
          <StaticStepList steps={steps} />
        </div>
      );
    }

    return (
      <div className={cn("my-6", className)}>
        {title ? (
          <div className="flex items-center gap-2 mb-4">
            <StepByStepTitleIcon />
            <Heading className="font-semibold text-lg">{title}</Heading>
            <span
              className="text-xs text-muted-foreground ml-auto"
              role="status"
            >
              {progress(completedSteps.size, steps.length)}
            </span>
          </div>
        ) : null}
        <div className="space-y-0">
          {steps.map((step, index) => (
            <InteractiveStep
              completedLabel={completedLabel}
              isCompleted={completedSteps.has(index)}
              isLast={index === steps.length - 1}
              key={step.key}
              label={toggleStepLabel(step.props.title, index + 1)}
              onToggle={() => {
                toggleStep(index);
              }}
              stepNumber={index + 1}
              title={step.props.title}
            >
              {step.props.children}
            </InteractiveStep>
          ))}
        </div>
      </div>
    );
  },
  () => ({ Step }),
);

export { Step, StepByStep };
