import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Slideshow } from "./slideshow";

const headingTagOptions = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const meta = {
  args: {
    completedSections: new Set<string>(),
    currentIndex: 0,
    onComplete: () => {},
    onExit: () => {},
    onNavigate: () => {},
    onToggleSection: () => {},
    renderContent: () => "Slide content here.",
    sections: [
      { id: "intro", title: "Introduction" },
      { id: "setup", title: "Setup" },
      { id: "advanced", title: "Advanced" },
    ],
    title: "Tutorial Slideshow",
  },
  argTypes: {
    as: {
      control: "select",
      description: "Override the rendered heading tag.",
      options: headingTagOptions,
    },
  },
  component: Slideshow,
  title: "Content/Slideshow",
} satisfies Meta<typeof Slideshow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HeadingOverride: Story = { args: { as: "h2" } };

const SETUP_BODY = "Install the package and add the theme stylesheet.";
const ADVANCED_BODY = "Compose primitives into your own patterns.";

const DEMO_SECTIONS = [
  {
    body: "What you will build, and what you need before you start.",
    id: "intro",
    title: "Introduction",
  },
  { body: SETUP_BODY, id: "setup", title: "Setup" },
  { body: ADVANCED_BODY, id: "advanced", title: "Advanced" },
];

function SlideshowDemo() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completed, setCompleted] = useState(() => new Set<string>(["intro", "setup", "advanced"]));
  return (
    <Slideshow
      completedSections={completed}
      currentIndex={currentIndex}
      onComplete={() => undefined}
      onExit={() => undefined}
      onNavigate={setCurrentIndex}
      onToggleSection={(id) => {
        setCompleted((current) => new Set(current).add(id));
      }}
      renderContent={(section) => (
        <p>{DEMO_SECTIONS.find((item) => item.id === section.id)?.body}</p>
      )}
      sections={DEMO_SECTIONS.map(({ id, title }) => ({ id, title }))}
      title="Getting started"
    />
  );
}

/**
 * Steps forward through the sections and back once. It ends on the last
 * section.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 8000 } },
  play: demoPlay(async (demo, { canvasElement }) => {
    // The slideshow covers the viewport from a portal on the body.
    const page = within(canvasElement.ownerDocument.body);
    // Each section fades in after a short slide.
    const shows = (text: string) => waitFor(() => expect(page.getByText(text)).toBeVisible());
    await demo.click(page.getByRole("button", { name: "Next" }));
    await shows(SETUP_BODY);
    await demo.click(page.getByRole("button", { name: "Next" }));
    await shows(ADVANCED_BODY);
    await demo.click(page.getByRole("button", { name: "Prev" }));
    await shows(SETUP_BODY);
    await demo.click(page.getByRole("button", { name: "Next" }));
    await shows(ADVANCED_BODY);
    await expect(page.getByRole("button", { name: "Finish" })).toBeVisible();
  }),
  render: () => <SlideshowDemo />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
