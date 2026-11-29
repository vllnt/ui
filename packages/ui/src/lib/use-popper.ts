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

function writer(element: HTMLElement) {
  return {
    attribute(name: string, value: string): void {
      if (element.getAttribute(name) !== value) {
        element.setAttribute(name, value);
      }
    },
    style(name: string, value: string): void {
      if (
        element.style.getPropertyValue(name) !== value ||
        element.style.getPropertyPriority(name) !== "important"
      ) {
        element.style.setProperty(name, value, "important");
      }
    },
    unstyle(name: string): void {
      if (element.style.getPropertyValue(name) !== "") {
        element.style.removeProperty(name);
      }
    },
  };
}

/**
 * Places `element` against its anchor and keeps it there, over ui-sdk's own
 * placement: this code overwrites whatever ui-sdk writes to the popup's
 * position right after, before the browser paints. Returns what stops it.
 */
function engage(
  element: HTMLElement,
  read: () => PopperConfig,
): { apply: () => void; stop: () => void } {
  const write = writer(element);
  let detached = false;
  let trigger: Element | undefined;

  const anchorOf = (config: PopperConfig): PopperBox | undefined => {
    const chosen =
      typeof config.anchor === "function" ? config.anchor() : config.anchor;
    if (chosen) {
      return boxOf(chosen);
    }
    if (!trigger?.isConnected) {
      trigger = triggerOf(element);
    }
    return boxOf(trigger);
  };

  const apply = (): void => {
    if (element.hidden || !element.isConnected) {
      return;
    }
    const size = { height: element.offsetHeight, width: element.offsetWidth };
    if (size.width === 0 && size.height === 0) {
      return;
    }
    const config = read();
    const anchor = anchorOf(config);
    if (!anchor) {
      return;
    }
    const view = element.ownerDocument.defaultView ?? window;
    const boundary = boundariesOf(config).reduce(
      (area, node) => intersect(area, node.getBoundingClientRect()),
      viewportOf(view),
    );
    const rtl = view.getComputedStyle(element).direction === "rtl";
    const result = computePopper({
      align: config.align,
      alignOffset: config.alignOffset ?? 0,
      anchor,
      avoidCollisions: config.avoidCollisions !== false,
      boundary,
      hideWhenDetached: config.hideWhenDetached === true,
      padding: config.collisionPadding ?? 0,
      rtl,
      side: physicalSide(config.side, rtl),
      sideOffset: config.sideOffset,
      size,
      sticky: config.sticky ?? "partial",
    });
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
  view.addEventListener("scroll", apply, { capture: true, passive: true });
  let frame = 0;
  const follow = (): void => {
    apply();
    frame = view.requestAnimationFrame(follow);
  };
  if (read().updatePositionStrategy === "always") {
    frame = view.requestAnimationFrame(follow);
  }
  apply();

  return {
    apply,
    stop: () => {
      observer.disconnect();
      resize?.disconnect();
      view.removeEventListener("resize", apply);
      view.removeEventListener("scroll", apply, { capture: true });
      view.cancelAnimationFrame(frame);
    },
  };
}

/**
 * Radix's popper props for a popup built on ui-sdk. While every prop keeps its
 * default this does nothing and ui-sdk places the popup. Once one changes,
 * this hook places the popup (flip, shift, boundary, per-side padding,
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
  const engaged = isEngaged(config);
  const latest = React.useRef(config);
  const running = React.useRef<ReturnType<typeof engage>>(undefined);

  React.useEffect(() => {
    latest.current = config;
    running.current?.apply();
  });

  const place = React.useCallback(
    (element: HTMLElement | null) => {
      running.current?.stop();
      running.current =
        element && engaged ? engage(element, () => latest.current) : undefined;
    },
    [engaged],
  );
  const popupRef = React.useCallback(
    (element: null | TTarget) => {
      assignRef(ref, element);
      place(element);
    },
    [place, ref],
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
