import { useState } from "react";
import { demoPlay, stayOnPage } from "../../../../.storybook/demo";
import { expect, fn, within } from "storybook/test";
import { type AdapterLinkProps, UIProvider } from "../../../lib/ui-adapter";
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

const navigateFromFooter = fn<(href: string) => void>();
const footerAdapter = {
  Link: ({ href, onClick, ...props }: AdapterLinkProps) => (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        event.preventDefault();
        navigateFromFooter(href);
      }}
    />
  ),
};

/** The links follow column order and the app router receives internal links. */
export const NavigateFooter: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas, userEvent }) => {
    const footer = canvas.getByRole("navigation", { name: "Footer" });
    const links = within(footer);
    const roadmap = links.getByRole("link", { name: "Roadmap" });
    const about = links.getByRole("link", { name: "About" });
    const careers = links.getByRole("link", { name: "Careers" });
    const docs = links.getByRole("link", { name: "Docs (other site)" });

    navigateFromFooter.mockClear();
    roadmap.focus();
    await userEvent.tab();
    await expect(about).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(navigateFromFooter).toHaveBeenCalledTimes(1);
    await expect(navigateFromFooter).toHaveBeenCalledWith("/about");
    await userEvent.tab();
    await expect(careers).toHaveFocus();
    await userEvent.tab();
    await expect(docs).toHaveFocus();
  },
  render: (args) => (
    <UIProvider adapter={footerAdapter}>
      <SiteFooter {...args} />
    </UIProvider>
  ),
  tags: ["visual-skip"],
};

export const Demo: Story = {
  args: { columns: COLUMNS.slice(0, 1) },
  parameters: { demo: { durationMs: 4800 } },
  play: demoPlay(async (demo, { canvas }) => {
    const status = canvas.getByRole("status");
    await demo.click(canvas.getByRole("link", { name: "Pricing" }));
    await expect(status).toHaveTextContent("Opened Pricing");
    await demo.click(canvas.getByRole("link", { name: "Roadmap" }));
    await expect(status).toHaveTextContent("Opened Roadmap");
  }),
  render: (args) => {
    const [page, setPage] = useState("Choose a product page");
    const navigate = stayOnPage((url) => {
      const link = args.columns
        .flatMap((column) => column.links)
        .find(({ href }) => href === url.pathname);
      if (link) setPage(`Opened ${link.label}`);
    });
    return (
      <div
        onAuxClickCapture={(event) => {
          if (event.button === 1) navigate(event);
        }}
        onClickCapture={navigate}
      >
        <SiteFooter {...args} bottom={<span role="status">{page}</span>} />
      </div>
    );
  },
  // Following a link changes the footer status.
  tags: ["demo", "visual-skip"],
};
