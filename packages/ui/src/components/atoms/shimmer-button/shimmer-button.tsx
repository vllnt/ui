import * as React from "react";

import { HIT_AREA } from "../../../lib/hit-area";
import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";

/** Props for {@link ShimmerButton}. */
export type ShimmerButtonProps = React.ComponentPropsWithoutRef<"button"> & {
  /** Seconds for one shimmer sweep across the button. Defaults to `2`. */
  shimmerDuration?: number;
};

/**
 * Button with a light sheen that sweeps across its surface on a loop.
 *
 * Respects `prefers-reduced-motion`: the sheen stays parked off-screen.
 *
 * @example
 * ```tsx
 * <ShimmerButton>Get started</ShimmerButton>
 * ```
 */
export const ShimmerButton = /* @__PURE__ */ named(
  "ShimmerButton",
  ({
    children,
    className,
    ref,
    shimmerDuration = 2,
    ...props
  }: ShimmerButtonProps & { ref?: React.Ref<HTMLButtonElement> }) => {
    return (
      <button
        className={cn(
          HIT_AREA,
          "inline-flex items-center justify-center rounded-md bg-primary text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
          className,
        )}
        ref={ref}
        type="button"
        {...props}
      >
        <span className="relative inline-flex min-w-0 flex-auto items-center justify-center self-stretch overflow-hidden rounded-[inherit] px-4 py-2">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full animate-shimmer motion-reduce:animate-none"
            style={{
              animationDuration: `${shimmerDuration}s`,
              background:
                "linear-gradient(90deg, transparent, oklch(var(--primary-foreground) / 0.4), transparent)",
            }}
          />
          <span className="relative z-10 inline-flex items-center gap-2">
            {children}
          </span>
        </span>
      </button>
    );
  },
);
