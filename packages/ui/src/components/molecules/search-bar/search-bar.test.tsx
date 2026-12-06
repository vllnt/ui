import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubAnimationFrame } from "../../../__tests__/stub-animation-frame";

import { SearchBar } from "./search-bar";

const mockReplace = vi.fn();
let mockSearchParameters = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
  useSearchParams: () => mockSearchParameters,
}));

describe("SearchBar", () => {
  afterEach(() => {
    vi.useRealTimers();
    mockReplace.mockClear();
    mockSearchParameters = new URLSearchParams();
  });

  it("initializes the input from the search URL parameter", () => {
    mockSearchParameters = new URLSearchParams("search=buttons");

    render(<SearchBar />);

    expect(screen.getByLabelText("Search posts...")).toHaveValue("buttons");
  });

  it("submits a trimmed query through the onSearch callback", () => {
    const onSearch = vi.fn();
    render(<SearchBar onSearch={onSearch} />);

    fireEvent.change(screen.getByLabelText("Search posts..."), {
      target: { value: "  cards  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(onSearch).toHaveBeenCalledWith("cards");
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("updates the URL search parameter when no callback is provided", () => {
    mockSearchParameters = new URLSearchParams("category=docs");
    render(<SearchBar />);

    fireEvent.change(screen.getByLabelText("Search posts..."), {
      target: { value: "forms" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(mockReplace).toHaveBeenCalledWith("?category=docs&search=forms");
  });

  it("removes the URL search parameter when submitting an empty query", () => {
    mockSearchParameters = new URLSearchParams("category=docs&search=forms");
    render(<SearchBar />);

    fireEvent.change(screen.getByLabelText("Search posts..."), {
      target: { value: "  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(mockReplace).toHaveBeenCalledWith("?category=docs");
  });

  it("debounces typed changes before calling onSearch", () => {
    vi.useFakeTimers();
    const onSearch = vi.fn();
    render(<SearchBar onSearch={onSearch} />);

    fireEvent.change(screen.getByLabelText("Search posts..."), {
      target: { value: "alerts" },
    });

    expect(onSearch).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(onSearch).toHaveBeenCalledWith("alerts");
  });

  // Regression: the debounced URL-sync effect called the `onSearch` prop
  // directly (react-doctor no-prop-callback-in-effect). It now routes through
  // a stable event callback, which must (a) always invoke the LATEST callback after a
  // parent swaps it, and (b) skip a fresh callback identity for an
  // already-emitted query, so the parent cannot drive an update loop.
  it("invokes the latest onSearch after the parent swaps the callback", () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<SearchBar onSearch={first} />);

    fireEvent.change(screen.getByLabelText("Search posts..."), {
      target: { value: "first" },
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(first).toHaveBeenCalledExactlyOnceWith("first");

    rerender(<SearchBar onSearch={second} />);

    fireEvent.change(screen.getByLabelText("Search posts..."), {
      target: { value: "second" },
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(second).toHaveBeenCalledExactlyOnceWith("second");
    // The stale callback is never called again — no lingering subscription.
    expect(first).toHaveBeenCalledTimes(1);
  });

  it("does not re-invoke onSearch when only the callback identity changes", () => {
    vi.useFakeTimers();
    const onSearch = vi.fn();
    const { rerender } = render(<SearchBar onSearch={onSearch} />);

    fireEvent.change(screen.getByLabelText("Search posts..."), {
      target: { value: "stable" },
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(onSearch).toHaveBeenCalledExactlyOnceWith("stable");

    // Parent re-renders with a brand-new callback identity but the same query.
    rerender(<SearchBar onSearch={vi.fn()} />);
    act(() => {
      vi.advanceTimersByTime(300);
    });

    // No second emission — the effect must not loop on identity churn.
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  // Regression (#1097): Enter submitted the query and the pending debounce
  // then emitted it a second time.
  it("calls onSearch once when Enter submits before the debounce fires", () => {
    vi.useFakeTimers();
    const onSearch = vi.fn();
    render(<SearchBar onSearch={onSearch} />);
    const field = screen.getByLabelText("Search posts...");

    fireEvent.change(field, { target: { value: "react" } });
    fireEvent.submit(field);
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(onSearch).toHaveBeenCalledExactlyOnceWith("react");
  });

  // An explicit submit always searches, like the Search button: pressing
  // Enter after the debounce already emitted the same query runs it again.
  it("calls onSearch again when Enter submits a query the debounce already emitted", () => {
    vi.useFakeTimers();
    const onSearch = vi.fn();
    render(<SearchBar onSearch={onSearch} />);
    const field = screen.getByLabelText("Search posts...");

    fireEvent.change(field, { target: { value: "react" } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(onSearch).toHaveBeenCalledExactlyOnceWith("react");

    fireEvent.submit(field);
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(onSearch.mock.calls).toEqual([["react"], ["react"]]);
  });

  it("updates the URL once when Enter submits before the debounce fires", () => {
    vi.useFakeTimers();
    render(<SearchBar />);
    const field = screen.getByLabelText("Search posts...");

    fireEvent.change(field, { target: { value: "forms" } });
    fireEvent.submit(field);
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(mockReplace).toHaveBeenCalledExactlyOnceWith("?search=forms");
  });
});

describe("SearchBar URL sync", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    mockSearchParameters = new URLSearchParams();
  });

  it("syncs an external URL change on the next frame and cancels it on unmount", () => {
    const frames = stubAnimationFrame();
    mockSearchParameters = new URLSearchParams("search=buttons");
    const { rerender, unmount } = render(<SearchBar />);

    mockSearchParameters = new URLSearchParams("search=cards");
    rerender(<SearchBar />);
    expect(frames.pending()).toBe(1);
    frames.flush();
    expect(screen.getByLabelText("Search posts...")).toHaveValue("cards");

    mockSearchParameters = new URLSearchParams("search=forms");
    rerender(<SearchBar />);
    expect(frames.pending()).toBe(1);
    unmount();
    expect(frames.pending()).toBe(0);
  });
});
