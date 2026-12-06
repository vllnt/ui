import { expect, waitFor, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { SiteHeaderStatic } from "./site-header-static";

import type { Meta, StoryObj } from "@storybook/react-vite";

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
    ],
    labels: LABELS,
    network: NETWORK,
  },
  component: SiteHeaderStatic,
  parameters: { layout: "fullscreen" },
  title: "Layout/SiteHeaderStatic",
} satisfies Meta<typeof SiteHeaderStatic>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithoutNetwork: Story = {
  args: {
    network: undefined,
  },
};

export const WithStatus: Story = {
  args: {
    network: undefined,
    status: (
      <span className="rounded-md border border-border px-2 text-xs text-muted-foreground">
        Beta
      </span>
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
    ],
  },
};

/**
 * Opens the list of sites from the title, points at two sites, closes the
 * list from the title, then opens it again. The browser runs the native
 * popover, so it needs no script. It ends with the list open.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const title = canvas.getByRole("button", { name: /Acme network/ });
    const list = (): HTMLElement =>
      canvas.getByRole("navigation", { name: "Acme network" });
    await expect(
      canvas.queryByRole("navigation", { name: "Acme network" }),
    ).toBeNull();
    await demo.click(title);
    await waitFor(() => expect(list()).toBeVisible());
    await expect(list()).toHaveAttribute("popover", "auto");
    await demo.hover(within(list()).getByRole("link", { name: "App" }));
    await demo.hover(within(list()).getByRole("link", { name: "Blog" }));
    await demo.click(title);
    await waitFor(() =>
      expect(
        canvas.queryByRole("navigation", { name: "Acme network" }),
      ).toBeNull(),
    );
    await demo.click(title);
    await waitFor(() => expect(list()).toBeVisible());
    await expect(
      within(list()).getByRole("link", { name: "Blog" }),
    ).toBeVisible();
  }),
  render: (args) => (
    <div className="min-h-80">
      <SiteHeaderStatic {...args} />
    </div>
  ),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
