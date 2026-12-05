// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "./context-menu";

const meta = {
  args: {
    children: (
      <>
        <ContextMenuTrigger
          className="flex h-36 w-72 items-center justify-center rounded-md border border-dashed px-4 text-center text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          tabIndex={0}
        >
          Right-click here, or focus and press Shift+F10
        </ContextMenuTrigger>
        <ContextMenuContent className="w-56">
          <ContextMenuItem>
            Back <ContextMenuShortcut>⌘[</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem disabled>
            Forward <ContextMenuShortcut>⌘]</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem>Reload</ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuCheckboxItem checked>Show bookmarks</ContextMenuCheckboxItem>
        </ContextMenuContent>
      </>
    ),
  },
  component: ContextMenu,
  parameters: {
    layout: "centered",
  },
  title: "Overlay/ContextMenu",
} satisfies Meta<typeof ContextMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Right-clicks the area: the menu opens at the pointer, and the pointer
 * passes Back and Reload.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5500 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.rightClick(canvas.getByText(/^Right-click here/));
    const menu = await page.findByRole("menu", {}, { timeout: 5000 });
    await demo.hover(within(menu).getByRole("menuitem", { name: /^Back/ }));
    const reload = within(menu).getByRole("menuitem", { name: "Reload" });
    await demo.hover(reload);
    // The menu fades in: wait for the settled open state.
    await waitFor(() => expect(reload).toBeVisible());
    await expect(menu).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
