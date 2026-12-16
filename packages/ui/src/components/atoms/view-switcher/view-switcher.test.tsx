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

import { type UIAdapter, UIProvider } from "../../../lib/ui-adapter";

import { ViewSwitcher } from "./view-switcher";

const FOCUS_RING_CLASSES = [
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring",
  "focus-visible:ring-offset-2",
];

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

const defaultOptions = [
  { key: "all", label: "All" },
  { key: "series", label: "Series" },
];

describe("ViewSwitcher", () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    mockSearchParameters = new URLSearchParams();
  });

  it("copies read-only params, retaining repeated and encoded values", () => {
    mockSearchParameters = new URLSearchParams(
      "search=C%2B%2B&tag=a&tag=b&view=series",
    );
    (["set", "append", "delete", "sort"] as const).forEach((method) => {
      vi.spyOn(mockSearchParameters, method).mockImplementation(() => {
        throw new Error("Search params are read-only");
      });
    });
    render(<ViewSwitcher options={defaultOptions} />, { wrapper: WithAdapter });
    fireEvent.click(screen.getByRole("tab", { name: "All" }));
    expect(mockNavigate).toHaveBeenCalledExactlyOnceWith(
      "/tutorials?search=C%2B%2B&tag=a&tag=b",
      { scroll: false },
    );
    expect(mockSearchParameters.toString()).toBe(
      "search=C%2B%2B&tag=a&tag=b&view=series",
    );
  });

  it("renders all options as tabs in a tablist, first selected by default", () => {
    render(<ViewSwitcher options={defaultOptions} />, { wrapper: WithAdapter });
    expect(screen.getByRole("tablist")).toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    expect(screen.getByText("All")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Series")).toHaveAttribute(
      "aria-selected",
      "false",
    );
  });

  it("applies custom className", () => {
    render(<ViewSwitcher className="custom-class" options={defaultOptions} />, {
      wrapper: WithAdapter,
    });
    expect(screen.getByRole("tablist")).toHaveClass("custom-class");
  });

  it("marks option matching URL param as selected", () => {
    mockSearchParameters = new URLSearchParams("view=series");
    render(<ViewSwitcher options={defaultOptions} />, { wrapper: WithAdapter });
    expect(screen.getByText("Series")).toHaveAttribute("aria-selected", "true");
  });

  it("uses custom defaultKey", () => {
    render(<ViewSwitcher defaultKey="series" options={defaultOptions} />, {
      wrapper: WithAdapter,
    });
    expect(screen.getByText("Series")).toHaveAttribute("aria-selected", "true");
  });

  it("pushes URL with param on non-default selection", () => {
    render(<ViewSwitcher options={defaultOptions} />, { wrapper: WithAdapter });
    fireEvent.click(screen.getByText("Series"));
    expect(mockNavigate).toHaveBeenCalledWith("/tutorials?view=series", {
      scroll: false,
    });
  });

  it("removes param when selecting default option", () => {
    mockSearchParameters = new URLSearchParams("view=series");
    render(<ViewSwitcher options={defaultOptions} />, { wrapper: WithAdapter });
    fireEvent.click(screen.getByText("All"));
    expect(mockNavigate).toHaveBeenCalledWith("/tutorials", { scroll: false });
  });

  it("uses custom paramName", () => {
    render(<ViewSwitcher options={defaultOptions} paramName="tab" />, {
      wrapper: WithAdapter,
    });
    fireEvent.click(screen.getByText("Series"));
    expect(mockNavigate).toHaveBeenCalledWith("/tutorials?tab=series", {
      scroll: false,
    });
  });

  it("keeps a single tab stop on the selected view", () => {
    render(<ViewSwitcher defaultKey="series" options={defaultOptions} />, {
      wrapper: WithAdapter,
    });
    expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute(
      "tabindex",
      "-1",
    );
    expect(screen.getByRole("tab", { name: "Series" })).toHaveAttribute(
      "tabindex",
      "0",
    );
  });

  it("moves focus with arrow keys, Home and End without navigating (APG tabs, manual activation)", () => {
    render(
      <ViewSwitcher
        options={[...defaultOptions, { key: "grid", label: "Grid" }]}
      />,
      { wrapper: WithAdapter },
    );
    const all = screen.getByRole("tab", { name: "All" });
    all.focus();
    fireEvent.keyDown(all, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Series" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("tab", { name: "Series" }), {
      key: "End",
    });
    expect(screen.getByRole("tab", { name: "Grid" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("tab", { name: "Grid" }), {
      key: "Home",
    });
    expect(all).toHaveFocus();
    fireEvent.keyDown(all, { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "Grid" })).toHaveFocus();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("preserves other search params", () => {
    mockSearchParameters = new URLSearchParams("category=design");
    render(<ViewSwitcher options={defaultOptions} />, { wrapper: WithAdapter });
    fireEvent.click(screen.getByText("Series"));
    expect(mockNavigate).toHaveBeenCalledWith(
      "/tutorials?category=design&view=series",
      { scroll: false },
    );
  });
});

describe("ViewSwitcher without a provider", () => {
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
    const tree = <ViewSwitcher options={defaultOptions} />;
    const container = document.createElement("div");
    container.innerHTML = renderToString(tree);
    document.body.append(container);
    expect(container.querySelector('[aria-selected="true"]')).toHaveTextContent(
      "All",
    );
    const hydrationErrors: unknown[] = [];
    const root = hydrateRoot(container, tree, {
      onRecoverableError: (error) => {
        hydrationErrors.push(error);
      },
    });
    try {
      await waitFor(() => {
        expect(
          container.querySelector('[aria-selected="true"]'),
        ).toHaveTextContent("Series");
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
    render(<ViewSwitcher options={defaultOptions} />);
    fireEvent.click(screen.getByRole("tab", { name: "Series" }));
    expect(push).toHaveBeenCalledExactlyOnceWith(
      null,
      "",
      "/tutorials?category=docs&view=series",
    );
    expect(replace).not.toHaveBeenCalled();
    expect(window.location.search).toBe("?category=docs&view=series");
    expect(scroll).not.toHaveBeenCalled();
  });
});

it("ViewSwitcher shows the --ring focus ring on every tab", () => {
  render(<ViewSwitcher options={defaultOptions} />, { wrapper: WithAdapter });
  const tabs = screen.getAllByRole("tab");
  expect(tabs).toHaveLength(2);
  tabs.forEach((tab) => {
    expect(tab).toHaveClass(...FOCUS_RING_CLASSES);
  });
});
