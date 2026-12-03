"use client";

import * as React from "react";

import { named } from "../../../lib/named";
import { usePointerTransform } from "../../../lib/use-pointer-transform";
import { usePrefersReducedMotion } from "../../../lib/use-prefers-reduced-motion";
import { cn } from "../../../lib/utils";

/** Props for {@link TiltCard}. */
export type TiltCardProps = React.ComponentPropsWithoutRef<"div"> & {
  /** Peak rotation in degrees applied at the card edges. Defaults to `12`. */
  maxTilt?: number;
};

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, -max), max);
}

/**
 * Card that tilts in 3D toward the pointer for a parallax hover effect.
 *
 * Respects `prefers-reduced-motion`: the card stays flat.
 *
 * @example
 * ```tsx
 * <TiltCard className="rounded-xl border bg-card p-6">Hover me</TiltCard>
 * ```
 */
export const TiltCard = /* @__PURE__ */ named(
  "TiltCard",
  ({
    children,
    className,
    maxTilt = 12,
    ref,
    style,
    ...props
  }: TiltCardProps & { ref?: React.Ref<HTMLDivElement> }) => {
    const reduced = usePrefersReducedMotion();
    const { handlePointerLeave, handlePointerMove } =
      usePointerTransform<HTMLDivElement>({
        compute: (pointer, bounds) => {
          const offsetX = (pointer.x - bounds.left) / bounds.width - 0.5;
          const offsetY = (pointer.y - bounds.top) / bounds.height - 0.5;
          const rotateY = clamp(offsetX * maxTilt * 2, maxTilt);
          const rotateX = clamp(-offsetY * maxTilt * 2, maxTilt);
          return `perspective(800px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
        },
        enabled: !reduced,
        keepTransform: style?.transform !== undefined,
      });

    return (
      <div
        className={cn(
          "transition-transform duration-200 ease-out will-change-transform",
          className,
        )}
        onPointerLeave={handlePointerLeave}
        onPointerMove={handlePointerMove}
        ref={ref}
        style={style}
        {...props}
      >
        {children}
      </div>
    );
  },
);
