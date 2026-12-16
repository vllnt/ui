import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ScrollArea, ScrollBar } from "./scroll-area";

describe("ScrollArea", () => {
  it("renders a visible root that merges className and forwards ref", () => {
    const ref = { current: null };
    const { container } = render(
      <ScrollArea className="custom-class" ref={ref} />,
    );
    expect(container.firstChild).toBeVisible();
    expect(container.firstChild).toHaveClass("custom-class");
    expect(ref.current).toBeInstanceOf(HTMLElement);
  });
});

function height(value: number) {
  return { configurable: true, get: () => value };
}

function stubOverflow(scrolls: boolean) {
  Object.defineProperty(
    HTMLElement.prototype,
    "scrollHeight",
    height(scrolls ? 400 : 100),
  );
  Object.defineProperty(HTMLElement.prototype, "clientHeight", height(100));
}

describe("ScrollArea keyboard access", () => {
  afterEach(() => {
    stubOverflow(false);
  });

  it("makes the viewport a named tab stop when its content overflows", () => {
    stubOverflow(true);
    render(<ScrollArea aria-label="Release notes">content</ScrollArea>);
    const viewport = screen.getByRole("region", { name: "Release notes" });
    expect(viewport).toHaveAttribute("data-radix-scroll-area-viewport");
    expect(viewport).toHaveAttribute("tabindex", "0");
  });

  it("adds no tab stop when nothing scrolls", () => {
    stubOverflow(false);
    const { container } = render(<ScrollArea>content</ScrollArea>);
    expect(
      container.querySelector("[data-radix-scroll-area-viewport]"),
    ).not.toHaveAttribute("tabindex");
  });
});

describe("ScrollArea Radix-compatible markers", () => {
  it("marks the viewport with data-radix-scroll-area-viewport", () => {
    const { container } = render(
      <ScrollArea>
        <p>Content</p>
      </ScrollArea>,
    );
    const viewport = container.querySelector(
      "[data-radix-scroll-area-viewport]",
    );
    expect(viewport).toBeInTheDocument();
    expect(viewport).toContainElement(screen.getByText("Content"));
  });
});

describe("ScrollArea x axis", () => {
  it("clips the x axis without a horizontal scrollbar, like Radix", () => {
    const { container } = render(
      <ScrollArea>
        <p>Content</p>
      </ScrollArea>,
    );
    const viewport = container.querySelector<HTMLElement>(
      "[data-radix-scroll-area-viewport]",
    );
    expect(viewport).toHaveClass("!overflow-x-hidden");
  });

  it("lets the x axis scroll once a horizontal scrollbar renders", () => {
    const { container } = render(
      <ScrollArea>
        <p>Content</p>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>,
    );
    const viewport = container.querySelector<HTMLElement>(
      "[data-radix-scroll-area-viewport]",
    );
    expect(viewport).not.toHaveClass("!overflow-x-hidden");
  });
});

describe("ScrollArea asChild", () => {
  it("renders its single child as the root and scrolls the child's content", () => {
    render(
      <ScrollArea asChild className="custom-class">
        <section data-testid="root">
          <p>content</p>
        </section>
      </ScrollArea>,
    );
    const root = screen.getByTestId("root");
    expect(root.tagName).toBe("SECTION");
    expect(root).toHaveClass("custom-class", "overflow-hidden");
    expect(screen.getByText("content")).toBeInTheDocument();
    expect(
      root.querySelector("[data-radix-scroll-area-viewport]"),
    ).toContainElement(screen.getByText("content"));
  });

  it("renders its single child as the scrollbar with asChild", () => {
    render(
      <ScrollArea>
        <ScrollBar asChild orientation="horizontal">
          <aside data-testid="bar" />
        </ScrollBar>
      </ScrollArea>,
    );
    expect(screen.getByTestId("bar").tagName).toBe("ASIDE");
  });
});
