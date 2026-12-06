import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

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

const notes = new File(["notes"], "notes.pdf", {
  lastModified: 1,
  type: "application/pdf",
});
const photo = new File(["photo"], "photo.png", {
  lastModified: 1,
  type: "image/png",
});

/**
 * Picks two files, picks the same photo again (a new `File` with the same
 * name, size and date, as a second pick gives; it is listed once), then
 * removes the other file.
 */
export const PickAndRemove: Story = {
  args: { onFilesChange: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByLabelText("Choose files");
    await userEvent.upload(input, [notes, photo]);
    await expect(canvas.getAllByRole("listitem")).toHaveLength(2);
    await expect(args.onFilesChange).toHaveBeenLastCalledWith([notes, photo]);
    await userEvent.upload(input, [
      new File(["photo"], "photo.png", { lastModified: 1, type: "image/png" }),
    ]);
    await expect(canvas.getAllByRole("listitem")).toHaveLength(2);
    await expect(args.onFilesChange).toHaveBeenCalledOnce();
    await userEvent.click(
      canvas.getByRole("button", { name: "Remove notes.pdf" }),
    );
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
    await expect(canvas.getByText("photo.png")).toBeVisible();
    await expect(args.onFilesChange).toHaveBeenLastCalledWith([photo]);
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
