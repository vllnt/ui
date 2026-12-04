import type { Meta, StoryObj } from "@storybook/react-vite";
import { Menu, User } from "lucide-react";

import { LauncherDock } from "./launcher-dock";

const noop = (): void => undefined;

const ICON_BUTTON =
  "flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const STRIPES = [0, 1, 2, 3, 4, 5, 6, 7];

const meta = {
  args: {
    label: "Search…",
    onOpen: noop,
    shortcut: "mod+k",
  },
  component: LauncherDock,
  decorators: [
    (Story) => (
      <div className="min-h-[24rem] bg-background p-6 text-foreground">
        <h1 className="text-lg font-semibold">Acme docs</h1>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground">
          The launcher floats at the bottom centre. Press it, or ⌘K, to open
          the app&apos;s command palette.
        </p>
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "fullscreen" },
  title: "Navigation/LauncherDock",
} satisfies Meta<typeof LauncherDock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithTrailing: Story = {
  args: {
    leading: (
      <button aria-label="Menu" className={ICON_BUTTON} type="button">
        <Menu aria-hidden="true" className="size-4" />
      </button>
    ),
    trailing: (
      <button aria-label="Account" className={ICON_BUTTON} type="button">
        <User aria-hidden="true" className="size-4" />
      </button>
    ),
  },
};

export const Glass: Story = {
  args: { material: "glass" },
  decorators: [
    (Story) => (
      <>
        <div
          aria-hidden="true"
          className="fixed inset-x-0 bottom-0 grid h-24 grid-cols-8"
        >
          {STRIPES.map((stripe) => (
            <div
              className={stripe % 2 === 0 ? "bg-muted" : "bg-background"}
              key={stripe}
            />
          ))}
        </div>
        <Story />
      </>
    ),
  ],
};

export const BelowDesktop: Story = {
  args: { placement: "below-desktop" },
};
