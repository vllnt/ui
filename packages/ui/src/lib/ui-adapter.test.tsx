import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AdapterImage,
  AdapterLink,
  type AdapterLinkProps,
  type UIAdapter,
  UIProvider,
  useNavigate,
  usePathname,
  useSearchParams as useSearchParameters,
} from "./ui-adapter";

function MarkedLink({ children, prefetch, ...props }: AdapterLinkProps) {
  return (
    <a data-adapter="test" data-prefetch={String(prefetch)} {...props}>
      {children}
    </a>
  );
}

const markedAdapter: UIAdapter = { Link: MarkedLink };

const pushed: string[] = [];

function recordPush(href: string): void {
  pushed.push(href);
}

const recordingAdapter: UIAdapter = {
  useNavigate: () => recordPush,
  usePathname: () => "/from-adapter",
  useSearchParams: () => new URLSearchParams("tab=props"),
};

/** Shows the location the hooks read, and navigates on its buttons. */
function Location() {
  const pathname = usePathname();
  const query = useSearchParameters();
  const navigate = useNavigate();
  return (
    <div>
      <output data-testid="pathname">{pathname}</output>
      <output data-testid="query">{query.toString()}</output>
      <button
        onClick={() => {
          navigate("/docs/start?step=2");
        }}
        type="button"
      >
        push
      </button>
      <button
        onClick={() => {
          navigate("?step=3", { replace: true, scroll: false });
        }}
        type="button"
      >
        replace
      </button>
    </div>
  );
}

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("AdapterLink with no provider", () => {
  it("renders a plain anchor and drops the router-only prefetch prop", () => {
    // React drops an unknown boolean attribute from the DOM itself, but warns.
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {
      return;
    });
    render(
      <AdapterLink className="nav" href="/docs" prefetch={false}>
        Docs
      </AdapterLink>,
    );
    const link = screen.getByRole("link", { name: "Docs" });
    expect(link.tagName).toBe("A");
    expect(link).toHaveAttribute("href", "/docs");
    expect(link).toHaveClass("nav");
    expect(link).not.toHaveAttribute("prefetch");
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("writes href last, as next/link does, so server markup keeps its order", () => {
    expect(
      renderToString(
        <AdapterLink href="/docs" rel="next" target="_self">
          Docs
        </AdapterLink>,
      ),
    ).toBe('<a rel="next" target="_self" href="/docs">Docs</a>');
  });
});

describe("AdapterLink with a provider", () => {
  it("renders the adapter's Link with every prop", () => {
    render(
      <UIProvider adapter={markedAdapter}>
        <AdapterLink href="/docs" prefetch={false}>
          Docs
        </AdapterLink>
      </UIProvider>,
    );
    const link = screen.getByRole("link", { name: "Docs" });
    expect(link).toHaveAttribute("data-adapter", "test");
    expect(link).toHaveAttribute("data-prefetch", "false");
    expect(link).toHaveAttribute("href", "/docs");
  });
});

describe("AdapterImage with no provider", () => {
  it("renders a lazy, async-decoded img with its size", () => {
    render(<AdapterImage alt="Avatar" height={96} src="/a.png" width={96} />);
    const image = screen.getByRole("img", { name: "Avatar" });
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("decoding", "async");
    expect(image).toHaveAttribute("width", "96");
    expect(image).toHaveAttribute("height", "96");
    expect(image).not.toHaveAttribute("priority");
  });

  it("loads a priority image eagerly", () => {
    render(<AdapterImage alt="Hero" priority src="/hero.png" />);
    const image = screen.getByRole("img", { name: "Hero" });
    expect(image).toHaveAttribute("loading", "eager");
    expect(image).toHaveAttribute("fetchpriority", "high");
  });

  it("renders the adapter's Image when the provider has one", () => {
    const adapter: UIAdapter = {
      Image: ({ alt }) => <span aria-label={`adapter ${alt}`} role="img" />,
    };
    render(
      <UIProvider adapter={adapter}>
        <AdapterImage alt="Avatar" src="/a.png" />
      </UIProvider>,
    );
    expect(screen.getByRole("img", { name: "adapter Avatar" })).toBeVisible();
  });
});

describe("location hooks with no provider", () => {
  it("follow useNavigate and the browser's back and forward", () => {
    window.history.replaceState(null, "", "/start?step=1");
    render(<Location />);
    expect(screen.getByTestId("pathname")).toHaveTextContent("/start");
    expect(screen.getByTestId("query")).toHaveTextContent("step=1");

    fireEvent.click(screen.getByRole("button", { name: "push" }));
    expect(window.location.pathname).toBe("/docs/start");
    expect(screen.getByTestId("pathname")).toHaveTextContent("/docs/start");
    expect(screen.getByTestId("query")).toHaveTextContent("step=2");
    const entries = window.history.length;

    fireEvent.click(screen.getByRole("button", { name: "replace" }));
    expect(window.history.length).toBe(entries);
    expect(screen.getByTestId("pathname")).toHaveTextContent("/docs/start");
    expect(screen.getByTestId("query")).toHaveTextContent("step=3");

    act(() => {
      window.history.pushState(null, "", "/elsewhere");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(screen.getByTestId("pathname")).toHaveTextContent("/elsewhere");
    expect(screen.getByTestId("query")).toBeEmptyDOMElement();
  });

  it("read the adapter's hooks when the provider has them", () => {
    render(
      <UIProvider adapter={recordingAdapter}>
        <Location />
      </UIProvider>,
    );
    expect(screen.getByTestId("pathname")).toHaveTextContent("/from-adapter");
    expect(screen.getByTestId("query")).toHaveTextContent("tab=props");
    fireEvent.click(screen.getByRole("button", { name: "push" }));
    expect(pushed).toEqual(["/docs/start?step=2"]);
    expect(window.location.pathname).toBe("/");
  });
});

describe("server render with no provider", () => {
  it("renders an anchor, an empty pathname and an empty query", () => {
    window.history.replaceState(null, "", "/client-only?x=1");
    const html = renderToString(
      <>
        <AdapterLink href="/docs" prefetch>
          Docs
        </AdapterLink>
        <Location />
      </>,
    );
    expect(html).toContain('<a href="/docs">Docs</a>');
    expect(html).toContain('<output data-testid="pathname"></output>');
    expect(html).toContain('<output data-testid="query"></output>');
  });
});
