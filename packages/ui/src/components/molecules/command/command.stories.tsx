// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "./command";

const meta = {
  args: {
    children: (
      <>
        <CommandInput placeholder="Type a command or search..." />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Suggestions">
            <CommandItem>Calendar</CommandItem>
            <CommandItem>Search emoji</CommandItem>
            <CommandItem disabled>Calculator (offline)</CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Settings">
            <CommandItem aria-keyshortcuts="Meta+P">
              Profile
              <CommandShortcut>⌘P</CommandShortcut>
            </CommandItem>
            <CommandItem aria-keyshortcuts="Meta+S">
              Settings
              <CommandShortcut>⌘S</CommandShortcut>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </>
    ),
    className: "w-80 rounded-lg border shadow-md",
    label: "Command menu",
  },
  component: Command,
  title: "Overlay/Command",
} satisfies Meta<typeof Command>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const PALETTE_ITEMS = [
  "Calendar",
  "Search emoji",
  "Calculator",
  "Profile",
  "Billing",
  "Settings",
  "Keyboard shortcuts",
  "Team",
  "Invite people",
  "Documentation",
  "Changelog",
  "Support",
];

const palette = (
  <>
    <CommandInput placeholder="Type a command or search..." />
    <CommandList>
      <CommandEmpty>No results found.</CommandEmpty>
      <CommandGroup heading="Go to">
        {PALETTE_ITEMS.map((item) => (
          <CommandItem key={item}>{item}</CommandItem>
        ))}
      </CommandGroup>
    </CommandList>
  </>
);

/**
 * A card above 768 px; below it the dialog fills the screen with safe-area
 * padding and the list scrolls inside. View it at a phone width.
 */
export const FullScreenBelow: Story = {
  render: () => (
    <CommandDialog defaultOpen fullScreenBelow={768}>
      {palette}
    </CommandDialog>
  ),
};

/** The card's top edge sits at 20% of the viewport, so the search stays put while results filter. */
export const UpperThird: Story = {
  render: () => (
    <CommandDialog defaultOpen top="upper-third">
      {palette}
    </CommandDialog>
  ),
};

/**
 * Searches "set": the list narrows to Settings.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.type(canvas.getByRole("combobox"), "set");
    const settings = await canvas.findByRole("option", { name: /Settings/ });
    await demo.hover(settings);
    await expect(canvas.queryByRole("option", { name: "Calendar" })).toBeNull();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
