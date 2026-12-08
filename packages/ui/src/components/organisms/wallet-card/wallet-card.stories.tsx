import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { WalletCard } from "./wallet-card";

const meta = {
  args: {
    availableLabel: "96 credits",
    balanceLabel: "128 credits",
    note: "Set up auto-refill to keep automations running through the month.",
    onPrimaryAction: fn(),
    onSecondaryAction: fn(),
    pendingLabel: "32 credits",
    primaryActionLabel: "Buy credits",
    renewsLabel: "Refreshes on May 1, 2026",
    secondaryActionLabel: "Billing history",
    status: "healthy",
  },
  argTypes: {
    status: {
      control: "select",
      options: ["healthy", "low", "depleted", "overdue"],
    },
  },
  component: WalletCard,
  title: "Account & Billing/WalletCard",
} satisfies Meta<typeof WalletCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Depleted: Story = {
  args: {
    availableLabel: "0 credits",
    balanceLabel: "0 credits",
    note: "Credits are exhausted. Add funds to keep background runs moving.",
    pendingLabel: "0 credits",
    renewsLabel: "Manual top-up required",
    status: "depleted",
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
 * Tab reaches "Billing history" first, then "Buy credits". Enter and a click each call
 * that button's own handler.
 */
export const RunActions: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const secondary = canvas.getByRole("button", { name: "Billing history" });
    const primary = canvas.getByRole("button", { name: "Buy credits" });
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
