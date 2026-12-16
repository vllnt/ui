import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import * as React from "react";

import { demoPlay } from "../../../../.storybook/demo";

import { StepNavigation } from "./step-navigation";

const meta = {
  args: {
    canNext: true,
    canPrev: true,
    currentStep: 2,
    onNext: () => {},
    onPrev: () => {},
    totalSteps: 5,
  },
  component: StepNavigation,
  title: "Navigation/StepNavigation",
} satisfies Meta<typeof StepNavigation>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const TOTAL_STEPS = 5;

function SteppedLesson() {
  const [step, setStep] = React.useState(1);
  return (
    <StepNavigation
      canNext={step < TOTAL_STEPS}
      canPrev={step > 1}
      currentStep={step}
      onNext={() => {
        setStep((value) => Math.min(TOTAL_STEPS, value + 1));
      }}
      onPrev={() => {
        setStep((value) => Math.max(1, value - 1));
      }}
      totalSteps={TOTAL_STEPS}
    />
  );
}

/**
 * Goes forward two sections, back one and forward again; Prev turns on
 * after the first section. It ends on "Section 3 / 5".
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const nav = canvas.getByRole("navigation", { name: "Step navigation" });
    const next = canvas.getByRole("button", { name: "Next" });
    const previous = canvas.getByRole("button", { name: "Prev" });
    await expect(previous).toBeDisabled();
    await demo.click(next);
    await demo.click(next);
    await expect(nav).toHaveTextContent("Section 3 / 5");
    await demo.click(previous);
    await expect(nav).toHaveTextContent("Section 2 / 5");
    await demo.click(next);
    await expect(nav).toHaveTextContent("Section 3 / 5");
  }),
  render: () => <SteppedLesson />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
