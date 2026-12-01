import { act, render, renderHook } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { usePrefersReducedMotion } from "./use-prefers-reduced-motion";

type Listener = () => void;

function mockMatchMedia(initial: boolean) {
  const listeners = new Set<Listener>();
  const state = { matches: initial };
  const query = {
    addEventListener: (_type: string, listener: Listener) => {
      listeners.add(listener);
    },
    get matches() {
      return state.matches;
    },
    removeEventListener: (_type: string, listener: Listener) => {
      listeners.delete(listener);
    },
  };
  const matchMedia = vi.fn(() => query);
  vi.stubGlobal("matchMedia", matchMedia);
  return {
    listeners,
    matchMedia,
    set(next: boolean) {
      state.matches = next;
      [...listeners].forEach((listener) => {
        listener();
      });
    },
  };
}

function Probe() {
  return <p>{usePrefersReducedMotion() ? "reduced" : "full"}</p>;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("usePrefersReducedMotion", () => {
  it("asks for the reduce preference and reads it on the first render", () => {
    const media = mockMatchMedia(true);
    const { result } = renderHook(() => usePrefersReducedMotion());
    expect(result.current).toBe(true);
    expect(media.matchMedia).toHaveBeenCalledWith(
      "(prefers-reduced-motion: reduce)",
    );
  });

  it("is false when the user has no preference", () => {
    mockMatchMedia(false);
    const { result } = renderHook(() => usePrefersReducedMotion());
    expect(result.current).toBe(false);
  });

  it("follows the setting as it changes", () => {
    const media = mockMatchMedia(false);
    const { result } = renderHook(() => usePrefersReducedMotion());
    act(() => {
      media.set(true);
    });
    expect(result.current).toBe(true);
    act(() => {
      media.set(false);
    });
    expect(result.current).toBe(false);
  });

  it("stops listening when it unmounts", () => {
    const media = mockMatchMedia(false);
    const { unmount } = render(<Probe />);
    expect(media.listeners.size).toBe(1);
    unmount();
    expect(media.listeners.size).toBe(0);
  });

  it("is false in a browser with no media queries", () => {
    vi.stubGlobal("matchMedia", null);
    const { result } = renderHook(() => usePrefersReducedMotion());
    expect(result.current).toBe(false);
  });

  it("renders false on the server, whatever the setting", () => {
    mockMatchMedia(true);
    expect(renderToString(<Probe />)).toContain("full");
  });

  it("hydrates server HTML made with false and ends on the real value", async () => {
    vi.stubGlobal("matchMedia", null);
    const html = renderToString(<Probe />);
    expect(html).toContain("full");
    mockMatchMedia(true);
    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.append(container);
    const consoleError = vi.spyOn(console, "error");
    const onRecoverableError = vi.fn();

    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(container, <Probe />, { onRecoverableError });
    });

    expect(container.textContent).toBe("reduced");
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    await act(async () => {
      root?.unmount();
    });
    container.remove();
  });
});
