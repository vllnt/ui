import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";

import { SearchBar } from "./search-bar";

const meta = {
  component: SearchBar,
  title: "Form/SearchBar",
} satisfies Meta<typeof SearchBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Typing commits the trimmed query once typing pauses; Enter commits it at
 * once.
 */
export const TypeAndSubmit: Story = {
  args: { onSearch: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Search posts..." });
    await userEvent.type(field, "  hooks  ");
    await expect(args.onSearch).not.toHaveBeenCalled();
    await waitFor(() => expect(args.onSearch).toHaveBeenCalledWith("hooks"));
    await userEvent.clear(field);
    await userEvent.type(field, "react{Enter}");
    await expect(args.onSearch).toHaveBeenLastCalledWith("react");
    await expect(field).toHaveValue("react");
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
