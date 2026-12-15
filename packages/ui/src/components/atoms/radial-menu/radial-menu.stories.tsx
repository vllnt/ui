import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { ClipboardPaste, Copy, Scissors, Share2, Trash2 } from "lucide-react";

import { withWrapper } from "../../../../.storybook/decorators";
import { Button } from "../button/button";

import { RadialMenu, RadialMenuItem, type RadialMenuProps } from "./radial-menu";

const meta = {
  args: {
    children: null,
    defaultOpen: true,
    label: "Quick actions",
  },
  component: RadialMenu,
  decorators: [withWrapper("relative h-80 w-full bg-muted/30")],
  title: "Overlay/RadialMenu",
} satisfies Meta<typeof RadialMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <RadialMenu {...args}>
      <RadialMenuItem icon={<Copy />} label="Copy" value="copy" />
      <RadialMenuItem icon={<ClipboardPaste />} label="Paste" value="paste" />
      <RadialMenuItem icon={<Scissors />} label="Cut" value="cut" />
      <RadialMenuItem icon={<Share2 />} label="Share" value="share" />
    </RadialMenu>
  ),
};

export const Arc: Story = {
  args: { startAngle: -60, sweep: 180 },
  render: (args) => (
    <RadialMenu {...args}>
      <RadialMenuItem icon={<Copy />} label="Copy" value="copy" />
      <RadialMenuItem icon={<ClipboardPaste />} label="Paste" value="paste" />
      <RadialMenuItem icon={<Scissors />} label="Cut" value="cut" />
    </RadialMenu>
  ),
};

export const WithDisabledItem: Story = {
  render: (args) => (
    <RadialMenu {...args}>
      <RadialMenuItem icon={<Copy />} label="Copy" value="copy" />
      <RadialMenuItem
        disabled
        icon={<ClipboardPaste />}
        label="Paste"
        value="paste"
      />
      <RadialMenuItem icon={<Scissors />} label="Cut" value="cut" />
    </RadialMenu>
  ),
};

export const DangerItem: Story = {
  render: (args) => (
    <RadialMenu {...args}>
      <RadialMenuItem icon={<Copy />} label="Copy" value="copy" />
      <RadialMenuItem
        icon={<Trash2 />}
        label="Delete"
        tone="danger"
        value="delete"
      />
      <RadialMenuItem icon={<Share2 />} label="Share" value="share" />
    </RadialMenu>
  ),
};

function ControlledDemo(args: RadialMenuProps) {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState("none");
  return (
    <div className="flex h-full flex-col items-center justify-end gap-2 pb-4">
      <Button
        onClick={() => {
          setOpen(true);
        }}
        size="sm"
      >
        Open menu
      </Button>
      <p aria-live="polite" className="text-sm text-muted-foreground">
        Last action: {last}
      </p>
      <RadialMenu {...args} onOpenChange={setOpen} open={open}>
        <RadialMenuItem
          icon={<Copy />}
          label="Copy"
          onSelect={setLast}
          value="copy"
        />
        <RadialMenuItem
          icon={<Scissors />}
          label="Cut"
          onSelect={setLast}
          value="cut"
        />
        <RadialMenuItem
          icon={<Share2 />}
          label="Share"
          onSelect={setLast}
          value="share"
        />
      </RadialMenu>
    </div>
  );
}

export const Controlled: Story = {
  render: (args) => <ControlledDemo {...args} />,
};
