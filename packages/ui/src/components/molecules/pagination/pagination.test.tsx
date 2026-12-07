import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { WithRouterAdapter } from "../../../__tests__/router-adapter";

import { Pagination } from "./pagination";

describe("Pagination", () => {
  it("renders a visible root that merges className", () => {
    const { container } = render(<Pagination className="custom-class" />);
    expect(container.firstChild).toBeVisible();
    expect(container.firstChild).toHaveClass("custom-class");
  });

  it("is a labelled nav whose pages are single links without nested buttons", () => {
    render(<Pagination baseUrl="/blog" currentPage={3} totalPages={10} />);
    const nav = screen.getByRole("navigation", { name: "Pagination" });
    expect(nav.querySelector("a button, button a")).toBeNull();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute(
      "href",
      "/blog?page=2",
    );
    expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute(
      "href",
      "/blog?page=4",
    );
  });

  it("marks only the current page with aria-current", () => {
    render(<Pagination baseUrl="/blog" currentPage={3} totalPages={10} />);
    expect(screen.getByRole("link", { name: "3" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "4" })).not.toHaveAttribute(
      "aria-current",
    );
  });
});

describe("Pagination labels", () => {
  it("localizes the landmark and the previous / next links", () => {
    render(
      <Pagination
        baseUrl="/blog"
        currentPage={3}
        labels={{
          navigation: "Pages",
          next: "Suivante",
          previous: "Precedente",
        }}
        totalPages={10}
      />,
    );
    expect(
      screen.getByRole("navigation", { name: "Pages" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Suivante" })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Precedente" }),
    ).toBeInTheDocument();
  });

  it("keeps the English default for a label passed as undefined", () => {
    render(
      <Pagination
        baseUrl="/blog"
        currentPage={3}
        labels={{ next: undefined }}
        totalPages={10}
      />,
    );
    expect(screen.getByRole("link", { name: "Next" })).toBeInTheDocument();
  });
});

describe("Pagination links through the adapter", () => {
  it("renders plain anchors with no provider", () => {
    render(<Pagination baseUrl="/blog" currentPage={3} totalPages={10} />);
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(
      [2, 1, 2, 3, 4, 5, 4].map((page) => `/blog?page=${page}`),
    );
    expect(
      links.filter(
        (link) =>
          link.hasAttribute("prefetch") ||
          link.hasAttribute("data-router-link"),
      ),
    ).toEqual([]);
  });

  it("renders the provider's router links, with the button styles", () => {
    render(<Pagination baseUrl="/blog" currentPage={3} totalPages={10} />, {
      wrapper: WithRouterAdapter,
    });
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(7);
    expect(
      links.filter(
        (link) =>
          !link.hasAttribute("data-router-link") ||
          !link.classList.contains("inline-flex"),
      ),
    ).toEqual([]);
  });
});
