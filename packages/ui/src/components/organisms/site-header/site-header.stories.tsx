import { expect } from "storybook/test";

import type { NetworkSwitcherItem } from "./network-list";
import { SiteHeader, type SiteHeaderProps } from "./site-header";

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
      items: [{ current: true, href: "https://docs.example.com", label: "Docs" }],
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
    await userEvent.click(
      canvas.getByRole("button", { name: /Acme network/ }),
    );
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
    await userEvent.click(
      canvas.getByRole("button", { name: /Acme network/ }),
    );
    await expect(
      canvas.getByRole("link", {
        description: "Build and ship your app Beta Degraded",
        name: "Acme App",
      }),
    ).toBeVisible();
  },
};
