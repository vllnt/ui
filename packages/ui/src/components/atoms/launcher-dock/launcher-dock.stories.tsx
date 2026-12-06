import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { Menu, User } from "lucide-react";
import { expect, waitFor, within } from "storybook/test";

import { demoPlay, entered } from "../../../../.storybook/demo";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../dialog/dialog";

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
          The launcher floats at the bottom centre. Press it, or ⌘K, to open the
          app&apos;s command palette.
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

const COMMANDS = ["Open settings", "New project", "Invite a teammate"];

function DockWithPalette(
  props: Omit<React.ComponentProps<typeof LauncherDock>, "onOpen">,
) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <LauncherDock
        {...props}
        onOpen={() => {
          setOpen(true);
        }}
      />
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Command palette</DialogTitle>
            <DialogDescription>Run a command in Acme docs.</DialogDescription>
          </DialogHeader>
          <ul aria-label="Commands" className="space-y-1 text-sm">
            {COMMANDS.map((command) => (
              <li key={command}>{command}</li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * Presses the launcher, which opens the app's command palette (a Dialog here),
 * then closes the palette. It ends with the palette closed and the dock
 * shown.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("button", { name: /Search…/ }));
    const palette = await entered(
      await page.findByRole("dialog", { name: "Command palette" }),
    );
    await expect(
      within(palette)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(COMMANDS);
    await demo.wait(900);
    await demo.click(within(palette).getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(
        page.queryByRole("dialog", { name: "Command palette" }),
      ).toBeNull(),
    );
    await expect(canvas.getByRole("button", { name: /Search…/ })).toBeVisible();
  }),
  render: (args) => (
    <DockWithPalette
      label={args.label}
      material={args.material}
      shortcut={args.shortcut}
    />
  ),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
