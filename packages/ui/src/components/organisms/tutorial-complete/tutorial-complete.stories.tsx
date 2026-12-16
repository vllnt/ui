import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { TutorialComplete } from "./tutorial-complete";

const headingTagOptions = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const meta = {
  args: {
    backHref: "/tutorials",
    completedSections: new Set(["intro", "getting-started", "advanced"]),
    completionPercent: 100,
    labels: {
      backToTutorials: "Back to Tutorials",
      profileName: "Jane Doe",
      profileTagline: "React Developer",
      relatedContent: "Continue Learning",
      reviewSections: "Review Sections",
      shareOn: "Share on",
      shareTitle: "I just completed this tutorial!",
      startOver: "Start Over",
      tutorialComplete: "Tutorial Complete!",
      tutorialFinished: "Tutorial Finished",
      youveCompletedAll: "You've completed all sections of",
      youveFinishedWith: "You've finished with",
    },
    onGoToSection: () => {},
    onRestart: () => {},
    relatedContent: [
      { href: "/next-tutorial", title: "Next Steps", type: "Tutorial" },
    ],
    sections: [
      { id: "intro", title: "Introduction" },
      { id: "getting-started", title: "Getting Started" },
      { id: "advanced", title: "Advanced Concepts" },
    ],
    shareUrl: "https://example.com/tutorial",
    title: "React Fundamentals",
  },
  argTypes: {
    titleAs: {
      control: "select",
      description: "Override the rendered title heading tag.",
      options: headingTagOptions,
    },
    sectionLabelAs: {
      control: "select",
      description: "Override the rendered section label heading tag.",
      options: headingTagOptions,
    },
  },
  component: TutorialComplete,
  title: "Learning/TutorialComplete",
} satisfies Meta<typeof TutorialComplete>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HeadingOverride: Story = {
  args: { sectionLabelAs: "h2", titleAs: "h1" },
};

export const RelatedCard: Story = {
  args: { sections: [] },
  play: ({ args, canvas }) => {
    // Skip Restart in this focus fixture so one Tab reaches the related card.
    canvas.getByRole("button", { name: args.labels.startOver }).tabIndex = -1;
  },
};

export const Demo: Story = {
  args: {
    relatedContent: [],
    sections: [
      { id: "framing", title: "Framing a photo" },
      { id: "light", title: "Light and shadow" },
    ],
    shareUrl: "https://example.com/photography",
    title: "Photography basics",
  },
  parameters: { demo: { durationMs: 4000 } },
  play: demoPlay(async (demo, { args, canvas }) => {
    await expect(
      canvas.getByRole("heading", { name: args.labels.tutorialComplete }),
    ).toBeVisible();
    await demo.click(
      canvas.getByRole("button", { name: args.labels.startOver }),
    );
    await expect(
      canvas.getByRole("heading", { name: "Framing a photo" }),
    ).toBeVisible();
    await expect(canvas.getByText("0 of 2 sections completed")).toBeVisible();
  }),
  render: (args) => {
    const [restarted, setRestarted] = useState(false);
    if (restarted) {
      return (
        <div className="grid gap-2">
          <h2 className="text-3xl font-semibold">Framing a photo</h2>
          <p className="text-muted-foreground">0 of 2 sections completed</p>
          <p>Place your subject off-center and leave space in front of it.</p>
        </div>
      );
    }
    return (
      <TutorialComplete
        {...args}
        completedSections={new Set(args.sections.map(({ id }) => id))}
        onRestart={() => setRestarted(true)}
      />
    );
  },
  // The runner opens the first lesson automatically during a capture.
  tags: ["demo", "visual-skip"],
};
