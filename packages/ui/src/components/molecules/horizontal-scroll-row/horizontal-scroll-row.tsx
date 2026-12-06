"use client";

import { memo, type ReactNode } from "react";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { named } from "../../../lib/named";
import { resolveLabels } from "../../../lib/resolve-labels";
import type { HeadingTag } from "../../../lib/types";
import { useHorizontalScroll } from "../../../lib/use-horizontal-scroll";
import { cn } from "../../../lib/utils";
import { Button } from "../../atoms/button/button";

/**
 * Localizable strings.
 *
 * @public
 */
export type HorizontalScrollRowLabels = {
  /**
   * Accessible name of the scroll area, from the row title. Defaults to
   * `"<title>, scrollable"`.
   */
  region?: (title: string) => string;
  /** Name of the left chevron button. Defaults to `"Scroll left"`. */
  scrollLeft?: string;
  /** Name of the right chevron button. Defaults to `"Scroll right"`. */
  scrollRight?: string;
};

const DEFAULT_LABELS = {
  region: (title) => `${title}, scrollable`,
  scrollLeft: "Scroll left",
  scrollRight: "Scroll right",
} as const satisfies Required<HorizontalScrollRowLabels>;

// Mirrors the shared focus-ring classes (FOCUS_RING, coming to lib with #901);
// switch to the shared constant once it lands.
const FOCUS_RING =
  "ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

type HorizontalScrollRowProps = {
  /** Heading tag for the title. Defaults to `h3`. */
  as?: HeadingTag;
  children: ReactNode;
  className?: string;
  description?: string;
  /** Localizable strings. A key left out keeps its English default. */
  labels?: HorizontalScrollRowLabels;
  title: string;
};

const HorizontalScrollRow = /* @__PURE__ */ named(
  "HorizontalScrollRow",
  /* @__PURE__ */ memo(function HorizontalScrollRow({
    as: Heading = "h3",
    children,
    className,
    description,
    labels,
    title,
  }: HorizontalScrollRowProps) {
    const text = resolveLabels(DEFAULT_LABELS, labels);
    const { canScrollLeft, canScrollRight, containerRef, scroll } =
      useHorizontalScroll();

    const showControls = canScrollLeft || canScrollRight;

    return (
      <section className={cn("space-y-4", className)}>
        <div className="flex items-center justify-between">
          <div>
            <Heading className="text-lg font-semibold">{title}</Heading>
            {description ? (
              <p className="text-sm text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {showControls ? (
            <div className="flex gap-1">
              <Button
                aria-label={text.scrollLeft}
                className="size-8"
                disabled={!canScrollLeft}
                onClick={() => {
                  scroll("left");
                }}
                size="icon"
                variant="outline"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                aria-label={text.scrollRight}
                className="size-8"
                disabled={!canScrollRight}
                onClick={() => {
                  scroll("right");
                }}
                size="icon"
                variant="outline"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          ) : null}
        </div>
        {/* Focusable so keyboard users can scroll it with the arrow keys
            when its cards are not focusable (WCAG 2.1.1). */}
        <div
          aria-label={text.region(title)}
          className={cn(
            "flex gap-4 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            FOCUS_RING,
          )}
          ref={containerRef}
          role="region"
          tabIndex={0}
        >
          {children}
        </div>
      </section>
    );
  }),
);

export { HorizontalScrollRow };
export type { HorizontalScrollRowProps };
