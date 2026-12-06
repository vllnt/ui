import { expect, within } from "storybook/test";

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
 * On a phone, where both lists have a button: the lists are native popovers
 * that their buttons toggle. Enter on the title opens the site list and a
 * click on the title closes it. A click on the menu button opens the menu, and
 * opening the site list then closes the menu, so only one list is open at a
 * time. Esc is not driven here: the browser closes a popover only on a trusted
 * key press.
 */
export const OpenLists: Story = {
  globals: { viewport: { isRotated: false, value: "mobile1" } },
  play: async ({ canvas, userEvent }) => {
    const title = canvas.getByRole("button", { name: /Acme network/ });
    const menuButton = canvas.getByRole("button", { name: "Open menu" });
    const panelOf = (button: HTMLElement): HTMLElement => {
      const panel = document.getElementById(
        button.getAttribute("aria-controls") ?? "",
      );
      if (!panel) throw new Error("Popover panel missing");
      return panel;
    };
    const sites = panelOf(title);
    const menu = panelOf(menuButton);
    await expect(sites.matches(":popover-open")).toBe(false);
    await expect(menu.matches(":popover-open")).toBe(false);

    await userEvent.tab();
    await expect(title).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(sites.matches(":popover-open")).toBe(true);
    await expect(
      within(sites).getByRole("link", { name: "Blog" }),
    ).toBeVisible();
    await userEvent.click(title);
    await expect(sites.matches(":popover-open")).toBe(false);

    await userEvent.click(menuButton);
    await expect(menu.matches(":popover-open")).toBe(true);
    await expect(
      within(menu).getByRole("link", { name: "About" }),
    ).toBeVisible();
    await userEvent.click(title);
    await expect(sites.matches(":popover-open")).toBe(true);
    await expect(menu.matches(":popover-open")).toBe(false);
    await userEvent.click(title);
    await expect(sites.matches(":popover-open")).toBe(false);
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
