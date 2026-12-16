import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { ApprovalRequestHost } from "./__tests__/approval-request-host";
import {
  ApprovalRequest,
  type ApprovalRequestProps,
  type ApprovalRequestStatus,
} from "./approval-request";

const meta = {
  args: {
    action: "pnpm db:migrate --env production",
    detail: "The agent wants to apply 3 pending migrations to the database.",
    onApprove: () => {},
    onDeny: () => {},
    placement: "inline",
    remember: { label: "Always allow this command in this workspace" },
    risk: "medium",
    status: "pending",
    title: "Run database migration",
  },
  argTypes: {
    placement: {
      control: "select",
      options: ["inline", "hud", "dialog"],
    },
    risk: {
      control: "select",
      options: ["low", "medium", "high"],
    },
    status: {
      control: "select",
      options: ["pending", "approved", "denied", "expired"],
    },
  },
  component: ApprovalRequest,
  title: "AI/ApprovalRequest",
} satisfies Meta<typeof ApprovalRequest>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LowRisk: Story = {
  args: {
    action: "git status --short",
    detail: "Reads the working tree. Nothing is changed.",
    risk: "low",
    title: "Read repository status",
  },
};

export const HighRisk: Story = {
  args: {
    action: "rm -rf ./dist ./node_modules/.cache",
    detail: "Deletes build output and caches. This cannot be undone.",
    risk: "high",
    title: "Delete build output",
  },
};

export const Approved: Story = {
  args: {
    status: "approved",
  },
};

export const Denied: Story = {
  args: {
    risk: "high",
    status: "denied",
  },
};

export const Expired: Story = {
  args: {
    status: "expired",
  },
};

export const WithoutRemember: Story = {
  args: {
    remember: undefined,
  },
};

export const Hud: Story = {
  args: {
    placement: "hud",
  },
};

export const Dialog: Story = {
  args: {
    placement: "dialog",
  },
};

export const CustomLabels: Story = {
  args: {
    labels: {
      approve: "Autoriser",
      deny: "Refuser",
      risk: { medium: "Risque moyen" },
      status: { pending: "En attente" },
    },
    remember: { label: "Toujours autoriser cette commande" },
  },
};

export const HostApprove: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Autoriser" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("Autorisee");
  },
  render: () => <ApprovalRequestHost />,
};

export const HostDeny: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Refuser" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("Refusee");
  },
  render: () => <ApprovalRequestHost />,
};

export const Edit: Story = {
  render: () => <ApprovalRequestHost editable />,
};

export const Retry: Story = {
  render: () => <ApprovalRequestHost initialError="host" />,
};

export const InFlight: Story = {
  render: () => <ApprovalRequestHost editable initialDisabled />,
};

export const HostRejection: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Autoriser" }));
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "Le service a refuse la demande.",
    );
  },
  render: () => (
    <ApprovalRequestHost editable onDecision={() => Promise.resolve(null)} />
  ),
};

export const Settled: Story = {
  render: () => (
    <ApprovalRequestHost
      initialAcknowledgement={{
        action: "edit",
        input: { filename: "rapport-valide.csv" },
      }}
    />
  ),
};

function ApprovalRequestDemo(args: ApprovalRequestProps) {
  const [status, setStatus] = useState<ApprovalRequestStatus>("pending");
  const [remember, setRemember] = useState(false);
  return (
    <ApprovalRequest
      {...args}
      onApprove={() => {
        setStatus("approved");
      }}
      onDeny={() => {
        setStatus("denied");
      }}
      remember={{
        checked: remember,
        label: "Always allow this command in this workspace",
        onCheckedChange: setRemember,
      }}
      status={status}
    />
  );
}

/**
 * Ticks "always allow", considers Deny and approves the command. It ends
 * approved.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6500 } },
  play: demoPlay(async (demo, { canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Pending");
    const always = canvas.getByRole("checkbox", { name: /Always allow/ });
    await demo.click(always);
    await expect(always).toBeChecked();
    await demo.hover(canvas.getByRole("button", { name: "Deny" }));
    await demo.click(canvas.getByRole("button", { name: "Approve" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("Approved");
    await expect(canvas.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
  }),
  render: (args) => <ApprovalRequestDemo {...args} />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
