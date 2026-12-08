"use client";

import type { CSSProperties, PointerEvent, RefObject } from "react";

import { usePointerTransform } from "./use-pointer-transform";
import { usePrefersReducedMotion } from "./use-prefers-reduced-motion";

/**
 * Pointer handlers that pull an element toward the pointer by `strength`, the
 * fraction of the pointer's offset from the element's centre, and let it go
 * when the pointer leaves. The pull stops under reduced motion, and a
 * `style.transform` from the consumer wins.
 */
export function useMagnetic<T extends HTMLElement>(
  strength: number,
  style: CSSProperties | undefined,
  motionTarget?: RefObject<HTMLElement | null>,
): {
  onPointerLeave: (event: PointerEvent<T>) => void;
  onPointerMove: (event: PointerEvent<T>) => void;
} {
  const reduced = usePrefersReducedMotion();
  const { handlePointerLeave, handlePointerMove } = usePointerTransform<T>({
    compute: (pointer, bounds) => {
      const offsetX = (pointer.x - bounds.left - bounds.width / 2) * strength;
      const offsetY = (pointer.y - bounds.top - bounds.height / 2) * strength;
      return `translate(${offsetX}px, ${offsetY}px)`;
    },
    enabled: !reduced,
    keepTransform: style?.transform !== undefined,
    motionTarget,
  });
  return {
    onPointerLeave: handlePointerLeave,
    onPointerMove: handlePointerMove,
  };
}
