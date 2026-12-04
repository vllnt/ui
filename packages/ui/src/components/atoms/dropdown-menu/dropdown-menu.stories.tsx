// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./dropdown-menu";

const meta = {
  component: DropdownMenu,
  parameters: {
    layout: "centered",
  },
  title: "Overlay/DropdownMenu",
} satisfies Meta<typeof DropdownMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="rounded bg-primary px-4 py-2 text-primary-foreground"
          type="button"
        >
          Open Menu
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>Actions</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem>Edit</DropdownMenuItem>
        <DropdownMenuItem>Duplicate</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem>Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
};

const FILE_ACTIONS = [
  "New file",
  "Open",
  "Save",
  "Duplicate",
  "Rename",
  "Export",
  "Print",
  "Share",
  "Details",
] as const;

/**
 * `focusModel="virtual"`: focus stays on the menu and `aria-activedescendant`
 * names the highlighted item. Open it with Enter, Space or ArrowDown, then use
 * the arrow keys, Home, End or a letter. The menu scrolls to keep the
 * highlight in view, and the disabled item is skipped.
 */
export const VirtualFocus: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    canvas.getByRole("button", { name: "File" }).focus();
    await userEvent.keyboard("{ArrowDown}{End}");
    const menu = within(canvasElement.ownerDocument.body).getByRole("menu");
    await expect(menu).toHaveFocus();
    await expect(menu).toHaveAttribute(
      "aria-activedescendant",
      within(menu).getByRole("menuitem", { name: "Delete" }).id,
    );
  },
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="rounded bg-primary px-4 py-2 text-primary-foreground"
          type="button"
        >
          File
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="max-h-64 overflow-y-auto"
        focusModel="virtual"
      >
        <DropdownMenuLabel>File</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {FILE_ACTIONS.map((action) => (
          <DropdownMenuItem key={action}>{action}</DropdownMenuItem>
        ))}
        <DropdownMenuItem disabled>Archive</DropdownMenuItem>
        <DropdownMenuCheckboxItem checked>Autosave</DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem>Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
};
