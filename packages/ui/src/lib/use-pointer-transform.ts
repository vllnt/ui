"use client";

import { type PointerEvent, type RefObject, useEffect, useRef } from "react";

type Point = { x: number; y: number };

type PointerTransformOptions = {
  /** Builds the `transform` for the latest pointer position. */
  compute: (pointer: Point, bounds: DOMRect) => string;
  /** False under reduced motion, which makes the hook skip pointer moves. */
  enabled: boolean;
  /** True when the consumer passed `style.transform`, which always wins. */
  keepTransform: boolean;
  /** Optional visual child that moves while the event target stays still. */
  motionTarget?: RefObject<HTMLElement | null>;
};

/**
 * Applies a pointer-driven `transform` at most once per animation frame by
 * writing the element's style directly, so pointer moves never re-render.
 * Leaving the element clears the transform. The element comes from the
 * event, so the consumer's `ref` passes through untouched.
 */
export function usePointerTransform<T extends HTMLElement>({
  compute,
  enabled,
  keepTransform,
  motionTarget,
}: PointerTransformOptions): {
  handlePointerLeave: (event: PointerEvent<T>) => void;
  handlePointerMove: (event: PointerEvent<T>) => void;
} {
  const element = useRef<T | undefined>(undefined);
  const pointer = useRef<Point>({ x: 0, y: 0 });
  const frame = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (frame.current !== undefined) {
        cancelAnimationFrame(frame.current);
        frame.current = undefined;
      }
      element.current = undefined;
    };
  }, []);

  const writeTransform = (target: T, transform: string): void => {
    const visual = motionTarget ? motionTarget.current : target;
    if (visual && !keepTransform) {
      visual.style.transform = transform;
    }
  };

  const applyFrame = (): void => {
    frame.current = undefined;
    const target = element.current;
    if (target) {
      writeTransform(
        target,
        compute(pointer.current, target.getBoundingClientRect()),
      );
    }
  };

  return {
    handlePointerLeave: (event) => {
      if (frame.current !== undefined) {
        cancelAnimationFrame(frame.current);
        frame.current = undefined;
      }
      writeTransform(event.currentTarget, "");
    },
    handlePointerMove: (event) => {
      if (!enabled) {
        return;
      }
      element.current = event.currentTarget;
      pointer.current = { x: event.clientX, y: event.clientY };
      frame.current ??= requestAnimationFrame(applyFrame);
    },
  };
}
