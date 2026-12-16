"use client";

import * as React from "react";

import { named } from "../../../lib/named";
import { useMagnetic } from "../../../lib/use-magnetic";
import { cn } from "../../../lib/utils";

/** Props for {@link Magnetic}. */
export type MagneticProps = React.ComponentPropsWithoutRef<"div"> & {
  /** Fraction of the pointer offset applied as pull. Defaults to `0.4`. */
  strength?: number;
};

/**
 * Wrapper that drifts its content toward the pointer, then snaps back.
 *
 * Respects `prefers-reduced-motion`: the content stays put.
 *
 * @example
 * ```tsx
 * <Magnetic><img src="/logo.svg" alt="logo" /></Magnetic>
 * ```
 */
export const Magnetic = /* @__PURE__ */ named(
  "Magnetic",
  ({
    children,
    className,
    ref,
    strength = 0.4,
    style,
    ...props
  }: MagneticProps & { ref?: React.Ref<HTMLDivElement> }) => {
    const { onPointerLeave, onPointerMove } = useMagnetic<HTMLDivElement>(
      strength,
      style,
    );

    return (
      <div
        className={cn(
          "transition-transform duration-200 ease-out will-change-transform",
          className,
        )}
        onPointerLeave={onPointerLeave}
        onPointerMove={onPointerMove}
        ref={ref}
        style={style}
        {...props}
      >
        {children}
      </div>
    );
  },
);
