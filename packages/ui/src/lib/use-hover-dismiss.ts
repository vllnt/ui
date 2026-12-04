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
  /** Spread on the trigger: its own handlers, called after the hook's. */
  triggerProps: Required<HoverDismissHandlers<TElement>>;
};

/**
 * Lets Escape hide content that a trigger shows on hover or focus, without
 * moving the pointer or focus (WCAG 1.4.13, dismissible). Spread
 * `triggerProps` on the trigger; while `dismissed` is true, leave out the
 * content's hover and focus classes. The Escape listener runs while the
 * pointer rests on the trigger or focus sits on it.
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
  const [active, setActive] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const dismiss = useCallback(() => {
    setDismissed(true);
  }, []);
  useEscapeKey(dismiss, { enabled: enabled && active && !dismissed });
  const show = (): void => {
    setActive(true);
    setDismissed(false);
  };
  const hide = (): void => {
    setActive(false);
  };
  return {
    dismissed,
    triggerProps: {
      onBlur: (event) => {
        hide();
        onBlur?.(event);
      },
      onFocus: (event) => {
        show();
        onFocus?.(event);
      },
      onPointerEnter: (event) => {
        show();
        onPointerEnter?.(event);
      },
      onPointerLeave: (event) => {
        hide();
        onPointerLeave?.(event);
      },
    },
  };
}
