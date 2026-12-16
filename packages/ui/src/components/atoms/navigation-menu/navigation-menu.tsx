"use client";

import * as React from "react";

import {
  NavigationMenu as NavigationMenuRoot,
  NavigationMenuContent as NavigationMenuContentPart,
  NavigationMenuIndicator as NavigationMenuIndicatorPart,
  NavigationMenuItem as NavigationMenuItemPart,
  NavigationMenuLink as NavigationMenuLinkPart,
  NavigationMenuList as NavigationMenuListPart,
  NavigationMenuTrigger as NavigationMenuTriggerPart,
  NavigationMenuViewport as NavigationMenuViewportPart,
} from "@ui-sdk/react/navigation-menu";
import { ChevronDown } from "lucide-react";

import { asChildRoot } from "../../../lib/as-child-root";
import {
  type ElementValue,
  elementValueText,
  type OmittedElementProps,
  withButtonAttributes,
} from "../../../lib/html-props";
import { named } from "../../../lib/named";
import type { AsChildProps, NarrowPartProps } from "../../../lib/ui-sdk";
import {
  asChildProps,
  type DataAttributes,
  openState,
  useElementRef,
  withDataAttributes,
} from "../../../lib/ui-sdk";
import {
  type DismissDetails,
  type DismissHandlers,
  runDismissHandlers,
  useTouchPressRecord,
} from "../../../lib/ui-sdk-dismiss";
import { cn } from "../../../lib/utils";
import { cva } from "../../../lib/variants";

type RootState = {
  /** The root element, where the viewport lines up. */
  anchor: HTMLElement | null;
  /** Records whether the pressed link's `onSelect` called `preventDefault()`. */
  markLink: (prevented: boolean) => void;
  /** Hands a content's dismissal callbacks to the root; returns the undo. */
  register: (entry: ContentEntry) => () => void;
};

type ContentEntry = { dismiss: DismissHandlers; element: HTMLElement | null };

const RootContext = /* @__PURE__ */ React.createContext<null | RootState>(null);

type RootProps = AsChildProps &
  Omit<
    NarrowPartProps<React.ComponentProps<typeof NavigationMenuRoot>>,
    "defaultValue" | "onValueChange" | "value"
  > &
  Omit<OmittedElementProps<"nav">, "defaultValue"> & {
    /**
     * `"manual"` opens a panel on a press and ignores a hover, so
     * `delayDuration` has no effect. `"automatic"` also opens it on a hover.
     * When you set it, it wins over `openOnHover`.
     */
    activationMode?: "automatic" | "manual";
    defaultValue?: string;
    /** Milliseconds the pointer rests on a trigger before its panel opens. */
    delayDuration?: number;
    /** Radix-compatible: accepted, ui-sdk follows the document direction. */
    dir?: "ltr" | "rtl";
    /** Called with the open item's value, and `""` once no panel stays open. */
    onValueChange?: (value: string) => void;
    ref?: React.Ref<HTMLElement>;
    /** Radix-compatible: accepted, ui-sdk decides when a quick return skips the delay. */
    skipDelayDuration?: number;
    /** Value of the open item, `""` for none. */
    value?: string;
  };

const toValue = (value: string | undefined) => (value === "" ? null : value);

/**
 * What the root keeps for its parts: the content that is open and its Radix
 * dismissal callbacks, and whether a pressed link asked to keep the menu open.
 */
function useRootState(
  anchor: HTMLElement | null,
  onValueChange?: (value: string) => void,
) {
  const entriesRef = React.useRef(new Set<ContentEntry>());
  const linkPreventedRef = React.useRef(false);
  useTouchPressRecord();
  const state = React.useMemo<RootState>(
    () => ({
      anchor,
      markLink(prevented) {
        linkPreventedRef.current = prevented;
      },
      register(entry) {
        entriesRef.current.add(entry);

        return () => {
          entriesRef.current.delete(entry);
        };
      },
    }),
    [anchor],
  );
  const handleValueChange = (
    next: null | string,
    details: DismissDetails,
  ): void => {
    if (next === null) {
      if (details.reason === "link-press") {
        if (linkPreventedRef.current) {
          details.cancel();
        }
      } else {
        const open = [...entriesRef.current].find((entry) =>
          entry.element?.matches("[data-open]"),
        );
        runDismissHandlers(open?.dismiss ?? {}, details);
      }
    }
    linkPreventedRef.current = false;
    if (!details.canceled) {
      onValueChange?.(next ?? "");
    }
  };

  return { handleValueChange, state };
}

const NavigationMenu = /* @__PURE__ */ named(
  "NavigationMenu",
  ({
    activationMode,
    asChild,
    children,
    className,
    defaultValue,
    delayDuration = 200,
    dir,
    onValueChange,
    openOnHover,
    ref,
    skipDelayDuration,
    value,
    ...props
  }: RootProps) => {
    const root = asChildRoot(asChild, children);
    const [anchor, anchorRef] = useElementRef<HTMLElement>(ref);
    const { handleValueChange, state } = useRootState(anchor, onValueChange);

    return (
      <RootContext value={state}>
        <NavigationMenuRoot
          aria-label="Main"
          className={cn(
            "relative z-10 flex max-w-max flex-1 items-center justify-center",
            className,
          )}
          closeDelay={150}
          defaultValue={toValue(defaultValue)}
          delay={delayDuration}
          onValueChange={handleValueChange}
          openOnHover={
            activationMode === undefined
              ? openOnHover
              : activationMode !== "manual"
          }
          ref={anchorRef}
          render={root.render}
          value={toValue(value)}
          {...props}
        >
          {root.content}
          <NavigationMenuViewport />
        </NavigationMenuRoot>
      </RootContext>
    );
  },
);

type ListProps = AsChildProps &
  NarrowPartProps<React.ComponentProps<typeof NavigationMenuListPart>> & {
    ref?: React.Ref<HTMLUListElement>;
  };

const NavigationMenuList = /* @__PURE__ */ named(
  "NavigationMenuList",
  ({ asChild, children, className, ...props }: ListProps) => {
    const slot = asChildProps({ asChild, children });

    return (
      <NavigationMenuListPart
        className={cn(
          "group flex flex-1 list-none items-center justify-center space-x-1",
          className,
        )}
        render={slot.render}
        {...props}
      >
        {slot.children}
      </NavigationMenuListPart>
    );
  },
);

type ItemProps = AsChildProps &
  NarrowPartProps<React.ComponentProps<typeof NavigationMenuItemPart>> &
  OmittedElementProps<"li"> & {
    ref?: React.Ref<HTMLLIElement>;
  };

const NavigationMenuItem = /* @__PURE__ */ named(
  "NavigationMenuItem",
  ({ asChild, children, className, ...props }: ItemProps) => {
    const slot = asChildProps({ asChild, children });

    return (
      <NavigationMenuItemPart
        className={className}
        render={slot.render}
        {...props}
      >
        {slot.children}
      </NavigationMenuItemPart>
    );
  },
);

const navigationMenuTriggerStyle = /* @__PURE__ */ cva(
  "group inline-flex h-10 w-max items-center justify-center rounded-md bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus:outline-none disabled:pointer-events-none disabled:opacity-50 data-[active]:bg-accent/50 data-[state=open]:bg-accent/50",
);

type TriggerProps = AsChildProps &
  Omit<
    NarrowPartProps<React.ComponentProps<typeof NavigationMenuTriggerPart>>,
    "value"
  > & {
    ref?: React.Ref<HTMLButtonElement>;
    /**
     * The button's `value` attribute, as in 0.3.0. It never names the item the
     * trigger opens: that is the `NavigationMenuItem` it sits in.
     */
    value?: ElementValue;
  };

const NavigationMenuTrigger = /* @__PURE__ */ named(
  "NavigationMenuTrigger",
  ({ asChild, children, className, value, ...props }: TriggerProps) => {
    const slot = asChildProps({ asChild, children });

    return (
      <NavigationMenuTriggerPart
        className={cn(navigationMenuTriggerStyle(), "group", className)}
        render={withButtonAttributes(
          { value: elementValueText(value) },
          withDataAttributes("button", openState, slot.render),
        )}
        {...props}
      >
        {slot.children}{" "}
        <ChevronDown
          aria-hidden="true"
          className="relative top-[1px] ml-1 size-3 transition duration-200 group-data-[state=open]:rotate-180"
        />
      </NavigationMenuTriggerPart>
    );
  },
);

const contentState = (state: { open: boolean }): DataAttributes =>
  openState(state);

type ContentProps = AsChildProps &
  DismissHandlers &
  NarrowPartProps<
    Omit<
      React.ComponentProps<typeof NavigationMenuContentPart>,
      "hiddenUntilFound" | "keepMounted"
    >
  > &
  OmittedElementProps<"div"> & {
    /** Radix-compatible, no effect: the Radix of 0.3.0 never read it. */
    deferPointerDownOutside?: boolean;
    /** Keeps the content in the page while its item stays closed. */
    forceMount?: boolean;
    ref?: React.Ref<HTMLDivElement>;
  };

const NavigationMenuContent = /* @__PURE__ */ named(
  "NavigationMenuContent",
  ({
    asChild,
    children,
    className,
    deferPointerDownOutside: _deferPointerDownOutside,
    forceMount,
    onEscapeKeyDown,
    onFocusOutside,
    onInteractOutside,
    onPointerDownOutside,
    ref,
    ...props
  }: ContentProps) => {
    const slot = asChildProps({ asChild, children });
    const root = React.use(RootContext);
    const [element, elementRef] = useElementRef(ref);
    React.useEffect(
      () =>
        root?.register({
          dismiss: {
            onEscapeKeyDown,
            onFocusOutside,
            onInteractOutside,
            onPointerDownOutside,
          },
          element,
        }),
      [
        element,
        onEscapeKeyDown,
        onFocusOutside,
        onInteractOutside,
        onPointerDownOutside,
        root,
      ],
    );

    return (
      <NavigationMenuContentPart
        className={cn(
          "left-0 top-0 w-full data-[motion^=from-]:animate-in data-[motion^=to-]:animate-out data-[motion^=from-]:fade-in data-[motion^=to-]:fade-out data-[motion=from-end]:slide-in-from-right-52 data-[motion=from-start]:slide-in-from-left-52 data-[motion=to-end]:slide-out-to-right-52 data-[motion=to-start]:slide-out-to-left-52 md:absolute md:w-auto",
          className,
        )}
        keepMounted={forceMount}
        ref={elementRef}
        render={withDataAttributes("div", contentState, slot.render)}
        {...props}
      >
        {slot.children}
      </NavigationMenuContentPart>
    );
  },
);

type LinkProps = AsChildProps &
  Omit<
    NarrowPartProps<React.ComponentProps<typeof NavigationMenuLinkPart>>,
    "current" | "onSelect"
  > & {
    /** Marks the link of the current page. */
    active?: boolean;
    /** Runs on a press of the link; `preventDefault()` keeps the menu open. */
    onSelect?: (event: Event) => void;
    ref?: React.Ref<HTMLAnchorElement>;
  };

const NavigationMenuLink = /* @__PURE__ */ named(
  "NavigationMenuLink",
  ({ active, asChild, children, onClick, onSelect, ...props }: LinkProps) => {
    const slot = asChildProps({ asChild, children });
    const root = React.use(RootContext);
    const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
      onClick?.(event);
      const selection = new Event("navigationMenu.linkSelect", {
        bubbles: true,
        cancelable: true,
      });
      onSelect?.(selection);
      root?.markLink(selection.defaultPrevented);
    };

    return (
      <NavigationMenuLinkPart
        current={active}
        onClick={handleClick}
        render={withDataAttributes(
          "a",
          () => ({ "data-active": active ? "" : undefined }),
          slot.render,
        )}
        {...props}
      >
        {slot.children}
      </NavigationMenuLinkPart>
    );
  },
);

type ViewportProps = AsChildProps &
  NarrowPartProps<React.ComponentProps<typeof NavigationMenuViewportPart>> & {
    /** Radix-compatible: accepted, ui-sdk unmounts the viewport while closed. */
    forceMount?: true;
    ref?: React.Ref<HTMLDivElement>;
  };

const NavigationMenuViewport = /* @__PURE__ */ named(
  "NavigationMenuViewport",
  ({
    align = "start",
    asChild,
    children,
    className,
    collisionPadding = 0,
    forceMount: _forceMount,
    side = "bottom",
    sideOffset = 6,
    ...props
  }: ViewportProps) => {
    const slot = asChildProps({ asChild, children });
    const root = React.use(RootContext);

    return (
      <NavigationMenuViewportPart
        align={align}
        anchor={root?.anchor}
        className={cn(
          "origin-top-center h-[var(--radix-navigation-menu-viewport-height)] w-full overflow-hidden p-0 rounded-md border bg-popover text-popover-foreground shadow-lg [--radix-navigation-menu-viewport-height:calc(var(--viewport-height)_-_2px)] [--radix-navigation-menu-viewport-width:calc(var(--viewport-width)_-_2px)] data-[state=open]:animate-in data-[closed]:animate-out data-[closed]:zoom-out-95 data-[state=open]:zoom-in-90 md:w-[var(--radix-navigation-menu-viewport-width)]",
          className,
        )}
        collisionPadding={collisionPadding}
        render={withDataAttributes("div", openState, slot.render)}
        side={side}
        sideOffset={sideOffset}
        {...props}
      >
        {slot.children}
      </NavigationMenuViewportPart>
    );
  },
);

const indicatorState = (state: { open: boolean }): DataAttributes => ({
  "data-state": state.open ? "visible" : "hidden",
});

type IndicatorProps = AsChildProps &
  NarrowPartProps<React.ComponentProps<typeof NavigationMenuIndicatorPart>> & {
    /** Radix-compatible: accepted, ui-sdk keeps the indicator mounted. */
    forceMount?: true;
    ref?: React.Ref<HTMLDivElement>;
  };

const NavigationMenuIndicator = /* @__PURE__ */ named(
  "NavigationMenuIndicator",
  ({
    asChild,
    children,
    className,
    forceMount: _forceMount,
    ...props
  }: IndicatorProps) => {
    const slot = asChildProps({ asChild, children });

    return (
      <NavigationMenuIndicatorPart
        className={cn(
          "absolute left-[var(--active-item-left)] top-full z-[1] flex h-1.5 w-[var(--active-item-width)] items-end justify-center overflow-hidden data-[state=hidden]:opacity-0 data-[state=visible]:animate-in data-[state=hidden]:animate-out data-[state=hidden]:fade-out data-[state=visible]:fade-in",
          className,
        )}
        render={withDataAttributes("div", indicatorState, slot.render)}
        {...props}
      >
        <div className="relative top-[60%] size-2 rotate-45 rounded-tl-sm bg-border shadow-md" />
      </NavigationMenuIndicatorPart>
    );
  },
);

export {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
  NavigationMenuViewport,
};
