import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { demoPlay, stayOnPage } from "../../../../.storybook/demo";
import { pressStoryKey } from "../../../../.storybook/story-keyboard";

import { SiteFrame } from "./site-frame";

const meta = {
  args: {
    children: (
      <>
        <header className="border-b border-border p-4 text-sm">Header</header>
        <main className="p-4 text-sm" id="main">
          The page. Press Tab once to see the skip link above the header.
        </main>
      </>
    ),
    skipLabel: "Skip to content",
  },
  component: SiteFrame,
  title: "Layout/SiteFrame",
} satisfies Meta<typeof SiteFrame>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The frame puts the skip link before header navigation. */
export const SkipHeader: Story = {
  args: {
    children: (
      <>
        <header>
          <a href="#main">Home</a>
        </header>
        <main id="main" tabIndex={-1}>
          <a href="#main">Read the guide</a>
        </main>
      </>
    ),
  },
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas, userEvent }) => {
    const skip = canvas.getByRole("link", { name: "Skip to content" });
    await pressStoryKey(userEvent, "Tab");
    await expect(skip).toHaveFocus();
    await expect(skip).toHaveAttribute("href", "#main");
    await pressStoryKey(userEvent, "Tab");
    await expect(canvas.getByRole("link", { name: "Home" })).toHaveFocus();
    await pressStoryKey(userEvent, "Tab");
    await expect(
      canvas.getByRole("link", { name: "Read the guide" }),
    ).toHaveFocus();
  },
  // The play moves focus while Visual Diff would capture it.
  tags: ["visual-skip"],
};

const FRAME_SECTIONS = [
  {
    href: "/overview",
    label: "Overview",
    summary: "Landmark order with a skip link before the header.",
  },
  {
    href: "/guides",
    label: "Guides",
    summary: "Keyboard navigation and accessible page frames.",
  },
  {
    href: "/changelog",
    label: "Changelog",
    summary: "Recent layout and theme shell updates.",
  },
] as const;

function SiteFrameDemo() {
  const [activeHref, setActiveHref] = useState<string>(FRAME_SECTIONS[0].href);
  const [status, setStatus] = useState("Viewing Overview");
  const activeSection =
    FRAME_SECTIONS.find(({ href }) => href === activeHref) ?? FRAME_SECTIONS[0];

  const handleNavigate = stayOnPage((url) => {
    if (url.hash === "#main") {
      setStatus("Jumped to main content");
      return;
    }
    const target = FRAME_SECTIONS.find(({ href }) => href === url.pathname);
    if (target) {
      setActiveHref(target.href);
      setStatus(`Viewing ${target.label}`);
    }
  });

  return (
    <div
      className="mx-auto max-w-md overflow-hidden rounded-lg border border-border bg-background"
      onAuxClickCapture={(event) => {
        if (event.button === 1) handleNavigate(event);
      }}
      onClickCapture={handleNavigate}
    >
      <SiteFrame skipLabel="Skip to content">
        <header className="flex items-center justify-between border-b border-border px-4 py-3 text-sm">
          <span className="font-semibold text-foreground">Acme</span>
          <nav aria-label="Site sections" className="flex items-center gap-4">
            {FRAME_SECTIONS.map(({ href, label }) => (
              <a
                aria-current={href === activeHref ? "page" : undefined}
                className={
                  href === activeHref
                    ? "font-medium text-foreground underline underline-offset-4"
                    : "text-muted-foreground hover:text-foreground"
                }
                href={href}
                key={href}
              >
                {label}
              </a>
            ))}
          </nav>
        </header>
        <main className="space-y-1 p-4 text-sm" id="main" tabIndex={-1}>
          <p className="font-medium text-foreground" role="status">
            {status}
          </p>
          <p className="text-muted-foreground">{activeSection.summary}</p>
        </main>
      </SiteFrame>
    </div>
  );
}

/** Navigates between header sections inside the frame while staying in place. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 4700 } },
  play: demoPlay(async (demo, { canvas }) => {
    const status = canvas.getByRole("status");
    await expect(status).toHaveTextContent("Viewing Overview");
    await demo.click(canvas.getByRole("link", { name: "Guides" }));
    await expect(status).toHaveTextContent("Viewing Guides");
    await demo.click(canvas.getByRole("link", { name: "Changelog" }));
    await expect(status).toHaveTextContent("Viewing Changelog");
  }),
  render: () => <SiteFrameDemo />,
  tags: ["demo", "visual-skip"],
};
