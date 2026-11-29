"use client";

import * as React from "react";

import type { ResizableHandleState } from "@ui-sdk/core/resizable";
import {
  createResizableController,
  Resizable,
  ResizableHandle as ResizableHandlePart,
  ResizablePanel as ResizablePanelPart,
} from "@ui-sdk/react/resizable";
import { GripVertical } from "lucide-react";

import { named } from "../../../lib/named";
import { assignRef, withDataAttributes } from "../../../lib/ui-sdk";
import { cn } from "../../../lib/utils";

/**
 * The types of the resizable API. They mirror the names and shapes of
 * react-resizable-panels 4, which 0.3.0 wrapped, so code written against its
 * types keeps compiling.
 */

type SdkGroupProps = React.ComponentProps<typeof Resizable>;
type SdkPanelProps = React.ComponentProps<typeof ResizablePanelPart>;
type SdkHandleProps = React.ComponentProps<typeof ResizableHandlePart>;

/** What ui-sdk hands `onLayoutChange` after the layout: why it changed, and how to stop it. */
type LayoutChangeDetails = Parameters<
  NonNullable<SdkGroupProps["onLayoutChange"]>
>[1];

/** Each panel's size in percent, by panel id. */
type Layout = Record<string, number>;

/**
 * A size as react-resizable-panels read it: a number is pixels, a string
 * without a unit is a percentage, and `"%"`, `"px"`, `"em"`, `"rem"`, `"vh"` and
 * `"vw"` say what they are.
 */
type PanelSizeInput = number | string;

/** A panel's size in both units. */
type PanelSize = {
  asPercentage: number;
  inPixels: number;
};

/** What `onLayoutChanged` gets after the layout. */
type LayoutChangedMeta = {
  /** Whether a pointer or a key moved the handle, and not code. */
  isUserInteraction: boolean;
  /** The layout before the panels' bounds applied. Here, the same as the layout. */
  requestedLayout?: Layout;
};

/** Called with a panel's size when it changes, and once when the group first lays out. */
type ResizeHandler = (
  size: PanelSize,
  id: number | string | undefined,
  previous: PanelSize | undefined,
) => void;

/** Reads and sets the whole layout. What `groupRef` holds. */
type GroupImperativeHandle = {
  /** Each panel's size in percent, by id. */
  getLayout: () => Layout;
  /** Sets the sizes of the panels it names, and returns the layout that resulted. */
  setLayout: (layout: Layout) => Layout;
};

/** Resizes one panel from outside. What `panelRef` holds. */
type PanelImperativeHandle = {
  /** Collapses a collapsible panel to its `collapsedSize`. */
  collapse: () => void;
  /** Expands a collapsed panel to the size it had. */
  expand: () => void;
  getSize: () => PanelSize;
  isCollapsed: () => boolean;
  /** Sets the size: a number is pixels, a string without a unit is a percentage. */
  resize: (size: PanelSizeInput) => void;
};

type GroupProps = Omit<
  SdkGroupProps,
  "defaultLayout" | "id" | "onLayoutChange"
> & {
  /** Each panel's size in percent at first, by panel id. Panels without an entry use their `defaultSize`. */
  defaultLayout?: Layout;
  /** The direction the panels lay out in. Same as `orientation`. */
  direction?: "horizontal" | "vertical";
  /** Accepted, and ignored: ui-sdk sets the resize cursor itself. */
  disableCursor?: boolean;
  /** Gets the group's element. */
  elementRef?: React.Ref<HTMLDivElement>;
  /** Reads and sets the layout from outside. */
  groupRef?: React.Ref<GroupImperativeHandle>;
  /** The element's id, and its `data-testid` when you set none. */
  id?: number | string;
  /** Runs while the layout changes, with the layout by panel id. */
  onLayoutChange?: (layout: Layout, details: LayoutChangeDetails) => void;
  /** Runs once an interaction that changed the layout ends. For saving. */
  onLayoutChanged?: (layout: Layout, meta: LayoutChangedMeta) => void;
  /** Accepted, and ignored: ui-sdk sizes the hit area of a handle itself. */
  resizeTargetMinimumSize?: { coarse: number; fine: number };
};

type PanelProps = Omit<
  SdkPanelProps,
  "collapsedSize" | "defaultSize" | "id" | "maxSize" | "minSize" | "onResize"
> & {
  /** The size a collapsible panel collapses to. */
  collapsedSize?: PanelSizeInput;
  /** Accepted, and ignored: ui-sdk sets the point where a panel collapses. */
  collapsedThreshold?: PanelSizeInput;
  /** Where the panel starts. */
  defaultSize?: PanelSizeInput;
  /** Locks the panel's size against a drag, directly or through the panel next to it. */
  disabled?: boolean;
  /** Gets the panel's element. */
  elementRef?: React.Ref<HTMLDivElement>;
  /** Accepted, and ignored: ui-sdk keeps a panel's percentage when the group resizes. */
  groupResizeBehavior?: "preserve-pixel-size" | "preserve-relative-size";
  /** The element's id, and its `data-testid` when you set none. */
  id?: number | string;
  /** The panel's largest size. */
  maxSize?: PanelSizeInput;
  /** The panel's smallest size while open. */
  minSize?: PanelSizeInput;
  /** Runs when the panel's size changes, and once when the group first lays out. */
  onResize?: ResizeHandler;
  /** Resizes the panel from outside. */
  panelRef?: React.Ref<PanelImperativeHandle>;
};

type HandleProps = Omit<SdkHandleProps, "id"> & {
  /** Stops a double-click from resetting the panel next to the handle to its `defaultSize`. */
  disableDoubleClick?: boolean;
  /** Gets the handle's element. */
  elementRef?: React.Ref<HTMLDivElement>;
  /** The element's id, and its `data-testid` when you set none. */
  id?: number | string;
  /** Shows a grip on the handle. */
  withHandle?: boolean;
};

type SdkSize = NonNullable<
  React.ComponentProps<typeof ResizablePanelPart>["minSize"]
>;

type Viewport = {
  height: number;
  width: number;
};

const SIZE = /^(-?\d*\.?\d+)\s*(px|%|rem|em|vh|vw)?$/;
const VIEWPORT_UNIT = /v[hw]\s*$/;

/**
 * A size in ui-sdk's units. A number is pixels and a string without a unit is a
 * percentage, as in react-resizable-panels. `em` reads as `rem`, and `vh` and
 * `vw` become pixels of the current viewport.
 */
function toSdkSize(
  size: PanelSizeInput | undefined,
  viewport: Viewport,
): SdkSize | undefined {
  if (typeof size === "number") {
    return `${size}px`;
  }
  if (size === undefined) {
    return undefined;
  }
  const match = SIZE.exec(size.trim());
  if (!match) {
    return undefined;
  }
  const amount = Number(match[1]);
  const unit = match[2] ?? "%";
  if (unit === "em" || unit === "rem") {
    return `${amount}rem`;
  }
  if (unit === "vh") {
    return `${(amount * viewport.height) / 100}px`;
  }
  if (unit === "vw") {
    return `${(amount * viewport.width) / 100}px`;
  }
  return unit === "px" ? `${amount}px` : `${amount}%`;
}

function currentViewport(): Viewport {
  return { height: window.innerHeight, width: window.innerWidth };
}

function subscribeToViewport(onChange: () => void): () => void {
  window.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("resize", onChange);
  };
}

const unsubscribe = (): void => undefined;

const ignoreViewport = (): (() => void) => unsubscribe;

function readViewport(): string {
  const { height, width } = currentViewport();
  return `${width}x${height}`;
}

/** Whether any of the sizes is in `vh` or `vw`, so the panel has to follow the window. */
function usesViewport(sizes: (PanelSizeInput | undefined)[]): boolean {
  return sizes.some(
    (size) => typeof size === "string" && VIEWPORT_UNIT.test(size),
  );
}

/** The viewport's size, followed while `active`, so other panels do not render on every resize. */
function useViewport(active: boolean): Viewport {
  const key = React.useSyncExternalStore(
    active ? subscribeToViewport : ignoreViewport,
    readViewport,
    () => "0x0",
  );
  return React.useMemo(() => {
    const [width = 0, height = 0] = key.split("x").map(Number);
    return { height, width };
  }, [key]);
}

const GROUP = '[data-slot="resizable"]';
const PANEL = '[data-slot="resizable-panel"]';

/** The panels of a group, in the order they lay out. Panels of a nested group do not count. */
function panelsOf(root: HTMLElement | null): HTMLElement[] {
  const panels = root ? [...root.querySelectorAll<HTMLElement>(PANEL)] : [];
  return panels.filter((panel) => panel.parentElement?.closest(GROUP) === root);
}

/** A layout in panel order as one keyed by panel id. */
function layoutById(
  root: HTMLElement | null,
  layout: readonly number[],
): Layout {
  return Object.fromEntries(
    panelsOf(root).map((panel, index): [string, number] => [
      panel.id,
      layout[index] ?? 0,
    ]),
  );
}

/** The length of an element along the axis the group lays out on. */
function lengthOf(element: HTMLElement, root: HTMLElement | null): number {
  const { height, width } = element.getBoundingClientRect();
  return root?.getAttribute("data-orientation") === "vertical" ? height : width;
}

/** A panel's size: its percentage in the layout and its length on the page. */
function sizeOf(
  panel: HTMLElement | null,
  root: HTMLElement | null,
  layout: readonly number[],
): PanelSize {
  const index = panel ? panelsOf(root).indexOf(panel) : -1;
  return {
    asPercentage: layout[index] ?? 0,
    inPixels: panel ? lengthOf(panel, root) : 0,
  };
}

const sameSize = (a: PanelSize, b: PanelSize): boolean =>
  a.asPercentage === b.asPercentage && a.inPixels === b.inPixels;

/** What a panel tells its group about itself, for the group's callbacks and its handles. */
type PanelEntry = {
  defaultSize?: PanelSizeInput;
  id?: number | string;
  onResize?: ResizeHandler;
  previous?: PanelSize;
};

type ResizableContextValue = {
  /** Moves the panels. The group's own, unless its `controller` prop gave one. */
  controller: ReturnType<typeof createResizableController>;
  defaultLayout?: Layout;
  panels: Map<string, PanelEntry>;
  root: React.RefObject<HTMLDivElement | null>;
  /** Makes handles look at the panels next to them again. */
  touch: () => void;
  /** Changes with every `touch`. */
  version: number;
};

const noop = (): undefined => undefined;

/** What a panel or handle outside any group sees: a controller with no panels. */
const detached: ResizableContextValue = {
  controller: /* @__PURE__ */ createResizableController(),
  panels: new Map(),
  root: React.createRef<HTMLDivElement>(),
  touch: noop,
  version: 0,
};

const ResizableContext = React.createContext<ResizableContextValue>(detached);

/** The group a panel or handle is in. */
function useResizableContext(): ResizableContextValue {
  return React.useContext(ResizableContext);
}

/**
 * An element of a group, kept in `element` and handed to the author's `ref`
 * and `elementRef`.
 */
function useElement<T extends HTMLElement>(
  ref: React.Ref<T> | undefined,
  elementRef: React.Ref<T> | undefined,
): { element: React.RefObject<null | T>; setElement: React.RefCallback<T> } {
  const element = React.useRef<null | T>(null);
  const setElement = React.useCallback(
    (node: null | T): void => {
      element.current = node;
      assignRef(ref, node);
      assignRef(elementRef, node);
    },
    [elementRef, ref],
  );
  return { element, setElement };
}

/** Tells each panel with an `onResize` its size, once the size changes. */
function reportSizes(
  panels: Map<string, PanelEntry>,
  root: HTMLElement | null,
  layout: readonly number[],
): void {
  if (layout.length === 0) {
    return;
  }
  panelsOf(root).forEach((panel) => {
    const entry = panels.get(panel.id);
    const size = sizeOf(panel, root, layout);
    if (entry && !(entry.previous && sameSize(entry.previous, size))) {
      panels.set(panel.id, { ...entry, previous: size });
      entry.onResize?.(size, entry.id, entry.previous);
    }
  });
}

/** What `panelRef` holds: this panel's end of the group's controller. */
function usePanelHandle(
  panelRef: PanelProps["panelRef"],
  key: string,
  element: React.RefObject<HTMLDivElement | null>,
): void {
  const { controller, root } = useResizableContext();
  React.useImperativeHandle(
    panelRef,
    (): PanelImperativeHandle => ({
      collapse: () => {
        controller.collapse(key);
      },
      expand: () => {
        controller.expand(key);
      },
      getSize: () =>
        sizeOf(element.current, root.current, controller.getLayout()),
      isCollapsed: () => controller.isCollapsed(key),
      resize: (size) => {
        const next = toSdkSize(size, currentViewport());
        if (next !== undefined) {
          controller.resize(key, next);
        }
      },
    }),
    [controller, element, key, root],
  );
}

/** Tells the group what it needs from this panel, as it renders. */
function usePanelEntry(
  key: string,
  {
    defaultSize,
    id,
    onResize,
  }: Pick<PanelProps, "defaultSize" | "id" | "onResize">,
): void {
  const { panels } = useResizableContext();
  React.useEffect(() => {
    panels.set(key, {
      defaultSize,
      id,
      onResize,
      previous: panels.get(key)?.previous,
    });
  });
  React.useEffect(
    () => () => {
      panels.delete(key);
    },
    [key, panels],
  );
}

/** Has the handles next to a panel look at it again once its `disabled` changes. */
function useTouchOnDisabled(disabled: boolean): void {
  const { touch } = useResizableContext();
  const before = React.useRef(disabled);
  React.useLayoutEffect(() => {
    if (before.current !== disabled) {
      before.current = disabled;
      touch();
    }
  }, [disabled, touch]);
}

const ResizablePanel = /* @__PURE__ */ named(
  "ResizablePanel",
  ({
    className,
    collapsedSize,
    collapsedThreshold,
    defaultSize,
    disabled = false,
    elementRef,
    groupResizeBehavior,
    id,
    maxSize,
    minSize,
    onResize,
    panelRef,
    ref,
    ...props
  }: PanelProps) => {
    const { defaultLayout } = useResizableContext();
    const generated = React.useId();
    const key = id === undefined ? generated : String(id);
    const { element, setElement } = useElement(ref, elementRef);
    const viewport = useViewport(
      usesViewport([collapsedSize, defaultSize, maxSize, minSize]),
    );
    const fromLayout = defaultLayout?.[key];
    usePanelEntry(key, { defaultSize, id, onResize });
    usePanelHandle(panelRef, key, element);
    useTouchOnDisabled(disabled);
    return (
      <ResizablePanelPart
        className={cn("overflow-auto", className)}
        collapsedSize={toSdkSize(collapsedSize, viewport)}
        data-disabled={disabled || undefined}
        data-panel
        data-testid={id === undefined ? undefined : key}
        defaultSize={
          fromLayout === undefined
            ? toSdkSize(defaultSize, viewport)
            : `${fromLayout}%`
        }
        id={key}
        maxSize={toSdkSize(maxSize, viewport)}
        minSize={toSdkSize(minSize, viewport)}
        ref={setElement}
        {...props}
      />
    );
  },
);

const HANDLE = '[data-slot="resizable-handle"]';

/** What `data-separator` says about a handle, as react-resizable-panels named it. */
function separatorOf(state: ResizableHandleState, focused: boolean): string {
  if (state.disabled) {
    return "disabled";
  }
  if (state.dragging) {
    return "active";
  }
  if (focused) {
    return "focus";
  }
  return state.hovering ? "hover" : "inactive";
}

/** Whether a panel next to a handle stops it from moving. */
function isLockedPanel(side: Element | null | undefined): boolean {
  return !!side?.matches('[data-slot="resizable-panel"][data-disabled]');
}

/** Whether a panel next to the handle has `disabled`, which locks the handle. */
function useNeighbourLock(
  element: React.RefObject<HTMLElement | null>,
  version: number,
): boolean {
  const [locked, setLocked] = React.useState(false);
  React.useLayoutEffect(() => {
    const handle = element.current;
    setLocked(
      isLockedPanel(handle?.previousElementSibling) ||
        isLockedPanel(handle?.nextElementSibling),
    );
  }, [element, version]);
  return locked;
}

/** The first panel next to the handle that has a `defaultSize`. */
function firstWithDefault(
  handle: Element,
  panels: ReadonlyMap<string, PanelEntry>,
): undefined | { defaultSize: PanelSizeInput; key: string } {
  const found = [
    handle.previousElementSibling,
    handle.nextElementSibling,
  ].flatMap((side) => {
    const defaultSize = side ? panels.get(side.id)?.defaultSize : undefined;
    return side && defaultSize !== undefined
      ? [{ defaultSize, key: side.id }]
      : [];
  });
  return found[0];
}

/** Moves focus to the next separator of the group that is not disabled, or the one before with Shift. */
function cycleFocus(
  event: React.KeyboardEvent<HTMLElement>,
  root: HTMLElement | null,
): void {
  const separators = [...(root?.querySelectorAll<HTMLElement>(HANDLE) ?? [])]
    .filter((separator) => separator.closest(GROUP) === root)
    .filter((separator) => !separator.hasAttribute("data-disabled"));
  const index = separators.indexOf(event.currentTarget);
  if (index === -1) {
    return;
  }
  event.preventDefault();
  const step = event.shiftKey ? -1 : 1;
  separators[(index + step + separators.length) % separators.length]?.focus({
    preventScroll: true,
  });
}

/** Puts the first panel next to the handle back to its `defaultSize`. */
function resetNeighbour(
  handle: Element,
  panels: ReadonlyMap<string, PanelEntry>,
  controller: ResizableContextValue["controller"],
): void {
  const target = firstWithDefault(handle, panels);
  const size = target && toSdkSize(target.defaultSize, currentViewport());
  if (target && size) {
    controller.resize(target.key, size);
  }
}

function Grip(): React.JSX.Element {
  return (
    <div className="z-10 flex h-4 w-3 items-center justify-center rounded-sm border bg-border">
      <GripVertical className="size-2.5" />
    </div>
  );
}

const ResizableHandle = /* @__PURE__ */ named(
  "ResizableHandle",
  ({
    className,
    disabled = false,
    disableDoubleClick = false,
    elementRef,
    id,
    onBlur,
    onDoubleClick,
    onFocus,
    onKeyDown,
    ref,
    render,
    withHandle,
    ...props
  }: HandleProps) => {
    const { controller, panels, root, version } = useResizableContext();
    const { element, setElement } = useElement(ref, elementRef);
    const locked = useNeighbourLock(element, version);
    const [focused, setFocused] = React.useState(false);
    return (
      <ResizableHandlePart
        aria-label="Resize"
        className={cn(
          "relative flex w-px items-center justify-center bg-border after:absolute after:inset-y-0 after:left-1/2 after:w-1 after:-translate-x-1/2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-1 data-[orientation=vertical]:h-px data-[orientation=vertical]:w-full data-[orientation=vertical]:after:left-0 data-[orientation=vertical]:after:h-1 data-[orientation=vertical]:after:w-full data-[orientation=vertical]:after:-translate-y-1/2 data-[orientation=vertical]:after:translate-x-0 data-[orientation=vertical]:[&>div]:rotate-90",
          className,
        )}
        data-testid={id === undefined ? undefined : String(id)}
        disabled={disabled || locked}
        id={id === undefined ? undefined : String(id)}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        onDoubleClick={(event) => {
          onDoubleClick?.(event);
          if (event.defaultPrevented) {
            return;
          }
          event.preventDefault();
          if (!disableDoubleClick && !disabled && !locked) {
            resetNeighbour(event.currentTarget, panels, controller);
          }
        }}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.key === "F6" && !event.defaultPrevented) {
            cycleFocus(event, root.current);
          }
        }}
        ref={setElement}
        render={withDataAttributes(
          "div",
          (state: ResizableHandleState) => ({
            "data-separator": separatorOf(state, focused),
          }),
          render,
        )}
        {...props}
      >
        {withHandle ? <Grip /> : null}
      </ResizableHandlePart>
    );
  },
);

type Controller = ResizableContextValue["controller"];

/** Reads and sets the layout by panel id, as `groupRef` shows it. */
function useGroupHandle(
  groupRef: GroupProps["groupRef"],
  controller: Controller,
  root: React.RefObject<HTMLDivElement | null>,
): void {
  React.useImperativeHandle(
    groupRef,
    (): GroupImperativeHandle => ({
      getLayout: () => layoutById(root.current, controller.getLayout()),
      setLayout: (layout) => {
        const current = controller.getLayout();
        controller.setLayout(
          panelsOf(root.current).map(
            (panel, index) => layout[panel.id] ?? current[index] ?? 0,
          ),
        );
        return layoutById(root.current, controller.getLayout());
      },
    }),
    [controller, root],
  );
}

/** What the panels and handles of a group read from it. */
function useGroupContext(
  controller: Controller,
  defaultLayout: GroupProps["defaultLayout"],
  root: React.RefObject<HTMLDivElement | null>,
): ResizableContextValue {
  const [panels] = React.useState(() => new Map<string, PanelEntry>());
  const [version, setVersion] = React.useState(0);
  return React.useMemo(
    () => ({
      controller,
      defaultLayout,
      panels,
      root,
      touch: () => {
        setVersion((count) => count + 1);
      },
      version,
    }),
    [controller, defaultLayout, panels, root, version],
  );
}

/** Tells the panels with an `onResize` their sizes whenever the layout changes. */
function LayoutReporter({ layout }: { layout: readonly number[] }): null {
  const { panels, root } = useResizableContext();
  React.useEffect(() => {
    reportSizes(panels, root.current, layout);
  }, [layout, panels, root]);
  return null;
}

/** Whether a person moved the layout, with a pointer or a key, and not code. */
const byPerson = (reason: string): boolean =>
  reason === "drag" || reason === "step-key" || reason === "collapse";

const ResizablePanelGroup = /* @__PURE__ */ named(
  "ResizablePanelGroup",
  ({
    children,
    className,
    controller,
    defaultLayout,
    direction,
    disableCursor,
    elementRef,
    groupRef,
    id,
    onLayoutChange,
    onLayoutChanged,
    orientation = direction,
    ref,
    resizeTargetMinimumSize,
    step = 5,
    ...props
  }: GroupProps) => {
    const [own] = React.useState(createResizableController);
    const { element: root, setElement } = useElement(ref, elementRef);
    const active = controller ?? own;
    const context = useGroupContext(active, defaultLayout, root);
    useGroupHandle(groupRef, active, root);
    return (
      <ResizableContext.Provider value={context}>
        <Resizable
          className={cn(
            "flex h-full w-full overflow-hidden data-[orientation=vertical]:flex-col",
            className,
          )}
          controller={active}
          data-group
          data-testid={id === undefined ? undefined : String(id)}
          id={id === undefined ? undefined : String(id)}
          onLayoutChange={(layout: number[], details: LayoutChangeDetails) => {
            onLayoutChange?.(layoutById(root.current, layout), details);
          }}
          onLayoutCommit={(layout, details) => {
            const byId = layoutById(root.current, layout);
            const meta: LayoutChangedMeta = {
              isUserInteraction: byPerson(details.reason),
              requestedLayout: byId,
            };
            onLayoutChanged?.(byId, meta);
          }}
          orientation={orientation}
          ref={setElement}
          step={step}
          {...props}
        >
          {(state) => (
            <>
              {typeof children === "function" ? children(state) : children}
              <LayoutReporter layout={state.layout} />
            </>
          )}
        </Resizable>
      </ResizableContext.Provider>
    );
  },
);

export type {
  GroupImperativeHandle,
  GroupProps,
  HandleProps,
  Layout,
  LayoutChangeDetails,
  LayoutChangedMeta,
  PanelImperativeHandle,
  PanelProps,
  PanelSize,
  PanelSizeInput,
  ResizeHandler,
};
export { ResizableHandle, ResizablePanel, ResizablePanelGroup };
