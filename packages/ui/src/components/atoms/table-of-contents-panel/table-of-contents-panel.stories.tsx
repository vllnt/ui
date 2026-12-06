import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";
import * as React from "react";

import { demoPlay, entered } from "../../../../.storybook/demo";

import { TableOfContentsPanel } from "./table-of-contents-panel";

const headingTagOptions = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const meta = {
  args: {
    completedSections: new Set<string>(),
    completionCount: 0,
    currentSectionIndex: 0,
    isOpen: true,
    onClose: () => {},
    onSelectSection: () => {},
    sections: [
      { id: "intro", title: "Introduction" },
      { id: "basics", title: "Basics" },
    ],
    totalSections: 2,
  },
  argTypes: {
    as: {
      control: "select",
      description: "Override the rendered heading tag.",
      options: headingTagOptions,
    },
  },
  component: TableOfContentsPanel,
  title: "Utility/TableOfContentsPanel",
} satisfies Meta<typeof TableOfContentsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HeadingOverride: Story = { args: { as: "h2" } };

const lessonSections = [
  { id: "intro", title: "Introduction" },
  { id: "setup", title: "Setup" },
  { id: "tokens", title: "Design tokens" },
  { id: "theming", title: "Theming" },
  { id: "recap", title: "Recap" },
];

function LessonContents() {
  const [open, setOpen] = React.useState(false);
  const [current, setCurrent] = React.useState(0);
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm font-medium" role="status">
        Section {current + 1}: {lessonSections[current]?.title}
      </p>
      <button
        className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
        onClick={() => {
          setOpen(true);
        }}
        type="button"
      >
        Contents
      </button>
      <TableOfContentsPanel
        completedSections={new Set<string>()}
        completionCount={current}
        currentSectionIndex={current}
        onOpenChange={setOpen}
        onSelectSection={setCurrent}
        open={open}
        sections={lessonSections}
        totalSections={lessonSections.length}
      />
    </div>
  );
}

/**
 * Opens the contents panel and jumps to Design tokens, then opens it again
 * and jumps to Recap. It ends on Recap with the panel closed.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 7500 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const contents = canvas.getByRole("button", { name: "Contents" });
    const pick = async (section: string) => {
      await demo.click(contents);
      const panel = await entered(
        await page.findByRole("dialog", { name: "Table of Contents" }),
      );
      await demo.click(within(panel).getByRole("button", { name: new RegExp(section) }));
      await waitFor(() => expect(page.queryByRole("dialog")).toBeNull());
    };
    await pick("Design tokens");
    await expect(canvas.getByRole("status")).toHaveTextContent("Section 3: Design tokens");
    await pick("Recap");
    await expect(canvas.getByRole("status")).toHaveTextContent("Section 5: Recap");
  }),
  render: () => <LessonContents />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
