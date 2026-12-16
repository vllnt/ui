import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Combobox } from "./combobox";

const meta = {
  args: {
    options: [
      { label: "Next.js", value: "next.js" },
      { label: "React", value: "react" },
      { label: "SvelteKit", value: "sveltekit" },
      { label: "Vue", value: "vue" },
    ],
    "aria-label": "Framework",
    placeholder: "Select framework",
  },
  component: Combobox,
  title: "Form/Combobox",
} satisfies Meta<typeof Combobox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithValue: Story = { args: { value: "react" } };

/**
 * Opens the list, searches "sv" and picks SvelteKit.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("combobox", { name: /^Framework/ }));
    const popover = await page.findByRole("dialog", { name: "Framework" });
    await demo.type(within(popover).getByRole("combobox"), "sv");
    await demo.click(
      await within(popover).findByRole("option", { name: "SvelteKit" }),
    );
    await expect(
      canvas.getByRole("combobox", { name: /^Framework/ }),
    ).toHaveTextContent("SvelteKit");
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
