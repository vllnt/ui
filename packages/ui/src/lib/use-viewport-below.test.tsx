import { act, render, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useViewportBelow } from "./use-viewport-below";

function setWidth(width: number): void {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: width,
    writable: true,
  });
}

function Probe({ maxWidth }: { maxWidth: number }) {
  return <p>{useViewportBelow(maxWidth) ? "narrow" : "wide"}</p>;
}

const originalWidth = window.innerWidth;

beforeEach(() => {
  setWidth(1280);
});

afterEach(() => {
  setWidth(originalWidth);
  vi.restoreAllMocks();
});

describe("useViewportBelow", () => {
  it.each([
    [767, 768, true],
    [768, 768, false],
    [1023, 1024, true],
    [1024, 1024, false],
  ])("at %i px against %i px is narrow: %s", (width, maxWidth, expected) => {
    setWidth(width);
    const { result } = renderHook(() => useViewportBelow(maxWidth));
    expect(result.current).toBe(expected);
  });

  it("follows the window as it resizes", () => {
    const { result } = renderHook(() => useViewportBelow(768));
    expect(result.current).toBe(false);
    act(() => {
      setWidth(500);
      window.dispatchEvent(new Event("resize"));
    });
    expect(result.current).toBe(true);
    act(() => {
      setWidth(900);
      window.dispatchEvent(new Event("resize"));
    });
    expect(result.current).toBe(false);
  });

  it("checks again when the limit changes", () => {
    setWidth(900);
    const { rerender, result } = renderHook(
      ({ maxWidth }) => useViewportBelow(maxWidth),
      { initialProps: { maxWidth: 768 } },
    );
    expect(result.current).toBe(false);
    rerender({ maxWidth: 1024 });
    expect(result.current).toBe(true);
  });

  it("stops listening when it unmounts", () => {
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");
    const { unmount } = render(<Probe maxWidth={768} />);
    const added = add.mock.calls.filter(([type]) => type === "resize");
    expect(added).toHaveLength(1);
    unmount();
    const removed = remove.mock.calls.filter(([type]) => type === "resize");
    expect(removed).toHaveLength(1);
    expect(removed[0]?.[1]).toBe(added[0]?.[1]);
  });

  it("renders wide on the server, whatever the width", () => {
    setWidth(300);
    expect(renderToString(<Probe maxWidth={768} />)).toContain("wide");
  });
});
