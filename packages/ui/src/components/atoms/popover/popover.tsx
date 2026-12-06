"use client";

import * as React from "react";

import {
  Popover as PopoverRoot,
  PopoverContent as PopoverContentPart,
  PopoverTrigger as PopoverTriggerPart,
} from "@ui-sdk/react/popover";

import type { MaterialProps } from "../../../lib/material";
import { named } from "../../../lib/named";
import {
  asChildProps,
  type ButtonValueProps,
  closeAutoFocus,
  type DataAttributes,
  openAutoFocus,
  openState,
  Slot,
  useElementRef,
  useLazyElementRef,
  withDataAttributes,
} from "../../../lib/ui-sdk";
import {
  DismissContext,
  type DismissHandlers,
  useDismissRoot,
  useRegisterDismissHandlers,
} from "../../../lib/ui-sdk-dismiss";
import {
  type PopperAnchorTarget,
  type PopperMeasurable,
  type PopperProps,
  splitPopperProps,
  usePopper,
} from "../../../lib/use-popper";
import { cn } from "../../../lib/utils";

/** ui-sdk's own `collisionPadding` for a popover, which a `collisionPadding` from the caller replaces. */
const SDK_COLLISION_PADDING = 8;

type AnchorContextValue = {
  anchor: null | PopperAnchorTarget;
  setAnchor: (target: null | PopperAnchorTarget) => void;
};

const AnchorContext =
  /* @__PURE__ */ React.createContext<AnchorContextValue | null>(null);

/** Holds the open state. Renders no element. */
const Popover = /* @__PURE__ */ named(
  "Popover",
  ({ onOpenChange, ...props }: React.ComponentProps<typeof PopoverRoot>) => {
    const [anchor, setAnchor] = React.useState<null | PopperAnchorTarget>(null);
    const value = React.useMemo(() => ({ anchor, setAnchor }), [anchor]);
    const dismiss = useDismissRoot(onOpenChange);

    return (
      <AnchorContext value={value}>
        <DismissContext value={dismiss.ref}>
          <PopoverRoot onOpenChange={dismiss.handleOpenChange} {...props} />
        </DismissContext>
      </AnchorContext>
    );
  },
);

type TriggerProps = ButtonValueProps &
  Omit<React.ComponentProps<typeof PopoverTriggerPart>, "render"> & {
    asChild?: boolean;
  };

const PopoverTrigger = /* @__PURE__ */ named(
  "PopoverTrigger",
  ({ asChild, children, ...props }: TriggerProps) => {
    const slot = asChildProps({ asChild, children });

    return (
      <PopoverTriggerPart
        render={withDataAttributes("button", openState, slot.render)}
        {...props}
      >
        {slot.children}
      </PopoverTriggerPart>
    );
  },
);

/**
 * Positions the content against this element instead of the trigger. With
 * `virtualRef` it renders nothing and the content sits against what the ref
 * holds: any object with a `getBoundingClientRect()`.
 */
const PopoverAnchor = /* @__PURE__ */ named(
  "PopoverAnchor",
  ({
    asChild,
    children,
    ref,
    virtualRef,
    ...props
  }: React.HTMLAttributes<HTMLDivElement> & {
    asChild?: boolean;
    ref?: React.Ref<HTMLDivElement>;
    virtualRef?: React.RefObject<null | PopperMeasurable>;
  }) => {
    const setAnchor = React.use(AnchorContext)?.setAnchor;
    const [element, anchorReference] = useElementRef(ref);
    React.useEffect(() => {
      setAnchor?.(virtualRef?.current ?? element);
    });
    React.useEffect(
      () => () => {
        setAnchor?.(null);
      },
      [setAnchor],
    );

    if (virtualRef) {
      return null;
    }

    return asChild ? (
      <Slot ref={anchorReference} {...props}>
        {children}
      </Slot>
    ) : (
      <div ref={anchorReference} {...props}>
        {children}
      </div>
    );
  },
);

type ContentProps = DismissHandlers &
  MaterialProps &
  PopperProps &
  Omit<
    React.ComponentProps<typeof PopoverContentPart>,
    "collisionPadding" | "render"
  > & {
    asChild?: boolean;
    /**
     * Radix-compatible, no effect: ui-sdk's popover closes on the press, not on
     * the click that follows it.
     */
    deferPointerDownOutside?: boolean;
    /** Keeps the panel in the page while closed, like Radix's `forceMount`. */
    forceMount?: boolean;
    /** Radix-compatible: `preventDefault()` keeps focus where the handler put it. */
    onCloseAutoFocus?: (event: Event) => void;
    /** Radix-compatible: `preventDefault()` keeps focus where the handler put it. */
    onOpenAutoFocus?: (event: Event) => void;
  };

/**
 * The data attributes of the panel. Radix gave the content no name of its own,
 * so an `aria-label` named it. ui-sdk labels it by the trigger, so this drops
 * that label when the caller names the panel.
 */
function nameAttributes(
  props: Pick<ContentProps, "aria-label" | "aria-labelledby">,
): (state: { open: boolean }) => DataAttributes {
  const hasOwnName =
    props["aria-label"] !== undefined && props["aria-labelledby"] === undefined;

  return (state) => ({
    ...openState(state),
    ...(hasOwnName ? { "aria-labelledby": undefined } : {}),
  });
}

/**
 * Popover panel. It renders as `role="dialog"`, so give it an accessible
 * name with `aria-label` or `aria-labelledby` (WAI-ARIA dialog pattern).
 */
const PopoverContent = /* @__PURE__ */ named(
  "PopoverContent",
  ({
    align = "center",
    asChild,
    children,
    className,
    deferPointerDownOutside: _deferPointerDownOutside,
    finalFocus,
    forceMount,
    initialFocus,
    material = "glass",
    onCloseAutoFocus,
    onEscapeKeyDown,
    onFocusOutside,
    onInteractOutside,
    onOpenAutoFocus,
    onPointerDownOutside,
    ref,
    side = "bottom",
    sideOffset = 4,
    ...props
  }: ContentProps) => {
    const anchor = React.use(AnchorContext)?.anchor ?? undefined;
    const { popper: popperProps, rest } = splitPopperProps(props);
    const [content, contentReference] = useLazyElementRef(ref);
    const popper = usePopper(
      {
        ...popperProps,
        align,
        alignOffset: rest.alignOffset,
        anchor,
        side,
        sideOffset,
      },
      SDK_COLLISION_PADDING,
      contentReference,
    );
    const slot = asChildProps({ asChild, children });
    useRegisterDismissHandlers({
      onEscapeKeyDown,
      onFocusOutside,
      onInteractOutside,
      onPointerDownOutside,
    });

    return (
      <PopoverContentPart
        align={align}
        anchor={anchor}
        className={cn(
          "vllnt-glass-floating vllnt-glass-dense z-50 w-72 rounded-md border p-4 text-popover-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring vllnt-radix-popover data-[state=open]:animate-in data-[closed]:animate-out data-[closed]:fade-out-0 data-[state=open]:fade-in-0 data-[closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
          className,
        )}
        collisionPadding={popper.collisionPadding}
        data-material={material}
        finalFocus={
          finalFocus ?? closeAutoFocus(onCloseAutoFocus, () => content.current)
        }
        initialFocus={
          initialFocus ?? openAutoFocus(() => content.current, onOpenAutoFocus)
        }
        keepMounted={forceMount}
        ref={popper.ref}
        render={withDataAttributes("div", nameAttributes(rest), slot.render)}
        side={side}
        sideOffset={sideOffset}
        {...rest}
      >
        {slot.children}
      </PopoverContentPart>
    );
  },
);

export { Popover, PopoverAnchor, PopoverContent, PopoverTrigger };
