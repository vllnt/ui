import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  CircleAlert,
  CircleCheck,
  CircleHelp,
  CircleX,
  Info,
} from "lucide-react";

import { StatusIndicator } from "./status-indicator";

const meta = {
  args: {
    children: "Operational",
    tone: "success",
  },
  component: StatusIndicator,
  title: "Data/StatusIndicator",
} satisfies Meta<typeof StatusIndicator>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Variants: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <StatusIndicator tone="success">Operational</StatusIndicator>
      <StatusIndicator tone="warning">Needs review</StatusIndicator>
      <StatusIndicator tone="danger">Degraded</StatusIndicator>
      <StatusIndicator tone="info">Queued</StatusIndicator>
      <StatusIndicator tone="neutral" variant="outline">
        Draft
      </StatusIndicator>
    </div>
  ),
};

export const WithIcon: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <StatusIndicator icon={<CircleCheck />} tone="success">
        Operational
      </StatusIndicator>
      <StatusIndicator icon={<CircleAlert />} tone="warning">
        Degraded
      </StatusIndicator>
      <StatusIndicator icon={<CircleX />} tone="danger">
        Outage
      </StatusIndicator>
      <StatusIndicator icon={<Info />} tone="info">
        Maintenance
      </StatusIndicator>
    </div>
  ),
};

export const IconOnGlass: Story = {
  render: () => (
    <div className="vllnt-glass vllnt-glass-dense inline-flex gap-3 rounded-xl border p-3">
      <StatusIndicator icon={<CircleCheck />} tone="success" variant="outline">
        Operational
      </StatusIndicator>
      <StatusIndicator icon={<CircleX />} tone="danger" variant="outline">
        Outage
      </StatusIndicator>
    </div>
  ),
};

const MATRIX_TONES = [
  ["success", "Operational"],
  ["warning", "Degraded"],
  ["danger", "Outage"],
  ["info", "Maintenance"],
  ["neutral", "Unknown"],
] as const;

/** Every tone in every variant. The colours come from the theme tokens, so they switch with light and dark. */
export const ToneMatrix: Story = {
  render: () => (
    <div className="grid gap-3">
      {(["outline", "soft", "solid"] as const).map((variant) => (
        <div className="flex flex-wrap gap-3" key={variant}>
          {MATRIX_TONES.map(([tone, text]) => (
            <StatusIndicator key={tone} tone={tone} variant={variant}>
              {text}
            </StatusIndicator>
          ))}
        </div>
      ))}
    </div>
  ),
};

const ICON_TONES = [
  ["success", "Operational", CircleCheck],
  ["warning", "Degraded", CircleAlert],
  ["danger", "Outage", CircleX],
  ["info", "Maintenance", Info],
  ["neutral", "Unknown", CircleHelp],
] as const;

/** Every tone in every variant, each with an icon. The pill keeps its tint and the icon reads at 3:1 or more in light and dark. */
export const IconMatrix: Story = {
  render: () => (
    <div className="grid gap-3">
      {(["outline", "soft", "solid"] as const).map((variant) => (
        <div className="flex flex-wrap gap-3" key={variant}>
          {ICON_TONES.map(([tone, text, Icon]) => (
            <StatusIndicator
              icon={<Icon />}
              key={tone}
              tone={tone}
              variant={variant}
            >
              {text}
            </StatusIndicator>
          ))}
        </div>
      ))}
    </div>
  ),
};

/**
 * `showIcon` draws the glyph of each tone from `statusIcons`, so a state does
 * not rest on colour alone. The glyph reads at 3:1 or more in light and dark.
 */
export const StatusGlyphs: Story = {
  render: () => (
    <div className="grid gap-3">
      {(["outline", "soft", "solid"] as const).map((variant) => (
        <div className="flex flex-wrap gap-3" key={variant}>
          {MATRIX_TONES.map(([tone, text]) => (
            <StatusIndicator key={tone} showIcon tone={tone} variant={variant}>
              {text}
            </StatusIndicator>
          ))}
        </div>
      ))}
    </div>
  ),
};
