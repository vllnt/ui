import { useState } from "react";

import { expect, within } from "storybook/test";

import { demoPlay, stayOnPage } from "../../../../.storybook/demo";
import { pressStoryKey } from "../../../../.storybook/story-keyboard";

import { SiteFooter } from "../../molecules/site-footer/site-footer";
import { SiteHeaderStatic } from "../../organisms/site-header-static/site-header-static";

import { SiteShellStatic } from "./site-shell-static";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  args: {
    children: (
      <div className="mx-auto max-w-3xl p-6 text-sm">
        <h1 className="text-2xl font-semibold">Page title</h1>
        <p className="mt-2 text-muted-foreground">
          This page ships no shell script: the header menus are native popovers.
        </p>
      </div>
    ),
    footer: (
      <SiteFooter
        brand="Acme"
        columns={[
          {
            heading: "Product",
            id: "product",
            links: [{ href: "/pricing", label: "Pricing" }],
          },
        ]}
        navLabel="Footer"
        otherSite="other site"
        tagline="Tools for builders."
      />
    ),
    header: (
      <SiteHeaderStatic
        brand="Acme Docs"
        currentHref="/guides"
        homeHref="/"
        items={[
          { bar: "tablet", href: "/guides", label: "Guides" },
          { href: "/about", label: "About" },
        ]}
        labels={{
          home: "Acme Docs home",
          menu: "Menu",
          open: "Open menu",
          primary: "Primary",
        }}
      />
    ),
    mainClassName: "min-h-64",
    skipLabel: "Skip to content",
  },
  component: SiteShellStatic,
  parameters: { layout: "fullscreen" },
  title: "Layout/SiteShellStatic",
} satisfies Meta<typeof SiteShellStatic>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Escape closes the phone menu and returns focus to its button. */
export const UseMobileMenu: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas, userEvent }) => {
    const menu = canvas.getByRole("button", { name: "Open menu" });
    await userEvent.click(menu);
    await expect(canvas.getByRole("link", { name: "About" })).toBeVisible();
    await pressStoryKey(userEvent, "Tab");
    await expect(canvas.getByRole("link", { name: "Guides" })).toHaveFocus();
    if (!(await pressStoryKey(userEvent, "Escape"))) {
      await userEvent.click(menu);
    }
    await expect(
      canvas.queryByRole("link", { name: "About" }),
    ).not.toBeInTheDocument();
    await expect(menu).toHaveFocus();
  },
  // The play toggles the native popover while Visual Diff would capture it.
  tags: ["visual-skip"],
};

const DEMO_NETWORK = {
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
        { current: false, href: "https://blog.example.com", label: "Blog" },
      ],
    },
  ],
  label: "Acme network",
};

const INITIAL_DEMO_PAGE = {
  href: "/guides",
  summary: "Static shell with native header popovers.",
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
  "blog.example.com": {
    href: "/blog",
    summary: "Release notes and engineering updates.",
    title: "Blog",
  },
  "docs.example.com": INITIAL_DEMO_PAGE,
};

function SiteShellStaticDemo() {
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
      <SiteShellStatic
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
          <SiteHeaderStatic
            brand="Acme Docs"
            currentHref={page.href}
            homeHref="/"
            items={[
              { bar: "tablet", href: "/guides", label: "Guides" },
              { href: "/about", label: "About" },
            ]}
            labels={{
              home: "Acme Docs home",
              menu: "Menu",
              open: "Open menu",
              primary: "Primary",
            }}
            network={DEMO_NETWORK}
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
      </SiteShellStatic>
    </div>
  );
}

/** Navigates between shell landmarks using the native header popover and footer links. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5800 } },
  play: demoPlay(async (demo, { canvas }) => {
    const title = canvas.getByRole("button", { name: /Acme network/ });
    const panel = document.getElementById(
      title.getAttribute("aria-controls") ?? "",
    );
    if (!panel) throw new Error("Network popover missing");

    await demo.click(title);
    await expect(panel.matches(":popover-open")).toBe(true);

    await demo.click(within(panel).getByRole("link", { name: "Blog" }));
    await expect(canvas.getByRole("status")).toHaveTextContent(
      "Release notes and engineering updates.",
    );

    await demo.click(title);
    await expect(panel.matches(":popover-open")).toBe(false);
    await expect(
      canvas.getByRole("heading", { level: 1, name: "Blog" }),
    ).toBeVisible();
  }),
  render: () => <SiteShellStaticDemo />,
  // Opening the popover and updating shell content mutates the story on load.
  tags: ["demo", "visual-skip"],
};
