/**
 * Placement math for the Radix popper props ui-sdk's positioning has no
 * counterpart for: `avoidCollisions`, `sticky`, `collisionBoundary`, per-side
 * `collisionPadding` and `hideWhenDetached`. Pure functions on viewport
 * coordinates, so they run and test without a DOM. `use-popper.ts` applies the
 * result to a popup.
 */

export type PopperSide = "bottom" | "left" | "right" | "top";
export type PopperAlign = "center" | "end" | "start";

/** A rectangle in viewport pixels. */
export type PopperBox = {
  height: number;
  width: number;
  x: number;
  y: number;
};

/** A point in viewport pixels, like where a right-click landed. */
export type PopperPoint = Pick<PopperBox, "x" | "y">;

/** Space to keep from the boundary: one number for every side, or per side. */
export type PopperPadding = number | Partial<Record<PopperSide, number>>;

export type PopperInput = {
  align: PopperAlign;
  alignOffset: number;
  anchor: PopperBox;
  /** Whether the popup flips to the other side and shifts to stay inside the boundary. */
  avoidCollisions: boolean;
  /** The area the popup stays inside, before padding. */
  boundary: PopperBox;
  /**
   * The area the anchor's own scrolling or clipping ancestors leave visible.
   * `hideWhenDetached` is the one option that reads it: the popup still sits
   * against the anchor wherever that is.
   */
  clip?: PopperBox;
  hideWhenDetached: boolean;
  padding: PopperPadding;
  rtl: boolean;
  side: PopperSide;
  sideOffset: number;
  size: Pick<PopperBox, "height" | "width">;
  /** `"partial"` keeps the popup touching its anchor while it shifts; `"always"` keeps it in the boundary whatever happens to the anchor. */
  sticky: "always" | "partial";
};

export type PopperResult = {
  align: PopperAlign;
  /** Room left on the chosen side, as ui-sdk's `--available-*` variables report it. */
  available: Pick<PopperBox, "height" | "width">;
  /** Whether the anchor has left the boundary, so the popup should hide. */
  hidden: boolean;
  side: PopperSide;
  /** Where the popup's origin sits against the anchor, for scale animations. */
  transformOrigin: PopperPoint;
  x: number;
  y: number;
};

/** Where a popup sits: its corner, the side it opens on and the alignment used there. */
type Placement = { align: PopperAlign; point: PopperPoint; side: PopperSide };

type Edges = { bottom: number; left: number; right: number; top: number };

const OPPOSITE: Record<PopperSide, PopperSide> = {
  bottom: "top",
  left: "right",
  right: "left",
  top: "bottom",
};

const OVERFLOW: Record<PopperSide, (box: PopperBox, edges: Edges) => number> = {
  bottom: (box, edges) => box.y + box.height - edges.bottom,
  left: (box, edges) => edges.left - box.x,
  right: (box, edges) => box.x + box.width - edges.right,
  top: (box, edges) => edges.top - box.y,
};

const isVertical = (side: PopperSide): boolean =>
  side === "top" || side === "bottom";

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), Math.max(min, max));

/**
 * The padding of every side as numbers.
 *
 * @param padding - A number for all sides, or the sides to pad.
 */
export function paddingBySide(
  padding: PopperPadding | undefined,
): Record<PopperSide, number> {
  if (typeof padding === "number") {
    return { bottom: padding, left: padding, right: padding, top: padding };
  }
  return {
    bottom: padding?.bottom ?? 0,
    left: padding?.left ?? 0,
    right: padding?.right ?? 0,
    top: padding?.top ?? 0,
  };
}

/**
 * The one number ui-sdk's own positioning takes as `collisionPadding`: the
 * padding itself, or the widest side of a per-side padding.
 *
 * @param padding - The caller's `collisionPadding`.
 * @param fallback - Used when the caller gave none.
 */
export function uniformPadding(
  padding: PopperPadding | undefined,
  fallback: number,
): number {
  if (padding === undefined) {
    return fallback;
  }
  const sides = paddingBySide(padding);
  return Math.max(sides.top, sides.right, sides.bottom, sides.left);
}

/**
 * The overlap of two boxes. Boxes that do not meet give a box with no width or
 * height, at the larger left and the larger top of the two.
 */
export function intersect(first: PopperBox, second: PopperBox): PopperBox {
  const left = Math.max(first.x, second.x);
  const top = Math.max(first.y, second.y);
  const right = Math.min(first.x + first.width, second.x + second.width);
  const bottom = Math.min(first.y + first.height, second.y + second.height);
  return {
    height: Math.max(0, bottom - top),
    width: Math.max(0, right - left),
    x: left,
    y: top,
  };
}

/** The coordinate on the axis that crosses the anchor's edge: below, above, right of or left of it. */
function sidePosition(input: PopperInput, side: PopperSide): number {
  const { anchor, sideOffset, size } = input;
  if (side === "bottom") {
    return anchor.y + anchor.height + sideOffset;
  }
  if (side === "top") {
    return anchor.y - size.height - sideOffset;
  }
  if (side === "right") {
    return anchor.x + anchor.width + sideOffset;
  }
  return anchor.x - size.width - sideOffset;
}

/** The coordinate along the anchor's edge, from the alignment. */
function alignedPosition(
  input: PopperInput,
  side: PopperSide,
  align: PopperAlign,
): number {
  const { alignOffset, anchor, size } = input;
  const vertical = isVertical(side);
  const start = vertical ? anchor.x : anchor.y;
  const length = vertical ? anchor.width : anchor.height;
  const own = vertical ? size.width : size.height;
  if (align === "start") {
    return start + alignOffset;
  }
  if (align === "center") {
    return start + length / 2 - own / 2 + alignOffset;
  }
  return start + length - own - alignOffset;
}

function placeOn(
  input: PopperInput,
  side: PopperSide,
  align: PopperAlign,
): PopperPoint {
  const across = sidePosition(input, side);
  const along = alignedPosition(input, side, align);
  return isVertical(side) ? { x: along, y: across } : { x: across, y: along };
}

function insideEdges(boundary: PopperBox, padding: PopperPadding): Edges {
  const sides = paddingBySide(padding);
  return {
    bottom: boundary.y + boundary.height - sides.bottom,
    left: boundary.x + sides.left,
    right: boundary.x + boundary.width - sides.right,
    top: boundary.y + sides.top,
  };
}

/** The popup's box with its corner at `point`. */
const boxAt = (input: PopperInput, point: PopperPoint): PopperBox => ({
  ...input.size,
  ...point,
});

/** `start` and `end` swap under right-to-left on a popup above or below its anchor. */
function logicalAlign(input: PopperInput): PopperAlign {
  if (!input.rtl || !isVertical(input.side) || input.align === "center") {
    return input.align;
  }
  return input.align === "start" ? "end" : "start";
}

/** The other side of the anchor, when the wanted one overflows and the other overflows less. */
function flip(input: PopperInput, edges: Edges, wanted: Placement): Placement {
  const over = OVERFLOW[wanted.side](boxAt(input, wanted.point), edges);
  if (over <= 0) {
    return wanted;
  }
  const side = OPPOSITE[wanted.side];
  const point = placeOn(input, side, wanted.align);
  const otherOver = OVERFLOW[side](boxAt(input, point), edges);
  return otherOver < over ? { ...wanted, point, side } : wanted;
}

/** Slides the popup along its anchor's edge to stay inside the boundary. */
function shift(
  input: PopperInput,
  edges: Edges,
  placement: Placement,
): PopperPoint {
  const { anchor, size, sticky } = input;
  const { point, side } = placement;
  const vertical = isVertical(side);
  const inside = vertical
    ? clamp(point.x, edges.left, edges.right - size.width)
    : clamp(point.y, edges.top, edges.bottom - size.height);
  const touching = vertical
    ? clamp(inside, anchor.x - size.width, anchor.x + anchor.width)
    : clamp(inside, anchor.y - size.height, anchor.y + anchor.height);
  const along = sticky === "always" ? inside : touching;
  return vertical ? { x: along, y: point.y } : { x: point.x, y: along };
}

function roomOn(
  side: PopperSide,
  input: PopperInput,
  edges: Edges,
): PopperResult["available"] {
  const { anchor, sideOffset } = input;
  const full = {
    height: edges.bottom - edges.top,
    width: edges.right - edges.left,
  };
  const room = {
    bottom: {
      ...full,
      height: edges.bottom - (anchor.y + anchor.height + sideOffset),
    },
    left: { ...full, width: anchor.x - sideOffset - edges.left },
    right: {
      ...full,
      width: edges.right - (anchor.x + anchor.width + sideOffset),
    },
    top: { ...full, height: anchor.y - sideOffset - edges.top },
  }[side];
  return { height: Math.max(0, room.height), width: Math.max(0, room.width) };
}

function originOn(input: PopperInput, placement: Placement): PopperPoint {
  const { anchor, size } = input;
  const { align, point, side } = placement;
  const vertical = isVertical(side);
  const start = vertical ? anchor.x - point.x : anchor.y - point.y;
  const length = vertical ? anchor.width : anchor.height;
  const along = start + { center: length / 2, end: length, start: 0 }[align];
  const far = vertical ? size.height : size.width;
  const across = side === "bottom" || side === "right" ? 0 : far;
  return vertical ? { x: along, y: across } : { x: across, y: along };
}

/** The anchor lies entirely beyond one edge of the area, as Radix's `referenceHidden`. */
function anchorDetached(anchor: PopperBox, edges: Edges): boolean {
  return (
    anchor.y + anchor.height <= edges.top ||
    anchor.y >= edges.bottom ||
    anchor.x + anchor.width <= edges.left ||
    anchor.x >= edges.right
  );
}

/**
 * Places a popup against its anchor the way Radix's popper did: on the wanted
 * side and alignment, flipped to the other side when it overflows there and
 * fits better, then shifted along the anchor to stay inside the boundary.
 *
 * @param input - The anchor, the popup's size, the boundary and the options.
 * @returns The popup's top-left corner and what ended up chosen.
 */
export function computePopper(input: PopperInput): PopperResult {
  const edges = insideEdges(input.boundary, input.padding);
  const align = logicalAlign(input);
  const wanted: Placement = {
    align,
    point: placeOn(input, input.side, align),
    side: input.side,
  };
  const flipped = input.avoidCollisions ? flip(input, edges, wanted) : wanted;
  const placement = input.avoidCollisions
    ? { ...flipped, point: shift(input, edges, flipped) }
    : flipped;
  const visible = input.clip
    ? insideEdges(intersect(input.boundary, input.clip), input.padding)
    : edges;

  return {
    align: input.align,
    available: roomOn(placement.side, input, edges),
    hidden: input.hideWhenDetached && anchorDetached(input.anchor, visible),
    side: placement.side,
    transformOrigin: originOn(input, placement),
    x: placement.point.x,
    y: placement.point.y,
  };
}
