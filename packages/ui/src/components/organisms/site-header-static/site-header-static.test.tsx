import { readFileSync } from "node:fs";
import { join } from "node:path";

import { within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { HOSTILE_LINK_DATA } from "../../../__tests__/hostile-link-data";
import { requireElement } from "../../../__tests__/require-element";
import { FOCUS_RING } from "../../../lib/focus-ring";
import type { ShellLinkData, ShellLinkSlot } from "../../../lib/shell-link";
import type {
  NetworkSwitcherItem,
  SiteNetwork,
} from "../site-header/network-list";

import type { SiteHeaderStaticProps } from "./site-header-static";
import { SiteHeaderStatic } from "./site-header-static";

const LABELS = {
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
      heading: "Products",
      id: "products",
      items: [
        { current: false, href: "https://app.example.com", label: "App" },
      ],
    },
  ],
  label: "Acme network",
};

const ITEMS = [
  { bar: "tablet", href: "/guides", label: "Guides" },
  { href: "/about", label: "About" },
  { external: true, href: "https://status.example.com", label: "Status" },
] as const;

function html(props: Partial<SiteHeaderStaticProps> = {}): string {
  return renderToStaticMarkup(
    <SiteHeaderStatic
      brand="Acme Docs"
      homeHref="/"
      items={ITEMS}
      labels={LABELS}
      {...props}
    />,
  );
}

function dom(props: Partial<SiteHeaderStaticProps> = {}): HTMLElement {
  const container = document.createElement("div");
  container.innerHTML = html(props);
  return container;
}

describe("SiteHeaderStatic", () => {
  it("renders on the server with no hook, state or handler", () => {
    const source = readFileSync(
      join(__dirname, "site-header-static.tsx"),
      "utf8",
    );
    expect(source).not.toMatch(/["']use client["']/);
    expect(source).not.toMatch(/\buse(State|Effect|Ref|Callback|Layout)/);
    expect(html()).toContain("<header");
  });

  it("makes the title a link home when there is no network", () => {
    const link = dom().querySelector('a[aria-label="Acme Docs home"]');
    expect(link).toHaveAttribute("href", "/");
    expect(link).toHaveTextContent("Acme Docs");
  });

  it("shows exactly the brand it is given", () => {
    const text = dom({ brand: "Globex" }).textContent;
    expect(text).toContain("Globex");
    expect(text).not.toContain("Acme Docs");
  });

  it("makes the title a popover button with the network list", () => {
    const document_ = dom({ network: NETWORK });
    const title = document_.querySelector("button[popovertarget=site-network]");
    expect(title).toHaveAttribute("aria-controls", "site-network");
    expect(title).not.toHaveAttribute("aria-expanded");
    expect(title?.textContent).toBe("Acme Docs, Acme network");
    const panel = document_.querySelector("nav#site-network");
    expect(panel).toHaveAttribute("popover", "auto");
    expect(panel).toHaveAttribute("aria-label", "Acme network");
  });

  it("keeps the order given and the current row in its place", () => {
    const panel = requireElement(
      dom({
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
                {
                  current: false,
                  href: "https://app.example.com",
                  label: "App",
                },
                {
                  current: true,
                  href: "https://docs.example.com",
                  label: "Docs",
                },
              ],
            },
          ],
          label: "Acme network",
        },
      }),
      "nav#site-network",
    );
    const links = [...panel.querySelectorAll("a")];
    expect(links.map((link) => link.textContent)).toEqual([
      "Acme",
      "App",
      "Docs",
    ]);
    expect(links[2]).toHaveAttribute("aria-current", "true");
    expect(links[2]).toHaveAttribute("href", "/en");
    expect(panel.querySelectorAll("[aria-current]")).toHaveLength(1);
  });

  it("links the current row home and marks it current", () => {
    const panel = requireElement(
      dom({ homeHref: "/en", network: NETWORK }),
      "nav#site-network",
    );
    const links = [...panel.querySelectorAll("a")];
    expect(links.map((link) => link.textContent)).toEqual(["Docs", "App"]);
    expect(links[0]).toHaveAttribute("aria-current", "true");
    expect(links[0]).toHaveAttribute("href", "/en");
    expect(links[1]).toHaveAttribute("href", "https://app.example.com");
  });

  it("never repeats the sites in the menu", () => {
    const menu = requireElement(dom({ network: NETWORK }), "#site-menu");
    expect(menu).toHaveAttribute("popover", "auto");
    expect(menu.textContent).not.toContain("Docs");
    expect(menu.textContent).not.toContain("App");
    expect(menu.textContent).toContain("Guides");
  });

  it("opens the menu from a popover button named by labels.open", () => {
    const button = dom().querySelector("button[popovertarget=site-menu]");
    expect(button).toHaveAttribute("aria-controls", "site-menu");
    expect(button?.textContent).toBe("Open menu");
  });

  it("marks the current link from currentHref and none without it", () => {
    const withPath = dom({ currentHref: "/guides" });
    expect(
      withPath.querySelector('nav[aria-label="Primary"] a[href="/guides"]'),
    ).toHaveAttribute("aria-current", "page");
    expect(dom().querySelector("[aria-current]")).toBeNull();
  });

  it("gives an external link a new tab, an arrow and the external text", () => {
    const link = dom().querySelector('#site-menu a[href^="https://status"]');
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link?.querySelector('[aria-hidden="true"]')).toHaveTextContent("↗");
    expect(link?.querySelector(".sr-only")).toHaveTextContent(
      "(opens in a new tab)",
    );
  });

  it("renders the status node beside the brand", () => {
    const document_ = dom({ status: <span>Beta</span> });
    expect(document_.textContent).toContain("Beta");
    expect(document_.querySelector("a[aria-label] span")).toBeNull();
  });

  it("has no navigation and no menu when it has nothing to list", () => {
    const document_ = dom({ items: [] });
    expect(document_.querySelector('nav[aria-label="Primary"]')).toBeNull();
    expect(document_.querySelector("#site-menu")).toBeNull();
  });

  it("is flat: no shadow, no blur", () => {
    const markup = html({ network: NETWORK });
    expect(markup).not.toMatch(/shadow|blur|backdrop|glass/);
    expect(markup).toContain('data-material="solid"');
  });
});

/**
 * One call that draws every kind of anchor: the brand, links in the bar and the
 * menu (one external), the language link, the button and, with a network, the
 * switcher rows. None of it uses a prop added after 0.4.0.
 */
const EVERY_ANCHOR = {
  cta: { href: "/start", label: "Start" },
  currentHref: "/guides",
  items: [
    { bar: "tablet", href: "/guides", label: "Guides" },
    {
      bar: "desktop",
      external: true,
      href: "https://status.example.com",
      label: "Status",
    },
    { href: "/about", label: "About" },
  ],
  locale: {
    ariaLabel: "FR, Read this page in French",
    href: "/fr",
    hrefLang: "fr",
    label: "FR",
    name: "Français",
  },
} satisfies Partial<SiteHeaderStaticProps>;

describe("SiteHeaderStatic keyboard focus", () => {
  it.each([
    { count: 11, name: "without a network", props: {} },
    { count: 13, name: "with a network", props: { network: NETWORK } },
  ])(
    "gives every control the keyboard focus ring $name",
    ({ count, props }) => {
      const header = dom({ ...EVERY_ANCHOR, ...props });
      const controls = header.querySelectorAll("a[href], button");
      expect(controls).toHaveLength(count);
      controls.forEach((control) => expect(control).toHaveClass(FOCUS_RING));
    },
  );
});

const SLOT_ATTRIBUTE = / data-shell-slot="[^"]*"/g;

describe("SiteHeaderStatic markup with no new prop", () => {
  it.each([
    ["without a network", {}],
    ["with a network", { network: NETWORK }],
  ])("is the 0.4.0 markup %s, apart from data-shell-slot", (_name, props) => {
    expect(
      html({ ...EVERY_ANCHOR, ...props }).replaceAll(SLOT_ATTRIBUTE, ""),
    ).toMatchSnapshot();
  });
});

const BAR_NAV = '[aria-label="Primary"]';
const STATUS = "https://status.example.com";

type SlotRow = {
  name: string;
  props: Partial<SiteHeaderStaticProps>;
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

describe("SiteHeaderStatic slots", () => {
  it.each(SLOT_TABLE)(
    "marks $name with its slot",
    ({ props, selector, slot }) => {
      const link = requireElement(dom({ ...EVERY_ANCHOR, ...props }), selector);
      expect(link).toHaveAttribute("data-shell-slot", slot);
    },
  );

  it("marks every anchor it draws", () => {
    const anchors = [
      ...dom({ ...EVERY_ANCHOR, network: NETWORK }).querySelectorAll("a"),
    ];
    expect(anchors.length).toBeGreaterThan(10);
    expect(
      anchors.filter((anchor) => !anchor.hasAttribute("data-shell-slot")),
    ).toEqual([]);
  });

  it("keeps site-network as the id of the switcher panel", () => {
    expect(
      dom({ network: NETWORK }).querySelector("#site-network"),
    ).toHaveAttribute("aria-label", "Acme network");
  });
});

function withData(data: ShellLinkData): Partial<SiteHeaderStaticProps> {
  return {
    cta: { ...EVERY_ANCHOR.cta, data },
    items: EVERY_ANCHOR.items.map((item) => ({ ...item, data })),
    locale: { ...EVERY_ANCHOR.locale, data },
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
  ["the current switcher row", '#site-network a[aria-current="true"]', "/"],
];

describe("SiteHeaderStatic data", () => {
  it.each(DATA_TABLE)("puts data-* on %s", (_name, selector) => {
    const link = requireElement(
      dom({ ...EVERY_ANCHOR, ...withData({ "data-to": "kept" }) }),
      selector,
    );
    expect(link).toHaveAttribute("data-to", "kept");
  });

  it.each(DATA_TABLE)(
    "drops keys without the data- prefix on %s",
    (_name, selector, href) => {
      const link = requireElement(
        dom({ ...EVERY_ANCHOR, ...withData(HOSTILE_LINK_DATA) }),
        selector,
      );
      expect(link).toHaveAttribute("href", href);
      expect(link).toHaveAttribute("data-to", "kept");
      expect(link).not.toContainHTML("injected");
    },
  );
});

/** The new link options on every kind of nav link and on the button. */
const OPTIONS = {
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
} satisfies Partial<SiteHeaderStaticProps>;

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

describe("SiteHeaderStatic link options", () => {
  it.each(OPTION_LINKS)("puts hrefLang on %s", (_name, selector) => {
    expect(
      requireElement(dom({ ...EVERY_ANCHOR, ...OPTIONS }), selector),
    ).toHaveAttribute("hreflang", "en");
  });

  it.each(OPTION_LINKS)(
    "puts the mark right after the label on %s",
    (_name, selector, label) => {
      const link = requireElement(
        dom({ ...EVERY_ANCHOR, ...OPTIONS }),
        selector,
      );
      expect(link.textContent).toMatch(new RegExp(`^${label} EN`));
      expect(requireElement(link, "span.text-xs")).toHaveTextContent(/^EN$/);
    },
  );

  it.each([
    ["in the bar", `${BAR_NAV} a[href="https://example.com/start"]`],
    ["in the menu", '#site-menu a[href="https://example.com/start"]'],
  ])("opens an external button %s in a new tab", (_name, selector) => {
    const link = requireElement(dom({ ...EVERY_ANCHOR, ...OPTIONS }), selector);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveAttribute("data-shell-slot", "cta");
    expect(requireElement(link, '[aria-hidden="true"]')).toHaveTextContent("↗");
    expect(requireElement(link, ".sr-only")).toHaveTextContent(
      "(opens in a new tab)",
    );
  });

  it("renders no hreflang and no mark for empty strings", () => {
    const root = dom({
      ...EVERY_ANCHOR,
      items: [
        {
          bar: "tablet",
          href: "/guides",
          hrefLang: "",
          label: "Guides",
          mark: "",
        },
      ],
    });
    const links = [
      requireElement(root, `${BAR_NAV} a[href="/guides"]`),
      requireElement(root, '#site-menu a[href="/guides"]'),
    ];
    expect(links.filter((link) => link.hasAttribute("hreflang"))).toEqual([]);
    expect(links.map((link) => link.textContent)).toEqual(["Guides", "Guides"]);
  });

  it("keeps an internal button in the same tab", () => {
    const link = requireElement(
      dom(EVERY_ANCHOR),
      `${BAR_NAV} a[href="/start"]`,
    );
    expect(link).not.toHaveAttribute("target");
    expect(link).toHaveTextContent(/^Start$/);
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

function switcherRow(
  container: HTMLElement,
  name: string,
  description?: string,
): HTMLElement {
  document.body.replaceChildren(container);
  return within(requireElement(container, "#site-network")).getByRole("link", {
    hidden: true,
    name,
    ...(description === undefined ? {} : { description }),
  });
}

describe("SiteHeaderStatic switcher rows", () => {
  it("shows the description and status and names them with aria-describedby", () => {
    const container = dom({ network: RICH_NETWORK });
    const row = switcherRow(container, "App EN", "Ship your app Soon");
    expect(row).toHaveTextContent("Ship your app");
    expect(row).toHaveTextContent("Soon");
  });

  it("puts mark and hrefLang on the anchor", () => {
    const row = switcherRow(dom({ network: RICH_NETWORK }), "App EN");
    expect(row).toHaveAttribute("hreflang", "en");
  });

  it("still links the current row home with aria-current", () => {
    const container = dom({ homeHref: "/en", network: RICH_NETWORK });
    const row = switcherRow(container, "Docs", "Guides and API Beta");
    expect(row).toHaveAttribute("aria-current", "true");
    expect(row).toHaveAttribute("href", "/en");
  });

  it("keeps a row with only current, href and label as its bare label", () => {
    const row = switcherRow(dom({ network: RICH_NETWORK }), "Blog");
    expect(row.innerHTML).toBe("Blog");
    expect(row).not.toHaveAttribute("aria-describedby");
  });

  it("names a renderNetworkLabel row by its label, then its mark, and hides the lockup", () => {
    const container = dom({
      network: RICH_NETWORK,
      renderNetworkLabel: lockup,
    });
    const rows = ["Docs", "App EN", "Blog"].map((name) =>
      switcherRow(container, name),
    );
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

describe("SiteHeaderStatic switcher row table", () => {
  it.each(DESCRIBED_CASES)("describes $name", ({ description, fields, id }) => {
    const row = switcherRow(dom({ network: oneRow(fields) }), "X", description);
    expect(row).toHaveAttribute("aria-describedby", id);
  });

  it("draws description, status and mark as text, never as HTML", () => {
    const network = oneRow({
      description: HTML_TEXT,
      mark: "<b>EN</b>",
      status: "<i>Soon</i>",
    });
    expect(html({ network })).not.toMatch(/<img|<b>|<i>/);
    const row = switcherRow(
      dom({ network }),
      "X <b>EN</b>",
      `${HTML_TEXT} <i>Soon</i>`,
    );
    expect(row.querySelector("img, b, i")).toBeNull();
  });

  it("keeps data-* and drops other keys on a row with the new fields", () => {
    const network = oneRow({
      data: HOSTILE_LINK_DATA,
      description: "D",
      hrefLang: "en",
      mark: "EN",
      status: "S",
    });
    const row = switcherRow(dom({ network }), "X EN", "D S");
    expect(row).toHaveAttribute("href", ROW_HREF);
    expect(row).toHaveAttribute("data-to", "kept");
    expect(row).toHaveAttribute("hreflang", "en");
    expect(row).not.toHaveAttribute("style");
    expect(row).not.toContainHTML("injected");
  });
});

describe("SiteHeaderStatic switcher row health", () => {
  it("renders the health on the server and reads it after description and status", () => {
    const container = dom({
      network: {
        groups: [
          {
            id: "g",
            items: [
              {
                current: false,
                description: "Ship it",
                health: { label: "Degraded", tone: "warning" },
                href: "https://x.example.com",
                label: "X",
                status: "Early access",
              },
            ],
          },
        ],
        label: "Acme network",
      },
    });
    const row = switcherRow(container, "X", "Ship it Early access Degraded");
    expect(row).toHaveAttribute(
      "aria-describedby",
      "site-network-g-0-d site-network-g-0-s site-network-g-0-h",
    );
  });
});

describe("SiteHeaderStatic docs", () => {
  const PROPS = {
    brand: true,
    cta: true,
    currentHref: true,
    homeHref: true,
    items: true,
    labels: true,
    locale: true,
    material: true,
    network: true,
    renderNetworkLabel: true,
    status: true,
  } satisfies Record<keyof SiteHeaderStaticProps, true>;

  it("lists every prop in the props table of the docs page, and no other", () => {
    const mdx = readFileSync(join(__dirname, "site-header-static.mdx"), "utf8");
    const api = mdx.slice(
      mdx.indexOf("## API Reference"),
      mdx.indexOf("\n## ", mdx.indexOf("## API Reference") + 1),
    );
    const documented = [...api.matchAll(/^\| `(\w+)` \|/gm)].map(
      ([, name]) => name,
    );
    expect(documented).toEqual(Object.keys(PROPS));
  });
});
