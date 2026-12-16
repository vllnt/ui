import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import * as React from "react";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import {
  type PolicyEntry,
  type PolicyStatus,
  PolicyDeliveryPanel,
} from "./policy-delivery-panel";

const noop = (): void => undefined;

const meta = {
  args: {
    policies: [
      {
        id: "pii",
        name: "PII redaction",
        onToggle: noop,
        status: "enforced",
      },
      {
        description: "60 / s soft cap",
        id: "rate",
        name: "Rate limiting",
        onToggle: noop,
        status: "advisory",
      },
      {
        description: "rolled out 12 % of traffic",
        id: "exp",
        name: "Experiment B",
        onToggle: noop,
        status: "disabled",
      },
    ],
  },
  component: PolicyDeliveryPanel,
  decorators: [withWrapper("w-72")],
  title: "Canvas/PolicyDeliveryPanel",
} satisfies Meta<typeof PolicyDeliveryPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = { args: { policies: [] } };

export const AllEnforced: Story = {
  args: {
    policies: [
      { id: "pii", name: "PII redaction", status: "enforced" },
      { id: "tox", name: "Toxicity filter", status: "enforced" },
      { id: "rate", name: "Rate limiting", status: "enforced" },
    ],
  },
};

export const NonInteractive: Story = {
  args: {
    policies: [
      { id: "pii", name: "PII redaction", status: "enforced" },
      { id: "rate", name: "Rate limiting", status: "advisory" },
    ],
  },
};

const NEXT_STATUS: Record<PolicyStatus, PolicyStatus> = {
  advisory: "enforced",
  disabled: "advisory",
  enforced: "disabled",
};

const DEMO_POLICIES: PolicyEntry[] = [
  { id: "pii", name: "PII redaction", status: "enforced" },
  { description: "60 / s soft cap", id: "rate", name: "Rate limiting", status: "advisory" },
  { description: "Rolled out to 12 % of traffic", id: "exp", name: "Experiment B", status: "disabled" },
];

function PolicyToggles() {
  const [policies, setPolicies] = React.useState(DEMO_POLICIES);
  return (
    <PolicyDeliveryPanel
      policies={policies.map((policy) => ({
        ...policy,
        onToggle: () => {
          setPolicies((previous) =>
            previous.map((entry) =>
              entry.id === policy.id ? { ...entry, status: NEXT_STATUS[entry.status] } : entry,
            ),
          );
        },
      }))}
    />
  );
}

/**
 * Steps Experiment B from disabled to advisory to enforced, then enforces
 * rate limiting. It ends with every policy enforced.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const experiment = canvas.getByRole("button", { name: /Experiment B/ });
    await demo.click(experiment);
    await expect(within(experiment).getByText("Advisory")).toBeVisible();
    await demo.click(experiment);
    await expect(within(experiment).getByText("Enforced")).toBeVisible();
    const rate = canvas.getByRole("button", { name: /Rate limiting/ });
    await demo.click(rate);
    await expect(within(rate).getByText("Enforced")).toBeVisible();
    await expect(canvas.getAllByText("Enforced")).toHaveLength(3);
  }),
  render: () => <PolicyToggles />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
