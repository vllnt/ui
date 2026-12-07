import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { pressStoryKey } from "../../../../.storybook/story-keyboard";

import { SocialFAB } from "./social-fab";

const meta = {
  args: {
    actions: [
      { id: "1", label: "Copy Link", onClick: () => {} },
      { id: "2", label: "Bookmark", onClick: () => {} },
    ],
    labels: {
      close: "Close",
      share: "Share",
    },
  },
  component: SocialFAB,
  title: "Utility/SocialFab",
} satisfies Meta<typeof SocialFAB>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const KeyboardDismissal: Story = {
  play: async ({ canvas, userEvent }) => {
    const previous = canvas.getByRole("button", { name: "Previous control" });
    const trigger = canvas.getByRole("button", { name: "Share" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(trigger).toHaveFocus();

    const bookmark = canvas.getByRole("button", { name: "Bookmark" });
    const copyLink = canvas.getByRole("button", { name: "Copy Link" });
    previous.focus();
    await pressStoryKey(userEvent, "Tab");
    await expect(copyLink).toHaveFocus();
    await pressStoryKey(userEvent, "Tab");
    await expect(bookmark).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(bookmark).not.toHaveFocus());

    previous.focus();
    const usedNativeTab = await pressStoryKey(userEvent, "Tab");
    if (usedNativeTab) await expect(trigger).toHaveFocus();
    await expect(bookmark).not.toHaveFocus();
    await expect(copyLink).not.toHaveFocus();
    await expect(bookmark.closest("[inert]")).toBeInTheDocument();
    await expect(copyLink.closest("[inert]")).toBeInTheDocument();

    trigger.focus();
    await userEvent.keyboard("{Enter}");
    await expect(trigger).toHaveFocus();
    previous.focus();
    await pressStoryKey(userEvent, "Tab");
    await expect(copyLink).toHaveFocus();
    await pressStoryKey(userEvent, "Tab");
    await expect(bookmark).toHaveFocus();
    await userEvent.keyboard("{Escape}");
  },
  render: (args) => (
    <>
      <button type="button">Previous control</button>
      <SocialFAB {...args} />
    </>
  ),
  // The play function opens and closes the panel after render.
  tags: ["visual-skip"],
};
