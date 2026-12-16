import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Archive,
  ClipboardPaste,
  Copy,
  Eraser,
  FolderInput,
  Hand,
  Link2,
  MousePointer2,
  Pencil,
  Pin,
  Scissors,
  Share2,
  Trash2,
} from "lucide-react";

import { withWrapper } from "../../../../.storybook/decorators";

import {
  OrbitalMenu,
  OrbitalMenuItem,
  type OrbitalMenuProps,
} from "./orbital-menu";

const meta = {
  args: {
    children: null,
    hubLabel: "Tools",
    label: "Canvas tools",
  },
  component: OrbitalMenu,
  decorators: [
    withWrapper("flex w-full items-center justify-center bg-muted/30 p-6"),
  ],
  title: "Overlay/OrbitalMenu",
} satisfies Meta<typeof OrbitalMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <OrbitalMenu {...args}>
      <OrbitalMenuItem icon={<Copy />} label="Copy" value="copy" />
      <OrbitalMenuItem icon={<ClipboardPaste />} label="Paste" value="paste" />
      <OrbitalMenuItem icon={<Scissors />} label="Cut" value="cut" />
      <OrbitalMenuItem icon={<Share2 />} label="Share" value="share" />
      <OrbitalMenuItem icon={<Link2 />} label="Link" value="link" />
      <OrbitalMenuItem icon={<Pencil />} label="Rename" value="rename" />
    </OrbitalMenu>
  ),
};

export const TwoRings: Story = {
  render: (args) => (
    <OrbitalMenu {...args}>
      <OrbitalMenuItem icon={<Copy />} label="Copy" value="copy" />
      <OrbitalMenuItem icon={<ClipboardPaste />} label="Paste" value="paste" />
      <OrbitalMenuItem icon={<Scissors />} label="Cut" value="cut" />
      <OrbitalMenuItem icon={<Share2 />} label="Share" value="share" />
      <OrbitalMenuItem icon={<Link2 />} label="Link" value="link" />
      <OrbitalMenuItem icon={<FolderInput />} label="Move" value="move" />
      <OrbitalMenuItem icon={<Pencil />} label="Rename" value="rename" />
      <OrbitalMenuItem icon={<Archive />} label="Archive" value="archive" />
      <OrbitalMenuItem icon={<Pin />} label="Pin" value="pin" />
      <OrbitalMenuItem
        icon={<Trash2 />}
        label="Delete"
        tone="danger"
        value="delete"
      />
    </OrbitalMenu>
  ),
};

const TOOLS = [
  { icon: <MousePointer2 />, label: "Select", value: "select" },
  { icon: <Pencil />, label: "Pen", value: "pen" },
  { icon: <Eraser />, label: "Eraser", value: "eraser" },
  { icon: <Hand />, label: "Hand", value: "hand" },
];

function ToolsDemo(args: OrbitalMenuProps) {
  const [tool, setTool] = useState("select");
  return (
    <div className="flex flex-col items-center gap-2">
      <OrbitalMenu {...args} hubLabel={tool}>
        {TOOLS.map(({ icon, label, value }) => (
          <OrbitalMenuItem
            icon={icon}
            key={value}
            label={label}
            onSelect={setTool}
            pressed={tool === value}
            value={value}
          />
        ))}
      </OrbitalMenu>
      <p aria-live="polite" className="text-sm text-muted-foreground">
        Tool: {tool}
      </p>
    </div>
  );
}

export const Toggles: Story = {
  render: (args) => <ToolsDemo {...args} />,
};

export const WithDisabledItem: Story = {
  render: (args) => (
    <OrbitalMenu {...args}>
      <OrbitalMenuItem icon={<Copy />} label="Copy" value="copy" />
      <OrbitalMenuItem
        disabled
        icon={<ClipboardPaste />}
        label="Paste"
        value="paste"
      />
      <OrbitalMenuItem icon={<Scissors />} label="Cut" value="cut" />
    </OrbitalMenu>
  ),
};

export const DangerItem: Story = {
  render: (args) => (
    <OrbitalMenu {...args}>
      <OrbitalMenuItem icon={<Copy />} label="Copy" value="copy" />
      <OrbitalMenuItem
        icon={<Trash2 />}
        label="Delete"
        tone="danger"
        value="delete"
      />
      <OrbitalMenuItem icon={<Share2 />} label="Share" value="share" />
    </OrbitalMenu>
  ),
};

function DismissDemo(args: OrbitalMenuProps) {
  const [dismissed, setDismissed] = useState(0);
  return (
    <div className="flex flex-col items-center gap-2">
      <OrbitalMenu
        {...args}
        onDismiss={() => {
          setDismissed((total) => total + 1);
        }}
      >
        <OrbitalMenuItem icon={<Copy />} label="Copy" value="copy" />
        <OrbitalMenuItem icon={<Scissors />} label="Cut" value="cut" />
        <OrbitalMenuItem icon={<Share2 />} label="Share" value="share" />
      </OrbitalMenu>
      <p aria-live="polite" className="text-sm text-muted-foreground">
        Dismiss asked {dismissed} times. The menu stays.
      </p>
    </div>
  );
}

export const Dismissible: Story = {
  render: (args) => <DismissDemo {...args} />,
};
