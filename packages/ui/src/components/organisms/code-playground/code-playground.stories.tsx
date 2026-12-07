// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, spyOn } from "storybook/test";

import { CodePlayground } from "./code-playground";

const headingTagOptions = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const meta = {
  args: {
    children: "const greeting = 'Hello';\nconsole.log(greeting);",
    filename: "greeting.ts",
    language: "typescript",
    title: "Log a greeting",
  },
  argTypes: {
    as: {
      control: "select",
      description: "Override the rendered heading tag.",
      options: headingTagOptions,
    },
  },
  component: CodePlayground,
  title: "Content/CodePlayground",
} satisfies Meta<typeof CodePlayground>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HeadingOverride: Story = { args: { as: "h2" } };

/** The copy button sends the source text and confirms that it was copied. */
export const CopySource: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ args, canvas, userEvent }) => {
    const writeText = spyOn(navigator.clipboard, "writeText");
    writeText.mockResolvedValue(undefined);
    try {
      await userEvent.click(canvas.getByRole("button", { name: "Copy code" }));
      await expect(await canvas.findByRole("button", { name: "Copied" })).toBeVisible();
      await expect(writeText).toHaveBeenCalledTimes(1);
      await expect(writeText).toHaveBeenCalledWith(args.children);
    } finally {
      writeText.mockRestore();
    }
  },
  tags: ["visual-skip"],
};
