import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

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

export const Demo: Story = {
  parameters: { demo: { durationMs: 5300 } },
  play: demoPlay(async (demo, { canvas }) => {
    await expect(canvas.getByText("8 credits", { exact: true })).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Buy 24 credits" }));
    await expect(canvas.getByText("32 credits", { exact: true })).toBeVisible();
    await expect(
      canvas.getByText("32 credits • Credits available"),
    ).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Billing history" }));
    await expect(canvas.getByText("Total credits purchased: 24")).toBeVisible();
  }),
  render: (args) => {
    const [credits, setCredits] = useState(8);
    const [showHistory, setShowHistory] = useState(false);
    return (
      <WalletCard
        {...args}
        availableLabel={undefined}
        balanceLabel={`${credits} credits`}
        className="[&>[data-slot]]:px-4 [&>[data-slot=card-header]]:py-3 [&>[data-slot=card-content]]:pb-3 [&>[data-slot=card-content]>div:empty]:hidden [&>[data-slot=card-content]>p]:py-1 [&>[data-slot=card-footer]]:flex-row [&>[data-slot=card-footer]]:pb-3"
        note={showHistory ? `Total credits purchased: ${credits - 8}` : undefined}
        onPrimaryAction={() => setCredits((current) => current + 24)}
        onSecondaryAction={() => setShowHistory(true)}
        pendingLabel={undefined}
        primaryActionLabel="Buy 24 credits"
        renewsLabel={undefined}
        status={credits < 24 ? "low" : "healthy"}
      />
    );
  },
  // The runner changes the balance automatically during a capture.
  tags: ["demo", "visual-skip"],
};
