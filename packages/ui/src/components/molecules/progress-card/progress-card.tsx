"use client";

import { memo, useEffect, useState } from "react";

import type { ReactNode } from "react";

import { named } from "../../../lib/named";
import { keyByOccurrence } from "../../../lib/occurrence-keys";
import { useMounted } from "../../../lib/use-mounted";
import { Badge } from "../../atoms/badge/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../atoms/card/card";

export type ProgressCardProgress = {
  completedCount: number;
  totalSections: number;
};

export type ProgressCardProps = {
  /** Badge label for difficulty/category */
  badgeLabel: string;
  /** Badge variant */
  badgeVariant?: "default" | "destructive" | "outline" | "secondary";
  /** Card description */
  description: string;
  /** Function to get progress from storage */
  getProgress?: () => null | ProgressCardProgress;
  /** Href for the card link */
  href: string;
  /** Link component to use (e.g., Next.js Link) */
  linkComponent?: React.ComponentType<{
    children: ReactNode;
    className?: string;
    href: string;
  }>;
  /** Metadata items (e.g., "30 min", "10 sections") */
  metadata?: string[];
  /** Progress completed label (e.g., "completed") */
  progressLabel?: string;
  /** Tags to display */
  tags?: string[];
  /** Card title */
  title: string;
};

function DefaultLink({
  children,
  className,
  href,
}: {
  children: ReactNode;
  className?: string;
  href: string;
}): React.ReactNode {
  return (
    <a className={className} href={href}>
      {children}
    </a>
  );
}

const EMPTY_PROGRESS_CARD_LIST: string[] = [];

function ContentCardImpl({
  badgeLabel,
  badgeVariant = "default",
  description,
  getProgress,
  href,
  linkComponent: LinkComponent = DefaultLink,
  metadata = EMPTY_PROGRESS_CARD_LIST,
  progressLabel = "completed",
  tags = EMPTY_PROGRESS_CARD_LIST,
  title,
}: ProgressCardProps): React.ReactNode {
  const [progress, setProgress] = useState<null | ProgressCardProgress>(null);
  const isHydrated = useMounted();

  // Load progress after hydration
  useEffect(() => {
    if (!getProgress) return;
    const result = getProgress();
    const frame = requestAnimationFrame(() => {
      setProgress(result);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [getProgress]);

  const showProgress = isHydrated && progress && progress.completedCount > 0;

  return (
    <LinkComponent className="block h-full rounded-lg ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" href={href}>
      <Card className="h-full flex flex-col hover:shadow-lg transition-shadow cursor-pointer">
        <CardHeader>
          {/* Badge and progress */}
          <div className="flex items-center gap-2 mb-2">
            <Badge className="text-xs capitalize" variant={badgeVariant}>
              {badgeLabel}
            </Badge>
            {showProgress ? (
              <span className="text-xs text-muted-foreground">
                {progress.completedCount}/{progress.totalSections}{" "}
                {progressLabel}
              </span>
            ) : null}
          </div>

          <CardTitle className="line-clamp-2 text-lg">{title}</CardTitle>
          <CardDescription className="line-clamp-3">
            {description}
          </CardDescription>
        </CardHeader>

        <CardContent className="mt-auto space-y-2">
          {/* Metadata */}
          {metadata.length > 0 ? (
            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              {metadata.map((item, index) => (
                <span key={`${item}-${index.toString()}`}>
                  {index > 0 ? <span className="mr-2">•</span> : null}
                  {item}
                </span>
              ))}
            </div>
          ) : null}

          {/* Tags */}
          {tags.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {keyByOccurrence(tags, (tag) => tag).map(({ item: tag, key }) => (
                <Badge className="text-xs" key={key} variant="outline">
                  {tag}
                </Badge>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </LinkComponent>
  );
}

export const ContentCard = /* @__PURE__ */ named(
  "ProgressCard",
  /* @__PURE__ */ memo(ContentCardImpl),
);
