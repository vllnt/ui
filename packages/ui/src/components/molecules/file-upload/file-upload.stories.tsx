import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { FileUpload } from "./file-upload";

const meta = {
  args: {
    helperText: "PNG, JPG, or PDF up to 10MB.",
  },
  component: FileUpload,
  title: "Form/FileUpload",
} satisfies Meta<typeof FileUpload>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** A fixed date keeps the files identical on every run. */
const LAST_MODIFIED = Date.UTC(2026, 0, 1);

function sampleFile(name: string, kilobytes: number, type: string): File {
  return new File(["x".repeat(kilobytes * 1024)], name, {
    lastModified: LAST_MODIFIED,
    type,
  });
}

function UploadQueue() {
  const [files, setFiles] = React.useState(() => [
    sampleFile("brief.pdf", 24, "application/pdf"),
    sampleFile("cover.png", 12, "image/png"),
    sampleFile("draft-old.pdf", 8, "application/pdf"),
  ]);
  return (
    <FileUpload
      className="w-96"
      files={files}
      helperText="PNG, JPG, or PDF up to 10MB."
      onFilesChange={setFiles}
    />
  );
}

/**
 * Starts with three picked files and removes the stale draft, then the
 * cover image. It ends with one file left in the list.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const list = within(canvas.getByRole("list"));
    await expect(list.getAllByRole("listitem")).toHaveLength(3);
    await demo.click(
      canvas.getByRole("button", { name: "Remove draft-old.pdf" }),
    );
    await waitFor(() => expect(list.getAllByRole("listitem")).toHaveLength(2));
    await demo.click(canvas.getByRole("button", { name: "Remove cover.png" }));
    await waitFor(() => expect(list.getAllByRole("listitem")).toHaveLength(1));
    await expect(list.getByText("brief.pdf")).toBeVisible();
    await expect(list.getByText("24.0 KB")).toBeVisible();
  }),
  render: () => <UploadQueue />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
