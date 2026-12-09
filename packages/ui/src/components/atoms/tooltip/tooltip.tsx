"use client";

import * as React from "react";

import {
  createTooltipController,
  Tooltip as TooltipRoot,
  TooltipArrow as TooltipArrowPart,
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

const DelayContext = /* @__PURE__ */ React.createContext<number | undefined>(
  undefined,
);

/** Whether the provider made the tooltips inside close the moment the pointer leaves their trigger. */
const HoverableContext = /* @__PURE__ */ React.createContext(true);

/** Closes the tooltip on trigger activation or pointer leave. */
const CloseContext = /* @__PURE__ */ React.createContext<null | {
  activate?: (event: KeyboardEvent) => void;
  leave?: () => void;
  prepare?: () => void;
}>(null);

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
  /**
   * Milliseconds the tooltip stays open once the pointer leaves the trigger
   * and the tooltip. Defaults to 0. Has no effect with
   * `disableHoverableContent`, which closes it as the pointer leaves.
   */
  closeDelay?: number;
  /** Milliseconds the pointer rests on the trigger before the tooltip opens. */
  delayDuration?: number;
  /**
   * Closes the tooltip as soon as the pointer leaves its trigger, so the
   * pointer cannot move onto it. Defaults to the provider's.
   */
  disableHoverableContent?: boolean;
  /**
   * A press on the trigger (finger, mouse or keyboard) opens and closes the
   * tooltip, so it opens on touch screens too; an outside press or Escape
   * closes it. With a mouse, hovering opens it first, so the first press keeps
   * it open and the next closes it. The keyboard works the same way: focus
   * opens it, so the first Enter or Space closes it. Meant for an info button
   * that exists to show the tip. Defaults to off.
   */
  toggleable?: boolean;
};

const Tooltip = /* @__PURE__ */ named(
  "Tooltip",
  ({
    closeOnPress,
    controller,
    delayDuration,
    disableHoverableContent,
    onOpenChange,
    toggleable,
    ...props
  }: TooltipProps) => {
    const provided = React.use(DelayContext);
    const hoverable = React.use(HoverableContext);
    const dismiss = useDismissRoot(onOpenChange);
    const closesOnLeave = disableHoverableContent ?? !hoverable;
    // An embedded listbox opener can consume Enter without clicking.
    // Prepare its controller on focus and let ordinary triggers use the SDK.
    const [hasListboxTrigger, setHasListboxTrigger] = React.useState(false);
    const closesOnEnter = !toggleable && closeOnPress !== false;
    const needsController =
      closesOnLeave || (closesOnEnter && hasListboxTrigger);
    const own = React.useMemo(
      () =>
        needsController && !controller ? createTooltipController() : undefined,
      [controller, needsController],
    );
    const active = controller ?? own;
    const close = React.useMemo(
      () => ({
        activate:
          closesOnEnter && active
            ? (event: KeyboardEvent) => {
                active.close({ event, reason: "trigger-press" });
              }
            : undefined,
        leave: closesOnLeave && active ? () => active.close() : undefined,
        prepare:
          closesOnEnter && !active
            ? () => {
                setHasListboxTrigger(true);
              }
            : undefined,
      }),
      [active, closesOnEnter, closesOnLeave],
    );

    return (
      <DismissContext value={dismiss.ref}>
        <CloseContext value={close}>
          <TooltipRoot
            closeOnPress={closeOnPress}
            controller={active}
            delay={delayDuration ?? provided ?? DEFAULT_DELAY_DURATION}
            onOpenChange={dismiss.handleOpenChange}
            toggleable={toggleable}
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
  ({
    asChild,
    children,
    onFocusCapture,
    onKeyDown,
    onPointerLeave,
    ...props
  }: TriggerProps) => {
    const slot = asChildProps({ asChild, children });
    const close = React.use(CloseContext);

    return (
      <TooltipTriggerPart
        onFocusCapture={(event) => {
          onFocusCapture?.(event);
          if (
            slot.render &&
            event.target instanceof Element &&
            event.currentTarget.contains(event.target) &&
            event.target.closest("[aria-haspopup=listbox], [role=combobox]")
          ) {
            close?.prepare?.();
          }
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          // Nested controls can handle Enter and move focus without a click.
          if (
            event.key === "Enter" &&
            event.target instanceof Node &&
            event.currentTarget.contains(event.target)
          ) {
            close?.activate?.(event.nativeEvent);
          }
        }}
        onPointerLeave={(event) => {
          onPointerLeave?.(event);
          // A finger "leaves" right before its click, so closing here would undo a toggleable tap.
          if (event.pointerType !== "touch") close?.leave?.();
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
    // Registry consumers on 0.4.0 accept the shared placement fields.
    // The current hook also uses subpixel for SDK coordinate snapping.
    const placement = {
      align,
      alignOffset,
      avoidCollisions,
      collisionBoundary,
      collisionPadding,
      hideWhenDetached,
      side,
      sideOffset,
      sticky,
      subpixel: !props.container && !props.anchor,
      updatePositionStrategy,
    };
    const popper = usePopper(placement, 0, ref);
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
          "vllnt-glass vllnt-glass-dense z-50 bg-transparent overflow-hidden has-[>[data-slot=tooltip-arrow]]:overflow-visible rounded-md border px-3 py-1.5 text-sm text-popover-foreground animate-in fade-in-0 zoom-in-95 vllnt-radix-tooltip data-[closed]:animate-out data-[closed]:fade-out-0 data-[closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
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

type ArrowProps = Omit<
  PlainClass<React.ComponentProps<typeof TooltipArrowPart>>,
  "render"
> & {
  ref?: React.Ref<HTMLDivElement>;
};

/**
 * Points at the trigger from the side the tooltip lands on, including after a
 * flip. Place it inside `TooltipContent`, which then stops clipping its
 * children. Hidden from assistive technology.
 */
const TooltipArrow = /* @__PURE__ */ named(
  "TooltipArrow",
  ({ className, ref, ...props }: ArrowProps) => (
    <TooltipArrowPart
      className={cn(
        // An 8 px square offset by half its size: the diamond's centre sits on
        // the content's edge, so it stays inside the 6 px padding.
        "size-2 rotate-45 bg-popover data-[side=bottom]:-top-1 data-[side=left]:-right-1 data-[side=right]:-left-1 data-[side=top]:-bottom-1",
        className,
      )}
      ref={ref}
      {...props}
    />
  ),
);

export {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
};
