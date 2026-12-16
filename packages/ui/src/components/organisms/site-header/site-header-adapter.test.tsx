import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { requireElement } from "../../../__tests__/require-element";
import { routerAt } from "../../../__tests__/router-adapter";
import { stubMatchMedia } from "../../../__tests__/stub-match-media";

import type { SiteHeaderProps } from "./nav-parts";
import { SiteHeader } from "./site-header";

const PROPS: SiteHeaderProps = {
  brand: "Acme",
  cta: { href: "/start", label: "Start" },
  homeHref: "/",
  items: [
    { bar: "tablet", href: "/docs", label: "Docs" },
    { bar: "desktop", href: "/pricing", label: "Pricing" },
  ],
  labels: {
    close: "Close menu",
    home: "Acme home",
    menu: "Menu",
    open: "Open menu",
    primary: "Primary",
  },
};

const NETWORK = {
  groups: [
    {
      id: "sites",
      items: [
        { current: true, href: "https://docs.example.com", label: "Acme" },
        { current: false, href: "https://app.example.com", label: "App" },
      ],
    },
  ],
  label: "Acme network",
};

const NETWORKS = [
  { name: "without a network", network: undefined },
  { name: "with the basic switcher", network: NETWORK },
  {
    name: "with the searchable network panel",
    network: {
      ...NETWORK,
      search: {
        empty: (query: string) => `No sites for ${query}`,
        label: "Find sites",
      },
    },
  },
];

beforeEach(() => {
  stubMatchMedia(false);
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
});

describe("SiteHeader adapter", () => {
  it.each(["/docs/installation", "/pricing"])(
    "takes active navigation from UIProvider at %s",
    (pathname) => {
      render(<SiteHeader {...PROPS} />, { wrapper: routerAt(pathname) });
      const href = pathname.startsWith("/docs") ? "/docs" : "/pricing";
      const current = document.querySelectorAll('[aria-current="page"]');
      expect(current).toHaveLength(2);
      expect([...current].map((link) => link.getAttribute("href"))).toEqual([
        href,
        href,
      ]);
      expect(
        [...current].every((link) => link.hasAttribute("data-router-link")),
      ).toBe(true);
    },
  );

  it("keeps currentHref ahead of the adapter pathname", () => {
    render(<SiteHeader {...PROPS} currentHref="/pricing" />, {
      wrapper: routerAt("/docs"),
    });
    expect(requireElement(document, '[aria-current="page"]')).toHaveAttribute(
      "href",
      "/pricing",
    );
  });

  it.each(NETWORKS)(
    "renders internal links through UIProvider $name",
    ({ network }) => {
      const { container } = render(
        <SiteHeader {...PROPS} network={network} />,
        {
          wrapper: routerAt("/docs"),
        },
      );
      const links = container.querySelectorAll('a[href^="/"]');
      expect(links.length).toBeGreaterThan(4);
      expect(
        [...links].every((link) => link.hasAttribute("data-router-link")),
      ).toBe(true);
      if (network) {
        fireEvent.click(
          screen.getByRole("button", { name: "Acme, Acme network" }),
        );
        const home = requireElement(
          container,
          '#site-network a[aria-current="true"]',
        );
        expect(home).toHaveAttribute("data-router-link");
        fireEvent.click(home);
        expect(requireElement(container, "#site-network")).toHaveAttribute(
          "hidden",
        );
        expect(
          requireElement(
            container,
            '#site-network a[href="https://app.example.com"]',
          ),
        ).not.toHaveAttribute("data-router-link");
      } else {
        expect(screen.getByRole("link", { name: "Acme home" })).toHaveAttribute(
          "data-router-link",
        );
      }
    },
  );

  it.each(NETWORKS)(
    "hydrates safely with no provider $name",
    async ({ network }) => {
      const tree = <SiteHeader {...PROPS} network={network} />;
      const container = document.createElement("div");
      container.innerHTML = renderToString(tree);
      expect(container.querySelector('[aria-current="page"]')).toBeNull();
      expect(container.querySelector("[data-router-link]")).toBeNull();
      document.body.append(container);
      window.history.replaceState(null, "", "/docs/installation");
      const errors: unknown[] = [];
      const root = hydrateRoot(container, tree, {
        onRecoverableError: (error) => errors.push(error),
      });
      try {
        await waitFor(() => {
          expect(
            requireElement(container, '[aria-current="page"]'),
          ).toHaveAttribute("href", "/docs");
        });
        expect(errors).toEqual([]);
        if (network) {
          expect(
            requireElement(container, '#site-network [aria-current="true"]'),
          ).toHaveAttribute("href", "/");
        }
      } finally {
        act(() => {
          root.unmount();
        });
        container.remove();
      }
    },
  );
});
