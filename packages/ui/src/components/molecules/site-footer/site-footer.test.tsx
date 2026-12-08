import { render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { HOSTILE_LINK_DATA } from "../../../__tests__/hostile-link-data";
import { requireElement } from "../../../__tests__/require-element";
import { WithRouterAdapter } from "../../../__tests__/router-adapter";
import { FOCUS_RING } from "../../../lib/focus-ring";
import type { ShellLinkData } from "../../../lib/shell-link";

import { SiteFooter, type SiteFooterColumn } from "./site-footer";

const COLUMNS: SiteFooterColumn[] = [
  {
    heading: "Product",
    id: "product",
    links: [
      { href: "/pricing", label: "Pricing" },
      { href: "/changelog", label: "Changelog" },
    ],
  },
  {
    heading: "Sites",
    id: "sites",
    links: [
      { external: true, href: "https://docs.example.com", label: "Docs" },
      { external: true, href: "https://blog.example.com", label: "Blog" },
    ],
  },
];

function renderFooter(
  props: Partial<React.ComponentProps<typeof SiteFooter>> = {},
) {
  return render(
    <>
      <main id="main">Page</main>
      <SiteFooter
        brand="Acme"
        columns={COLUMNS}
        navLabel="Footer"
        otherSite="other site"
        tagline="Tools for builders."
        {...props}
      />
    </>,
  );
}

describe("SiteFooter", () => {
  it("gives every internal and external link the keyboard focus ring", () => {
    renderFooter();
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(4);
    links.forEach((link) => expect(link).toHaveClass(FOCUS_RING));
  });

  it("is a contentinfo landmark outside main", () => {
    const { container } = renderFooter();
    const footer = screen.getByRole("contentinfo");
    expect(container.querySelector("main")).not.toContainElement(footer);
    expect(footer.closest("main")).toBeNull();
  });

  it("shows the brand and the tagline it is given", () => {
    renderFooter();
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByText("Acme")).toBeInTheDocument();
    expect(within(footer).getByText("Tools for builders.")).toBeInTheDocument();
  });

  it("holds no brand of its own: the brand is what the caller passes", () => {
    renderFooter({ brand: "Globex" });
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByText("Globex")).toBeInTheDocument();
    expect(within(footer).queryByText("Acme")).toBeNull();
  });

  it("names its navigation", () => {
    renderFooter();
    expect(
      screen.getByRole("navigation", { name: "Footer" }),
    ).toBeInTheDocument();
  });

  it("gives each column an h2 title and a list it labels", () => {
    renderFooter();
    const headings = screen.getAllByRole("heading", { level: 2 });
    expect(headings.map((heading) => heading.textContent)).toEqual([
      "Product",
      "Sites",
    ]);
    const list = screen.getByRole("list", { name: "Product" });
    expect(within(list).getAllByRole("link")).toHaveLength(2);
    expect(headings[0]).toHaveAttribute("id", "footer-product");
  });

  it("marks an external link with an arrow and the other-site text", () => {
    renderFooter();
    const link = screen.getByRole("link", { name: /Docs/ });
    expect(link).toHaveAttribute("href", "https://docs.example.com");
    expect(link).toHaveTextContent("Docs↗ (other site)");
    expect(link.querySelector('[aria-hidden="true"]')).toHaveTextContent("↗");
    expect(link.querySelector(".sr-only")).toHaveTextContent("(other site)");
  });

  it("leaves an internal link without the other-site text", () => {
    renderFooter();
    const link = screen.getByRole("link", { name: "Pricing" });
    expect(link).toHaveAttribute("href", "/pricing");
    expect(link).not.toHaveTextContent("other site");
  });

  it("renders the bottom row only when it is given", () => {
    const { unmount } = renderFooter();
    expect(screen.queryByText("© Acme")).toBeNull();
    unmount();
    renderFooter({ bottom: "© Acme" });
    expect(screen.getByText("© Acme")).toBeInTheDocument();
  });

  it("shares four tracks up to four columns", () => {
    renderFooter();
    const grid = screen.getByRole("navigation", { name: "Footer" });
    expect(grid).toHaveClass("md:grid-cols-4");
    expect(grid.className).not.toContain("grid-cols-5");
  });

  it("takes five tracks from 1200 px for five columns", () => {
    const five: SiteFooterColumn[] = Array.from({ length: 5 }, (_, index) => ({
      heading: `Column ${index + 1}`,
      id: `column-${index + 1}`,
      links: [{ href: `/c${index + 1}`, label: `Link ${index + 1}` }],
    }));
    renderFooter({ columns: five });
    const grid = screen.getByRole("navigation", { name: "Footer" });
    expect(grid).toHaveClass("min-[1200px]:grid-cols-5", "md:grid-cols-3");
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(5);
  });

  it.each(["glass", "solid"] as const)(
    "renders the flat footer for the %s material: no shadow, no blur",
    (material) => {
      const { container } = renderFooter({ material });
      const footer = container.querySelector("footer");
      expect(footer).toHaveAttribute("data-material", "solid");
      expect(footer?.outerHTML).not.toMatch(/shadow|blur|backdrop/);
    },
  );
});

describe("SiteFooter markup with no new prop", () => {
  it("is the 0.4.0 markup, apart from data-shell-slot", () => {
    const markup = renderToStaticMarkup(
      <SiteFooter
        bottom="© Acme"
        brand="Acme"
        columns={COLUMNS}
        navLabel="Footer"
        otherSite="other site"
        tagline="Tools for builders."
      />,
    );
    expect(
      markup.replaceAll(/ data-shell-slot="[^"]*"/g, ""),
    ).toMatchSnapshot();
  });
});

describe("SiteFooter slots", () => {
  it.each([
    ["an internal link", 'a[href="/pricing"]'],
    ["an external link", 'a[href="https://docs.example.com"]'],
  ])("marks %s with the footer slot", (_name, selector) => {
    renderFooter();
    expect(requireElement(document, selector)).toHaveAttribute(
      "data-shell-slot",
      "footer",
    );
  });

  it("marks every anchor it draws", () => {
    renderFooter();
    const anchors = [...screen.getByRole("contentinfo").querySelectorAll("a")];
    expect(anchors).toHaveLength(4);
    expect(
      anchors.filter((anchor) => anchor.dataset.shellSlot !== "footer"),
    ).toEqual([]);
  });
});

function links(data: ShellLinkData): SiteFooterColumn[] {
  return [
    {
      heading: "Product",
      id: "product",
      links: [
        { data, href: "/pricing", label: "Pricing" },
        {
          data,
          external: true,
          href: "https://docs.example.com",
          label: "Docs",
        },
      ],
    },
  ];
}

describe("SiteFooter data", () => {
  it.each([
    ["an internal link", "/pricing"],
    ["an external link", "https://docs.example.com"],
  ])("puts data-* on %s", (_name, href) => {
    renderFooter({ columns: links({ "data-to": "kept" }) });
    expect(requireElement(document, `a[href="${href}"]`)).toHaveAttribute(
      "data-to",
      "kept",
    );
  });

  it.each([
    ["an internal link", "/pricing"],
    ["an external link", "https://docs.example.com"],
  ])("drops keys without the data- prefix on %s", (_name, href) => {
    renderFooter({ columns: links(HOSTILE_LINK_DATA) });
    const link = requireElement(document, `a[href="${href}"]`);
    expect(link).toHaveAttribute("data-to", "kept");
    expect(link).not.toContainHTML("injected");
    expect(document.querySelector('a[href="https://evil.example"]')).toBeNull();
  });
});

describe("SiteFooter link options", () => {
  const columns: SiteFooterColumn[] = [
    {
      heading: "Product",
      id: "product",
      links: [
        { href: "/pricing", hrefLang: "en", label: "Pricing", mark: "EN" },
        {
          external: true,
          href: "https://example.com",
          hrefLang: "en",
          label: "Acme",
          mark: "EN",
        },
      ],
    },
  ];

  it.each([
    ["an internal link", "/pricing", "Pricing"],
    ["an external link", "https://example.com", "Acme"],
  ])("puts hrefLang and the mark on %s", (_name, href, label) => {
    renderFooter({ columns });
    const link = requireElement(document, `footer a[href="${href}"]`);
    expect(link).toHaveAttribute("hreflang", "en");
    expect(link.textContent).toMatch(new RegExp(`^${label} EN`));
    expect(requireElement(link, "span.text-xs")).toHaveTextContent(/^EN$/);
  });

  it("renders no hreflang and no mark for empty strings", () => {
    renderFooter({
      columns: [
        {
          heading: "Product",
          id: "product",
          links: [
            { href: "/pricing", hrefLang: "", label: "Pricing", mark: "" },
            {
              external: true,
              href: "https://example.com",
              hrefLang: "",
              label: "Acme",
              mark: "",
            },
          ],
        },
      ],
    });
    const internal = requireElement(document, 'footer a[href="/pricing"]');
    const external = requireElement(
      document,
      'footer a[href="https://example.com"]',
    );
    expect(internal).not.toHaveAttribute("hreflang");
    expect(external).not.toHaveAttribute("hreflang");
    expect(internal.textContent).toBe("Pricing");
    expect(external.textContent).toBe("Acme↗ (other site)");
  });

  it("names a marked link with its label, then the mark", () => {
    renderFooter({ columns });
    expect(screen.getByRole("link", { name: "Pricing EN" })).toHaveAttribute(
      "href",
      "/pricing",
    );
    expect(screen.getByRole("link", { name: /^Acme EN/ })).toHaveAttribute(
      "href",
      "https://example.com",
    );
  });
});

describe("SiteFooter link health", () => {
  const columns: SiteFooterColumn[] = [
    {
      heading: "Sites",
      id: "our-sites",
      links: [
        {
          health: { label: "Degraded", tone: "warning" },
          href: "/status",
          label: "Status",
        },
        {
          external: true,
          health: { label: "Operational", tone: "success" },
          href: "https://docs.example.com",
          label: "Docs",
        },
        { href: "/pricing", label: "Pricing" },
      ],
    },
  ];

  it("keeps the label as the link's name and reads the health as its description", () => {
    renderFooter({ columns });
    const internal = screen.getByRole("link", { name: "Status" });
    expect(internal).toHaveAccessibleDescription("Degraded");
    const external = screen.getByRole("link", {
      name: /^Docs\s*\(other site\)$/,
    });
    expect(external).toHaveAccessibleDescription("Operational");
  });

  it("shows the health label with a hidden dot in the tone", () => {
    renderFooter({ columns });
    const link = screen.getByRole("link", { name: "Status" });
    const hint = requireElement(link, '[data-slot="shell-health"]');
    expect(hint).toHaveTextContent(/^Degraded$/);
    expect(hint).toHaveAttribute("aria-hidden", "true");
    const dot = requireElement(hint, "span");
    expect(dot).toHaveAttribute("aria-hidden", "true");
    expect(dot).toHaveClass("bg-current", "text-warning");
  });

  it("builds a valid, unique id from the column and the place of the link", () => {
    renderFooter({ columns });
    const ids = [
      ...document.querySelectorAll('[data-slot="shell-health"]'),
    ].map((node) => node.id);
    expect(ids).toEqual(["footer-our-sites-0-h", "footer-our-sites-1-h"]);
    expect(screen.getByRole("link", { name: "Status" })).toHaveAttribute(
      "aria-describedby",
      "footer-our-sites-0-h",
    );
  });

  it("adds nothing to a link without health or with an empty or blank label", () => {
    renderFooter({
      columns: [
        {
          heading: "Sites",
          id: "sites",
          links: [
            { href: "/pricing", label: "Pricing" },
            {
              health: { label: "", tone: "danger" },
              href: "/status",
              label: "Status",
            },
            {
              health: { label: "   ", tone: "warning" },
              href: "/uptime",
              label: "Uptime",
            },
          ],
        },
      ],
    });
    const links = ["Pricing", "Status", "Uptime"].map((name) =>
      screen.getByRole("link", { name }),
    );
    expect(links.map((link) => link.textContent)).toEqual([
      "Pricing",
      "Status",
      "Uptime",
    ]);
    expect(
      links.filter((link) => link.hasAttribute("aria-describedby")),
    ).toEqual([]);
  });
});

describe("SiteFooter links through the adapter", () => {
  it("renders a plain anchor for an internal link with no provider", () => {
    renderFooter();
    const link = screen.getByRole("link", { name: "Pricing" });
    expect(link).toHaveAttribute("href", "/pricing");
    expect(link).not.toHaveAttribute("prefetch");
    expect(link).not.toHaveAttribute("data-router-link");
  });

  it("renders the provider's router link for internal links only", () => {
    render(
      <SiteFooter
        brand="Acme"
        columns={COLUMNS}
        navLabel="Footer"
        otherSite="other site"
        tagline="Tools for builders."
      />,
      { wrapper: WithRouterAdapter },
    );
    expect(screen.getByRole("link", { name: "Pricing" })).toHaveAttribute(
      "data-router-link",
    );
    expect(screen.getByRole("link", { name: /Docs/ })).not.toHaveAttribute(
      "data-router-link",
    );
  });
});
