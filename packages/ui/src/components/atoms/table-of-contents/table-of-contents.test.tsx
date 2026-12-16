import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TableOfContents } from "./table-of-contents";

const FOCUS_RING_CLASSES = [
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring",
  "focus-visible:ring-offset-2",
];

const emptyEntries = (): IntersectionObserverEntry[] => [];

class MockIntersectionObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn(emptyEntries);
  root = null;
  rootMargin = "";
  thresholds: readonly number[] = [];
}

beforeEach(() => {
  Object.defineProperty(window, "IntersectionObserver", {
    configurable: true,
    value: MockIntersectionObserver,
    writable: true,
  });
});

describe("TableOfContents", () => {
  const sections = [
    { id: "intro", title: "Introduction" },
    { id: "design", title: "Design" },
    { id: "api", title: "API" },
  ];

  it("renders one button per section under the on-this-page heading in an aside landmark", () => {
    const { container } = render(<TableOfContents sections={sections} />);
    expect(screen.getByText("Introduction")).toBeInTheDocument();
    expect(screen.getByText("Design")).toBeInTheDocument();
    expect(screen.getByText("API")).toBeInTheDocument();
    expect(screen.getByText("On This Page")).toBeInTheDocument();
    expect(container.querySelector("aside")).toBeInTheDocument();
  });

  it("renders nothing when sections is empty", () => {
    const { container } = render(<TableOfContents sections={[]} />);
    expect(container.firstChild).toBeNull();
  });
});

it("TableOfContents shows the --ring focus ring on every section button", () => {
  render(
    <TableOfContents
      sections={[
        { id: "intro", title: "Introduction" },
        { id: "api", title: "API" },
      ]}
    />,
  );
  const buttons = screen.getAllByRole("button");
  expect(buttons).toHaveLength(2);
  buttons.forEach((button) => {
    expect(button).toHaveClass(...FOCUS_RING_CLASSES);
  });
});
