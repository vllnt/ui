import { describe, expect, it } from "vitest";

import {
  computePopper,
  intersect,
  paddingBySide,
  type PopperInput,
  uniformPadding,
} from "./popper";

const VIEWPORT = { height: 800, width: 1000, x: 0, y: 0 };

function input(overrides: Partial<PopperInput> = {}): PopperInput {
  return {
    align: "center",
    alignOffset: 0,
    anchor: { height: 20, width: 50, x: 400, y: 300 },
    avoidCollisions: true,
    boundary: VIEWPORT,
    hideWhenDetached: false,
    padding: 0,
    rtl: false,
    side: "bottom",
    sideOffset: 4,
    size: { height: 40, width: 80 },
    sticky: "partial",
    ...overrides,
  };
}

describe("computePopper", () => {
  it("places the popup on the wanted side and alignment", () => {
    expect(computePopper(input())).toMatchObject({
      align: "center",
      hidden: false,
      side: "bottom",
      x: 385,
      y: 324,
    });
  });

  it("flips to the other side when it overflows and the other fits", () => {
    const flipped = computePopper(
      input({ anchor: { height: 20, width: 50, x: 400, y: 770 } }),
    );

    expect(flipped.side).toBe("top");
    expect(flipped.y).toBe(770 - 40 - 4);
  });

  it("keeps the wanted side without avoidCollisions, even off screen", () => {
    const placed = computePopper(
      input({
        anchor: { height: 20, width: 50, x: 400, y: 770 },
        avoidCollisions: false,
      }),
    );

    expect(placed.side).toBe("bottom");
    expect(placed.y).toBe(794);
  });

  it("does not shift without avoidCollisions", () => {
    const placed = computePopper(
      input({
        anchor: { height: 20, width: 50, x: 0, y: 300 },
        avoidCollisions: false,
      }),
    );

    expect(placed.x).toBe(-15);
  });

  it("shifts along the anchor to stay inside the boundary", () => {
    expect(
      computePopper(input({ anchor: { height: 20, width: 50, x: 0, y: 300 } }))
        .x,
    ).toBe(0);
  });

  it("keeps the popup touching a scrolled-out anchor with sticky partial, and in the boundary with always", () => {
    const anchor = { height: 20, width: 50, x: -200, y: 300 };

    expect(computePopper(input({ align: "start", anchor })).x).toBe(-150);
    expect(
      computePopper(input({ align: "start", anchor, sticky: "always" })).x,
    ).toBe(0);
  });

  it("keeps padding per side", () => {
    const placed = computePopper(
      input({
        anchor: { height: 20, width: 50, x: 0, y: 300 },
        padding: { left: 24, top: 8 },
      }),
    );

    expect(placed.x).toBe(24);
  });

  it("flips on the side that has padding", () => {
    const anchor = { height: 20, width: 50, x: 400, y: 700 };

    expect(computePopper(input({ anchor })).side).toBe("bottom");
    expect(
      computePopper(input({ anchor, padding: { bottom: 100 } })).side,
    ).toBe("top");
  });

  it("stays inside a collision boundary smaller than the viewport", () => {
    const placed = computePopper(
      input({
        anchor: { height: 20, width: 50, x: 210, y: 220 },
        boundary: { height: 300, width: 300, x: 200, y: 200 },
      }),
    );

    expect(placed.x).toBe(200);
  });

  it("hides when the anchor has left the boundary, only with hideWhenDetached", () => {
    const anchor = { height: 20, width: 50, x: 400, y: -60 };

    expect(computePopper(input({ anchor })).hidden).toBe(false);
    expect(
      computePopper(input({ anchor, hideWhenDetached: true })).hidden,
    ).toBe(true);
    expect(
      computePopper(
        input({
          anchor: { height: 20, width: 50, x: 400, y: 300 },
          hideWhenDetached: true,
        }),
      ).hidden,
    ).toBe(false);
  });

  it("counts the padding when it decides the anchor has left", () => {
    const anchor = { height: 20, width: 50, x: 400, y: 5 };

    expect(
      computePopper(input({ anchor, hideWhenDetached: true, padding: 30 }))
        .hidden,
    ).toBe(true);
  });

  describe("with the area that clips the anchor", () => {
    const clip = { height: 200, width: 300, x: 0, y: 100 };
    const scrolledOut = { height: 20, width: 50, x: 50, y: 400 };

    it("hides an anchor that is in the viewport but outside the clip, only with hideWhenDetached", () => {
      expect(computePopper(input({ anchor: scrolledOut, clip })).hidden).toBe(
        false,
      );
      expect(
        computePopper(
          input({ anchor: scrolledOut, clip, hideWhenDetached: true }),
        ).hidden,
      ).toBe(true);
    });

    it("keeps an anchor that shows in the clip, even in part", () => {
      const half = { height: 20, width: 50, x: 50, y: 290 };

      expect(
        computePopper(input({ anchor: half, clip, hideWhenDetached: true }))
          .hidden,
      ).toBe(false);
    });

    it("counts the padding against the clip too", () => {
      const nearEdge = { height: 20, width: 50, x: 50, y: 110 };

      expect(
        computePopper(
          input({
            anchor: nearEdge,
            clip,
            hideWhenDetached: true,
            padding: 30,
          }),
        ).hidden,
      ).toBe(true);
    });

    it("places the popup the same with or without it", () => {
      const anchor = { height: 20, width: 50, x: 50, y: 150 };

      expect(computePopper(input({ anchor, clip }))).toEqual(
        computePopper(input({ anchor })),
      );
    });
  });

  it("reports the room left on the chosen side", () => {
    expect(computePopper(input()).available).toEqual({
      height: 800 - (300 + 20 + 4),
      width: 1000,
    });
  });

  it("swaps start and end in a right-to-left layout", () => {
    const start = computePopper(input({ align: "start", rtl: true }));

    expect(start.x).toBe(400 + 50 - 80);
    expect(start.align).toBe("start");
  });
});

describe("padding helpers", () => {
  it("spreads a number over the four sides and defaults missing ones to 0", () => {
    expect(paddingBySide(6)).toEqual({ bottom: 6, left: 6, right: 6, top: 6 });
    expect(paddingBySide({ top: 3 })).toEqual({
      bottom: 0,
      left: 0,
      right: 0,
      top: 3,
    });
  });

  it("gives ui-sdk its one number: the number, the widest side, or the fallback", () => {
    expect(uniformPadding(12, 8)).toBe(12);
    expect(uniformPadding({ left: 4, top: 20 }, 8)).toBe(20);
    expect(uniformPadding(undefined, 8)).toBe(8);
  });
});

describe("intersect", () => {
  it("returns the overlap and an empty box when the boxes do not meet", () => {
    expect(
      intersect(VIEWPORT, { height: 100, width: 100, x: 950, y: 750 }),
    ).toEqual({ height: 50, width: 50, x: 950, y: 750 });
    expect(
      intersect(VIEWPORT, { height: 10, width: 10, x: 2000, y: 2000 }),
    ).toMatchObject({ height: 0, width: 0 });
  });
});
