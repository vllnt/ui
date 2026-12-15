import type { Meta, StoryObj } from "@storybook/react-vite";

import { withWrapper } from "../../../../.storybook/decorators";

import { DataRing, DataRingSeries } from "./data-ring";

const meta = {
  args: {
    centerLabel: "62%",
    children: null,
    label: "Plan usage",
  },
  component: DataRing,
  decorators: [withWrapper("flex items-center justify-center bg-muted/30 p-8")],
  title: "Data/DataRing",
} satisfies Meta<typeof DataRing>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <DataRing {...args}>
      <DataRingSeries
        label="Credits"
        threshold={80}
        tone="warning"
        unit="%"
        value={62}
      />
      <DataRingSeries label="Storage" tone="success" unit="%" value={34} />
      <DataRingSeries label="Requests" tone="neutral" unit="%" value={48} />
    </DataRing>
  ),
};

export const FourSeries: Story = {
  args: { centerLabel: "4 limits", label: "Account limits" },
  render: (args) => (
    <DataRing {...args}>
      <DataRingSeries
        label="Credits"
        threshold={80}
        tone="danger"
        unit="%"
        value={92}
      />
      <DataRingSeries
        label="Storage"
        threshold={80}
        tone="warning"
        unit="%"
        value={71}
      />
      <DataRingSeries label="Seats" tone="success" unit="%" value={40} />
      <DataRingSeries label="Projects" unit="%" value={18} />
    </DataRing>
  ),
};

export const NoDataYet: Story = {
  args: { centerLabel: "–", label: "Plan usage" },
  render: (args) => (
    <DataRing {...args}>
      <DataRingSeries label="Credits" unit="%" value={62} />
      <DataRingSeries label="Storage" />
      <DataRingSeries label="Requests" />
    </DataRing>
  ),
};

export const HiddenLegend: Story = {
  args: { centerLabel: "62%", legend: "hidden" },
  render: (args) => (
    <DataRing {...args}>
      <DataRingSeries label="Credits" unit="%" value={62} />
      <DataRingSeries label="Storage" unit="%" value={34} />
    </DataRing>
  ),
};

export const Compact: Story = {
  args: { centerLabel: undefined, size: 96, stroke: 6 },
  render: (args) => (
    <DataRing {...args}>
      <DataRingSeries label="Credits" unit="%" value={62} />
      <DataRingSeries label="Storage" unit="%" value={34} />
    </DataRing>
  ),
};
