"use client";

import * as React from "react";

import {
  createTooltipController,
  Tooltip as TooltipRoot,
  TooltipContent as TooltipContentPart,
  TooltipTrigger as TooltipTriggerPart,
} from "@ui-sdk/react/tooltip";

import type { MaterialProps } from "../../../lib/material";
import { named } from "../../../lib/named";
import {
  asChildProps,
  type ButtonValueProps,
  type DataAttributes,
  withDataAttributes,
} from "../../../lib/ui-sdk";
import {
  DismissContext,
  type DismissHandlers,
  useDismissRoot,
  useRegisterDismissHandlers,
} from "../../../lib/ui-sdk-dismiss";
import { type PopperProps, usePopper } from "../../../lib/use-popper";
import { cn } from "../../../lib/utils";

/** A ui-sdk part's props with a plain string `className`, as Radix had. */
type PlainClass<Props> = Omit<Props, "className"> & { className?: string };

/** Radix's default: how long the pointer rests on a trigger before it opens. */
const DEFAULT_DELAY_DURATION = 700;

const DelayContext = React.createContext<number | undefined>(undefined);

/** Whether the provider made the tooltips inside close the moment the pointer leaves their trigger. */
const HoverableContext = React.createContext(true);

/** Closes the tooltip. Holds a function while its content is not hoverable. */
const CloseContext = React.createContext<(() => void) | null>(null);

type TooltipProviderProps = {
  children?: React.ReactNode;
  /** Milliseconds the pointer rests on a trigger before its tooltip opens. */
  delayDuration?: number;
  /**
   * Closes a tooltip as soon as the pointer leaves its trigger, so the pointer
   * cannot move onto the tooltip. Each `Tooltip` can set its own.
   */
  disableHoverableContent?: boolean;
  /** Radix-compatible: accepted for compatibility, ui-sdk groups tooltips itself. */
  skipDelayDuration?: number;
};

/** Sets the default `delayDuration` of the tooltips inside. Renders no element. */
const TooltipProvider = /* @__PURE__ */ named(
  "TooltipProvider",
  ({
    children,
    delayDuration = DEFAULT_DELAY_DURATION,
    disableHoverableContent = false,
  }: TooltipProviderProps) => (
    <DelayContext value={delayDuration}>
      <HoverableContext value={!disableHoverableContent}>
        {children}
      </HoverableContext>
    </DelayContext>
  ),
);

type TooltipProps = React.ComponentProps<typeof TooltipRoot> & {
  /** Milliseconds the pointer rests on the trigger before the tooltip opens. */
  delayDuration?: number;
  /**
   * Closes the tooltip as soon as the pointer leaves its trigger, so the
   * pointer cannot move onto it. Defaults to the provider's.
   */
  disableHoverableContent?: boolean;
};

const Tooltip = /* @__PURE__ */ named(
  "Tooltip",
  ({
    controller,
    delayDuration,
    disableHoverableContent,
    onOpenChange,
    ...props
  }: TooltipProps) => {
    const provided = React.use(DelayContext);
    const hoverable = React.use(HoverableContext);
    const dismiss = useDismissRoot(onOpenChange);
    const closesOnLeave = disableHoverableContent ?? !hoverable;
    /** A tooltip that closes itself needs a controller, and makes its own when the caller gives none. */
    const own = React.useMemo(
      () =>
        closesOnLeave && !controller ? createTooltipController() : undefined,
      [closesOnLeave, controller],
    );
    const active = controller ?? own;
    const close = React.useMemo(
      () =>
        closesOnLeave && active
          ? () => {
              active.close();
            }
          : null,
      [active, closesOnLeave],
    );

    return (
      <DismissContext value={dismiss.ref}>
        <CloseContext value={close}>
          <TooltipRoot
            controller={active}
            delay={delayDuration ?? provided ?? DEFAULT_DELAY_DURATION}
            onOpenChange={dismiss.handleOpenChange}
            {...props}
          />
        </CloseContext>
      </DismissContext>
    );
  },
);

type TriggerProps = ButtonValueProps &
  Omit<
    PlainClass<React.ComponentProps<typeof TooltipTriggerPart>>,
    "render"
  > & {
    asChild?: boolean;
    ref?: React.Ref<HTMLButtonElement>;
  };

const triggerState = (state: { open: boolean }): DataAttributes => ({
  "data-state": state.open ? "delayed-open" : "closed",
});

const TooltipTrigger = /* @__PURE__ */ named(
  "TooltipTrigger",
  ({ asChild, children, onPointerLeave, ...props }: TriggerProps) => {
    const slot = asChildProps({ asChild, children });
    const close = React.use(CloseContext);

    return (
      <TooltipTriggerPart
        onPointerLeave={(event) => {
          onPointerLeave?.(event);
          close?.();
        }}
        render={withDataAttributes("button", triggerState, slot.render)}
        {...props}
      >
        {slot.children}
      </TooltipTriggerPart>
    );
  },
);

type ContentState = { instant: boolean; open: boolean };

const contentState = (state: ContentState): DataAttributes => ({
  "data-state": state.open
    ? state.instant
      ? "instant-open"
      : "delayed-open"
    : "closed",
});

type ContentProps = DismissHandlers &
  MaterialProps &
  PopperProps &
  Omit<
    PlainClass<React.ComponentProps<typeof TooltipContentPart>>,
    "collisionPadding" | "render"
  > & {
    asChild?: boolean;
    /** Keeps the content in the page, hidden, until the tooltip opens. */
    forceMount?: boolean;
    ref?: React.Ref<HTMLDivElement>;
  };

type ContentRender = ReturnType<typeof withDataAttributes<ContentState>>;

/** An element that renders nothing, for a render with no element to give. */
function Nothing(): null {
  return null;
}

/**
 * ui-sdk keeps a closed tooltip's content in the page. Radix did not mount it
 * until the tooltip opened, so a closed one renders nothing here, which keeps
 * its text out of the page and out of a paragraph's server markup. The content
 * stays through its exit, so `data-state="closed"` and the exit animation
 * apply, and leaves when ui-sdk finishes the exit: ui-sdk sets `hidden` on the
 * content until then, and at once when nothing animates.
 */
function whileOpen(
  render: ContentRender,
  forceMount: boolean | undefined,
): ContentRender {
  return function renderWhileOpen(props, state) {
    const exiting = props.hidden === undefined;
    return forceMount || state.open || exiting ? (
      render(props, state)
    ) : (
      <Nothing />
    );
  };
}

const TooltipContent = /* @__PURE__ */ named(
  "TooltipContent",
  ({
    align = "center",
    alignOffset,
    asChild,
    avoidCollisions,
    children,
    className,
    collisionBoundary,
    collisionPadding,
    forceMount,
    hideWhenDetached,
    material = "glass",
    onEscapeKeyDown,
    onFocusOutside,
    onInteractOutside,
    onPointerDownOutside,
    ref,
    side = "top",
    sideOffset = 4,
    sticky,
    updatePositionStrategy,
    ...props
  }: ContentProps) => {
    const slot = asChildProps({ asChild, children });
    const popper = usePopper(
      {
        align,
        alignOffset,
        avoidCollisions,
        collisionBoundary,
        collisionPadding,
        hideWhenDetached,
        side,
        sideOffset,
        sticky,
        updatePositionStrategy,
      },
      0,
      ref,
    );
    useRegisterDismissHandlers({
      onEscapeKeyDown,
      onFocusOutside,
      onInteractOutside,
      onPointerDownOutside,
    });

    return (
      <TooltipContentPart
        align={align}
        alignOffset={alignOffset}
        className={cn(
          "vllnt-glass vllnt-glass-dense z-50 bg-transparent overflow-hidden rounded-md border px-3 py-1.5 text-sm text-popover-foreground animate-in fade-in-0 zoom-in-95 vllnt-radix-tooltip data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
          className,
        )}
        collisionPadding={popper.collisionPadding}
        data-material={material}
        ref={popper.ref}
        render={whileOpen(
          withDataAttributes("div", contentState, slot.render),
          forceMount,
        )}
        side={side}
        sideOffset={sideOffset}
        {...props}
      >
        {slot.children}
      </TooltipContentPart>
    );
  },
);

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
