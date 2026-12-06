// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import * as React from "react";

import { demoPlay } from "../../../../.storybook/demo";

import { InlineInput } from "./inline-input";

const meta = {
  args: {
    "aria-label": "Document title",
    onChange: () => {},
    onCommit: () => {},
    value: "Edit me",
  },
  component: InlineInput,
  title: "Form/InlineInput",
} satisfies Meta<typeof InlineInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

function RenameRow() {
  const [name, setName] = React.useState("Quarterly report");
  const [draft, setDraft] = React.useState(name);
  const [editing, setEditing] = React.useState(false);
  const commit = (value: string) => {
    setName(value.trim() || name);
    setEditing(false);
  };
  return (
    <div className="flex w-80 items-center gap-2 rounded-md border p-2">
      {editing ? (
        <React.Fragment key="editing">
          <InlineInput
            aria-label="Document title"
            onCancel={() => {
              setEditing(false);
            }}
            onChange={setDraft}
            onCommit={commit}
            value={draft}
          />
          <button
            className="rounded-md border px-2 py-1 text-xs hover:bg-accent"
            onClick={() => {
              commit(draft);
            }}
            type="button"
          >
            Save
          </button>
        </React.Fragment>
      ) : (
        <React.Fragment key="viewing">
          <span className="flex-1 truncate text-sm">{name}</span>
          <button
            className="rounded-md border px-2 py-1 text-xs hover:bg-accent"
            onClick={() => {
              setDraft(name);
              setEditing(true);
            }}
            type="button"
          >
            Rename
          </button>
        </React.Fragment>
      )}
    </div>
  );
}

/**
 * Opens the title for editing, adds " final" and saves. It ends on the new
 * title "Quarterly report final".
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6500 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Rename" }));
    const title = canvas.getByRole("textbox", { name: "Document title" });
    await expect(title).toHaveValue("Quarterly report");
    await demo.type(title, " final");
    await demo.click(canvas.getByRole("button", { name: "Save" }));
    await expect(canvas.queryByRole("textbox")).toBeNull();
    await expect(canvas.getByText("Quarterly report final")).toBeVisible();
  }),
  render: () => <RenameRow />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
