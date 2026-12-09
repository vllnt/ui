import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
import { pressStoryKey } from "../../../../.storybook/story-keyboard";
import { ObjectHandle } from "./object-handle";

const meta = {
  component: ObjectHandle,
  args: {
    hint: "⌘ drag",
    label: "Reposition",
  },
  title: "Canvas/ObjectHandle",
} satisfies Meta<typeof ObjectHandle>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};

export const Activate: Story = {
  args: { onClick: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const handle = canvas.getByRole("button", { name: /Reposition/ });

    await pressStoryKey(userEvent, "Tab");
    await pressStoryKey(userEvent, "Enter");
    await expect(args.onClick).toHaveBeenCalledTimes(1);

    await userEvent.click(handle);
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
  // The play moves focus and the pointer while Visual Diff would capture it.
  tags: ["visual-skip"],
};

export const Demo: Story = {
  parameters: { demo: { durationMs: 3600 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Move note" }));
    await expect(canvas.getByRole("status")).toHaveTextContent(
      "Note moved to the right",
    );
  }),
  render: (args) => {
    const [moved, setMoved] = useState(false);
    return (
      <div className="grid w-full max-w-xs gap-3">
        <div className="grid rounded-md border border-border p-3">
          <div
            className={`grid gap-2 rounded-md bg-muted p-2 ${moved ? "justify-self-end" : "justify-self-start"}`}
          >
            <ObjectHandle
              {...args}
              hint={null}
              label="Move note"
              onClick={() => setMoved((value) => !value)}
            />
            <p className="text-sm">Sketch ideas</p>
          </div>
        </div>
        <p className="text-sm" role="status">
          {moved ? "Note moved to the right" : "Note on the left"}
        </p>
      </div>
    );
  },
  // The scripted interaction changes the story during visual captures.
  tags: ["demo", "visual-skip"],
};
