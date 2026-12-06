import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  AgentActivity,
  AgentStep,
  AgentStepDetail,
  AgentStepDuration,
  AgentStepProgress,
  AgentStepTitle,
} from "./agent-activity";

const meta = {
  args: {
    elapsed: "3.2s",
    status: "running",
  },
  argTypes: {
    status: {
      control: "select",
      options: ["idle", "running", "completed", "error"],
    },
  },
  component: AgentActivity,
  title: "AI/AgentActivity",
} satisfies Meta<typeof AgentActivity>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <AgentActivity {...args}>
      <AgentStep status="completed">
        <AgentStepTitle>Searching codebase</AgentStepTitle>
        <AgentStepDuration>1.2s</AgentStepDuration>
        <AgentStepDetail>Found 12 files matching "auth".</AgentStepDetail>
      </AgentStep>
      <AgentStep status="completed">
        <AgentStepTitle>Reading auth.ts</AgentStepTitle>
        <AgentStepDuration>0.4s</AgentStepDuration>
      </AgentStep>
      <AgentStep status="running">
        <AgentStepTitle>Writing fix</AgentStepTitle>
        <AgentStepProgress value={60} />
      </AgentStep>
      <AgentStep status="pending">
        <AgentStepTitle>Running tests</AgentStepTitle>
      </AgentStep>
    </AgentActivity>
  ),
};

export const Completed: Story = {
  args: {
    elapsed: "8.4s",
    status: "completed",
  },
  render: (args) => (
    <AgentActivity {...args}>
      <AgentStep status="completed">
        <AgentStepTitle>Searching codebase</AgentStepTitle>
        <AgentStepDuration>1.2s</AgentStepDuration>
      </AgentStep>
      <AgentStep status="completed">
        <AgentStepTitle>Writing fix</AgentStepTitle>
        <AgentStepDuration>4.7s</AgentStepDuration>
      </AgentStep>
      <AgentStep status="completed">
        <AgentStepTitle>Running tests</AgentStepTitle>
        <AgentStepDuration>2.5s</AgentStepDuration>
        <AgentStepDetail>14 / 14 passed.</AgentStepDetail>
      </AgentStep>
    </AgentActivity>
  ),
};

export const ErrorState: Story = {
  args: {
    elapsed: "1.6s",
    status: "error",
  },
  name: "Error state",
  render: (args) => (
    <AgentActivity {...args}>
      <AgentStep status="completed">
        <AgentStepTitle>Searching codebase</AgentStepTitle>
        <AgentStepDuration>1.2s</AgentStepDuration>
      </AgentStep>
      <AgentStep status="error">
        <AgentStepTitle>Reading auth.ts</AgentStepTitle>
        <AgentStepDetail>Permission denied.</AgentStepDetail>
      </AgentStep>
      <AgentStep status="skipped">
        <AgentStepTitle>Writing fix</AgentStepTitle>
      </AgentStep>
    </AgentActivity>
  ),
};

export const CollapsedDetails: Story = {
  args: {
    elapsed: "8.4s",
    status: "completed",
  },
  name: "Collapsed details",
  play: async ({ canvas }) => {
    for (const title of ["Searching codebase", "Writing fix"]) {
      await expect(
        canvas.getByRole("button", { name: `Show details ${title}` }),
      ).toHaveAttribute("aria-expanded", "false");
    }
  },
  render: (args) => (
    <AgentActivity {...args}>
      <AgentStep defaultOpen={false} status="completed">
        <AgentStepTitle>Searching codebase</AgentStepTitle>
        <AgentStepDuration>1.2s</AgentStepDuration>
        <AgentStepDetail>Found 12 files matching "auth".</AgentStepDetail>
      </AgentStep>
      <AgentStep defaultOpen={false} status="completed">
        <AgentStepTitle>Writing fix</AgentStepTitle>
        <AgentStepDuration>4.7s</AgentStepDuration>
        <AgentStepDetail>
          Edited 3 files (login.ts, session.ts, auth.test.ts).
        </AgentStepDetail>
      </AgentStep>
    </AgentActivity>
  ),
};

/**
 * Opens the details of the search step, then of the test step, and folds
 * the search step again. It ends with the test results shown.
 */
export const Demo: Story = {
  args: { elapsed: "8.4s", status: "completed" },
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const search = canvas.getByRole("button", {
      name: "Show details Searching codebase",
    });
    const tests = canvas.getByRole("button", {
      name: "Show details Running tests",
    });
    await demo.click(search);
    const found = canvas.getByText('Found 12 files matching "auth".');
    await waitFor(() => expect(found).toBeVisible());
    await demo.click(tests);
    await waitFor(() => expect(canvas.getByText("14 / 14 passed.")).toBeVisible());
    await demo.click(search);
    await waitFor(() => expect(found).not.toBeVisible());
    await expect(search).toHaveAccessibleName(
      "Show details Searching codebase",
    );
    await expect(search).toHaveAttribute("aria-expanded", "false");
    await expect(tests).toHaveAccessibleName("Show details Running tests");
    await expect(tests).toHaveAttribute("aria-expanded", "true");
  }),
  render: (args) => (
    <AgentActivity {...args}>
      <AgentStep defaultOpen={false} status="completed">
        <AgentStepTitle>Searching codebase</AgentStepTitle>
        <AgentStepDuration>1.2s</AgentStepDuration>
        <AgentStepDetail>Found 12 files matching "auth".</AgentStepDetail>
      </AgentStep>
      <AgentStep status="completed">
        <AgentStepTitle>Writing fix</AgentStepTitle>
        <AgentStepDuration>4.7s</AgentStepDuration>
      </AgentStep>
      <AgentStep defaultOpen={false} status="completed">
        <AgentStepTitle>Running tests</AgentStepTitle>
        <AgentStepDuration>2.5s</AgentStepDuration>
        <AgentStepDetail>14 / 14 passed.</AgentStepDetail>
      </AgentStep>
    </AgentActivity>
  ),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
