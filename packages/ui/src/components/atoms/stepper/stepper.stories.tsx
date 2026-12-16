import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import * as React from "react";

import { demoPlay } from "../../../../.storybook/demo";

import { Stepper } from "./stepper";

const meta = {
  args: {
    currentStep: 2,
    steps: [
      { id: "intro", title: "Introduction", description: "Set context and vocabulary." },
      { id: "practice", title: "Guided practice", description: "Work through a solved example.", meta: "8 min" },
      { id: "check", title: "Knowledge check", description: "Answer a quick prompt to confirm understanding." },
      { id: "reflect", title: "Reflection", description: "Capture the main takeaway." },
    ],
  },
  component: Stepper,
  title: "Learning/Stepper",
} satisfies Meta<typeof Stepper>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Vertical: Story = { args: { orientation: "vertical" } };

const lessonSteps = [
  { description: "Set context and vocabulary.", id: "intro", title: "Introduction" },
  { description: "Work through a solved example.", id: "practice", meta: "8 min", title: "Guided practice" },
  { description: "Answer a quick prompt.", id: "check", title: "Knowledge check" },
  { description: "Capture the main takeaway.", id: "reflect", title: "Reflection" },
];

function ClickableStepper() {
  const [current, setCurrent] = React.useState(1);
  return (
    <Stepper
      currentStep={current}
      onStepClick={(_step, index) => {
        setCurrent(index + 1);
      }}
      steps={lessonSteps}
    />
  );
}

/**
 * Moves to Guided practice, on to Knowledge check, and back to Guided
 * practice; the finished steps fill in. It ends on Guided practice.
 */
export const Demo: Story = {
  args: { steps: [] },
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const step = (title: string) => canvas.getByRole("button", { name: new RegExp(title) });
    const isCurrent = (title: string) =>
      expect(step(title).querySelector('[aria-current="step"]')).not.toBeNull();
    await isCurrent("Introduction");
    await demo.click(step("Guided practice"));
    await isCurrent("Guided practice");
    await demo.click(step("Knowledge check"));
    await isCurrent("Knowledge check");
    await demo.click(step("Guided practice"));
    await isCurrent("Guided practice");
  }),
  render: () => <ClickableStepper />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
