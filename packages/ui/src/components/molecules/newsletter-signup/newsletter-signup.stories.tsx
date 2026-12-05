import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { NewsletterSignup } from "./newsletter-signup";

const SIMULATED_DELAY_MS = 800;

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const meta = {
  args: {
    onSubmit: async () => sleep(SIMULATED_DELAY_MS),
    variant: "inline",
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["inline", "stacked"],
    },
  },
  component: NewsletterSignup,
  title: "Forms/NewsletterSignup",
} satisfies Meta<typeof NewsletterSignup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Stacked: Story = { args: { variant: "stacked" } };

export const ErrorState: Story = {
  args: {
    onSubmit: async () => {
      await sleep(SIMULATED_DELAY_MS);
      throw new Error("This email is already subscribed.");
    },
  },
  name: "Error state",
};

export const CustomLabels: Story = {
  args: {
    labels: {
      placeholder: "you@company.com",
      sending: "Joining…",
      submit: "Join the waitlist",
      success: "Welcome aboard. You'll hear from us soon.",
      tryAgain: "Retry",
    },
  },
  name: "Custom labels",
};

export const CorporateOnly: Story = {
  args: {
    validate: (email) =>
      email.endsWith("@example.com") ? true : "Corporate emails only.",
  },
  name: "Custom validator",
};

/**
 * Types an address and subscribes. It ends on the confirmation message.
 */
export const Demo: Story = {
  args: { onSubmit: () => Promise.resolve() },
  parameters: { demo: { durationMs: 7000 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.type(canvas.getByRole("textbox"), "reader@example.com");
    await demo.click(canvas.getByRole("button", { name: "Subscribe" }));
    await expect(await canvas.findByRole("status")).toHaveTextContent("You're on the list.");
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
