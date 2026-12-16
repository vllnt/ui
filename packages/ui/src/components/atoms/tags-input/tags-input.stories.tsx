import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { TagsInput } from "./tags-input";

const meta = {
  component: TagsInput,
  title: "Form/TagsInput",
} satisfies Meta<typeof TagsInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    "aria-label": "Framework tags",
    defaultValue: ["React", "Vue"],
    placeholder: "Add a framework",
  },
};

export const Empty: Story = {
  args: {
    "aria-label": "Empty tags",
    placeholder: "Add a tag",
  },
};

function ControlledTagsInputDemo() {
  const [value, setValue] = React.useState(["Design", "Docs"]);

  return (
    <div className="w-full max-w-sm">
      <TagsInput
        aria-label="Controlled tags"
        onValueChange={setValue}
        placeholder="Add a workflow tag"
        value={value}
      />
    </div>
  );
}

export const Controlled: Story = {
  render: () => <ControlledTagsInputDemo />,
};

/**
 * Adds Svelte and Solid; a comma adds each tag.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  args: Default.args,
  play: demoPlay(async (demo, { canvas }) => {
    const input = canvas.getByRole("textbox", { name: "Framework tags" });
    await demo.type(input, "Svelte,");
    await demo.type(input, "Solid,");
    await expect(canvas.getByText("Svelte")).toBeVisible();
    await expect(canvas.getByText("Solid")).toBeVisible();
    await expect(input).toHaveValue("");
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
