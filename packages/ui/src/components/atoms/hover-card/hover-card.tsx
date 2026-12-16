"use client";

import * as React from "react";

import {
  createHoverCardController,
  HoverCard as HoverCardRoot,
  HoverCardContent as HoverCardContentPart,
  HoverCardTrigger as HoverCardTriggerPart,
  type HoverCardTriggerState,
} from "@ui-sdk/react/hover-card";
import { renderElement, type RenderProp } from "@ui-sdk/react/primitive";

import type { MaterialProps } from "../../../lib/material";
import { named } from "../../../lib/named";
import {
  asChildProps,
  openState,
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

/** Radix's default: how long the pointer rests on the trigger before it opens. */
const DEFAULT_OPEN_DELAY = 700;

type HoverCardProps = Omit<
  React.ComponentProps<typeof HoverCardRoot>,
  "delay"
> & {
  /** Milliseconds the pointer rests on the trigger before the card opens. */
  openDelay?: number;
};

/** The content's id, so the trigger can describe itself with the open card. */
const ContentIdContext = /* @__PURE__ */ React.createContext<
  string | undefined
>(undefined);

const ControllerContext = /* @__PURE__ */ React.createContext<
  ReturnType<typeof createHoverCardController> | undefined
>(undefined);

const HoverCard = /* @__PURE__ */ named(
  "HoverCard",
  ({
    controller,
    onOpenChange,
    openDelay = DEFAULT_OPEN_DELAY,
    ...props
  }: HoverCardProps) => {
    const contentId = React.useId();
    const dismiss = useDismissRoot(onOpenChange);
    const active = React.useMemo(
      () => controller ?? createHoverCardController(),
      [controller],
    );

    return (
      <ContentIdContext value={contentId}>
        <DismissContext value={dismiss.ref}>
          <ControllerContext value={active}>
            <HoverCardRoot
              controller={active}
              delay={openDelay}
              onOpenChange={dismiss.handleOpenChange}
              {...props}
            />
          </ControllerContext>
        </DismissContext>
      </ContentIdContext>
    );
  },
);

type TriggerProps = Omit<
  PlainClass<React.ComponentProps<typeof HoverCardTriggerPart>>,
  "render"
> & {
  asChild?: boolean;
  ref?: React.Ref<HTMLAnchorElement>;
};

/**
 * The render function of the trigger. While the card is open it describes the
 * link (`aria-describedby`), so a screen reader announces the preview with it.
 */
function triggerRender(
  contentId: string | undefined,
  render?: RenderProp<HoverCardTriggerState>,
): RenderProp<HoverCardTriggerState> {
  return (props, state) =>
    renderElement(
      "a",
      {
        ...props,
        ...openState(state),
        "aria-describedby":
          [props["aria-describedby"], state.open && contentId]
            .filter(Boolean)
            .join(" ") || undefined,
      },
      render,
      state,
    );
}

const HoverCardTrigger = /* @__PURE__ */ named(
  "HoverCardTrigger",
  ({ asChild, children, onKeyDown, ...props }: TriggerProps) => {
    const contentId = React.use(ContentIdContext);
    const controller = React.use(ControllerContext);
    const slot = asChildProps({ asChild, children });

    return (
      <HoverCardTriggerPart
        onKeyDown={(event) => {
          onKeyDown?.(event);
          // Nested controls can handle Enter and move focus without a click.
          if (
            event.key === "Enter" &&
            event.target instanceof Node &&
            event.currentTarget.contains(event.target)
          ) {
            controller?.close({
              event: event.nativeEvent,
              reason: "trigger-press",
            });
          }
        }}
        render={triggerRender(contentId, slot.render)}
        {...props}
      >
        {slot.children}
      </HoverCardTriggerPart>
    );
  },
);

type ContentProps = DismissHandlers &
  MaterialProps &
  PopperProps &
  Omit<
    PlainClass<React.ComponentProps<typeof HoverCardContentPart>>,
    "collisionPadding" | "render"
  > & {
    asChild?: boolean;
    /** Keeps the card in the page while closed, like Radix's `forceMount`. */
    forceMount?: boolean;
    ref?: React.Ref<HTMLDivElement>;
  };

const HoverCardContent = /* @__PURE__ */ named(
  "HoverCardContent",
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
    side = "bottom",
    sideOffset = 4,
    sticky,
    updatePositionStrategy,
    ...props
  }: ContentProps) => {
    const contentId = React.use(ContentIdContext);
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
      <HoverCardContentPart
        align={align}
        alignOffset={alignOffset}
        className={cn(
          "vllnt-glass-floating vllnt-glass-dense z-50 bg-transparent w-64 rounded-md border p-4 text-popover-foreground outline-none vllnt-radix-hover-card data-[state=open]:animate-in data-[closed]:animate-out data-[closed]:fade-out-0 data-[state=open]:fade-in-0 data-[closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
          className,
        )}
        collisionPadding={popper.collisionPadding}
        data-material={material}
        id={contentId}
        keepMounted={forceMount}
        ref={popper.ref}
        render={withDataAttributes("div", openState, slot.render)}
        side={side}
        sideOffset={sideOffset}
        {...props}
      >
        {slot.children}
      </HoverCardContentPart>
    );
  },
);

export { HoverCard, HoverCardContent, HoverCardTrigger };
