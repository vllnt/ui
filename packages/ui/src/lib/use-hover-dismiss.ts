"use client";

import {
  type FocusEvent,
  type PointerEvent,
  useCallback,
  useState,
} from "react";

import { useEscapeKey } from "./use-escape-key";

/** The trigger handlers {@link useHoverDismiss} wraps. */
export type HoverDismissHandlers<TElement extends Element> = {
  onBlur?: (event: FocusEvent<TElement>) => void;
  onFocus?: (event: FocusEvent<TElement>) => void;
  onPointerEnter?: (event: PointerEvent<TElement>) => void;
  onPointerLeave?: (event: PointerEvent<TElement>) => void;
};

/** What {@link useHoverDismiss} returns. */
export type UseHoverDismissResult<TElement extends Element> = {
  /** True after Escape, until the pointer or focus comes back. */
  dismissed: boolean;
  /**
   * True while the pointer rests on the trigger or focus sits on it, and it
   * is not dismissed. Show the content from this when CSS `:hover` and
   * `:focus-visible` are not enough: a tap, a mouse click, scripted events.
   */
  open: boolean;
  /** Spread on the trigger: its own handlers, called after the hook's. */
  triggerProps: Required<HoverDismissHandlers<TElement>>;
};

/**
 * Lets Escape hide content that a trigger shows on hover or focus, without
 * moving the pointer or focus (WCAG 1.4.13, dismissible). Spread
 * `triggerProps` on the trigger; while `dismissed` is true, leave out the
 * content's hover and focus classes. The Escape listener runs while the
 * pointer rests on the trigger or focus sits on it (tracked apart, so the
 * pointer leaving a focused trigger keeps Escape working).
 *
 * @param handlers - The trigger's own pointer and focus handlers, if any.
 * @param enabled - Whether the trigger shows any content. Defaults to true.
 * @returns `dismissed` and the `triggerProps` to spread.
 *
 * @example
 * ```tsx
 * const { dismissed, triggerProps } = useHoverDismiss<HTMLButtonElement>();
 * <button className="group" {...triggerProps}>
 *   <span className={cn("hidden", !dismissed && "group-hover:block")}>Hint</span>
 * </button>
 * ```
 */
export function useHoverDismiss<TElement extends Element>(
  handlers: HoverDismissHandlers<TElement> = {},
  enabled = true,
): UseHoverDismissResult<TElement> {
  const { onBlur, onFocus, onPointerEnter, onPointerLeave } = handlers;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const dismiss = useCallback(() => {
    setDismissed(true);
  }, []);
  useEscapeKey(dismiss, {
    enabled: enabled && (hovered || focused) && !dismissed,
  });
  return {
    dismissed,
    open: (hovered || focused) && !dismissed,
    triggerProps: {
      onBlur: (event) => {
        setFocused(false);
        onBlur?.(event);
      },
      onFocus: (event) => {
        setFocused(true);
        setDismissed(false);
        onFocus?.(event);
      },
      onPointerEnter: (event) => {
        setHovered(true);
        setDismissed(false);
        onPointerEnter?.(event);
      },
      onPointerLeave: (event) => {
        setHovered(false);
        onPointerLeave?.(event);
      },
    },
  };
}
