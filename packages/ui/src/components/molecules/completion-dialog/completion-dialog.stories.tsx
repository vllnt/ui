import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { demoPlay, entered } from "../../../../.storybook/demo";
import { Button } from "../../atoms/button/button";

import { CompletionDialog } from "./completion-dialog";

const headingTagOptions = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const meta = {
  args: {
    isOpen: true,
    onCancel: () => {},
    onClose: () => {},
    onConfirm: () => {},
    title: "Congratulations!",
  },
  argTypes: {
    as: {
      control: "select",
      description: "Override the rendered heading tag.",
      options: headingTagOptions,
    },
  },
  component: CompletionDialog,
  title: "Learning/CompletionDialog",
} satisfies Meta<typeof CompletionDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HeadingOverride: Story = { args: { as: "h2" } };

function LessonEnd() {
  const [open, setOpen] = React.useState(false);
  const [result, setResult] = React.useState("Lesson in progress");
  return (
    <div className="relative flex h-80 w-[28rem] flex-col items-start justify-center gap-3 p-6">
      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        Finish lesson
      </Button>
      <p className="text-sm text-muted-foreground" role="status">
        {result}
      </p>
      <CompletionDialog
        description="You finished every step of this lesson."
        isOpen={open}
        onCancel={() => {
          setResult("Skipped for now");
          setOpen(false);
        }}
        onClose={() => {
          setOpen(false);
        }}
        onConfirm={() => {
          setResult("Lesson complete");
          setOpen(false);
        }}
        title="Congratulations!"
      />
    </div>
  );
}

/**
 * Finishes the lesson and skips the dialog, then finishes it again and marks
 * it done. It ends with the dialog closed and the lesson complete.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 7000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const status = canvas.getByRole("status");
    await expect(status).toHaveTextContent("Lesson in progress");
    await demo.click(canvas.getByRole("button", { name: "Finish lesson" }));
    let dialog = await entered(
      await canvas.findByRole("dialog", { name: "Congratulations!" }),
    );
    await expect(dialog).toHaveAccessibleDescription(
      "You finished every step of this lesson.",
    );
    await demo.click(canvas.getByRole("button", { name: /^Skip/ }));
    await waitFor(() =>
      expect(
        canvas.queryByRole("dialog", { name: "Congratulations!" }),
      ).toBeNull(),
    );
    await expect(status).toHaveTextContent("Skipped for now");
    await demo.click(canvas.getByRole("button", { name: "Finish lesson" }));
    dialog = await entered(
      await canvas.findByRole("dialog", { name: "Congratulations!" }),
    );
    await expect(dialog).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: /^Done/ }));
    await waitFor(() =>
      expect(
        canvas.queryByRole("dialog", { name: "Congratulations!" }),
      ).toBeNull(),
    );
    await expect(status).toHaveTextContent("Lesson complete");
  }),
  render: () => <LessonEnd />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
