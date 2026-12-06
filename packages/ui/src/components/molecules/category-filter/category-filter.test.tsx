import { act, render, screen, waitFor } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { routerAt } from "../../../__tests__/router-adapter";

import { CategoryFilter } from "./category-filter";

const wrapper = routerAt("/en/design-systems");

describe("CategoryFilter", () => {
  it("renders nothing when there are no categories", () => {
    const { container } = render(<CategoryFilter categories={[]} lang="en" />, {
      wrapper,
    });
    expect(container).toBeEmptyDOMElement();
  });

  it("deduplicates and sorts labels, rendering the selected one as a non-link badge", () => {
    render(
      <CategoryFilter
        categories={["zeta", "alpha", "zeta", "design systems"]}
        lang="en"
      />,
      { wrapper },
    );
    expect(
      screen
        .getAllByText(/Alpha|Design systems|Zeta/)
        .map((node) => node.textContent),
    ).toEqual(["Alpha", "Design systems", "Zeta"]);
    expect(screen.getByText("Design systems").closest("a")).toBeNull();
    expect(screen.getByText("Alpha").closest("a")).toHaveAttribute(
      "href",
      "/en/alpha",
    );
  });

  it("slugifies category links with the active language", () => {
    render(
      <CategoryFilter categories={["Résumé Tips", "Data & AI"]} lang="fr" />,
      { wrapper },
    );
    expect(screen.getByText("Résumé Tips").closest("a")).toHaveAttribute(
      "href",
      "/fr/resume-tips",
    );
    expect(screen.getByText("Data & AI").closest("a")).toHaveAttribute(
      "href",
      "/fr/data-ai",
    );
  });

  it("renders category links through the UIProvider router link", () => {
    render(<CategoryFilter categories={["alpha"]} lang="en" />, { wrapper });
    expect(screen.getByText("Alpha").closest("a")).toHaveAttribute(
      "data-router-link",
    );
  });

  it("selects nothing on the server with no provider", () => {
    const html = document.createElement("div");
    html.innerHTML = renderToString(
      <CategoryFilter categories={["alpha", "design systems"]} lang="en" />,
    );
    expect(
      [...html.querySelectorAll("a")].map((link) => link.getAttribute("href")),
    ).toEqual(["/en/alpha", "/en/design-systems"]);
  });

  it("hydrates with no provider, then selects the browser URL's category", async () => {
    const tree = (
      <CategoryFilter categories={["alpha", "design systems"]} lang="en" />
    );
    const container = document.createElement("div");
    container.innerHTML = renderToString(tree);
    document.body.append(container);
    expect(container.querySelectorAll("a")).toHaveLength(2);
    window.history.replaceState(null, "", "/en/design-systems");
    const hydrationErrors: unknown[] = [];
    const root = hydrateRoot(container, tree, {
      onRecoverableError: (error) => hydrationErrors.push(error),
    });
    try {
      await waitFor(() => {
        expect(
          container.querySelector('a[href="/en/design-systems"]'),
        ).toBeNull();
      });
      expect(container.textContent).toContain("Design systems");
      expect(container.querySelector('a[href="/en/alpha"]')).not.toBeNull();
      expect(hydrationErrors).toEqual([]);
    } finally {
      act(() => {
        root.unmount();
      });
      container.remove();
      window.history.replaceState(null, "", "/");
    }
  });
});
