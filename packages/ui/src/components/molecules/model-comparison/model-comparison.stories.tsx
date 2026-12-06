import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import * as React from "react";

import { demoPlay } from "../../../../.storybook/demo";

import {
  ModelComparison,
  ModelComparisonColumn,
  ModelComparisonMeta,
  ModelComparisonVote,
} from "./model-comparison";

const meta = {
  args: {
    prompt: "Explain closures in JavaScript",
  },
  component: ModelComparison,
  title: "AI/ModelComparison",
} satisfies Meta<typeof ModelComparison>;

export default meta;
type Story = StoryObj<typeof meta>;

const SONNET = `A closure is a function bundled together with references to its surrounding state. Whenever the inner function is called, it can read and modify those variables, even after the outer function has returned.`;

const GPT = `Closures let an inner function remember the variables of the outer function it was created in. They are common when returning a function from a factory, or when using callbacks that need access to data from a parent scope.`;

export const Default: Story = {
  render: (args) => (
    <ModelComparison {...args}>
      <ModelComparisonColumn label="Sonnet" model="claude-sonnet-4-6">
        <p>{SONNET}</p>
        <ModelComparisonMeta cost="$0.003" latency="0.8s" tokens={320} />
      </ModelComparisonColumn>
      <ModelComparisonColumn label="GPT-4o" model="gpt-4o">
        <p>{GPT}</p>
        <ModelComparisonMeta cost="$0.005" latency="1.1s" tokens={410} />
      </ModelComparisonColumn>
    </ModelComparison>
  ),
};

export const Blind: Story = {
  args: {
    blindDefault: true,
  },
  render: (args) => (
    <ModelComparison {...args}>
      <ModelComparisonColumn label="Sonnet" model="claude-sonnet-4-6">
        <p>{SONNET}</p>
      </ModelComparisonColumn>
      <ModelComparisonColumn label="GPT-4o" model="gpt-4o">
        <p>{GPT}</p>
      </ModelComparisonColumn>
    </ModelComparison>
  ),
};

export const WithVote: Story = {
  render: (args) => (
    <ModelComparison {...args}>
      <ModelComparisonColumn label="Sonnet" model="claude-sonnet-4-6">
        <p>{SONNET}</p>
        <ModelComparisonMeta latency="0.8s" tokens={320} />
      </ModelComparisonColumn>
      <ModelComparisonColumn label="GPT-4o" model="gpt-4o">
        <p>{GPT}</p>
        <ModelComparisonMeta latency="1.1s" tokens={410} />
      </ModelComparisonColumn>
      <ModelComparisonVote
        onVote={(vote) => {
          console.log("vote", vote);
        }}
      />
    </ModelComparison>
  ),
};

export const ThreeColumns: Story = {
  render: (args) => (
    <ModelComparison {...args}>
      <ModelComparisonColumn label="Sonnet" model="claude-sonnet-4-6">
        <p>{SONNET}</p>
        <ModelComparisonMeta latency="0.8s" tokens={320} />
      </ModelComparisonColumn>
      <ModelComparisonColumn label="GPT-4o" model="gpt-4o">
        <p>{GPT}</p>
        <ModelComparisonMeta latency="1.1s" tokens={410} />
      </ModelComparisonColumn>
      <ModelComparisonColumn label="Haiku" model="claude-haiku-4-5">
        <p>
          A closure remembers the variables of the function it was defined
          inside, even after that function has returned.
        </p>
        <ModelComparisonMeta latency="0.4s" tokens={210} />
      </ModelComparisonColumn>
    </ModelComparison>
  ),
};

function BlindVote(args: React.ComponentProps<typeof ModelComparison>) {
  const [vote, setVote] = React.useState("No vote yet");
  return (
    <div className="flex flex-col gap-3">
      <ModelComparison {...args} blindDefault>
        <ModelComparisonColumn label="Fast" model="fast-model">
          <p>Closures let an inner function keep the variables of the function it was created in.</p>
        </ModelComparisonColumn>
        <ModelComparisonColumn label="Thorough" model="thorough-model">
          <p>
            A closure is a function bundled with references to its surrounding scope, so it can
            read and update those variables after the outer function has returned.
          </p>
        </ModelComparisonColumn>
        <ModelComparisonVote
          onVote={(side) => {
            setVote(`Voted ${side}`);
          }}
        />
      </ModelComparison>
      <p className="text-sm" role="status">
        {vote}
      </p>
    </div>
  );
}

/**
 * Votes for the right answer without knowing the models, then reveals
 * them. It ends with the models revealed.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    await expect(canvas.getByRole("article", { name: "Model A" })).toBeVisible();
    await demo.hover(canvas.getByRole("button", { name: "← Left" }));
    await demo.click(canvas.getByRole("button", { name: "Right →" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("Voted right");
    await demo.click(canvas.getByRole("button", { name: "Reveal models" }));
    await expect(canvas.getByRole("article", { name: "Thorough" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Hide models" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  }),
  render: (args) => <BlindVote {...args} />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
