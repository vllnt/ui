import type { Meta, StoryObj } from "@storybook/react-vite";

import { Heading } from "../heading/heading";
import { Text } from "../text/text";

import { Display } from "./display";

const meta = {
  args: {
    children: "Ship faster",
  },
  component: Display,
  title: "Core/Display",
} satisfies Meta<typeof Display>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AsHeroHeading: Story = {
  args: { as: "h1", children: "Build the web, faster" },
};
export const Animated: Story = {
  args: { animated: true, children: "Reveal on mount" },
};

export const MarketingScale: Story = {
  render: () => (
    <div data-type-scale="marketing">
      <Display as="h1">Build the web, faster</Display>
      <Heading level={2} size={1}>
        Heading step 1
      </Heading>
      <Heading level={2}>Heading step 2</Heading>
      <Heading level={3}>Heading step 3</Heading>
      <Heading level={4}>Heading step 4</Heading>
      <Text>Body text keeps the app scale.</Text>
    </div>
  ),
};
