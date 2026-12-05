"use client";

import * as React from "react";

import {
  Select as SelectRoot,
  SelectContent as SelectContentPart,
  SelectGroup as SelectGroupPart,
  SelectGroupLabel as SelectGroupLabelPart,
  SelectItem as SelectItemPart,
  SelectItemIndicator,
  SelectSeparator as SelectSeparatorPart,
  SelectTrigger as SelectTriggerPart,
  SelectValue as SelectValuePart,
} from "@ui-sdk/react/select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";

import type { MaterialProps } from "../../../lib/material";
import {
  createMountedContent,
  type MountedContent,
} from "../../../lib/mounted-content";
import { named } from "../../../lib/named";
import {
  asChildProps,
  type ButtonValueProps,
  type DataAttributes,
  openState,
  Slot,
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

/** What `SelectContent` takes from Radix; `onFocusOutside` was never part of it. */
type SelectDismissHandlers = Omit<DismissHandlers, "onFocusOutside">;

/**
 * What every Radix part took from the HTML props of its element, which the
 * ui-sdk parts' own types leave out. They go on to the element, as before.
 */
type InheritedDivProps = Pick<
  React.ComponentProps<"div">,
  "defaultValue" | "onChange" | "onSelect"
>;

type InheritedButtonProps = ButtonValueProps &
  Pick<React.ComponentProps<"button">, "onSelect">;

/** Radix reads an empty string as "nothing selected"; ui-sdk reads `null`. */
const toSelection = (value: string | undefined) =>
  value === "" ? null : value;

type SelectProps = {
  autoComplete?: string;
  children?: React.ReactNode;
  defaultOpen?: boolean;
  defaultValue?: string;
  /** Direction of the list: `SelectContent` carries it as `dir`. A `dir` on the content wins. */
  dir?: "ltr" | "rtl";
  disabled?: boolean;
  form?: string;
  name?: string;
  onOpenChange?: (open: boolean) => void;
  onValueChange?: (value: string) => void;
  open?: boolean;
  required?: boolean;
  value?: string;
};

type SlotProps = {
  asChild?: boolean;
  children?: React.ReactNode;
};

/**
 * Maps `asChild` onto a ui-sdk part like `asChildProps` does, and passes the
 * content through `fill`: the child element's own children with `asChild`,
 * the given children without. Keeps what `fill` adds, such as a chevron.
 */
function fillSlot(
  { asChild, children }: SlotProps,
  fill: (content: React.ReactNode) => React.ReactNode,
) {
  if (asChild && React.isValidElement<SlotProps>(children)) {
    return {
      children: undefined,
      render: React.cloneElement(
        children,
        undefined,
        fill(children.props.children),
      ),
    };
  }

  return { children: fill(children), render: undefined };
}

/** The children of an item, or of the element it renders with `asChild`. */
function itemContent({ asChild, children }: SlotProps) {
  return asChild && React.isValidElement<SlotProps>(children)
    ? children.props.children
    : children;
}

type ItemElementProps = SlotProps & { value?: unknown };

/** Reads the children of every item in `node`, by value, without mounting them. */
function collectItemContent(
  node: React.ReactNode,
  found: Map<string, React.ReactNode>,
) {
  React.Children.forEach(node, (child) => {
    if (!React.isValidElement<ItemElementProps>(child)) {
      return;
    }
    const { props, type } = child;
    if (typeof props.value === "string" && typeof type !== "string") {
      found.set(props.value, itemContent(props));
    } else {
      collectItemContent(props.children, found);
    }
  });

  return found;
}

type ItemContent = {
  /** What the items in the `Select` you wrote show, read before the list opens. */
  listed: ReadonlyMap<string, React.ReactNode>;
  /** What items show once the list has opened, which covers items a component of your own renders. */
  mounted: MountedContent;
};

/** The direction of the select, which its list carries as `dir`. */
const SelectDirectionContext = /* @__PURE__ */ React.createContext<
  "ltr" | "rtl" | undefined
>(undefined);

/**
 * What each item shows, by value. The list is not mounted while closed, so
 * the trigger reads the items' own children from here, as it did in Radix.
 */
const ItemContentContext = /* @__PURE__ */ React.createContext<ItemContent>({
  listed: new Map(),
  mounted: createMountedContent(),
});

/** Holds the value and the open state. Renders no element. */
const Select = /* @__PURE__ */ named(
  "Select",
  ({
    children,
    defaultValue,
    dir,
    onOpenChange,
    onValueChange,
    value,
    ...props
  }: SelectProps) => {
    const dismiss = useDismissRoot((open) => {
      onOpenChange?.(open);
    });
    const [mounted] = React.useState(createMountedContent);
    const content = React.useMemo(
      () => ({ listed: collectItemContent(children, new Map()), mounted }),
      [children, mounted],
    );

    return (
      <DismissContext value={dismiss.ref}>
        <SelectDirectionContext value={dir}>
          <ItemContentContext value={content}>
            <SelectRoot
              defaultValue={toSelection(defaultValue)}
              onOpenChange={dismiss.handleOpenChange}
              onValueChange={(next) => {
                onValueChange?.(next ?? "");
              }}
              value={toSelection(value)}
              {...props}
            >
              {children}
            </SelectRoot>
          </ItemContentContext>
        </SelectDirectionContext>
      </DismissContext>
    );
  },
);

type GroupProps = Omit<
  PlainClass<React.ComponentProps<typeof SelectGroupPart>>,
  "children" | "render"
> & {
  asChild?: boolean;
  children?: React.ReactNode;
};

const SelectGroup = /* @__PURE__ */ named(
  "SelectGroup",
  ({ asChild, children, ...props }: GroupProps) => {
    const slot = asChildProps({ asChild, children });

    return (
      <SelectGroupPart render={slot.render} {...props}>
        {slot.children}
      </SelectGroupPart>
    );
  },
);

type ValueProps = Omit<
  PlainClass<React.ComponentProps<typeof SelectValuePart>>,
  "children" | "placeholder" | "render"
> & {
  asChild?: boolean;
  children?: React.ReactNode;
  /** Shows until the user picks an item. Text or any element. */
  placeholder?: React.ReactNode;
} & Pick<
    React.ComponentProps<"span">,
    "defaultValue" | "onChange" | "onSelect"
  >;

/**
 * Keeps what the items show for `value` while the trigger shows that value,
 * after the list closes and its items unmount. Renders nothing.
 */
function HoldContent({
  mounted,
  value,
}: {
  mounted: MountedContent;
  value: string;
}) {
  React.useLayoutEffect(() => mounted.hold(value), [mounted, value]);

  return null;
}

/**
 * Shows the placeholder until the user picks an item. After that it shows
 * the children, else the item's own children, else the item's text.
 */
const SelectValue = /* @__PURE__ */ named(
  "SelectValue",
  ({ asChild, children, placeholder, ...props }: ValueProps) => {
    const slot = asChildProps({ asChild, children });
    const { children: content, render } = slot;
    const { listed, mounted } = React.use(ItemContentContext);
    React.useSyncExternalStore(
      mounted.subscribe,
      mounted.version,
      mounted.version,
    );

    return (
      <SelectValuePart
        placeholder={typeof placeholder === "string" ? placeholder : undefined}
        render={render}
        {...props}
      >
        {(state) => {
          if (state.placeholder) {
            return placeholder;
          }
          if (content !== undefined) {
            return content;
          }

          if (typeof state.value !== "string") {
            return state.label;
          }

          return (
            <>
              <HoldContent mounted={mounted} value={state.value} />
              {mounted.get(state.value) ??
                listed.get(state.value) ??
                state.label}
            </>
          );
        }}
      </SelectValuePart>
    );
  },
);

type TriggerProps = Omit<
  PlainClass<React.ComponentProps<typeof SelectTriggerPart>>,
  "children" | "render"
> & {
  asChild?: boolean;
  children?: React.ReactNode;
  ref?: React.Ref<HTMLButtonElement>;
} & InheritedButtonProps;

const SelectTrigger = /* @__PURE__ */ named(
  "SelectTrigger",
  ({ asChild, children, className, ref, ...props }: TriggerProps) => {
    const slot = fillSlot({ asChild, children }, (content) => (
      <>
        {content}
        <ChevronDown aria-hidden className="size-4 opacity-50" />
      </>
    ));

    return (
      <SelectTriggerPart
        className={cn(
          "flex h-10 min-h-[var(--target-min,1.5rem)] w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 aria-[invalid=true]:border-destructive disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1",
          className,
        )}
        ref={ref}
        render={withDataAttributes("button", openState, slot.render)}
        {...props}
      >
        {slot.children}
      </SelectTriggerPart>
    );
  },
);

/** The scrolling list inside the content, which the scroll buttons watch. */
const ViewportContext = /* @__PURE__ */ React.createContext<HTMLElement | null>(
  null,
);

/** How far the pointer resting on a scroll button moves the list, per tick. */
const AUTO_SCROLL_STEP = 28;
const AUTO_SCROLL_INTERVAL = 50;

/**
 * Whether the list can still scroll `direction`, plus the pointer handlers
 * that scroll it while the pointer rests on the button.
 */
function useScrollButton(direction: "down" | "up") {
  const viewport = React.use(ViewportContext);
  const [visible, setVisible] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setInterval> | undefined>(
    undefined,
  );

  React.useEffect(() => {
    if (!viewport) {
      return;
    }
    const update = () => {
      setVisible(
        direction === "up"
          ? viewport.scrollTop > 0
          : Math.ceil(viewport.scrollTop + viewport.clientHeight) <
              viewport.scrollHeight,
      );
    };
    update();
    viewport.addEventListener("scroll", update);
    const observer = new ResizeObserver(update);
    observer.observe(viewport);

    return () => {
      viewport.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [direction, viewport]);

  const stop = React.useCallback(() => {
    clearInterval(timer.current);
    timer.current = undefined;
  }, []);
  React.useEffect(() => stop, [stop]);

  const start = React.useCallback(() => {
    if (timer.current !== undefined || !viewport) {
      return;
    }
    timer.current = setInterval(() => {
      viewport.scrollTop +=
        direction === "up" ? -AUTO_SCROLL_STEP : AUTO_SCROLL_STEP;
    }, AUTO_SCROLL_INTERVAL);
  }, [direction, viewport]);

  return { start, stop, visible };
}

type ScrollButtonProps = React.ComponentPropsWithoutRef<"div"> & {
  asChild?: boolean;
  ref?: React.Ref<HTMLDivElement>;
};

const SCROLL_BUTTON_CLASS =
  "flex shrink-0 cursor-default items-center justify-center py-1";

const SelectScrollUpButton = /* @__PURE__ */ named(
  "SelectScrollUpButton",
  ({ asChild, className, ref, ...props }: ScrollButtonProps) => {
    const { start, stop, visible } = useScrollButton("up");
    const Component = asChild ? Slot : "div";

    return visible ? (
      <Component
        aria-hidden
        className={cn(SCROLL_BUTTON_CLASS, className)}
        onPointerLeave={stop}
        onPointerMove={start}
        ref={ref}
        {...props}
      >
        {asChild ? undefined : <ChevronUp className="size-4" />}
      </Component>
    ) : null;
  },
);

const SelectScrollDownButton = /* @__PURE__ */ named(
  "SelectScrollDownButton",
  ({ asChild, className, ref, ...props }: ScrollButtonProps) => {
    const { start, stop, visible } = useScrollButton("down");
    const Component = asChild ? Slot : "div";

    return visible ? (
      <Component
        aria-hidden
        className={cn(SCROLL_BUTTON_CLASS, className)}
        onPointerLeave={stop}
        onPointerMove={start}
        ref={ref}
        {...props}
      >
        {asChild ? undefined : <ChevronDown className="size-4" />}
      </Component>
    ) : null;
  },
);

/** The scrolling list of options, with the scroll buttons that watch it. */
function SelectViewport({
  children,
  popper,
}: {
  children: React.ReactNode;
  popper: boolean;
}) {
  const [viewport, setViewport] = React.useState<HTMLDivElement | null>(null);

  return (
    <ViewportContext value={viewport}>
      <SelectScrollUpButton />
      <div
        className={cn(
          "flex-1 overflow-y-auto overflow-x-hidden p-1",
          popper &&
            "h-[var(--radix-select-trigger-height)] w-full min-w-[var(--radix-select-trigger-width)]",
        )}
        data-radix-select-viewport=""
        ref={setViewport}
        role="presentation"
      >
        {children}
      </div>
      <SelectScrollDownButton />
    </ViewportContext>
  );
}

/**
 * The list of a `Select`, with the `dir` of the select unless the content has
 * one of its own, as Radix gave it.
 */
function DirectedContent({
  dir,
  ...props
}: React.ComponentProps<typeof SelectContentPart>) {
  const direction = React.use(SelectDirectionContext);

  return <SelectContentPart dir={dir ?? direction} {...props} />;
}

type ContentProps = MaterialProps &
  PopperProps &
  Omit<
    PlainClass<React.ComponentProps<typeof SelectContentPart>>,
    "children" | "collisionPadding" | "render"
  > &
  SelectDismissHandlers & {
    asChild?: boolean;
    children?: React.ReactNode;
    /** Keeps the content mounted while the list stays closed. */
    forceMount?: boolean;
    /** Radix-compatible: accepted, ui-sdk always returns focus to the trigger. */
    onCloseAutoFocus?: (event: Event) => void;
    position?: "item-aligned" | "popper";
    ref?: React.Ref<HTMLDivElement>;
  };

/** Moves a popper-placed list one step away from its trigger. */
const popperOffsetClass =
  "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1";

const SelectContent = /* @__PURE__ */ named(
  "SelectContent",
  ({
    align = "start",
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
    onCloseAutoFocus,
    onEscapeKeyDown,
    onInteractOutside,
    onPointerDownOutside,
    position = "popper",
    ref,
    side = "bottom",
    sideOffset = 0,
    sticky,
    updatePositionStrategy,
    ...props
  }: ContentProps) => {
    const slot = asChildProps({ asChild, children });
    const popper = position === "popper";
    const placement = usePopper(
      {
        align,
        alignOffset,
        avoidCollisions: popper ? avoidCollisions : undefined,
        collisionBoundary: popper ? collisionBoundary : undefined,
        collisionPadding: popper ? collisionPadding : undefined,
        hideWhenDetached: popper ? hideWhenDetached : undefined,
        side,
        sideOffset,
        sticky: popper ? sticky : undefined,
        updatePositionStrategy: popper ? updatePositionStrategy : undefined,
      },
      0,
      ref,
    );

    useRegisterDismissHandlers({
      onEscapeKeyDown,
      onInteractOutside,
      onPointerDownOutside,
    });

    return (
      <DirectedContent
        align={align}
        alignItemWithTrigger={!popper}
        alignOffset={alignOffset}
        className={cn(
          "vllnt-glass-floating vllnt-glass-dense relative z-50 bg-transparent p-0 flex max-h-96 min-w-[8rem] flex-col overflow-hidden rounded-md border text-popover-foreground vllnt-radix-select motion-safe:data-[state=open]:animate-in motion-safe:data-[closed]:animate-out data-[closed]:fade-out-0 data-[state=open]:fade-in-0 data-[closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
          popper && popperOffsetClass,
          className,
        )}
        collisionPadding={placement.collisionPadding}
        data-material={material}
        keepMounted={forceMount}
        ref={placement.ref}
        render={withDataAttributes("div", openState, slot.render)}
        side={side}
        sideOffset={sideOffset}
        {...props}
      >
        <SelectViewport popper={popper}>{slot.children}</SelectViewport>
      </DirectedContent>
    );
  },
);

type LabelProps = Omit<
  PlainClass<React.ComponentProps<typeof SelectGroupLabelPart>>,
  "children" | "render"
> & {
  asChild?: boolean;
  children?: React.ReactNode;
  ref?: React.Ref<HTMLDivElement>;
};

const SelectLabel = /* @__PURE__ */ named(
  "SelectLabel",
  ({ asChild, children, className, ref, ...props }: LabelProps) => {
    const slot = asChildProps({ asChild, children });

    return (
      <SelectGroupLabelPart
        className={cn("py-1.5 pl-8 pr-2 text-sm font-semibold", className)}
        ref={ref}
        render={slot.render}
        {...props}
      >
        {slot.children}
      </SelectGroupLabelPart>
    );
  },
);

const itemState = (state: { selected: boolean }): DataAttributes => ({
  "data-state": state.selected ? "checked" : "unchecked",
});

type ItemProps = Omit<
  PlainClass<React.ComponentProps<typeof SelectItemPart>>,
  "children" | "label" | "render" | "value"
> & {
  asChild?: boolean;
  children?: React.ReactNode;
  ref?: React.Ref<HTMLDivElement>;
  /**
   * The text typing finds, and the name a screen reader reads, when the
   * children aren't plain text. As in Radix, the trigger still shows the
   * item's own children, not this text.
   */
  textValue?: string;
  value: string;
} & InheritedDivProps;

const SelectItem = /* @__PURE__ */ named(
  "SelectItem",
  ({ asChild, children, className, ref, textValue, ...props }: ItemProps) => {
    const { mounted } = React.use(ItemContentContext);
    const { value } = props;
    const shown = itemContent({ asChild, children });
    React.useLayoutEffect(
      () => mounted.mount(value, shown),
      [mounted, shown, value],
    );
    const slot = fillSlot({ asChild, children }, (content) => (
      <>
        <span className="absolute left-2 flex size-3.5 items-center justify-center">
          <SelectItemIndicator>
            <Check className="size-4" />
          </SelectItemIndicator>
        </span>

        <span>{content}</span>
      </>
    ));

    return (
      <SelectItemPart
        className={cn(
          "relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
          className,
        )}
        label={textValue}
        ref={ref}
        render={withDataAttributes("div", itemState, slot.render)}
        {...props}
      >
        {slot.children}
      </SelectItemPart>
    );
  },
);

type SeparatorProps = Omit<
  PlainClass<React.ComponentProps<typeof SelectSeparatorPart>>,
  "render"
> & {
  asChild?: boolean;
  ref?: React.Ref<HTMLDivElement>;
};

const SelectSeparator = /* @__PURE__ */ named(
  "SelectSeparator",
  ({ asChild, children, className, ref, ...props }: SeparatorProps) => {
    const slot = asChildProps({ asChild, children });

    return (
      <SelectSeparatorPart
        className={cn("-m-1 h-px bg-border", className)}
        ref={ref}
        render={slot.render}
        {...props}
      >
        {slot.children}
      </SelectSeparatorPart>
    );
  },
);

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
};
