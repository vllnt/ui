// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "./accordion";

const meta = {
  args: {
    children: (
      <>
        <AccordionItem value="item-1">
          <AccordionTrigger value="item-1">
            What is this component?
          </AccordionTrigger>
          <AccordionContent value="item-1">
            A vertically stacked set of interactive headings that reveal
            content.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-2">
          <AccordionTrigger value="item-2">Is it accessible?</AccordionTrigger>
          <AccordionContent value="item-2">
            Yes. Each trigger is a button that reports its expanded state.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-3">
          <AccordionTrigger value="item-3">Can several stay open?</AccordionTrigger>
          <AccordionContent value="item-3">
            Set type to &quot;multiple&quot; to keep several items open.
          </AccordionContent>
        </AccordionItem>
      </>
    ),
    className: "w-full max-w-md",
    defaultValue: "item-1",
    type: "single",
  },
  component: Accordion,
  title: "Content/Accordion",
} satisfies Meta<typeof Accordion>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Opens the second item, then the third; one stays open at a time.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const second = canvas.getByRole("button", { name: "Is it accessible?" });
    const third = canvas.getByRole("button", { name: "Can several stay open?" });
    await demo.click(second);
    await expect(second).toHaveAttribute("aria-expanded", "true");
    await demo.click(third);
    await expect(third).toHaveAttribute("aria-expanded", "true");
    await expect(second).toHaveAttribute("aria-expanded", "false");
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
