"use client";

import * as React from "react";

import { named } from "../../../lib/named";
import { useEscapeKey } from "../../../lib/use-escape-key";
import { cn } from "../../../lib/utils";

/** Side of the trigger the tooltip appears on. */
export type TooltipSide = "bottom" | "top";

/** Props for {@link AnimatedTooltip}. */
export type AnimatedTooltipProps = Omit<
  React.ComponentPropsWithoutRef<"div">,
  "content"
> & {
  /** Trigger element that reveals the tooltip on hover or focus. */
  children: React.ReactNode;
  /** Content shown inside the tooltip bubble. */
  content: React.ReactNode;
  /** Side of the trigger the tooltip appears on. Defaults to `"top"`. */
  side?: TooltipSide;
};

function Tooltip({
  content,
  id,
  side,
}: {
  content: React.ReactNode;
  id: string;
  side: TooltipSide;
}) {
  return (
    <div
      className={cn(
        "absolute left-1/2 z-50 -translate-x-1/2 animate-in fade-in-0 zoom-in-95 whitespace-nowrap rounded-md border border-border bg-popover px-3 py-1.5 text-sm text-popover-foreground shadow-md",
        side === "top" ? "bottom-full mb-2" : "top-full mt-2",
      )}
      id={id}
      role="tooltip"
    >
      {content}
    </div>
  );
}

/**
 * Adds the tooltip's id to the trigger's `aria-describedby`, after any id it
 * already has, so a screen reader reads the tooltip as the trigger's
 * description. Text, a fragment or a list of children cannot take the
 * attribute, so they stay as they are.
 *
 * @param trigger - The trigger, the `AnimatedTooltip` children.
 * @param id - The tooltip's id.
 * @returns the trigger described by the tooltip.
 */
function describedBy(trigger: React.ReactNode, id: string): React.ReactNode {
  if (
    !React.isValidElement<{ "aria-describedby"?: string }>(trigger) ||
    trigger.type === React.Fragment
  ) {
    return trigger;
  }
  const own = trigger.props["aria-describedby"];
  return React.cloneElement(trigger, {
    "aria-describedby": own ? `${own} ${id}` : id,
  });
}

/**
 * Trigger that reveals a tooltip bubble on hover or focus.
 *
 * The bubble scales and fades in; closing unmounts it. While it shows,
 * Escape hides it (WCAG 1.4.13) without reaching an enclosing dialog, and
 * focus stays on the trigger. While it shows, a single element child is
 * described by it (`aria-describedby`), so screen readers announce it.
 *
 * @example
 * ```tsx
 * <AnimatedTooltip content="Copied!"><button>Copy</button></AnimatedTooltip>
 * ```
 */
export const AnimatedTooltip = /* @__PURE__ */ named(
  "AnimatedTooltip",
  ({
    children,
    className,
    content,
    ref,
    side = "top",
    ...props
  }: AnimatedTooltipProps & { ref?: React.Ref<HTMLDivElement> }) => {
    const [open, setOpen] = React.useState(false);
    const tooltipId = React.useId();
    const close = React.useCallback(() => {
      setOpen(false);
    }, []);
    useEscapeKey(close, {
      capture: true,
      enabled: open,
      preventDefault: true,
      stopPropagation: true,
    });

    return (
      <div
        className={cn("relative inline-flex", className)}
        onBlur={() => {
          setOpen(false);
        }}
        onFocus={() => {
          setOpen(true);
        }}
        onPointerEnter={() => {
          setOpen(true);
        }}
        onPointerLeave={() => {
          setOpen(false);
        }}
        ref={ref}
        {...props}
      >
        {open ? describedBy(children, tooltipId) : children}
        {open ? (
          <Tooltip content={content} id={tooltipId} side={side} />
        ) : undefined}
      </div>
    );
  },
);
