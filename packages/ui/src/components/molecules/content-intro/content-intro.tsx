"use client";

import { memo, useEffect, useRef } from "react";

import type { ReactNode } from "react";

import { FOCUS_RING } from "../../../lib/focus-ring";
import type { Material } from "../../../lib/material";
import { named } from "../../../lib/named";
import type { HeadingTag } from "../../../lib/types";
import { cn } from "../../../lib/utils";
import { Button } from "../../atoms/button/button";

export type ContentIntroSection = {
  id: string;
  title: string;
};

export type ContentIntroLabels = {
  continueLabel?: string;
  startLabel?: string;
  tableOfContentsLabel?: string;
};

export type ContentIntroProps = {
  /** Extra content sections (share, profile, etc.) */
  additionalContent?: ReactNode;
  /** Completed section IDs */
  completedSections: Set<string>;
  /** Estimated time to complete */
  estimatedTime: string;
  /** Is loading progress */
  isLoading?: boolean;
  /** Labels for i18n */
  labels?: ContentIntroLabels;
  /** Surface material of the sticky bar. Defaults to `"glass"`; `"solid"` opts out. */
  material?: Material;
  /** Callback when navigating to section */
  onGoToSection: (index: number) => void;
  /** Callback when starting */
  onStart: () => void;
  /** Render function for intro content */
  renderIntroContent: () => ReactNode;
  /** Sections for TOC */
  sections: ContentIntroSection[];
  /** Intro section title */
  title: string;
  /** Heading tag for the main title. Defaults to `h2`. */
  titleAs?: HeadingTag;
  /** Heading tag for the table-of-contents label. Defaults to `h3`. */
  tocLabelAs?: HeadingTag;
};

const DEFAULT_LABELS: Required<ContentIntroLabels> = {
  continueLabel: "Continue Tutorial",
  startLabel: "Start Tutorial",
  tableOfContentsLabel: "Table of Contents",
};

const EMPTY_CONTENT_INTRO_LABELS: ContentIntroLabels = {};

function resolveLabels(
  labels: ContentIntroLabels,
): Required<ContentIntroLabels> {
  return {
    continueLabel: labels.continueLabel ?? DEFAULT_LABELS.continueLabel,
    startLabel: labels.startLabel ?? DEFAULT_LABELS.startLabel,
    tableOfContentsLabel:
      labels.tableOfContentsLabel ?? DEFAULT_LABELS.tableOfContentsLabel,
  };
}

type ContentIntroBodyProps = {
  source: () => ReactNode;
};

function ContentIntroBody({ source }: ContentIntroBodyProps): ReactNode {
  return source();
}

const sectionButtonClassName = `w-full flex items-center gap-3 p-2 -m-2 rounded-lg hover:bg-secondary/50 transition-colors text-left ${FOCUS_RING}`;

type ContentIntroTocProps = {
  completedSections: Set<string>;
  isLoading: boolean;
  label: string;
  onGoToSection: (index: number) => void;
  sections: ContentIntroSection[];
  TocHeading: HeadingTag;
};

function ContentIntroToc({
  completedSections,
  isLoading,
  label,
  onGoToSection,
  sections,
  TocHeading,
}: ContentIntroTocProps): ReactNode {
  return (
    <section className="mt-8 py-6 border-t border-border">
      <TocHeading className="text-lg font-semibold mb-4">{label}</TocHeading>
      <ol className="space-y-2">
        {sections.map((section, index) => {
          const isCompleted = !isLoading && completedSections.has(section.id);
          return (
            <li key={section.id}>
              <button
                className={sectionButtonClassName}
                onClick={() => {
                  onGoToSection(index);
                }}
                type="button"
              >
                <span
                  className={cn(
                    "flex-shrink-0 size-6 rounded-full flex items-center justify-center text-xs font-medium tabular-nums transition-colors",
                    isLoading &&
                      "animate-pulse bg-secondary motion-reduce:animate-none",
                    !isLoading &&
                      isCompleted &&
                      "bg-foreground text-background",
                    !isLoading && !isCompleted && "bg-muted",
                  )}
                >
                  {isCompleted ? (
                    <svg
                      aria-hidden="true"
                      className="size-3"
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
                  ) : (
                    index + 1
                  )}
                </span>
                <span
                  className={cn(
                    "text-sm",
                    isCompleted && "line-through text-muted-foreground",
                  )}
                >
                  {section.title}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

type ContentIntroStickyBarProps = {
  completedCount: number;
  estimatedTime: string;
  hasProgress: boolean;
  labels: Required<ContentIntroLabels>;
  material: Material;
  onStart: () => void;
  sectionCount: number;
};

function ContentIntroStickyBar({
  completedCount,
  estimatedTime,
  hasProgress,
  labels: mergedLabels,
  material,
  onStart,
  sectionCount,
}: ContentIntroStickyBarProps): ReactNode {
  return (
    <div
      className="vllnt-glass vllnt-glass-dense fixed bottom-0 left-0 right-0 z-50 border-t safe-bottom"
      data-material={material}
    >
      <div className="mx-auto max-w-3xl p-4">
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground hidden sm:block">
            {hasProgress
              ? `${completedCount}/${sectionCount} completed`
              : `${sectionCount} sections · ${estimatedTime}`}
          </p>
          <Button
            className="flex-1 sm:flex-none px-8 py-6 text-lg font-medium gap-2"
            onClick={onStart}
            size="lg"
          >
            <svg
              aria-hidden="true"
              className="size-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                d="M5 3l14 9-14 9V3z"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
              />
            </svg>
            <span>
              {hasProgress
                ? mergedLabels.continueLabel
                : mergedLabels.startLabel}
            </span>
            <kbd className="hidden md:inline-flex ml-1 px-1.5 py-0.5 text-xs font-mono bg-primary-foreground/20 rounded">
              ↵
            </kbd>
          </Button>
        </div>
      </div>
    </div>
  );
}

function useEnterToStart(onStart: () => void): void {
  const onStartRef = useRef(onStart);

  useEffect(() => {
    onStartRef.current = onStart;
  }, [onStart]);

  useEffect(() => {
    const onDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter") {
        event.preventDefault();
        onStartRef.current();
      }
    };

    document.addEventListener("keydown", onDocumentKeyDown);
    return () => {
      document.removeEventListener("keydown", onDocumentKeyDown);
    };
  }, []);
}

function ContentIntroImpl({
  additionalContent,
  completedSections,
  estimatedTime,
  isLoading = false,
  labels = EMPTY_CONTENT_INTRO_LABELS,
  material = "glass",
  onGoToSection,
  onStart,
  renderIntroContent,
  sections,
  title,
  titleAs: TitleHeading = "h2",
  tocLabelAs: TocHeading = "h3",
}: ContentIntroProps): React.ReactNode {
  const mergedLabels = resolveLabels(labels);
  const hasProgress = completedSections.size > 0;
  useEnterToStart(onStart);

  return (
    <>
      <div className="animate-in fade-in-0 duration-500 pb-24">
        {/* Introduction Content */}
        <section className="py-6">
          <TitleHeading className="text-2xl md:text-3xl font-semibold mb-6">
            {title}
          </TitleHeading>
          <div className={cn("max-w-none", "[&_h2:first-of-type]:hidden")}>
            <ContentIntroBody source={renderIntroContent} />
          </div>
        </section>

        {/* Table of Contents */}
        <ContentIntroToc
          completedSections={completedSections}
          isLoading={isLoading}
          label={mergedLabels.tableOfContentsLabel}
          onGoToSection={onGoToSection}
          sections={sections}
          TocHeading={TocHeading}
        />

        {/* Extra Content (Share, Profile, etc.) */}
        {additionalContent}
      </div>

      {/* Sticky Start/Continue Button */}
      <ContentIntroStickyBar
        completedCount={completedSections.size}
        estimatedTime={estimatedTime}
        hasProgress={hasProgress}
        labels={mergedLabels}
        material={material}
        onStart={onStart}
        sectionCount={sections.length}
      />
    </>
  );
}

export const ContentIntro = /* @__PURE__ */ named(
  "ContentIntro",
  /* @__PURE__ */ memo(ContentIntroImpl),
);
