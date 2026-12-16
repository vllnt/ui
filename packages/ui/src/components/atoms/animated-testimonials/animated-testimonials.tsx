"use client";

import * as React from "react";

import { FOCUS_RING } from "../../../lib/focus-ring";
import { named } from "../../../lib/named";
import { usePrefersReducedMotion } from "../../../lib/use-prefers-reduced-motion";
import { cn } from "../../../lib/utils";

/** Single testimonial entry. */
export type Testimonial = {
  /** Author name. */
  name: string;
  /** Body of the testimonial. */
  quote: string;
  /** Author role or company. */
  title: string;
};

const TESTIMONIAL_BUTTON =
  "rounded-md border px-3 py-1 text-sm transition-colors hover:bg-accent hover:text-accent-foreground";

/** Props for {@link AnimatedTestimonials}. */
export type AnimatedTestimonialsProps =
  React.ComponentPropsWithoutRef<"div"> & {
    /**
     * Advance through entries on a timer. Defaults to `false`. Under
     * `prefers-reduced-motion` it does not advance by itself.
     */
    autoplay?: boolean;
    /** Testimonials to cycle through. */
    testimonials: Testimonial[];
  };

/**
 * Carousel of testimonials with previous and next controls.
 *
 * Respects `prefers-reduced-motion`: entries swap without sliding, and
 * `autoplay` holds on the current entry.
 *
 * @example
 * ```tsx
 * <AnimatedTestimonials testimonials={items} autoplay />
 * ```
 */
export const AnimatedTestimonials = /* @__PURE__ */ named(
  "AnimatedTestimonials",
  ({
    autoplay = false,
    className,
    ref,
    testimonials,
    ...props
  }: AnimatedTestimonialsProps & { ref?: React.Ref<HTMLDivElement> }) => {
    const [activeIndex, setActiveIndex] = React.useState(0);
    const count = testimonials.length;
    const reducedMotion = usePrefersReducedMotion();

    const goTo = React.useCallback(
      (step: number): void => {
        setActiveIndex((current) => (current + step + count) % count);
      },
      [count],
    );

    React.useEffect(() => {
      if (!autoplay || reducedMotion || count <= 1) {
        return;
      }

      const timer = setInterval(() => {
        goTo(1);
      }, 5000);

      return () => {
        clearInterval(timer);
      };
    }, [autoplay, count, goTo, reducedMotion]);

    const active = testimonials[activeIndex];

    if (active === undefined) {
      return null;
    }

    return (
      <div
        className={cn(
          "flex flex-col gap-4 rounded-xl border bg-card p-6 text-card-foreground shadow-sm",
          className,
        )}
        ref={ref}
        {...props}
      >
        <TestimonialCard index={activeIndex} testimonial={active} />
        <div className="flex items-center justify-between">
          <button
            className={cn(TESTIMONIAL_BUTTON, FOCUS_RING)}
            onClick={() => {
              goTo(-1);
            }}
            type="button"
          >
            Previous
          </button>
          <button
            className={cn(TESTIMONIAL_BUTTON, FOCUS_RING)}
            onClick={() => {
              goTo(1);
            }}
            type="button"
          >
            Next
          </button>
        </div>
      </div>
    );
  },
);

function TestimonialCard({
  index,
  testimonial,
}: {
  index: number;
  testimonial: Testimonial;
}) {
  return (
    <figure
      className="animate-in fade-in-0 slide-in-from-right-4 motion-reduce:animate-none"
      key={index}
    >
      <blockquote className="text-lg text-foreground">
        {testimonial.quote}
      </blockquote>
      <figcaption className="mt-2 text-sm text-muted-foreground">
        {testimonial.name} — {testimonial.title}
      </figcaption>
    </figure>
  );
}
