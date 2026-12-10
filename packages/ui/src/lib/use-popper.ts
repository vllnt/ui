import * as React from "react";

import {
  computePopper,
  intersect,
  type PopperAlign,
  type PopperBox,
  type PopperPadding,
  type PopperPoint,
  type PopperSide,
  uniformPadding,
} from "./popper";
import { assignRef } from "./ui-sdk";

/** Anything with a rectangle: the Radix `Measurable`, as `PopoverAnchor`'s `virtualRef` holds. */
export type PopperMeasurable = {
  getBoundingClientRect: () => {
    height: number;
    width: number;
    x: number;
    y: number;
  };
};

/** What a popup sits against: an element, a measurable, or a point. */
export type PopperAnchorTarget = Element | PopperMeasurable | PopperPoint;

/** What an anchor function may return: a target, or nothing yet. */
type PopperAnchorSource = null | PopperAnchorTarget | undefined;

/**
 * Radix's popper props on a content part. ui-sdk's own positioning has no
 * counterpart for them, so `usePopper` places the popup once the caller sets
 * any of them to a non-default value.
 */
export type PopperProps = {
  /**
   * Whether the popup flips to the other side and shifts to stay inside the
   * boundary. `false` keeps it where `side` and `align` put it.
   * Defaults to `true`.
   */
  avoidCollisions?: boolean;
  /**
   * Element(s) the popup stays inside, next to the viewport. Defaults to the
   * viewport alone.
   */
  collisionBoundary?: (Element | null)[] | Element | null;
  /**
   * Space to keep from the boundary: a number for every side, or per side.
   * Defaults to `0`.
   */
  collisionPadding?: PopperPadding;
  /** Hides the popup once its anchor has left the boundary. Defaults to `false`. */
  hideWhenDetached?: boolean;
  /**
   * `"partial"` keeps the popup touching its anchor while it shifts;
   * `"always"` keeps it in the boundary even when the anchor is out of it.
   * Defaults to `"partial"`.
   */
  sticky?: "always" | "partial";
  /**
   * When the popup follows its anchor: `"optimized"` on scroll, resize and size
   * changes, `"always"` on every animation frame. Defaults to `"optimized"`.
   */
  updatePositionStrategy?: "always" | "optimized";
};

type PopperConfig = PopperProps & {
  align: PopperAlign;
  alignOffset?: number;
  /**
   * What the popup sits against, or a function that returns it on each
   * placement. Without one, the popup sits against its trigger.
   */
  anchor?: (() => PopperAnchorSource) | null | PopperAnchorTarget;
  /** `"start"` and `"end"` follow the reading direction, as in ui-sdk. */
  side: "end" | "start" | PopperSide;
  sideOffset: number;
  /** Preserve fractional popup placement when the SDK rounds to pixels. */
  subpixel?: boolean;
};

function physicalSide(side: PopperConfig["side"], rtl: boolean): PopperSide {
  if (side === "start") {
    return rtl ? "right" : "left";
  }
  if (side === "end") {
    return rtl ? "left" : "right";
  }
  return side;
}

const CONTENT_SUFFIX = "-content";
const TRIGGER_SUFFIX = "-trigger";

/** Whether `value` is an element. A server has no `Element`, and nothing there is one. */
function isElement(value: unknown): value is Element {
  return typeof Element !== "undefined" && value instanceof Element;
}

function boundariesOf(props: PopperProps): Element[] {
  const { collisionBoundary } = props;
  const list = Array.isArray(collisionBoundary)
    ? collisionBoundary
    : [collisionBoundary];
  return list.filter(isElement);
}

/** Whether a prop moves the popup's placement away from what ui-sdk does by default. */
function isEngaged(props: PopperProps): boolean {
  return (
    props.avoidCollisions === false ||
    props.sticky === "always" ||
    props.hideWhenDetached === true ||
    props.updatePositionStrategy === "always" ||
    typeof props.collisionPadding === "object" ||
    boundariesOf(props).length > 0
  );
}

const POINTS_AT_POPUP = "[aria-controls],[aria-describedby],[aria-labelledby]";

/** The element with this id. An attribute selector takes any id, even one with `:` or `«`. */
function byId(root: Document, id: string): Element | undefined {
  const quoted = id.replaceAll(/["\\]/g, (char) => `\\${char}`);
  return root.querySelector(`[id="${quoted}"]`) ?? undefined;
}

/**
 * The trigger of a popup. ui-sdk names a popup `<id>-content` and its trigger
 * `<id>-trigger`; a trigger without that id (a tooltip's) still points at the
 * popup with `aria-controls`, `aria-describedby` or `aria-labelledby`.
 */
function triggerOf(popup: HTMLElement): Element | undefined {
  if (!popup.id) {
    return undefined;
  }
  const named = popup.id.endsWith(CONTENT_SUFFIX)
    ? byId(
        popup.ownerDocument,
        `${popup.id.slice(0, -CONTENT_SUFFIX.length)}${TRIGGER_SUFFIX}`,
      )
    : undefined;
  if (named) {
    return named;
  }
  const pointing = popup.ownerDocument.querySelectorAll(POINTS_AT_POPUP);
  return [...pointing].find((candidate) =>
    ["aria-controls", "aria-describedby", "aria-labelledby"].some((name) =>
      candidate.getAttribute(name)?.split(/\s+/).includes(popup.id),
    ),
  );
}

function boxOf(target: PopperAnchorSource): PopperBox | undefined {
  if (!target) {
    return undefined;
  }
  if ("getBoundingClientRect" in target) {
    const { height, width, x, y } = target.getBoundingClientRect();
    return { height, width, x, y };
  }
  return { height: 0, width: 0, x: target.x, y: target.y };
}

function viewportOf(view: Window): PopperBox {
  const visual = view.visualViewport;
  return {
    height: visual?.height ?? view.document.documentElement.clientHeight,
    width: visual?.width ?? view.document.documentElement.clientWidth,
    x: visual?.offsetLeft ?? 0,
    y: visual?.offsetTop ?? 0,
  };
}

/** What a style or an attribute holds, or `undefined` when it has no value. */
type Stored = string | undefined;

/** One property of the popup the engine writes: an inline style, or an attribute. */
type Slot = {
  /** The value now there. */
  current: () => Stored;
  /** Whether the value carries `!important`, which is how the engine writes styles. */
  important: () => boolean;
  /** Puts back a value `current` returned earlier. `undefined` removes it. */
  restore: (value: Stored) => void;
  set: (value: string) => void;
};

function styleSlot(element: HTMLElement, name: string): Slot {
  return {
    current: () => {
      const value = element.style.getPropertyValue(name);
      return value === "" ? undefined : value;
    },
    important: () => element.style.getPropertyPriority(name) === "important",
    restore: (value) => {
      if (value === undefined) {
        element.style.removeProperty(name);
      } else {
        element.style.setProperty(name, value);
      }
    },
    set: (value) => {
      element.style.setProperty(name, value, "important");
    },
  };
}

function attributeSlot(element: HTMLElement, name: string): Slot {
  return {
    current: () => element.getAttribute(name) ?? undefined,
    important: () => true,
    restore: (value) => {
      if (value === undefined) {
        element.removeAttribute(name);
      } else {
        element.setAttribute(name, value);
      }
    },
    set: (value) => {
      element.setAttribute(name, value);
    },
  };
}

/**
 * Writes to the popup and remembers what each property held before. Styles go
 * in as important, so they win over what ui-sdk writes after. Whatever ui-sdk
 * wrote last is what `release` puts back, so a popup the engine lets go of is
 * where ui-sdk left it.
 */
function writer(element: HTMLElement) {
  const written = new Map<
    string,
    { before: Stored; mine: string; raw: string; slot: Slot }
  >();

  const put = (key: string, slot: Slot, value: string): void => {
    const known = written.get(key);
    const current = slot.current();
    const still =
      current !== undefined && known?.mine === current && slot.important();
    if (still && (current === value || known?.raw === value)) {
      return;
    }
    const before = still ? known?.before : current;
    slot.set(value);
    // CSSOM can serialize the value with fewer digits than the input.
    written.set(key, {
      before,
      mine: slot.current() ?? value,
      raw: value,
      slot,
    });
  };

  const release = (key: string): void => {
    const entry = written.get(key);
    if (entry) {
      if (entry.slot.current() === entry.mine && entry.slot.important()) {
        entry.slot.restore(entry.before);
      }
      written.delete(key);
    }
  };

  return {
    attribute: (name: string, value: string): void => {
      put(`attribute:${name}`, attributeSlot(element, name), value);
    },
    /** Puts back every property this writer set. */
    releaseAll: (): void => {
      [...written.keys()].forEach(release);
    },
    style: (name: string, value: string): void => {
      put(`style:${name}`, styleSlot(element, name), value);
    },
    unstyle: (name: string): void => {
      release(`style:${name}`);
    },
  };
}

/** Whether the element's overflow cuts off what sticks out of it. */
function cutsOff(style: CSSStyleDeclaration): boolean {
  return (
    /auto|clip|hidden|overlay|scroll/.test(
      `${style.overflow} ${style.overflowX} ${style.overflowY}`,
    ) &&
    style.display !== "contents" &&
    style.display !== "inline"
  );
}

/** The ancestors of `node` below `<body>`, nearest first. */
function ancestorsOf(node: Element): Element[] {
  const parent = node.parentElement;
  const { body, documentElement } = node.ownerDocument;
  return parent && parent !== body && parent !== documentElement
    ? [parent, ...ancestorsOf(parent)]
    : [];
}

/** The box inside `node`'s border that its overflow leaves visible. */
function visibleInside(node: Element): PopperBox {
  const { x, y } = node.getBoundingClientRect();
  return {
    height: node.clientHeight,
    width: node.clientWidth,
    x: x + node.clientLeft,
    y: y + node.clientTop,
  };
}

/** A box, or `undefined` when nothing clips yet. */
type Visible = PopperBox | undefined;

/** Where the walk up from the anchor stands: what is visible so far, and which ancestors still count. */
type ClipWalk = {
  area: Visible;
  /** Stays `true` from a fixed ancestor on: nothing above it clips the anchor. */
  done: boolean;
  /** Stays `true` while the nearest positioned ancestor is the containing block to find. */
  escaping: boolean;
};

/**
 * The part of the page the anchor's `overflow` ancestors leave visible. The
 * viewport does not count here, because the boundary already holds it. An anchor with
 * `position: absolute` skips the ancestors that are not positioned: they are
 * not its containing block, so they do not clip it. A fixed anchor has no
 * clipping ancestors.
 */
function clipOf(anchor: Element, view: Window): PopperBox | undefined {
  const own = view.getComputedStyle(anchor).position;
  if (own === "fixed") {
    return undefined;
  }
  return ancestorsOf(anchor).reduce<ClipWalk>(
    (walk, node) => {
      const style = view.getComputedStyle(node);
      if (walk.done || (walk.escaping && style.position === "static")) {
        return walk;
      }
      const inner = cutsOff(style) ? visibleInside(node) : undefined;
      return {
        area:
          inner && walk.area
            ? intersect(walk.area, inner)
            : (inner ?? walk.area),
        done: style.position === "fixed",
        escaping: style.position === "absolute",
      };
    },
    { area: undefined, done: false, escaping: own === "absolute" },
  ).area;
}

/**
 * Places `element` against its anchor and keeps it there, over ui-sdk's own
 * placement: this code overwrites whatever ui-sdk writes to the popup's
 * position right after, before the browser paints. `update` places it again
 * and follows the current `updatePositionStrategy`; `stop` lets go of the popup
 * and gives back what the engine wrote.
 *
 * The popup sits in the frame of the viewport: in the top layer, or fixed in a
 * portal at the end of `<body>`. Inside a container with a scale or a
 * transform (a `container` prop pointing at one) it lands offset; ui-sdk
 * corrects that with a helper it does not export. Leave the popper props at
 * their defaults in such a container.
 */
function engage(
  element: HTMLElement,
  read: () => PopperConfig,
): { stop: () => void; update: () => void } {
  const write = writer(element);
  let detached = false;
  let trigger: Element | undefined;

  const targetOf = (config: PopperConfig): PopperAnchorSource => {
    const chosen =
      typeof config.anchor === "function" ? config.anchor() : config.anchor;
    if (chosen) {
      return chosen;
    }
    if (!trigger?.isConnected) {
      trigger = triggerOf(element);
    }
    return trigger;
  };

  const apply = (): void => {
    if (element.hidden || !element.isConnected) {
      return;
    }
    const config = read();
    const view = element.ownerDocument.defaultView ?? window;
    const style = view.getComputedStyle(element);
    const size = { height: element.offsetHeight, width: element.offsetWidth };
    if (config.subpixel && style.boxSizing === "border-box") {
      size.height = Number.parseFloat(style.height) || size.height;
      size.width = Number.parseFloat(style.width) || size.width;
    }
    if (size.width === 0 && size.height === 0) {
      return;
    }
    const target = targetOf(config);
    const anchor = boxOf(target);
    if (!anchor) {
      return;
    }
    const boundaries = boundariesOf(config);
    const boundary = boundaries.reduce(
      (area, node) => intersect(area, node.getBoundingClientRect()),
      viewportOf(view),
    );
    const rtl = style.direction === "rtl";
    const result = computePopper({
      align: config.align,
      alignOffset: config.alignOffset ?? 0,
      anchor,
      avoidCollisions: config.avoidCollisions !== false,
      boundary,
      clip:
        config.hideWhenDetached === true &&
        boundaries.length === 0 &&
        isElement(target)
          ? clipOf(target, view)
          : undefined,
      hideWhenDetached: config.hideWhenDetached === true,
      padding: config.collisionPadding ?? 0,
      rtl,
      side: physicalSide(config.side, rtl),
      sideOffset: config.sideOffset,
      size,
      sticky: config.sticky ?? "partial",
    });
    if (!isEngaged(config)) {
      // Keep the SDK's side, collision and visibility decisions. Restore
      // the fractional coordinates that its pixel snapping changed.
      const ratio = view.devicePixelRatio || 1;
      const correct = (axis: "left" | "top", position: number): void => {
        const snapped = Math.round(position * ratio) / ratio;
        const current = Number.parseFloat(element.style[axis]);
        if (
          element.dataset.side === result.side &&
          Math.abs(position - snapped) >= 0.01 &&
          (current === snapped || Math.abs(current - position) < 0.01)
        ) {
          write.style(axis, `${position}px`);
        } else {
          write.unstyle(axis);
        }
      };
      correct("left", result.x);
      correct("top", result.y);
      return;
    }
    write.style("left", `${result.x}px`);
    write.style("top", `${result.y}px`);
    write.attribute("data-side", result.side);
    write.attribute("data-align", result.align);
    write.style("--available-width", `${result.available.width}px`);
    write.style("--available-height", `${result.available.height}px`);
    write.style(
      "--transform-origin",
      `${Math.round(result.transformOrigin.x)}px ${Math.round(result.transformOrigin.y)}px`,
    );
    if (result.hidden) {
      write.style("visibility", "hidden");
      write.style("pointer-events", "none");
      detached = true;
    } else if (detached) {
      write.unstyle("visibility");
      write.unstyle("pointer-events");
      detached = false;
    }
  };

  const view = element.ownerDocument.defaultView ?? window;
  const observer = new MutationObserver(apply);
  observer.observe(element, {
    attributeFilter: ["data-align", "data-side", "hidden", "style"],
    attributes: true,
  });
  const resize =
    typeof ResizeObserver === "function"
      ? new ResizeObserver(apply)
      : undefined;
  resize?.observe(element);
  view.addEventListener("resize", apply);
  const scroll = (event: Event): void => {
    if (event.target instanceof view.Node && element.contains(event.target)) {
      return;
    }
    apply();
  };
  view.addEventListener("scroll", scroll, { capture: true, passive: true });
  let frame: number | undefined;
  const follow = (): void => {
    apply();
    frame = view.requestAnimationFrame(follow);
  };
  const update = (): void => {
    const always = read().updatePositionStrategy === "always";
    if (always && frame === undefined) {
      frame = view.requestAnimationFrame(follow);
    } else if (!always && frame !== undefined) {
      view.cancelAnimationFrame(frame);
      frame = undefined;
    }
    apply();
  };
  update();

  return {
    stop: () => {
      observer.disconnect();
      resize?.disconnect();
      view.removeEventListener("resize", apply);
      view.removeEventListener("scroll", scroll, { capture: true });
      if (frame !== undefined) {
        view.cancelAnimationFrame(frame);
      }
      write.releaseAll();
    },
    update,
  };
}

/**
 * Radix's popper props for a popup built on ui-sdk. While every prop keeps its
 * default this does nothing and ui-sdk places the popup. A placement override
 * or subpixel placement engages this hook (flip, shift, boundary, per-side padding,
 * detach) and follows its anchor on scroll, resize and size changes, or on
 * every frame with `updatePositionStrategy="always"`.
 *
 * The popup's anchor is `config.anchor`, else its trigger. Give the popup the
 * returned `ref` and ui-sdk the returned `collisionPadding`.
 *
 * @param config - The placement the caller asked for, with the content's defaults.
 * @param fallbackPadding - ui-sdk's `collisionPadding` when the caller set none.
 * @param ref - The caller's own ref for the popup. The returned `ref` sets it too.
 */
export function usePopper<TTarget extends HTMLElement>(
  config: PopperConfig,
  fallbackPadding: number,
  ref?: React.Ref<TTarget>,
): { collisionPadding: number; ref: React.RefCallback<TTarget> } {
  const engaged = config.subpixel || isEngaged(config);
  const latest = React.useRef(config);
  const running = React.useRef<ReturnType<typeof engage>>(undefined);
  const popup = React.useRef<null | TTarget>(null);
  const empty = React.useRef<null | TTarget>(null);
  const given = React.useRef(ref);

  React.useEffect(() => {
    latest.current = config;
    running.current?.update();
  });

  /**
   * The caller's ref may be a new function on every render (an inline one), and
   * the returned ref must not follow it: a new ref would stop and rebuild the
   * engine each time. So when the caller's ref changes, this effect lets the
   * old one go (it gets `empty`, which stays `null`) and gives the new one the
   * popup, as React does for any ref.
   */
  React.useLayoutEffect(() => {
    if (given.current !== ref) {
      assignRef(given.current, empty.current);
      given.current = ref;
      assignRef(ref, popup.current);
    }
  }, [ref]);

  const popupRef = React.useCallback(
    (element: null | TTarget) => {
      popup.current = element;
      assignRef(given.current, element);
      running.current?.stop();
      running.current =
        element && engaged ? engage(element, () => latest.current) : undefined;
    },
    [engaged],
  );

  return {
    collisionPadding: uniformPadding(config.collisionPadding, fallbackPadding),
    ref: popupRef,
  };
}

/**
 * Takes the popper props out of a content part's props, so the rest can go to
 * the part without them.
 *
 * @param props - The content part's props.
 * @returns `popper` holds the popper props, `rest` everything else.
 */
export function splitPopperProps<TProps extends PopperProps>(
  props: TProps,
): { popper: PopperProps; rest: Omit<TProps, keyof PopperProps> } {
  const {
    avoidCollisions,
    collisionBoundary,
    collisionPadding,
    hideWhenDetached,
    sticky,
    updatePositionStrategy,
    ...rest
  } = props;
  return {
    popper: {
      avoidCollisions,
      collisionBoundary,
      collisionPadding,
      hideWhenDetached,
      sticky,
      updatePositionStrategy,
    },
    rest,
  };
}
