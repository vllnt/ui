import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { ContentIntro } from "./content-intro";

const headingTagOptions = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const meta = {
  args: {
    completedSections: new Set<string>(),
    estimatedTime: "10 min",
    onGoToSection: () => {},
    onStart: () => {},
    renderIntroContent: () => "Welcome to this tutorial.",
    sections: [
      { id: "intro", title: "Introduction" },
      { id: "basics", title: "Basics" },
    ],
    title: "Getting Started",
  },
  argTypes: {
    titleAs: {
      control: "select",
      description: "Override the rendered title heading tag.",
      options: headingTagOptions,
    },
    tocLabelAs: {
      control: "select",
      description: "Override the rendered table-of-contents label heading tag.",
      options: headingTagOptions,
    },
  },
  component: ContentIntro,
  title: "Content/ContentIntro",
} satisfies Meta<typeof ContentIntro>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HeadingOverride: Story = {
  args: { titleAs: "h1", tocLabelAs: "h2" },
};

const DEMO_SECTIONS = [
  { id: "setup", title: "Set up the project" },
  { id: "first-component", title: "Render a first component" },
  { id: "theme", title: "Apply a theme" },
];

/**
 * Opening a section marks it done, as a course would once it is read; the
 * start button resumes at the first section not done yet.
 */
function TutorialIntro(): React.ReactElement {
  const [done, setDone] = React.useState<ReadonlySet<string>>(new Set());
  const [resumed, setResumed] = React.useState<string>();
  const next = DEMO_SECTIONS.find((section) => !done.has(section.id));
  return (
    <ContentIntro
      additionalContent={
        <p className="text-sm text-muted-foreground" role="status">
          {resumed ? `Resuming at: ${resumed}` : "Not started"}
        </p>
      }
      completedSections={new Set(done)}
      estimatedTime="12 min"
      onGoToSection={(index) => {
        const section = DEMO_SECTIONS[index];
        if (section) setDone((current) => new Set(current).add(section.id));
      }}
      onStart={() => {
        setResumed(next?.title ?? "the end");
      }}
      renderIntroContent={() =>
        "Build a small page with the library, one step at a time."
      }
      sections={DEMO_SECTIONS}
      title="Getting started"
    />
  );
}

/**
 * Two sections are opened and struck through, the bar's count follows
 * ("3 sections" becomes "2/3 completed") and its button turns from Start to
 * Continue, which resumes at the one section left.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const status = canvas.getByRole("status");
    await expect(canvas.getByText("3 sections · 12 min")).toBeInTheDocument();
    await expect(
      canvas.getByRole("button", { name: /^Start Tutorial/ }),
    ).toBeVisible();
    await demo.click(
      canvas.getByRole("button", { name: /Set up the project$/ }),
    );
    await expect(canvas.getByText("1/3 completed")).toBeInTheDocument();
    await demo.click(
      canvas.getByRole("button", { name: /Render a first component$/ }),
    );
    await expect(canvas.getByText("2/3 completed")).toBeInTheDocument();
    await expect(
      within(canvas.getByRole("list")).getByText("Render a first component"),
    ).toHaveClass("line-through");
    await expect(status).toHaveTextContent("Not started");
    await demo.click(
      canvas.getByRole("button", { name: /^Continue Tutorial/ }),
    );
    await expect(status).toHaveTextContent("Resuming at: Apply a theme");
  }),
  render: () => <TutorialIntro />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
