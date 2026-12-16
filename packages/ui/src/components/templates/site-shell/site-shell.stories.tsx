import { useState } from "react";

import { expect, within } from "storybook/test";

import { demoPlay, stayOnPage } from "../../../../.storybook/demo";
import { pressStoryKey } from "../../../../.storybook/story-keyboard";

import { SiteFooter } from "../../molecules/site-footer/site-footer";
import { SiteHeader } from "../../organisms/site-header/site-header";

import { SiteShell } from "./site-shell";

import type { Meta, StoryObj } from "@storybook/react-vite";

const header = (
  <SiteHeader
    brand="Acme Docs"
    currentHref="/guides"
    homeHref="/"
    items={[
      { bar: "tablet", href: "/guides", label: "Guides" },
      { bar: "desktop", href: "/pricing", label: "Pricing" },
      { href: "/about", label: "About" },
    ]}
    labels={{
      close: "Close menu",
      home: "Acme Docs home",
      menu: "Menu",
      open: "Open menu",
      primary: "Primary",
    }}
    network={{
      groups: [
        {
          id: "current",
          items: [
            { current: true, href: "https://docs.example.com", label: "Docs" },
          ],
        },
        {
          id: "parent",
          items: [
            { current: false, href: "https://example.com", label: "Acme" },
          ],
        },
      ],
      label: "Acme network",
    }}
  />
);

const footer = (
  <SiteFooter
    bottom="© 2026 Acme. All rights reserved."
    brand="Acme"
    columns={[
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
        ],
      },
    ]}
    navLabel="Footer"
    otherSite="other site"
    tagline="Tools for builders."
  />
);

const meta = {
  args: {
    children: (
      <div className="mx-auto max-w-3xl p-6 text-sm">
        <h1 className="text-2xl font-semibold">Page title</h1>
        <p className="mt-2 text-muted-foreground">
          The page sits in <code>main#main</code>, between the header and the
          footer.
        </p>
      </div>
    ),
    footer,
    header,
    mainClassName: "min-h-64",
    skipLabel: "Skip to content",
  },
  component: SiteShell,
  parameters: { layout: "fullscreen" },
  title: "Layout/SiteShell",
} satisfies Meta<typeof SiteShell>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithThemeControl: Story = {
  args: {
    settings: {
      theme: {
        label: "Theme",
        options: { dark: "Dark", light: "Light", system: "System" },
      },
    },
  },
};

/** The shell puts its optional theme control after the footer links. */
export const ReachThemeFromFooter: Story = {
  args: { ...WithThemeControl.args },
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas, userEvent }) => {
    const footer = canvas.getByRole("navigation", { name: "Footer" });
    const docs = within(footer).getByRole("link", {
      name: "Docs (other site)",
    });
    const theme = await canvas.findByRole("radiogroup", { name: "Theme" });
    docs.focus();
    await expect(docs).toHaveFocus();
    await pressStoryKey(userEvent, "Tab");
    await expect(
      within(theme).getByRole("radio", { name: "Light" }),
    ).toHaveFocus();
  },
  // The play moves focus while Visual Diff would capture it.
  tags: ["visual-skip"],
};

const INITIAL_DEMO_PAGE = {
  href: "/guides",
  summary: "Interactive shell with header switcher and footer landmarks.",
  title: "Guides",
} as const;

const DEMO_PAGES: Readonly<
  Record<
    string,
    { readonly href: string; readonly summary: string; readonly title: string }
  >
> = {
  "/": INITIAL_DEMO_PAGE,
  "/about": {
    href: "/about",
    summary: "Company overview and architecture notes.",
    title: "About",
  },
  "/changelog": {
    href: "/changelog",
    summary: "Recent releases and migration notes.",
    title: "Changelog",
  },
  "/guides": INITIAL_DEMO_PAGE,
  "/pricing": {
    href: "/pricing",
    summary: "Simple plans for product teams.",
    title: "Pricing",
  },
  "docs.example.com": INITIAL_DEMO_PAGE,
  "example.com": {
    href: "/acme",
    summary: "Company overview and product index.",
    title: "Acme",
  },
};

function SiteShellDemo() {
  const [page, setPage] = useState<{
    readonly href: string;
    readonly summary: string;
    readonly title: string;
  }>(INITIAL_DEMO_PAGE);
  const navigate = stayOnPage((url) => {
    const next = DEMO_PAGES[url.hostname] ?? DEMO_PAGES[url.pathname];
    if (next) setPage(next);
  });

  return (
    <div
      onAuxClickCapture={(event) => {
        if (event.button === 1) navigate(event);
      }}
      onClickCapture={navigate}
    >
      <SiteShell
        footer={
          <SiteFooter
            brand="Acme"
            columns={[
              {
                heading: "Product",
                id: "product",
                links: [
                  { href: "/pricing", label: "Pricing" },
                  { href: "/changelog", label: "Changelog" },
                ],
              },
            ]}
            navLabel="Footer"
            otherSite="other site"
            tagline="Tools for builders."
          />
        }
        header={
          <SiteHeader
            brand="Acme Docs"
            currentHref={page.href}
            homeHref="/"
            items={[
              { bar: "tablet", href: "/guides", label: "Guides" },
              { bar: "desktop", href: "/pricing", label: "Pricing" },
              { href: "/about", label: "About" },
            ]}
            labels={{
              close: "Close menu",
              home: "Acme Docs home",
              menu: "Menu",
              open: "Open menu",
              primary: "Primary",
            }}
            network={{
              groups: [
                {
                  id: "current",
                  items: [
                    {
                      current: true,
                      href: "https://docs.example.com",
                      label: "Docs",
                    },
                  ],
                },
                {
                  id: "parent",
                  items: [
                    {
                      current: false,
                      href: "https://example.com",
                      label: "Acme",
                    },
                  ],
                },
              ],
              label: "Acme network",
            }}
          />
        }
        mainClassName=""
        skipLabel="Skip to content"
      >
        <div className="mx-auto max-w-3xl px-5 py-4 text-sm">
          <h1 className="text-lg font-semibold">{page.title}</h1>
          <p className="mt-1 text-muted-foreground" role="status">
            {page.summary}
          </p>
        </div>
      </SiteShell>
    </div>
  );
}

/** Switches sites from the header and navigates via the footer inside the shell. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5800 } },
  play: demoPlay(async (demo, { canvas }) => {
    const switcher = canvas.getByRole("button", { name: /Acme network/ });
    await demo.click(switcher);
    await expect(switcher).toHaveAttribute("aria-expanded", "true");

    await demo.click(canvas.getByRole("link", { name: "Acme" }));
    await expect(switcher).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.getByRole("status")).toHaveTextContent(
      "Company overview and product index.",
    );

    const footerNav = canvas.getByRole("navigation", { name: "Footer" });
    await demo.click(within(footerNav).getByRole("link", { name: "Pricing" }));
    await expect(
      canvas.getByRole("heading", { level: 1, name: "Pricing" }),
    ).toBeVisible();
    await expect(canvas.getByRole("status")).toHaveTextContent(
      "Simple plans for product teams.",
    );
  }),
  render: () => <SiteShellDemo />,
  // Switching sites and following links mutates the story on load.
  tags: ["demo", "visual-skip"],
};
