"use client";

import { Children, type ReactNode, useState } from "react";

import type { HeadingTag } from "../../../lib/types";
import { cn } from "../../../lib/utils";

export type QuizOption = {
  correct?: boolean;
  explanation?: string;
  label: string;
};

type QuizOptionButtonProps = {
  index: number;
  onSelect: (index: number) => void;
  option: QuizOption;
  selectedIndex: null | number;
  submitted: boolean;
};

type QuizResultIconProps = {
  className: string;
  d: string;
};

function QuizResultIcon({
  className,
  d,
}: QuizResultIconProps): React.ReactNode {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        d={d}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
      />
    </svg>
  );
}

type OptionOutcome = "correct" | "incorrect" | "missed" | "none" | "selected";

const CHECK_PATH = "M5 13l4 4L19 7";
const CROSS_PATH = "M6 18L18 6M6 6l12 12";

const OPTION_OUTCOME_CLASS: Record<OptionOutcome, string> = {
  correct: "border-green-500 bg-green-500/10",
  incorrect: "border-red-500 bg-red-500/10",
  missed: "border-green-500/50 bg-green-500/5",
  none: "",
  selected: "border-primary bg-primary/10",
};

const OPTION_OUTCOME_ICON: Partial<Record<OptionOutcome, QuizResultIconProps>> =
  {
    correct: { className: "size-4 text-green-500", d: CHECK_PATH },
    incorrect: { className: "size-4 text-red-500", d: CROSS_PATH },
    missed: { className: "size-4 text-green-500/50", d: CHECK_PATH },
  };

function getOptionOutcome(
  isCorrect: boolean,
  isSelected: boolean,
  submitted: boolean,
): OptionOutcome {
  if (!submitted) return isSelected ? "selected" : "none";
  if (isSelected) return isCorrect ? "correct" : "incorrect";
  return isCorrect ? "missed" : "none";
}

function QuizOptionButton({
  index,
  onSelect,
  option,
  selectedIndex,
  submitted,
}: QuizOptionButtonProps): React.ReactNode {
  const outcome = getOptionOutcome(
    Boolean(option.correct),
    selectedIndex === index,
    submitted,
  );
  const icon = OPTION_OUTCOME_ICON[outcome];
  return (
    <button
      className={cn(
        "w-full text-left p-3 rounded-md border transition-colors ring-offset-background hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        OPTION_OUTCOME_CLASS[outcome],
      )}
      disabled={submitted}
      onClick={() => {
        onSelect(index);
      }}
      type="button"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm">{option.label}</span>
        {icon ? <QuizResultIcon {...icon} /> : null}
      </div>
      {submitted && option.explanation ? (
        <p className="text-xs text-muted-foreground mt-2">
          {option.explanation}
        </p>
      ) : null}
    </button>
  );
}

type QuizHintProps = {
  hint: string;
  onShow: () => void;
  showHint: boolean;
};

function QuizHint({ hint, onShow, showHint }: QuizHintProps): React.ReactNode {
  return (
    <div className="mb-4">
      {showHint ? (
        <p className="text-sm text-muted-foreground italic bg-muted/50 p-2 rounded">
          {hint}
        </p>
      ) : (
        <button
          className="rounded-sm text-sm text-primary ring-offset-background hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          onClick={onShow}
          type="button"
        >
          Show hint
        </button>
      )}
    </div>
  );
}

type QuizResultProps = {
  explanation: ReactNode;
  isCorrect: boolean;
};

function QuizResult({
  explanation,
  isCorrect,
}: QuizResultProps): React.ReactNode {
  return (
    <div
      className={cn(
        "p-3 rounded-md text-sm mb-4",
        isCorrect
          ? "bg-green-500/10 text-green-700 dark:text-green-300"
          : "bg-muted",
      )}
    >
      <p className="font-medium mb-1">
        {isCorrect ? "Correct!" : "Not quite right."}
      </p>
      <div className="[&>p]:mb-0">{explanation}</div>
    </div>
  );
}

type QuizHeaderProps = {
  Heading: HeadingTag;
  question: string;
};

function QuizHeader({ Heading, question }: QuizHeaderProps): React.ReactNode {
  return (
    <div className="flex items-start gap-3 mb-4">
      <svg
        aria-hidden="true"
        className="size-5 text-primary flex-shrink-0 mt-0.5"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
        />
      </svg>
      <Heading className="font-semibold text-foreground">{question}</Heading>
    </div>
  );
}

type QuizActionsProps = {
  canSubmit: boolean;
  onReset: () => void;
  onSubmit: () => void;
  submitted: boolean;
};

function QuizActions({
  canSubmit,
  onReset,
  onSubmit,
  submitted,
}: QuizActionsProps): React.ReactNode {
  return (
    <div className="flex gap-2">
      {submitted ? (
        <button
          className="px-3 py-1.5 text-sm rounded-md border border-border hover:bg-secondary transition-colors ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          onClick={onReset}
          type="button"
        >
          Try Again
        </button>
      ) : (
        <button
          className="px-3 py-1.5 text-sm rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none transition-colors ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          disabled={!canSubmit}
          onClick={onSubmit}
          type="button"
        >
          Check Answer
        </button>
      )}
    </div>
  );
}

export type QuizProps = {
  /** Heading tag for the question. Defaults to `h4`. */
  as?: HeadingTag;
  className?: string;
  explanation?: ReactNode;
  hint?: string;
  onAnswer?: (correct: boolean) => void;
  options: QuizOption[];
  question: string;
};

export function Quiz({
  as: Heading = "h4",
  className,
  explanation,
  hint,
  onAnswer,
  options,
  question,
}: QuizProps): React.ReactNode {
  const [selectedIndex, setSelectedIndex] = useState<null | number>(null);
  const [showHint, setShowHint] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleReset = (): void => {
    setSelectedIndex(null);
    setSubmitted(false);
    setShowHint(false);
  };

  const handleSubmit = (): void => {
    setSubmitted(true);
    const isCorrect = selectedIndex !== null && options[selectedIndex]?.correct;
    onAnswer?.(Boolean(isCorrect));
  };

  const isCorrect = selectedIndex !== null && options[selectedIndex]?.correct;

  return (
    <div className={cn("my-6 rounded-lg border bg-card p-6", className)}>
      <QuizHeader Heading={Heading} question={question} />
      <div className="space-y-2 mb-4">
        {Children.toArray(
          options.map((opt, index) => (
            <QuizOptionButton
              index={index}
              onSelect={(index_) => {
                if (!submitted) setSelectedIndex(index_);
              }}
              option={opt}
              selectedIndex={selectedIndex}
              submitted={submitted}
            />
          )),
        )}
      </div>
      {hint && !submitted ? (
        <QuizHint
          hint={hint}
          onShow={() => {
            setShowHint(true);
          }}
          showHint={showHint}
        />
      ) : null}
      {submitted && explanation ? (
        <QuizResult explanation={explanation} isCorrect={Boolean(isCorrect)} />
      ) : null}
      <QuizActions
        canSubmit={selectedIndex !== null}
        onReset={handleReset}
        onSubmit={handleSubmit}
        submitted={submitted}
      />
    </div>
  );
}
