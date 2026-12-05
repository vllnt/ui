// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarTrigger,
} from "./menubar";

const meta = {
  args: {
    "aria-label": "Editor",
    children: (
      <>
        <MenubarMenu>
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent>
            <MenubarItem>
              New tab <MenubarShortcut>⌘T</MenubarShortcut>
            </MenubarItem>
            <MenubarItem>
              New window <MenubarShortcut>⌘N</MenubarShortcut>
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem disabled>Share</MenubarItem>
            <MenubarItem>Print</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
        <MenubarMenu>
          <MenubarTrigger>Edit</MenubarTrigger>
          <MenubarContent>
            <MenubarItem>
              Undo <MenubarShortcut>⌘Z</MenubarShortcut>
            </MenubarItem>
            <MenubarItem>Redo</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
        <MenubarMenu>
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent>
            <MenubarCheckboxItem checked>Show sidebar</MenubarCheckboxItem>
            <MenubarCheckboxItem>Show status bar</MenubarCheckboxItem>
          </MenubarContent>
        </MenubarMenu>
      </>
    ),
  },
  component: Menubar,
  title: "Navigation/Menubar",
} satisfies Meta<typeof Menubar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Opens File, passes over its items, slides across to View and turns on the
 * status bar, which closes the menu.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 7000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("menuitem", { name: "File" }));
    const file = await page.findByRole("menu");
    await demo.hover(within(file).getByRole("menuitem", { name: /New tab/ }));
    await demo.hover(within(file).getByRole("menuitem", { name: "Print" }));
    await demo.hover(canvas.getByRole("menuitem", { name: "View" }));
    await demo.click(
      await page.findByRole("menuitemcheckbox", { name: "Show status bar" }),
    );
    await waitFor(() => expect(page.queryByRole("menu")).toBeNull());
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
