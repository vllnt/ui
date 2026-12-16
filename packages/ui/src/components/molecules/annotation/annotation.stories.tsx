import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Annotation, Highlight } from "./annotation";

const meta = {
  args: {
    annotation:
      "Scaffolding provides temporary support while a learner builds confidence.",
    children: "scaffolding",
  },
  component: Annotation,
  title: "Learning/Annotation",
} satisfies Meta<typeof Annotation>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <p className="max-w-2xl text-sm leading-7 text-foreground">
      In guided reading, <Annotation annotation="Scaffolding provides temporary support while a learner builds confidence.">scaffolding</Annotation> helps learners focus on the next meaningful step.
    </p>
  ),
};

export const HighlightOnly: Story = {
  render: () => (
    <p className="max-w-2xl text-sm leading-7 text-foreground">
      <Highlight tone="sky">Highlighted phrases</Highlight> can also stand on their own when you do not need an attached note.
    </p>
  ),
};

/**
 * Opens the note on the annotated term and reads it. It ends open.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("button", { name: /scaffolding/i }));
    const note = await page.findByRole("dialog");
    await demo.wait(1200);
    await expect(note).toHaveTextContent(
      "Scaffolding provides temporary support while a learner builds confidence.",
    );
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
