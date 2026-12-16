import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useDangerGate } from "./ring-menu";

afterEach(() => {
  vi.useRealTimers();
});

describe("useDangerGate", () => {
  it("asks once, then confirms the same key inside five seconds", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useDangerGate());
    expect(result.current.confirmed("delete")).toBe(false);
    expect(result.current.confirmed("delete")).toBe(true);
  });

  it("forgets the first activate after five seconds", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useDangerGate());
    act(() => {
      result.current.confirmed("delete");
    });
    expect(result.current.pending).toBe("delete");
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current.pending).toBeUndefined();
  });

  it("stops its timer when the menu unmounts while an item waits", () => {
    vi.useFakeTimers();
    const { result, unmount } = renderHook(() => useDangerGate());
    act(() => {
      result.current.confirmed("delete");
    });
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
