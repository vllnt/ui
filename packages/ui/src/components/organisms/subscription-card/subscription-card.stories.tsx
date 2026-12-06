import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { SubscriptionCard } from "./subscription-card";

const meta = {
  args: {
    note: "Your annual discount is locked in until the next renewal date.",
    onPrimaryAction: fn(),
    onSecondaryAction: fn(),
    plan: "growth",
    priceLabel: "$49/mo",
    primaryActionLabel: "Manage plan",
    renewalLabel: "Renews on May 1, 2026",
    secondaryActionLabel: "View invoices",
    seatsLabel: "12 seats",
    status: "active",
    usageLabel: "4.2M tokens used",
  },
  argTypes: {
    plan: {
      control: "select",
      options: ["free", "starter", "growth", "enterprise"],
    },
    status: {
      control: "select",
      options: ["active", "trialing", "past-due", "canceled"],
    },
  },
  component: SubscriptionCard,
  title: "Account & Billing/SubscriptionCard",
} satisfies Meta<typeof SubscriptionCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Trialing: Story = {
  args: {
    note: "Upgrade before the trial ends to avoid losing unlimited history.",
    plan: "starter",
    priceLabel: "$19/mo",
    renewalLabel: "Trial ends on Apr 30, 2026",
    seatsLabel: "3 seats",
    status: "trialing",
    usageLabel: "820k tokens used",
  },
};

/** Without `onPrimaryAction` and `onSecondaryAction`, no action button renders. */
export const WithoutActions: Story = {
  args: { onPrimaryAction: undefined, onSecondaryAction: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button")).not.toBeInTheDocument();
  },
};

/**
 * Tab reaches "View invoices" first, then "Manage plan". Enter and a click each call
 * that button's own handler.
 */
export const RunActions: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const secondary = canvas.getByRole("button", { name: "View invoices" });
    const primary = canvas.getByRole("button", { name: "Manage plan" });
    await userEvent.tab();
    await expect(secondary).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onSecondaryAction).toHaveBeenCalledTimes(1);
    await userEvent.tab();
    await expect(primary).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(primary);
    await expect(args.onPrimaryAction).toHaveBeenCalledTimes(2);
    await expect(args.onSecondaryAction).toHaveBeenCalledTimes(1);
  },
  // Its play function moves focus on load: the visual diff would capture it
  // mid-play.
  tags: ["visual-skip"],
};
