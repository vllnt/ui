"use client";

import * as React from "react";

import { FOCUS_RING } from "../../../lib/focus-ring";
import { HIT_AREA } from "../../../lib/hit-area";
import { named } from "../../../lib/named";
import { useMagnetic } from "../../../lib/use-magnetic";
import { cn } from "../../../lib/utils";

/** Props for {@link MagneticButton}. */
export type MagneticButtonProps = React.ComponentPropsWithoutRef<"button"> & {
  /** Fraction of the pointer offset applied as pull. Defaults to `0.4`. */
  strength?: number;
};

/**
 * Button that drifts toward the pointer while hovered, then snaps back.
 *
 * Respects `prefers-reduced-motion`: the button stays put.
 *
 * @example
 * ```tsx
 * <MagneticButton>Hover me</MagneticButton>
 * ```
 */
export const MagneticButton = /* @__PURE__ */ named(
  "MagneticButton",
  ({
    children,
    className,
    ref,
    strength = 0.4,
    style,
    ...props
  }: MagneticButtonProps & { ref?: React.Ref<HTMLButtonElement> }) => {
    const { onPointerLeave, onPointerMove } = useMagnetic<HTMLButtonElement>(
      strength,
      style,
    );

    return (
      <button
        className={cn(
          HIT_AREA,
          "transition-transform duration-200 ease-out will-change-transform",
          FOCUS_RING,
          className,
        )}
        onPointerLeave={onPointerLeave}
        onPointerMove={onPointerMove}
        ref={ref}
        style={style}
        type="button"
        {...props}
      >
        {children}
      </button>
    );
  },
);
