import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";

import { demoPlay, stayOnPage } from "../../../../.storybook/demo";

import { TutorialCard, type TutorialCardMeta } from "./tutorial-card";

const meta = {
  args: {
    href: "#",
    labels: {
      completed: "completed",
      difficulty: {},
      sectionsCount: "sectionsCount",
    },
    tutorial: {
      description: "A description",
      difficulty: "advanced",
      estimatedTime: "estimatedTime",
      id: "1",
      sectionCount: 0,
      tags: ["example"],
      title: "Example Title",
    },
  },
  component: TutorialCard,
  title: "Learning/TutorialCard",
} satisfies Meta<typeof TutorialCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Linked: Story = { args: { href: "#tutorial" } };

const lessons = [
  {
    description: "Guide the eye with balance and leading lines.",
    difficulty: "beginner",
    estimatedTime: "8 min",
    id: "composition",
    sectionCount: 3,
    tags: [],
    title: "Photo composition",
  },
  {
    description: "Shape a subject with natural light and shadow.",
    difficulty: "intermediate",
    estimatedTime: "12 min",
    id: "lighting",
    sectionCount: 4,
    tags: [],
    title: "Natural lighting",
  },
] satisfies TutorialCardMeta[];

export const Demo: Story = {
  args: {
    labels: {
      completed: "completed",
      difficulty: {},
      sectionsCount: "sections",
    },
  },
  parameters: { demo: { durationMs: 5300 } },
  play: demoPlay(async (demo, { canvas }) => {
    const status = canvas.getByRole("status");
    await expect(await canvas.findByText("1/3 completed")).toBeVisible();
    await demo.click(canvas.getByRole("link", { name: /Photo composition/ }));
    await expect(status).toHaveTextContent("Opened Photo composition");
    await demo.click(canvas.getByRole("link", { name: /Natural lighting/ }));
    await expect(status).toHaveTextContent("Opened Natural lighting");
  }),
  render: (args) => {
    const [selected, setSelected] = useState<string>();
    return (
      <div
        className="grid gap-3"
        onClickCapture={stayOnPage((url) =>
          setSelected(
            lessons.find((lesson) => url.pathname === `/${lesson.id}`)?.title,
          ),
        )}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {lessons.map((lesson) => (
            <TutorialCard
              {...args}
              getProgress={() =>
                lesson.id === "composition"
                  ? { completedCount: 1, totalSections: lesson.sectionCount }
                  : null
              }
              href={`/${lesson.id}`}
              key={lesson.id}
              tutorial={lesson}
            />
          ))}
        </div>
        <p className="min-h-6 text-sm" role="status">
          {selected && `Opened ${selected}`}
        </p>
      </div>
    );
  },
  // The runner opens each card automatically during a capture.
  tags: ["demo", "visual-skip"],
};
