"use client";

import * as React from "react";

import {
  attachEffectButtonClip,
  EFFECT_BUTTON_FACE,
  EFFECT_BUTTON_SHEEN,
} from "../../../lib/effect-button-clip";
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
          EFFECT_BUTTON_FACE,
          "bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          className,
        )}
        ref={ref}
        type="button"
        {...props}
      >
        <span
          className="ui-effect-clip"
          ref={(frame) => attachEffectButtonClip(frame)}
        >
          <span
            aria-hidden="true"
            className={EFFECT_BUTTON_SHEEN}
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
