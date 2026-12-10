import { useState } from "react";

import { expect } from "storybook/test";

import { demoPlay, stayOnPage } from "../../../../.storybook/demo";

import type { NetworkSwitcherItem } from "./network-list";
import type { SiteHeaderProps } from "./nav-parts";
import { SiteHeader } from "./site-header";

import type { Meta, StoryObj } from "@storybook/react-vite";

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

const meta = {
  args: {
    brand: "Acme Docs",
    cta: { href: "/start", label: "Get started" },
    currentHref: "/guides",
    homeHref: "/",
    items: [
      { bar: "tablet", href: "/guides", label: "Guides" },
      { bar: "desktop", href: "/pricing", label: "Pricing" },
      { href: "/about", label: "About" },
      { external: true, href: "https://status.example.com", label: "Status" },
    ],
    labels: LABELS,
    network: NETWORK,
  },
  component: SiteHeader,
  parameters: { layout: "fullscreen" },
  title: "Layout/SiteHeader",
} satisfies Meta<typeof SiteHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithoutNetwork: Story = {
  args: {
    network: undefined,
  },
};

export const WithLocaleLink: Story = {
  args: {
    locale: {
      ariaLabel: "FR, Read this page in French",
      href: "/fr",
      hrefLang: "fr",
      label: "FR",
      name: "Français",
    },
  },
};

export const WithActions: Story = {
  args: {
    actions: (
      <button
        className="inline-flex h-9 items-center rounded-md border border-border px-3 text-sm"
        type="button"
      >
        Search
      </button>
    ),
  },
};

/**
 * A link to a page in another language, with its mark, and a button to
 * another site.
 */
export const LinkOptions: Story = {
  args: {
    cta: { external: true, href: "https://example.com/start", label: "Start" },
    items: [
      { bar: "tablet", href: "/guides", label: "Guides" },
      {
        bar: "desktop",
        href: "/en/changelog",
        hrefLang: "en",
        label: "Changelog",
        mark: "EN",
      },
      { href: "/about", label: "About" },
      {
        external: true,
        href: "https://status.example.com",
        hrefLang: "en",
        label: "Status",
        mark: "EN",
      },
    ],
  },
};

export const TitleOnly: Story = {
  args: {
    cta: undefined,
    items: [],
    network: undefined,
  },
};

const RICH_NETWORK = {
  groups: [
    {
      id: "current",
      items: [
        {
          current: true,
          description: "Guides and API reference",
          href: "https://docs.example.com",
          label: "Acme Docs",
        },
      ],
    },
    {
      heading: "Products",
      id: "products",
      items: [
        {
          current: false,
          description: "Build and ship your app",
          href: "https://app.example.com",
          label: "Acme App",
          status: "Beta",
        },
        {
          current: false,
          description: "Notes from the team",
          href: "https://blog.example.com",
          hrefLang: "en",
          label: "Acme Blog",
          mark: "EN",
        },
        {
          current: false,
          description: "Plans for teams",
          href: "https://cloud.example.com",
          label: "Acme Cloud",
          status: "Soon",
        },
      ],
    },
  ],
  label: "Acme network",
};

/**
 * Rows with a description, a status chip and a mark, each drawn by the app's
 * lockup through `renderNetworkLabel`. The story opens the switcher so its
 * rows are on screen.
 */
export const RichRows: Story = {
  args: {
    network: RICH_NETWORK,
    renderNetworkLabel: (item: NetworkSwitcherItem) => (
      <span className="inline-flex items-center gap-2">
        <span aria-hidden="true" className="size-3 rounded-sm bg-foreground" />
        {item.label}
      </span>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Acme network/ }));
    await expect(
      canvas.getByRole("link", { description: "Build and ship your app Beta" }),
    ).toBeVisible();
  },
};

const HEALTH_NETWORK = {
  groups: [
    {
      id: "current",
      items: [
        {
          current: true,
          description: "Guides and API reference",
          health: { label: "Operational", tone: "success" },
          href: "https://docs.example.com",
          label: "Acme Docs",
        },
      ],
    },
    {
      heading: "Products",
      id: "products",
      items: [
        {
          current: false,
          description: "Build and ship your app",
          health: { label: "Degraded", tone: "warning" },
          href: "https://app.example.com",
          label: "Acme App",
          status: "Beta",
        },
        {
          current: false,
          health: { label: "Outage", tone: "danger" },
          href: "https://cloud.example.com",
          label: "Acme Cloud",
        },
        {
          current: false,
          description: "Notes from the team",
          health: { label: "Maintenance", tone: "info" },
          href: "https://blog.example.com",
          label: "Acme Blog",
        },
      ],
    },
  ],
  label: "Acme network",
} satisfies SiteHeaderProps["network"];

/**
 * Rows with `health`: a dot in the tone and the label after the status chip.
 * `status` stays the launch stage; `health` is the live state. The story opens
 * the switcher so its rows are on screen.
 */
export const RowHealth: Story = {
  args: { network: HEALTH_NETWORK },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Acme network/ }));
    await expect(
      canvas.getByRole("link", {
        description: "Build and ship your app Beta Degraded",
        name: "Acme App",
      }),
    ).toBeVisible();
  },
};

const SEARCH = {
  empty: (query: string) => `No site matches “${query}”`,
  label: "Search sites",
};

/**
 * `fullScreenBelow`: below 768 px the open switcher fills the screen as a
 * modal sheet with a Close button; from 768 px it stays the panel. The story
 * opens it, so a narrow viewport shows the sheet.
 */
export const FullScreenBelow: Story = {
  args: {
    network: {
      ...HEALTH_NETWORK,
      fullScreenBelow: 768,
      labels: { close: "Close sites" },
      search: SEARCH,
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Acme network/ }));
    await expect(
      canvas.getByRole("link", { description: /Degraded/, name: "Acme App" }),
    ).toBeVisible();
  },
};

/**
 * `search`: a field above the groups filters the rows by label, ignoring case
 * and accents. The story types a query that matches one row.
 */
export const WithSearch: Story = {
  args: { network: { ...HEALTH_NETWORK, search: SEARCH } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Acme network/ }));
    await userEvent.type(
      canvas.getByRole("searchbox", { name: "Search sites" }),
      "cloud",
    );
    await expect(
      canvas.getByRole("link", { name: "Acme Cloud" }),
    ).toBeVisible();
    await expect(canvas.queryByRole("link", { name: "Acme App" })).toBeNull();
  },
};

/**
 * `header` and `footer`: content above and under the groups, here a line of
 * text and a button that would open a command palette.
 */
export const WithHeaderFooter: Story = {
  args: {
    network: {
      ...HEALTH_NETWORK,
      footer: (
        <button
          className="inline-flex min-h-[var(--size-control-xs)] w-full items-center justify-between rounded-md border border-border px-2 text-sm"
          type="button"
        >
          Search everything
          <kbd className="text-xs text-muted-foreground">⌘K</kbd>
        </button>
      ),
      header: (
        <p className="m-0 px-2 text-xs text-muted-foreground">
          Every Acme site, one account.
        </p>
      ),
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Acme network/ }));
    await expect(
      canvas.getByRole("button", { name: /Search everything/ }),
    ).toBeVisible();
  },
};

const DEMO_NETWORK = {
  groups: [
    {
      id: "current",
      items: [
        { current: true, href: "https://docs.example.com", label: "Acme Docs" },
      ],
    },
    {
      heading: "Products",
      id: "products",
      items: [
        { current: false, href: "https://app.example.com", label: "Acme App" },
        {
          current: false,
          href: "https://cloud.example.com",
          label: "Acme Cloud",
        },
        {
          current: false,
          href: "https://blog.example.com",
          label: "Acme Blog",
        },
      ],
    },
  ],
  label: "Acme network",
  search: SEARCH,
} satisfies SiteHeaderProps["network"];

const DEMO_DESTINATIONS: Readonly<Record<string, string>> = {
  "/": "Acme Docs",
  "/about": "About",
  "/guides": "Guides",
  "/pricing": "Pricing",
  "/start": "Get started",
  "app.example.com": "Acme App",
  "blog.example.com": "Acme Blog",
  "cloud.example.com": "Acme Cloud",
  "docs.example.com": "Acme Docs",
  "status.example.com": "Status",
};

function SiteHeaderDemo(args: SiteHeaderProps) {
  const [selected, setSelected] = useState("Select a site");
  const navigate = stayOnPage((url) => {
    const label =
      DEMO_DESTINATIONS[url.hostname] ?? DEMO_DESTINATIONS[url.pathname];
    if (label) setSelected(`Opened ${label}`);
  });

  return (
    <div
      onAuxClickCapture={(event) => {
        if (event.button === 1) navigate(event);
      }}
      onClickCapture={navigate}
    >
      <SiteHeader {...args} network={DEMO_NETWORK} />
      <p
        className="px-5 pt-72 text-sm text-muted-foreground"
        data-testid="site-header-demo-status"
      >
        {selected}
      </p>
    </div>
  );
}

/** Opens the network switcher, filters sites by query, and picks a match. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6400 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: /Acme network/ }));
    await demo.type(
      canvas.getByRole("searchbox", { name: "Search sites" }),
      "cloud",
    );
    const cloud = canvas.getByRole("link", { name: "Acme Cloud" });
    await expect(cloud).toBeVisible();
    await expect(canvas.queryByRole("link", { name: "Acme App" })).toBeNull();

    await demo.click(cloud);
    await expect(
      canvas.getByTestId("site-header-demo-status"),
    ).toHaveTextContent("Opened Acme Cloud");
  }),
  render: (args) => <SiteHeaderDemo {...args} />,
  // Opening the switcher and filtering mutates the story on load.
  tags: ["demo", "visual-skip"],
};
