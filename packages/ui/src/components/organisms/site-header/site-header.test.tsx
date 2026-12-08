import { fireEvent, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HOSTILE_LINK_DATA } from "../../../__tests__/hostile-link-data";
import { requireElement } from "../../../__tests__/require-element";
import { stubMatchMedia } from "../../../__tests__/stub-match-media";
import { FOCUS_RING } from "../../../lib/focus-ring";
import type { ShellLinkData, ShellLinkSlot } from "../../../lib/shell-link";

import type { SiteHeaderProps } from "./nav-parts";
import type { NetworkSwitcherItem, SiteNetwork } from "./network-list";
import { SiteHeader } from "./site-header";

const LABELS = {
  close: "Close menu",
  external: "opens in a new tab",
  home: "Acme Docs home",
  menu: "Menu",
  open: "Open menu",
  primary: "Primary",
};

const NETWORK = {
  groups: [
    {
      id: "current",
      items: [
        { current: true, href: "https://docs.example.com", label: "Docs" },
      ],
    },
    {
      id: "parent",
      items: [{ current: false, href: "https://example.com", label: "Acme" }],
    },
    {
      heading: "Products",
      id: "products",
      items: [
        { current: false, href: "https://app.example.com", label: "App" },
        { current: false, href: "https://blog.example.com", label: "Blog" },
      ],
    },
  ],
  label: "Acme network",
};

const ITEMS = [
  { bar: "tablet", href: "/guides", label: "Guides" },
  { bar: "desktop", href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
  { external: true, href: "https://status.example.com", label: "Status" },
] as const;

function renderHeader(props: Partial<SiteHeaderProps> = {}) {
  return render(
    <SiteHeader
      brand="Acme Docs"
      homeHref="/"
      items={ITEMS}
      labels={LABELS}
      {...props}
    />,
  );
}

beforeEach(() => {
  stubMatchMedia(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SiteHeader landmarks", () => {
  it("is a banner with a labelled primary navigation", () => {
    renderHeader();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Primary" }),
    ).toBeInTheDocument();
  });

  it("shows exactly the brand it is given: it has no default brand", () => {
    renderHeader({ brand: "Globex" });
    const header = screen.getByRole("banner");
    expect(within(header).getByText("Globex")).toBeInTheDocument();
    expect(within(header).queryByText("Acme Docs")).toBeNull();
  });

  it("is flat: no shadow, no blur, a hairline under the bar", () => {
    renderHeader({ network: NETWORK });
    const header = screen.getByRole("banner");
    expect(header.outerHTML).not.toMatch(/shadow|blur|backdrop|glass/);
    expect(header).toHaveClass("border-b", "border-border", "bg-background");
    expect(header).toHaveAttribute("data-material", "solid");
  });

  it("renders the same flat header for both materials", () => {
    const { rerender } = renderHeader({ material: "glass" });
    const glass = screen.getByRole("banner").className;
    rerender(
      <SiteHeader
        brand="Acme Docs"
        homeHref="/"
        items={ITEMS}
        labels={LABELS}
        material="solid"
      />,
    );
    expect(screen.getByRole("banner").className).toBe(glass);
  });
});

describe("SiteHeader without a network", () => {
  it("makes the title a link home named by labels.home", () => {
    renderHeader();
    const home = screen.getByRole("link", { name: "Acme Docs home" });
    expect(home).toHaveAttribute("href", "/");
    expect(home).toHaveTextContent("Acme Docs");
    expect(screen.queryByRole("button", { name: /Acme network/ })).toBeNull();
  });
});

describe("SiteHeader with a network: the title is the switcher", () => {
  it("makes the title a button named by the title and the network label", () => {
    renderHeader({ network: NETWORK });
    const title = screen.getByRole("button", {
      name: "Acme Docs, Acme network",
    });
    expect(title).toHaveAttribute("aria-expanded", "false");
    expect(title).toHaveAttribute("aria-controls", "site-network");
    expect(title).not.toHaveAttribute("aria-haspopup");
    expect(screen.queryByRole("link", { name: "Acme Docs home" })).toBeNull();
  });

  it("keeps the links in the page while the panel is shut", () => {
    renderHeader({ network: NETWORK });
    const panel = document.querySelector("#site-network");
    expect(panel?.tagName).toBe("NAV");
    expect(panel).toHaveAttribute("hidden");
    expect(panel?.querySelectorAll("a[href]")).toHaveLength(4);
  });

  it("keeps the order given and the current row in its place", () => {
    renderHeader({
      homeHref: "/en",
      network: {
        groups: [
          {
            id: "parent",
            items: [
              { current: false, href: "https://example.com", label: "Acme" },
            ],
          },
          {
            heading: "Products",
            id: "products",
            items: [
              { current: false, href: "https://app.example.com", label: "App" },
              {
                current: true,
                href: "https://docs.example.com",
                label: "Docs",
              },
              {
                current: false,
                href: "https://blog.example.com",
                label: "Blog",
              },
            ],
          },
        ],
        label: "Acme network",
      },
    });
    const panel = requireElement(document, "#site-network");
    const links = [...panel.querySelectorAll("a")];
    expect(links.map((link) => link.textContent)).toEqual([
      "Acme",
      "App",
      "Docs",
      "Blog",
    ]);
    expect(links[2]).toHaveAttribute("aria-current", "true");
    expect(links[2]).toHaveAttribute("href", "/en");
    expect(panel.querySelectorAll("[aria-current]")).toHaveLength(1);
  });

  it("links the current row home and marks it current", () => {
    renderHeader({ homeHref: "/en", network: NETWORK });
    const panel = requireElement(document, "#site-network");
    const links = [...panel.querySelectorAll("a")];
    expect(links.map((link) => link.textContent)).toEqual([
      "Docs",
      "Acme",
      "App",
      "Blog",
    ]);
    expect(links[0]).toHaveAttribute("aria-current", "true");
    expect(links[0]).toHaveAttribute("href", "/en");
    expect(panel.querySelectorAll("[aria-current]")).toHaveLength(1);
    expect(links[1]).toHaveAttribute("href", "https://example.com");
    expect(links[1]).not.toHaveAttribute("rel");
  });

  it("labels each group list with its heading", () => {
    renderHeader({ network: NETWORK });
    const panel = requireElement(document, "#site-network");
    const lists = within(panel).getAllByRole("list", { hidden: true });
    expect(lists).toHaveLength(3);
    expect(
      within(panel).getByRole("list", { hidden: true, name: "Products" }),
    ).toBeInTheDocument();
  });

  it("opens on click and shuts on a second click", () => {
    renderHeader({ network: NETWORK });
    const title = screen.getByRole("button", { name: /Acme network/ });
    fireEvent.click(title);
    expect(title).toHaveAttribute("aria-expanded", "true");
    expect(document.querySelector("#site-network")).not.toHaveAttribute(
      "hidden",
    );
    fireEvent.click(title);
    expect(title).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelector("#site-network")).toHaveAttribute("hidden");
  });

  it("closes on Escape and hands focus back to the title", () => {
    renderHeader({ network: NETWORK });
    const title = screen.getByRole("button", { name: /Acme network/ });
    fireEvent.click(title);
    screen.getByRole("link", { name: "App" }).focus();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(title).toHaveAttribute("aria-expanded", "false");
    expect(title).toHaveFocus();
  });

  it("closes on a press outside the title and the panel", () => {
    renderHeader({ network: NETWORK });
    const title = screen.getByRole("button", { name: /Acme network/ });
    fireEvent.click(title);
    fireEvent.pointerDown(document.body);
    expect(title).toHaveAttribute("aria-expanded", "false");
  });

  it("stays open on a press inside the panel", () => {
    renderHeader({ network: NETWORK });
    const title = screen.getByRole("button", { name: /Acme network/ });
    fireEvent.click(title);
    fireEvent.pointerDown(screen.getByRole("link", { name: "App" }));
    expect(title).toHaveAttribute("aria-expanded", "true");
  });

  it("opens at the first link on Arrow Down and moves with the arrows", () => {
    renderHeader({ network: NETWORK });
    const title = screen.getByRole("button", { name: /Acme network/ });
    title.focus();
    fireEvent.keyDown(title, { key: "ArrowDown" });
    expect(title).toHaveAttribute("aria-expanded", "true");
    const first = screen.getByRole("link", { name: "Docs" });
    expect(first).toHaveFocus();
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(screen.getByRole("link", { name: "Acme" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("link", { name: "Acme" }), {
      key: "End",
    });
    expect(screen.getByRole("link", { name: "Blog" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("link", { name: "Blog" }), {
      key: "Home",
    });
    expect(first).toHaveFocus();
  });

  it("closes when focus leaves the title and the panel", () => {
    renderHeader({ network: NETWORK });
    const title = screen.getByRole("button", { name: /Acme network/ });
    fireEvent.click(title);
    const outside = document.createElement("button");
    document.body.append(outside);
    fireEvent.blur(title, { relatedTarget: outside });
    expect(title).toHaveAttribute("aria-expanded", "false");
    outside.remove();
  });

  it("never repeats the sites in the menu", () => {
    renderHeader({ network: NETWORK });
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const menu = screen.getByRole("navigation", { name: "Menu" });
    const repeated = ["Docs", "Acme", "App", "Blog"].filter((site) =>
      within(menu).queryByRole("link", { name: site }),
    );
    expect(repeated).toEqual([]);
    expect(
      within(menu).getByRole("link", { name: "Guides" }),
    ).toBeInTheDocument();
  });

  it("closes the panel when the page changes", () => {
    const { rerender } = renderHeader({ currentHref: "/a", network: NETWORK });
    const title = screen.getByRole("button", { name: /Acme network/ });
    fireEvent.click(title);
    rerender(
      <SiteHeader
        brand="Acme Docs"
        currentHref="/b"
        homeHref="/"
        items={ITEMS}
        labels={LABELS}
        network={NETWORK}
      />,
    );
    expect(title).toHaveAttribute("aria-expanded", "false");
  });
});

describe("SiteHeader links and menu", () => {
  it("marks the link of the current page, and the pages below it", () => {
    renderHeader({ currentHref: "/guides/start" });
    const bar = screen.getByRole("navigation", { name: "Primary" });
    expect(within(bar).getByRole("link", { name: "Guides" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      within(bar).getByRole("link", { name: "Pricing" }),
    ).not.toHaveAttribute("aria-current");
  });

  it("ignores a query on the link when it marks the current page", () => {
    renderHeader({
      currentHref: "/guides",
      items: [{ bar: "tablet", href: "/guides?plan=pro", label: "Guides" }],
    });
    const bar = screen.getByRole("navigation", { name: "Primary" });
    expect(within(bar).getByRole("link", { name: "Guides" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("gives an external link a new tab, an arrow and the external text", () => {
    renderHeader({ currentHref: "/" });
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const link = screen.getByRole("link", { name: /Status/ });
    expect(link).toHaveAttribute("href", "https://status.example.com");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link.querySelector('[aria-hidden="true"]')).toHaveTextContent("↗");
    expect(link.querySelector(".sr-only")).toHaveTextContent(
      "(opens in a new tab)",
    );
    expect(link).not.toHaveAttribute("aria-current");
  });

  it("opens and closes the menu from its button, which names its state", () => {
    renderHeader();
    const button = screen.getByRole("button", { name: "Open menu" });
    expect(button).toHaveAttribute("aria-controls", "site-menu");
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button);
    const close = screen.getByRole("button", { name: "Close menu" });
    expect(close).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("navigation", { name: "Menu" }),
    ).toBeInTheDocument();
    fireEvent.click(close);
    expect(screen.queryByRole("navigation", { name: "Menu" })).toBeNull();
  });

  it("closes the menu on Escape and returns focus to its button", () => {
    renderHeader();
    const button = screen.getByRole("button", { name: "Open menu" });
    fireEvent.click(button);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Open menu" })).toHaveFocus();
  });

  it("has no menu button when the menu would list nothing", () => {
    renderHeader({ items: [] });
    expect(screen.queryByRole("button", { name: "Open menu" })).toBeNull();
  });

  it("leaves the tablet links out of the menu from 768 px", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        addEventListener: vi.fn(),
        matches: query.includes("768"),
        media: query,
        removeEventListener: vi.fn(),
      })),
    );
    renderHeader({ items: [ITEMS[0], ITEMS[2]] });
    // From 768 px the bar shows the `tablet` link, so the menu lists the rest.
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const menu = screen.getByRole("navigation", { name: "Menu" });
    expect(
      within(menu).getByRole("link", { name: "About" }),
    ).toBeInTheDocument();
    expect(within(menu).queryByRole("link", { name: "Guides" })).toBeNull();
  });

  it("shows the language link and the button", () => {
    renderHeader({
      cta: { href: "/start", label: "Get started" },
      locale: {
        ariaLabel: "FR, Read this page in French",
        href: "/fr",
        hrefLang: "fr",
        label: "FR",
        name: "Français",
      },
    });
    const bar = screen.getByRole("navigation", { name: "Primary" });
    expect(
      within(bar).getByRole("link", { name: "FR, Read this page in French" }),
    ).toHaveAttribute("hreflang", "fr");
    expect(
      within(bar).getByRole("link", { name: "Get started" }),
    ).toHaveAttribute("href", "/start");
  });
});

describe("SiteHeader actions slot", () => {
  it("renders nothing for the slot without actions", () => {
    renderHeader();
    expect(screen.queryByRole("search")).toBeNull();
  });

  it("renders actions in the primary navigation, before the menu button", () => {
    renderHeader({ actions: <button type="button">Search</button> });
    const bar = screen.getByRole("navigation", { name: "Primary" });
    const search = within(bar).getByRole("button", { name: "Search" });
    const menu = within(bar).getByRole("button", { name: "Open menu" });
    expect(
      search.compareDocumentPosition(menu) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});

/**
 * One call that draws every kind of anchor: the brand, links in the bar and the
 * menu (one external), the language link, the button and, with a network, the
 * switcher rows. None of it uses a prop added after 0.4.0.
 */
const EVERY_ANCHOR_ITEMS = [
  { bar: "tablet", href: "/guides", label: "Guides" },
  {
    bar: "desktop",
    external: true,
    href: "https://status.example.com",
    label: "Status",
  },
  { href: "/about", label: "About" },
] as const;

const EVERY_ANCHOR_CTA = { href: "/start", label: "Start" };

const EVERY_ANCHOR_LOCALE = {
  ariaLabel: "FR, Read this page in French",
  href: "/fr",
  hrefLang: "fr",
  label: "FR",
  name: "Français",
};

const EVERY_ANCHOR: Partial<SiteHeaderProps> = {
  cta: EVERY_ANCHOR_CTA,
  currentHref: "/guides",
  homeHref: "/en",
  items: EVERY_ANCHOR_ITEMS,
  locale: EVERY_ANCHOR_LOCALE,
};

describe("SiteHeader navigation focus", () => {
  it.each([false, true])(
    "gives bar and menu controls the keyboard focus ring with external CTA %s",
    (external) => {
      renderHeader({ ...EVERY_ANCHOR, cta: { ...EVERY_ANCHOR_CTA, external } });
      fireEvent.click(screen.getByRole("button", { name: LABELS.open }));

      const header = within(screen.getByRole("banner"));
      const links = header.getAllByRole("link");
      expect(links).toHaveLength(10);
      links.forEach((link) => expect(link).toHaveClass(FOCUS_RING));
      expect(header.getByRole("button", { name: LABELS.close })).toHaveClass(
        FOCUS_RING,
      );
    },
  );
});

function serverHtml(props: Partial<SiteHeaderProps> = {}): string {
  return renderToStaticMarkup(
    <SiteHeader
      brand="Acme Docs"
      homeHref="/"
      items={ITEMS}
      labels={LABELS}
      {...EVERY_ANCHOR}
      {...props}
    />,
  );
}

const SLOT_ATTRIBUTE = / data-shell-slot="[^"]*"/g;

describe("SiteHeader markup with no new prop", () => {
  it.each([
    ["without a network", {}],
    ["with a network", { network: NETWORK }],
  ])("is the 0.4.0 markup %s, apart from data-shell-slot", (_name, props) => {
    expect(serverHtml(props).replaceAll(SLOT_ATTRIBUTE, "")).toMatchSnapshot();
  });
});

const BAR_NAV = '[aria-label="Primary"]';
const STATUS = "https://status.example.com";

type SlotRow = {
  name: string;
  props: Partial<SiteHeaderProps>;
  selector: string;
  slot: ShellLinkSlot;
};

/** Every anchor the header draws, where it sits and the slot it names. */
const SLOT_TABLE: SlotRow[] = [
  {
    name: "the brand",
    props: {},
    selector: 'a[aria-label="Acme Docs home"]',
    slot: "bar",
  },
  {
    name: "a nav link in the bar",
    props: {},
    selector: `${BAR_NAV} a[href="/guides"]`,
    slot: "bar",
  },
  {
    name: "an external nav link in the bar",
    props: {},
    selector: `${BAR_NAV} a[href="${STATUS}"]`,
    slot: "bar",
  },
  {
    name: "a nav link in the menu",
    props: {},
    selector: '#site-menu a[href="/about"]',
    slot: "menu",
  },
  {
    name: "an external nav link in the menu",
    props: {},
    selector: `#site-menu a[href="${STATUS}"]`,
    slot: "menu",
  },
  {
    name: "the language link in the bar",
    props: {},
    selector: `${BAR_NAV} a[hreflang="fr"]`,
    slot: "bar",
  },
  {
    name: "the language link in the menu",
    props: {},
    selector: '#site-menu a[hreflang="fr"]',
    slot: "menu",
  },
  {
    name: "the button in the bar",
    props: {},
    selector: `${BAR_NAV} a[href="/start"]`,
    slot: "cta",
  },
  {
    name: "the button in the menu",
    props: {},
    selector: '#site-menu a[href="/start"]',
    slot: "cta",
  },
  {
    name: "a switcher row",
    props: { network: NETWORK },
    selector: '#site-network a[href="https://app.example.com"]',
    slot: "switcher",
  },
  {
    name: "the current switcher row",
    props: { network: NETWORK },
    selector: '#site-network a[aria-current="true"]',
    slot: "switcher",
  },
];

describe("SiteHeader slots", () => {
  it.each(SLOT_TABLE)(
    "marks $name with its slot",
    ({ props, selector, slot }) => {
      renderHeader({ ...EVERY_ANCHOR, ...props });
      expect(requireElement(document, selector)).toHaveAttribute(
        "data-shell-slot",
        slot,
      );
    },
  );

  it("marks every anchor, and leaves the no-script home link alone", () => {
    const markup = serverHtml({ network: NETWORK });
    const noscript = /<noscript>(.*?)<\/noscript>/s.exec(markup)?.[1] ?? "";
    expect(noscript).toContain("<a ");
    expect(noscript).not.toContain("data-shell-slot");
    const drawn = markup.replace(/<noscript>.*?<\/noscript>/s, "");
    const anchors = drawn.match(/<a /g) ?? [];
    expect(anchors.length).toBeGreaterThan(10);
    expect(drawn.match(/<a [^>]*data-shell-slot=/g) ?? []).toHaveLength(
      anchors.length,
    );
  });

  it("keeps site-network as the id of the switcher panel", () => {
    renderHeader({ network: NETWORK });
    expect(document.querySelector("#site-network")).toHaveAttribute(
      "aria-label",
      "Acme network",
    );
  });
});

function withData(data: ShellLinkData): Partial<SiteHeaderProps> {
  return {
    cta: { ...EVERY_ANCHOR_CTA, data },
    items: EVERY_ANCHOR_ITEMS.map((item) => ({ ...item, data })),
    locale: { ...EVERY_ANCHOR_LOCALE, data },
    network: {
      groups: [
        {
          id: "all",
          items: [
            {
              current: true,
              data,
              href: "https://docs.example.com",
              label: "Docs",
            },
            {
              current: false,
              data,
              href: "https://app.example.com",
              label: "App",
            },
          ],
        },
      ],
      label: "Acme network",
    },
  };
}

/** Where `data` lands: a name, the selector of the anchor and its own href. */
const DATA_TABLE: [string, string, string][] = [
  ["a nav link in the bar", `${BAR_NAV} a[href="/guides"]`, "/guides"],
  ["an external nav link in the bar", `${BAR_NAV} a[href="${STATUS}"]`, STATUS],
  ["a nav link in the menu", '#site-menu a[href="/about"]', "/about"],
  [
    "an external nav link in the menu",
    `#site-menu a[href="${STATUS}"]`,
    STATUS,
  ],
  ["the language link in the bar", `${BAR_NAV} a[hreflang="fr"]`, "/fr"],
  ["the language link in the menu", '#site-menu a[hreflang="fr"]', "/fr"],
  ["the button in the bar", `${BAR_NAV} a[href="/start"]`, "/start"],
  ["the button in the menu", '#site-menu a[href="/start"]', "/start"],
  [
    "a switcher row",
    '#site-network a[href="https://app.example.com"]',
    "https://app.example.com",
  ],
  ["the current switcher row", '#site-network a[aria-current="true"]', "/en"],
];

describe("SiteHeader data", () => {
  it.each(DATA_TABLE)("puts data-* on %s", (_name, selector) => {
    renderHeader({ ...EVERY_ANCHOR, ...withData({ "data-to": "kept" }) });
    expect(requireElement(document, selector)).toHaveAttribute(
      "data-to",
      "kept",
    );
  });

  it.each(DATA_TABLE)(
    "drops keys without the data- prefix on %s",
    (_name, selector, href) => {
      renderHeader({ ...EVERY_ANCHOR, ...withData(HOSTILE_LINK_DATA) });
      const link = requireElement(document, selector);
      expect(link).toHaveAttribute("href", href);
      expect(link).toHaveAttribute("data-to", "kept");
      expect(link).not.toContainHTML("injected");
    },
  );
});

/** The new link options on every kind of nav link and on the button. */
const OPTIONS: Partial<SiteHeaderProps> = {
  cta: { external: true, href: "https://example.com/start", label: "Start" },
  items: [
    {
      bar: "tablet",
      href: "/guides",
      hrefLang: "en",
      label: "Guides",
      mark: "EN",
    },
    {
      bar: "desktop",
      external: true,
      href: STATUS,
      hrefLang: "en",
      label: "Status",
      mark: "EN",
    },
    { href: "/about", hrefLang: "en", label: "About", mark: "EN" },
  ],
};

const OPTION_LINKS: [string, string, string][] = [
  ["a nav link in the bar", `${BAR_NAV} a[href="/guides"]`, "Guides"],
  [
    "an external nav link in the bar",
    `${BAR_NAV} a[href="${STATUS}"]`,
    "Status",
  ],
  ["a nav link in the menu", '#site-menu a[href="/about"]', "About"],
  [
    "an external nav link in the menu",
    `#site-menu a[href="${STATUS}"]`,
    "Status",
  ],
];

describe("SiteHeader link options", () => {
  it.each(OPTION_LINKS)("puts hrefLang on %s", (_name, selector) => {
    renderHeader({ ...EVERY_ANCHOR, ...OPTIONS });
    expect(requireElement(document, selector)).toHaveAttribute(
      "hreflang",
      "en",
    );
  });

  it.each(OPTION_LINKS)(
    "puts the mark right after the label on %s",
    (_name, selector, label) => {
      renderHeader({ ...EVERY_ANCHOR, ...OPTIONS });
      const link = requireElement(document, selector);
      expect(link.textContent).toMatch(new RegExp(`^${label} EN`));
      expect(requireElement(link, "span.text-xs")).toHaveTextContent(/^EN$/);
    },
  );

  it.each([
    ["in the bar", `${BAR_NAV} a[href="https://example.com/start"]`],
    ["in the menu", '#site-menu a[href="https://example.com/start"]'],
  ])("opens an external button %s in a new tab", (_name, selector) => {
    renderHeader({ ...EVERY_ANCHOR, ...OPTIONS });
    const link = requireElement(document, selector);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveAttribute("data-shell-slot", "cta");
    expect(requireElement(link, '[aria-hidden="true"]')).toHaveTextContent("↗");
    expect(requireElement(link, ".sr-only")).toHaveTextContent(
      "(opens in a new tab)",
    );
  });

  it("renders the same options on the server, before hydration", () => {
    const markup = serverHtml(OPTIONS);
    const navTags = markup.match(/<a [^>]*hrefLang="en"[^>]*>/g) ?? [];
    expect(navTags).toHaveLength(5);
    expect(
      markup.match(/ <span class="text-xs text-muted-foreground">EN<\/span>/g),
    ).toHaveLength(5);
    const ctaTags =
      markup.match(/<a [^>]*href="https:\/\/example.com\/start"[^>]*>/g) ?? [];
    expect(ctaTags).toHaveLength(2);
    expect(
      ctaTags.filter(
        (tag) =>
          tag.includes('target="_blank"') &&
          tag.includes('rel="noopener noreferrer"'),
      ),
    ).toHaveLength(2);
  });

  it("keeps the menu open after a click on an external button", () => {
    renderHeader({ ...EVERY_ANCHOR, ...OPTIONS });
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    fireEvent.click(
      requireElement(
        document,
        '#site-menu a[href="https://example.com/start"]',
      ),
    );
    expect(document.querySelector("#site-menu")).not.toHaveAttribute("hidden");
  });

  it("closes the menu after a click on an internal button", () => {
    renderHeader(EVERY_ANCHOR);
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(document.querySelector("#site-menu")).not.toHaveAttribute("hidden");
    fireEvent.click(requireElement(document, '#site-menu a[href="/start"]'));
    expect(document.querySelector("#site-menu")).toHaveAttribute("hidden");
  });

  it("renders no hreflang and no mark for empty strings", () => {
    renderHeader({
      ...EVERY_ANCHOR,
      items: [
        {
          bar: "tablet",
          href: "/guides",
          hrefLang: "",
          label: "Guides",
          mark: "",
        },
        { href: "/about", hrefLang: "", label: "About", mark: "" },
      ],
    });
    const links = [
      requireElement(document, `${BAR_NAV} a[href="/guides"]`),
      requireElement(document, '#site-menu a[href="/about"]'),
    ];
    expect(links.filter((link) => link.hasAttribute("hreflang"))).toEqual([]);
    expect(links.map((link) => link.textContent)).toEqual(["Guides", "About"]);
  });
});

const RICH_NETWORK = {
  groups: [
    {
      id: "current",
      items: [
        {
          current: true,
          description: "Guides and API",
          href: "https://docs.example.com",
          label: "Docs",
          status: "Beta",
        },
      ],
    },
    {
      heading: "Products",
      id: "products",
      items: [
        {
          current: false,
          description: "Ship your app",
          href: "https://app.example.com",
          hrefLang: "en",
          label: "App",
          mark: "EN",
          status: "Soon",
        },
        { current: false, href: "https://blog.example.com", label: "Blog" },
      ],
    },
  ],
  label: "Acme network",
};

function lockup(item: { label: string }): React.ReactNode {
  return (
    <span data-lockup="">
      <svg aria-hidden="true" />◆ {item.label}
    </span>
  );
}

function switcherRow(name: string, description?: string): HTMLElement {
  return within(requireElement(document, "#site-network")).getByRole("link", {
    hidden: true,
    name,
    ...(description === undefined ? {} : { description }),
  });
}

describe("SiteHeader switcher rows", () => {
  it("shows the description and status and names them with aria-describedby", () => {
    renderHeader({ network: RICH_NETWORK });
    const row = switcherRow("App EN", "Ship your app Soon");
    expect(row).toHaveTextContent("Ship your app");
    expect(row).toHaveTextContent("Soon");
    const ids = (row.getAttribute("aria-describedby") ?? "").split(" ");
    expect(ids.map((id) => requireElement(row, `#${id}`).textContent)).toEqual([
      "Ship your app",
      "Soon",
    ]);
  });

  it("puts mark and hrefLang on the anchor", () => {
    renderHeader({ network: RICH_NETWORK });
    const row = switcherRow("App EN");
    expect(row).toHaveAttribute("hreflang", "en");
    expect(row).toHaveAttribute("href", "https://app.example.com");
  });

  it("still links the current row home with aria-current", () => {
    renderHeader({ homeHref: "/en", network: RICH_NETWORK });
    const row = switcherRow("Docs", "Guides and API Beta");
    expect(row).toHaveAttribute("aria-current", "true");
    expect(row).toHaveAttribute("href", "/en");
  });

  it("keeps a row with only current, href and label as its bare label", () => {
    renderHeader({ network: RICH_NETWORK });
    const row = switcherRow("Blog");
    expect(row.innerHTML).toBe("Blog");
    expect(row).not.toHaveAttribute("aria-describedby");
    expect(row).not.toHaveAttribute("aria-label");
  });

  it("names a renderNetworkLabel row by its label, then its mark, and hides the lockup", () => {
    renderHeader({ network: RICH_NETWORK, renderNetworkLabel: lockup });
    const rows = ["Docs", "App EN", "Blog"].map((name) => switcherRow(name));
    expect(
      rows.map((row) => [
        row.getAttribute("aria-label"),
        row.querySelector("[data-lockup]")?.closest('[aria-hidden="true"]') ===
          null,
      ]),
    ).toEqual([
      [null, false],
      [null, false],
      [null, false],
    ]);
    expect(rows[0]).toHaveAttribute("aria-current", "true");
    expect(rows[1]).toHaveAccessibleDescription("Ship your app Soon");
  });
});

const ROW_HREF = "https://x.example.com";
const HTML_TEXT = '<img src="x" onerror="alert(1)">';

function oneRow(fields: Partial<NetworkSwitcherItem>): SiteNetwork {
  return {
    groups: [
      {
        id: "g",
        items: [{ current: false, href: ROW_HREF, label: "X", ...fields }],
      },
    ],
    label: "Acme network",
  };
}

const DESCRIBED_CASES = [
  {
    description: "Soon",
    fields: { status: "Soon" },
    id: "site-network-g-0-s",
    name: "a status without a description",
  },
  {
    description: "Ship it",
    fields: { description: "Ship it" },
    id: "site-network-g-0-d",
    name: "a description without a status",
  },
] as const;

describe("SiteHeader switcher row table", () => {
  it.each(DESCRIBED_CASES)("describes $name", ({ description, fields, id }) => {
    renderHeader({ network: oneRow(fields) });
    expect(switcherRow("X", description)).toHaveAttribute(
      "aria-describedby",
      id,
    );
  });

  it("draws description, status and mark as text, never as HTML", () => {
    renderHeader({
      network: oneRow({
        description: HTML_TEXT,
        mark: "<b>EN</b>",
        status: "<i>Soon</i>",
      }),
    });
    const row = switcherRow("X <b>EN</b>", `${HTML_TEXT} <i>Soon</i>`);
    expect(row.querySelector("img, b, i")).toBeNull();
  });

  it("keeps data-* and drops other keys on a row with the new fields", () => {
    renderHeader({
      network: oneRow({
        data: HOSTILE_LINK_DATA,
        description: "D",
        hrefLang: "en",
        mark: "EN",
        status: "S",
      }),
    });
    const row = switcherRow("X EN", "D S");
    expect(row).toHaveAttribute("href", ROW_HREF);
    expect(row).toHaveAttribute("data-to", "kept");
    expect(row).toHaveAttribute("hreflang", "en");
    expect(row).not.toHaveAttribute("style");
    expect(row).not.toContainHTML("injected");
  });
});

describe("SiteHeader switcher row health", () => {
  it("reads description, status, then health, and keeps the label as the name", () => {
    renderHeader({
      network: oneRow({
        description: "Ship it",
        health: { label: "Degraded", tone: "warning" },
        status: "Early access",
      }),
    });
    const row = switcherRow("X", "Ship it Early access Degraded");
    expect(row).toHaveAttribute(
      "aria-describedby",
      "site-network-g-0-d site-network-g-0-s site-network-g-0-h",
    );
  });

  it("draws the health after the status, with a hidden dot in the tone", () => {
    renderHeader({
      network: oneRow({
        health: { label: "Outage", tone: "danger" },
        status: "Beta",
      }),
    });
    const row = switcherRow("X", "Beta Outage");
    const hint = requireElement(row, "#site-network-g-0-h");
    expect(hint).toHaveAttribute("aria-hidden", "true");
    expect(hint).toHaveTextContent(/^Outage$/);
    expect(hint.previousElementSibling).toHaveTextContent("Beta");
    expect(requireElement(hint, "span")).toHaveClass("text-destructive");
    expect(requireElement(hint, "span")).toHaveAttribute("aria-hidden", "true");
  });

  it("describes a row with health alone, the current row included", () => {
    renderHeader({
      homeHref: "/en",
      network: {
        groups: [
          {
            id: "g",
            items: [
              {
                current: true,
                health: { label: "Operational", tone: "success" },
                href: ROW_HREF,
                label: "X",
              },
            ],
          },
        ],
        label: "Acme network",
      },
    });
    const row = switcherRow("X", "Operational");
    expect(row).toHaveAttribute("aria-current", "true");
    expect(row).toHaveAttribute("aria-describedby", "site-network-g-0-h");
  });

  it.each(["", "  \t"])(
    "keeps a row whose health label is %j as its bare label",
    (label) => {
      renderHeader({ network: oneRow({ health: { label, tone: "info" } }) });
      const row = switcherRow("X");
      expect(row.innerHTML).toBe("X");
      expect(row).not.toHaveAttribute("aria-describedby");
    },
  );
});
