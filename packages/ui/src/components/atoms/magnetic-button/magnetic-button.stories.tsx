import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { pressStoryKey } from "../../../../.storybook/story-keyboard";

import { withWrapper } from "../../../../.storybook/decorators";

import { MagneticButton } from "./magnetic-button";

const meta = {
  args: {
    children: "Hover me",
  },
  component: MagneticButton,
  decorators: [withWrapper("flex min-h-40 items-center justify-center p-10")],
  title: "Effects/MagneticButton",
} satisfies Meta<typeof MagneticButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    className:
      "rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground",
  },
};

export const Strong: Story = {
  args: {
    className:
      "rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground",
    strength: 0.8,
  },
};

/** The pointer pulls the button off centre only when motion is enabled. */
export const PointerAndActivation: Story = {
  args: { ...Strong.args, onClick: fn() },
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Hover me" });
    await pressStoryKey(userEvent, "Tab");
    await expect(button).toHaveFocus();
    await pressStoryKey(userEvent, "Enter");
    await expect(args.onClick).toHaveBeenCalledOnce();

    const visual = button.querySelector("span");
    if (!visual) throw new Error("Expected visual span");
    const { height, left, top, width } = button.getBoundingClientRect();
    await userEvent.pointer({
      coords: { clientX: left + width / 2 + 20, clientY: top + height / 2 },
      target: button,
    });
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The gate uses reduced motion. The pull and reset also run with motion enabled.
    await new Promise(requestAnimationFrame);
    await waitFor(() =>
      expect(visual.style.transform).toBe(
        reduced ? "" : "translate(16px, 0px)",
      ),
    );
    await userEvent.unhover(button);
    await waitFor(() => expect(visual.style.transform).toBe(""));
  },
  // The play changes focus and transform while Visual Diff would capture it.
  tags: ["visual-skip"],
};
