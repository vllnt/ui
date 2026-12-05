// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "./input-otp";

const meta = {
  args: {
    "aria-label": "One-time code",
    children: (
      <>
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
        </InputOTPGroup>
        <InputOTPSeparator />
        <InputOTPGroup>
          <InputOTPSlot index={3} />
          <InputOTPSlot index={4} />
          <InputOTPSlot index={5} />
        </InputOTPGroup>
      </>
    ),
    maxLength: 6,
  },
  component: InputOTP,
  parameters: {
    a11y: {
      focus: {
        reason:
          "The native input is transparent; the active slot draws the focus ring (ring-2 ring-ring), which the runner's element/parent check cannot see.",
      },
    },
  },
  title: "Form/InputOtp",
} satisfies Meta<typeof InputOTP>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Types a six-digit code into the slots.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 4500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const code = canvas.getByRole("textbox", { name: "One-time code" });
    await demo.type(code, "381604");
    await expect(code).toHaveValue("381604");
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
