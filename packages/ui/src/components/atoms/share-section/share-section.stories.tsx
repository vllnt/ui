// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";

import { demoPlay, stayOnPage } from "../../../../.storybook/demo";

import { ShareSection } from "./share-section";

const headingTagOptions = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const meta = {
  args: {
    shareOn: "Share on",
    shareTitle: "Share this article",
    title: "Accessible components",
    url: "https://ui.vllnt.com",
  },
  argTypes: {
    as: {
      control: "select",
      description: "Override the rendered heading tag.",
      options: headingTagOptions,
    },
  },
  component: ShareSection,
  title: "Content/ShareSection",
} satisfies Meta<typeof ShareSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HeadingOverride: Story = { args: { as: "h2" } };

export const Demo: Story = {
  args: {
    platforms: [
      { key: "bluesky", label: "Bluesky" },
      { key: "linkedin", label: "LinkedIn" },
    ],
    shareTitle: "Share Field Notes",
    title: "Field Notes",
    url: "https://example.com/field-notes",
  },
  parameters: { demo: { durationMs: 5300 } },
  play: demoPlay(async (demo, { canvas }) => {
    const status = canvas.getByRole("status");
    await demo.click(canvas.getByRole("link", { name: "Share on Bluesky" }));
    await expect(status).toHaveTextContent(
      "bsky.app · Field Notes https://example.com/field-notes",
    );
    await demo.click(canvas.getByRole("link", { name: "Share on LinkedIn" }));
    await expect(status).toHaveTextContent(
      "www.linkedin.com · https://example.com/field-notes",
    );
  }),
  render: (args) => {
    const [destination, setDestination] = useState<URL>();
    const payload =
      destination?.searchParams.get("text") ??
      destination?.searchParams.get("url");
    return (
      <div className="grid gap-4" onClickCapture={stayOnPage(setDestination)}>
        <ShareSection {...args} />
        <p className="min-h-6 break-words text-sm" role="status">
          {destination && `${destination.hostname} · ${payload}`}
        </p>
      </div>
    );
  },
  // The runner changes the destination automatically during a capture.
  tags: ["demo", "visual-skip"],
};
