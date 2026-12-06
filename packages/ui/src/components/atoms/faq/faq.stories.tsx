import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { FAQ, FAQItem } from "./faq";

const headingTagOptions = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const meta = {
  args: {
    children: "Faq",
  },
  argTypes: {
    as: {
      control: "select",
      description: "Override the rendered heading tag.",
      options: headingTagOptions,
    },
  },
  component: FAQ,
  title: "Content/Faq",
} satisfies Meta<typeof FAQ>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HeadingOverride: Story = { args: { as: "h2" } };

/**
 * Opens two answers and closes the first. It ends with the second answer
 * open.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const install = canvas.getByRole("button", { name: "How do I install it?" });
    const theme = canvas.getByRole("button", { name: "Can I change the theme?" });
    await demo.click(install);
    await expect(install).toHaveAttribute("aria-expanded", "true");
    await expect(canvas.getByText(/Add the package/)).toBeVisible();
    await demo.click(theme);
    await expect(theme).toHaveAttribute("aria-expanded", "true");
    await demo.click(install);
    await expect(install).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.getByText(/Wrap your app/)).toBeVisible();
  }),
  render: () => (
    <div className="w-[28rem]">
      <FAQ>
        <FAQItem question="How do I install it?">
          Add the package with your package manager and import the styles once.
        </FAQItem>
        <FAQItem question="Can I change the theme?">
          Wrap your app in the theme provider and pick a preset or your own tokens.
        </FAQItem>
        <FAQItem question="Does it support dark mode?">
          Yes. Every component reads the light and dark tokens.
        </FAQItem>
      </FAQ>
    </div>
  ),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
