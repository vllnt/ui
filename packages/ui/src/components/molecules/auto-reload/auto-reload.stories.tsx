import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import * as React from "react";

import { demoPlay } from "../../../../.storybook/demo";

import { AutoReload } from "./auto-reload";

const meta = {
  args: {
    currency: "USD",
    defaultEnabled: false,
    defaultReloadAmountCents: 2000,
    defaultThresholdCents: 1000,
    locale: "en-US",
  },
  component: AutoReload,
  title: "Billing/AutoReload",
} satisfies Meta<typeof AutoReload>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Enabled: Story = { args: { defaultEnabled: true } };
export const Euro: Story = { args: { currency: "EUR", defaultEnabled: true, locale: "en-IE" } };
export const Saving: Story = { args: { defaultEnabled: true, isSaving: true } };

export const DisabledForUnsubscribed: Story = {
  args: {
    disabled: true,
    disabledMessage: "Subscribe to enable auto-reload settings.",
  },
  name: "Disabled (no subscription)",
};

function SaveFeedback() {
  const [saved, setSaved] = React.useState(false);
  return (
    <div className="flex w-96 flex-col gap-3">
      <AutoReload
        currency="USD"
        defaultReloadAmountCents={2000}
        defaultThresholdCents={1000}
        locale="en-US"
        onSave={() => {
          setSaved(true);
        }}
        onToggle={() => {
          setSaved(false);
        }}
      />
      <p className="text-sm text-muted-foreground" role="status">
        {saved ? "Settings saved" : ""}
      </p>
    </div>
  );
}

/**
 * Turns auto-reload on, which shows the threshold and reload amount, and
 * saves. It ends on "Settings saved".
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const toggle = canvas.getByRole("switch", { name: "Auto-reload" });
    await demo.click(toggle);
    await expect(toggle).toBeChecked();
    await expect(canvas.getByLabelText("Threshold ($)")).toHaveValue(10);
    await demo.click(canvas.getByRole("button", { name: "Save settings" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("Settings saved");
  }),
  render: () => <SaveFeedback />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
