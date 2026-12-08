import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubAnimationFrame } from "../../../__tests__/stub-animation-frame";
import { type UIAdapter, UIProvider } from "../../../lib/ui-adapter";

import { SearchBar } from "./search-bar";

const mockNavigate = vi.fn();
let mockSearchParameters = new URLSearchParams();
const adapter: UIAdapter = {
  useNavigate: () => mockNavigate,
  usePathname: () => "/tutorials",
  useSearchParams: () => mockSearchParameters,
};

function WithAdapter({ children }: { children?: React.ReactNode }) {
  return <UIProvider adapter={adapter}>{children}</UIProvider>;
}

describe("SearchBar", () => {
  afterEach(() => {
    vi.useRealTimers();
    mockNavigate.mockClear();
    mockSearchParameters = new URLSearchParams();
  });

  it("copies read-only params and encodes a submitted query without losing other params", () => {
    mockSearchParameters = new URLSearchParams("category=docs&tag=a&tag=b");
    (["set", "append", "delete", "sort"] as const).forEach((method) => {
      vi.spyOn(mockSearchParameters, method).mockImplementation(() => {
        throw new Error("Search params are read-only");
      });
    });
    render(<SearchBar />, { wrapper: WithAdapter });
    fireEvent.change(screen.getByLabelText("Search posts..."), {
      target: { value: "  cafe & C++/日本?  " },
    });
    fireEvent.submit(screen.getByLabelText("Search posts..."));
    expect(mockNavigate).toHaveBeenCalledExactlyOnceWith(
      "?category=docs&tag=a&tag=b&search=cafe+%26+C%2B%2B%2F%E6%97%A5%E6%9C%AC%3F",
      { replace: true },
    );
    expect(mockSearchParameters.toString()).toBe("category=docs&tag=a&tag=b");
  });

  it("keeps the bare question mark when clearing the only search param", () => {
    mockSearchParameters = new URLSearchParams("search=forms");
    render(<SearchBar />, { wrapper: WithAdapter });
    fireEvent.change(screen.getByLabelText("Search posts..."), {
      target: { value: "" },
    });
    fireEvent.submit(screen.getByLabelText("Search posts..."));
    expect(mockNavigate).toHaveBeenCalledExactlyOnceWith("?", {
      replace: true,
    });
  });

  it("debounces URL replacement through the adapter", () => {
    vi.useFakeTimers();
    render(<SearchBar />, { wrapper: WithAdapter });
    fireEvent.change(screen.getByLabelText("Search posts..."), {
      target: { value: "  alerts  " },
    });
    expect(mockNavigate).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(mockNavigate).toHaveBeenCalledExactlyOnceWith("?search=alerts", {
      replace: true,
    });
  });

  it("initializes the input from the search URL parameter", () => {
    mockSearchParameters = new URLSearchParams("search=buttons");

    render(<SearchBar />, { wrapper: WithAdapter });

    expect(screen.getByLabelText("Search posts...")).toHaveValue("buttons");
  });

  it("submits a trimmed query through the onSearch callback", () => {
    const onSearch = vi.fn();
    render(<SearchBar onSearch={onSearch} />, { wrapper: WithAdapter });

    fireEvent.change(screen.getByLabelText("Search posts..."), {
      target: { value: "  cards  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(onSearch).toHaveBeenCalledWith("cards");
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("updates the URL search parameter when no callback is provided", () => {
    mockSearchParameters = new URLSearchParams("category=docs");
    render(<SearchBar />, { wrapper: WithAdapter });

    fireEvent.change(screen.getByLabelText("Search posts..."), {
      target: { value: "forms" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(mockNavigate).toHaveBeenCalledWith("?category=docs&search=forms", {
      replace: true,
    });
  });

  it("removes the URL search parameter when submitting an empty query", () => {
    mockSearchParameters = new URLSearchParams("category=docs&search=forms");
    render(<SearchBar />, { wrapper: WithAdapter });

    fireEvent.change(screen.getByLabelText("Search posts..."), {
      target: { value: "  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(mockNavigate).toHaveBeenCalledWith("?category=docs", {
      replace: true,
    });
  });

  it("debounces typed changes before calling onSearch", () => {
    vi.useFakeTimers();
    const onSearch = vi.fn();
    render(<SearchBar onSearch={onSearch} />, { wrapper: WithAdapter });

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
    const { rerender } = render(<SearchBar onSearch={first} />, {
      wrapper: WithAdapter,
    });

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
    const { rerender } = render(<SearchBar onSearch={onSearch} />, {
      wrapper: WithAdapter,
    });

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
    render(<SearchBar onSearch={onSearch} />, { wrapper: WithAdapter });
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
    render(<SearchBar onSearch={onSearch} />, { wrapper: WithAdapter });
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
    render(<SearchBar />, { wrapper: WithAdapter });
    const field = screen.getByLabelText("Search posts...");

    fireEvent.change(field, { target: { value: "forms" } });
    fireEvent.submit(field);
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(mockNavigate).toHaveBeenCalledExactlyOnceWith("?search=forms", {
      replace: true,
    });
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
    const { rerender, unmount } = render(<SearchBar />, {
      wrapper: WithAdapter,
    });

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

describe("SearchBar without a provider", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
    vi.restoreAllMocks();
  });

  it("hydrates the empty server URL before reading the browser URL", async () => {
    window.history.replaceState(
      null,
      "",
      "/tutorials?search=buttons&view=series",
    );
    const tree = <SearchBar />;
    const container = document.createElement("div");
    container.innerHTML = renderToString(tree);
    document.body.append(container);
    expect(container.querySelector("input")).toHaveValue("");
    const hydrationErrors: unknown[] = [];
    const root = hydrateRoot(container, tree, {
      onRecoverableError: (error) => {
        hydrationErrors.push(error);
      },
    });
    try {
      await waitFor(() => {
        expect(container.querySelector("input")).toHaveValue("buttons");
      });
      expect(hydrationErrors).toEqual([]);
    } finally {
      act(() => {
        root.unmount();
      });
      container.remove();
    }
  });

  it("navigates with the browser history when no adapter is set", () => {
    window.history.replaceState(null, "", "/tutorials?category=docs");
    const scroll = vi.spyOn(window, "scrollTo").mockImplementation(vi.fn());
    const push = vi.spyOn(window.history, "pushState");
    const replace = vi.spyOn(window.history, "replaceState");
    render(<SearchBar />);
    fireEvent.change(screen.getByLabelText("Search posts..."), {
      target: { value: "forms" },
    });
    fireEvent.submit(screen.getByLabelText("Search posts..."));
    expect(replace).toHaveBeenCalledExactlyOnceWith(
      null,
      "",
      "?category=docs&search=forms",
    );
    expect(push).not.toHaveBeenCalled();
    expect(window.location.search).toBe("?category=docs&search=forms");
    expect(scroll).toHaveBeenCalledExactlyOnceWith(0, 0);
  });
});
