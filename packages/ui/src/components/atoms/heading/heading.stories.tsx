// Generated from heading.definition.ts by scripts/generate-definitions.ts. Do not edit: change the definition, then run `pnpm -F @vllnt/ui definitions:generate`.
import type { Meta, StoryObj } from "@storybook/react-vite";

import { Heading } from "./heading";

const meta = {
  args: {
    children: "The quick brown fox",
    level: 1,
  },
  argTypes: {
    level: {
      control: "select",
      options: [1, 2, 3, 4, 5, 6],
    },
    size: {
      control: "select",
      options: [1, 2, 3, 4, 5, 6],
    },
  },
  component: Heading,
  title: "Core/Heading",
} satisfies Meta<typeof Heading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Levels: Story = {
  render: (arguments_) => (
    <div className="space-y-2">
      <Heading {...arguments_} level={1}>
        Heading level 1
      </Heading>
      <Heading {...arguments_} level={2}>
        Heading level 2
      </Heading>
      <Heading {...arguments_} level={3}>
        Heading level 3
      </Heading>
      <Heading {...arguments_} level={4}>
        Heading level 4
      </Heading>
      <Heading {...arguments_} level={5}>
        Heading level 5
      </Heading>
      <Heading {...arguments_} level={6}>
        Heading level 6
      </Heading>
    </div>
  ),
};

export const DecoupledSize: Story = { args: { children: "An h2 rendered at h1 size", level: 2, size: 1 } };
