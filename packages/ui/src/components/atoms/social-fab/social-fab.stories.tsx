import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { isStoryGate } from "../../../../.storybook/motion-play";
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
  play: async ({ canvas, canvasElement, userEvent }) => {
    const previous = canvas.getByRole("button", { name: "Previous control" });
    const trigger = canvas.getByRole("button", { name: "Share" });
    const copyLink = canvas.getByText("Copy Link", { selector: "button" });
    const bookmark = canvas.getByText("Bookmark", { selector: "button" });

    // Testing Library's role queries do not account for native inert subtrees.
    const expectAuditedActions = async (expanded: boolean) => {
      if (!isStoryGate()) return;
      const { default: axe } = await import("axe-core");
      const { passes } = await axe.run(canvasElement, {
        elementRef: true,
        resultTypes: ["passes"],
        runOnly: ["button-name"],
      });
      const auditedButtons = passes.flatMap(({ nodes }) =>
        nodes.map(({ element }) => element),
      );
      await expect(auditedButtons).toContain(trigger);
      await expect(auditedButtons.includes(copyLink)).toBe(expanded);
      await expect(auditedButtons.includes(bookmark)).toBe(expanded);
    };

    const expectCollapsed = async () => {
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      await expectAuditedActions(false);
      previous.focus();
      if (await pressStoryKey(userEvent, "Tab")) {
        await expect(trigger).toHaveFocus();
      } else {
        // The preview's synthetic Tab also ignores inert.
        trigger.focus();
      }
    };

    const expandAndTabThroughActions = async () => {
      await pressStoryKey(userEvent, "Enter");
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      await expect(trigger).toHaveFocus();
      await expectAuditedActions(true);
      // The actions come before the trigger, so Shift+Tab walks back into
      // them. Focus moving to a control outside the FAB would close it.
      await pressStoryKey(userEvent, "Shift+Tab");
      await expect(bookmark).toHaveFocus();
      await pressStoryKey(userEvent, "Shift+Tab");
      await expect(copyLink).toHaveFocus();
      await pressStoryKey(userEvent, "Tab");
      await expect(bookmark).toHaveFocus();
    };

    await expectCollapsed();
    await expandAndTabThroughActions();
    if (!(await pressStoryKey(userEvent, "Escape"))) {
      await userEvent.keyboard("{Escape}");
    }
    await waitFor(() => expect(bookmark).not.toHaveFocus());
    await expectCollapsed();
    await expandAndTabThroughActions();
    await pressStoryKey(userEvent, "Tab");
    await expect(trigger).toHaveFocus();
    await pressStoryKey(userEvent, "Enter");
    await expectCollapsed();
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
