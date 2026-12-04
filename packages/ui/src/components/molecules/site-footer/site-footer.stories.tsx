import { SiteFooter } from "./site-footer";

import type { Meta, StoryObj } from "@storybook/react-vite";

const COLUMNS = [
  {
    heading: "Product",
    id: "product",
    links: [
      { href: "/pricing", label: "Pricing" },
      { href: "/changelog", label: "Changelog" },
      { href: "/roadmap", label: "Roadmap" },
    ],
  },
  {
    heading: "Company",
    id: "company",
    links: [
      { href: "/about", label: "About" },
      { href: "/careers", label: "Careers" },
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
  {
    heading: "Legal",
    id: "legal",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

const meta = {
  args: {
    bottom: "© 2026 Acme. All rights reserved.",
    brand: "Acme",
    columns: COLUMNS,
    navLabel: "Footer",
    otherSite: "other site",
    tagline: "Tools for builders.",
  },
  component: SiteFooter,
  parameters: { layout: "fullscreen" },
  title: "Layout/SiteFooter",
} satisfies Meta<typeof SiteFooter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const FiveColumns: Story = {
  args: {
    columns: [
      ...COLUMNS,
      {
        heading: "Directory",
        id: "directory",
        links: [{ external: true, href: "https://example.com", label: "Index" }],
      },
    ],
  },
};

export const OneColumnNoBottom: Story = {
  args: {
    bottom: undefined,
    columns: COLUMNS.slice(0, 1),
  },
};

/** Links to pages in another language: `hrefLang` and a muted mark. */
export const LinkOptions: Story = {
  args: {
    columns: [
      {
        heading: "Product",
        id: "product",
        links: [
          { href: "/pricing", label: "Pricing" },
          {
            href: "/en/changelog",
            hrefLang: "en",
            label: "Changelog",
            mark: "EN",
          },
        ],
      },
      {
        heading: "Sites",
        id: "sites",
        links: [
          {
            external: true,
            href: "https://example.com",
            hrefLang: "en",
            label: "Acme",
            mark: "EN",
          },
        ],
      },
    ],
  },
};

/**
 * Links with `health`: a dot in the tone and the label after the link's text.
 * The link's name stays its label; the health label is its description.
 */
export const LinkHealth: Story = {
  args: {
    bottom: "All systems normal except Status.",
    columns: [
      {
        heading: "Sites",
        id: "sites",
        links: [
          {
            external: true,
            health: { label: "Operational", tone: "success" },
            href: "https://docs.example.com",
            label: "Docs",
          },
          {
            external: true,
            health: { label: "Degraded", tone: "warning" },
            href: "https://status.example.com",
            label: "Status",
          },
          {
            external: true,
            health: { label: "Outage", tone: "danger" },
            href: "https://api.example.com",
            label: "API",
          },
          {
            external: true,
            health: { label: "Maintenance", tone: "info" },
            href: "https://blog.example.com",
            label: "Blog",
          },
        ],
      },
      {
        heading: "Product",
        id: "product",
        links: [
          { href: "/pricing", label: "Pricing" },
          {
            health: { label: "Unknown", tone: "neutral" },
            href: "/changelog",
            label: "Changelog",
          },
        ],
      },
    ],
  },
};
