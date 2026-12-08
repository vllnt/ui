import { expect, waitFor } from "storybook/test";
import * as React from "react";

import { demoPlay } from "../../../../.storybook/demo";

import type { Meta, StoryObj } from "@storybook/react-vite";

import {
  type PromptTemplate,
  PromptTemplates,
} from "./prompt-templates";

const TEMPLATES: PromptTemplate[] = [
  {
    category: "Code",
    description: "Review code for bugs, performance issues, and improvements",
    id: "code-review",
    template:
      "Review this {{language}} code for bugs, performance issues, and improvements:\n\n{{code}}",
    title: "Code Review",
  },
  {
    category: "Code",
    description: "Generate unit tests for a function",
    id: "code-tests",
    template: "Write unit tests for this {{language}} function:\n\n{{code}}",
    title: "Generate tests",
  },
  {
    category: "Writing",
    description: "Polish a draft for clarity and concision",
    id: "writing-polish",
    template:
      "Polish the following text for clarity and concision while keeping the original tone:\n\n{{text}}",
    title: "Polish writing",
  },
  {
    category: "Analysis",
    description: "Summarize a document into bullet points",
    id: "summary",
    template: "Summarize the following document in {{count}} bullet points:\n\n{{document}}",
    title: "Summarize",
  },
  {
    category: "Analysis",
    description: "Explain code line by line",
    id: "code-explain",
    template: "Explain what this code does line by line.",
    title: "Explain code",
  },
];

const meta = {
  args: {
    categories: [
      { name: "Code" },
      { name: "Writing" },
      { name: "Analysis" },
    ],
    onSelect: (resolved) => {
      console.log("selected", resolved);
    },
    templates: TEMPLATES,
  },
  component: PromptTemplates,
  title: "AI/PromptTemplates",
} satisfies Meta<typeof PromptTemplates>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const NoCategories: Story = { args: { categories: undefined } };

export const Empty: Story = {
  args: {
    categories: undefined,
    templates: [],
  },
};

export const CustomLabels: Story = {
  args: {
    labels: {
      empty: "No prompts saved yet.",
      insert: "Apply",
      searchPlaceholder: "Find a prompt…",
      use: "Apply prompt",
      variablesHeading: "Plug in your values",
    },
  },
};

/**
 * A 280 px column, as in a sidebar. Cards stack in one column and the action
 * drops below the variable count, inside its card.
 */
export const Narrow: Story = {
  args: { style: { width: 280 } },
  play: ({ canvasElement }) => {
    for (const card of canvasElement.querySelectorAll("article")) {
      const action = card.querySelector("button");
      expect(action?.getBoundingClientRect().right).toBeLessThanOrEqual(
        card.getBoundingClientRect().right,
      );
    }
  },
};

function TemplatePicker(props: React.ComponentProps<typeof PromptTemplates>) {
  const [inserted, setInserted] = React.useState("");
  return (
    <div className="flex w-full max-w-2xl flex-col gap-4">
      <PromptTemplates
        {...props}
        onSelect={(resolved) => {
          setInserted(resolved);
        }}
      />
      <p className="whitespace-pre-wrap rounded-md border p-3 text-sm">
        {inserted ? `Inserted: ${inserted}` : "No prompt inserted yet."}
      </p>
    </div>
  );
}

/**
 * Filters to Writing, opens the polish template, fills its placeholder and
 * inserts the prompt. It ends with the filled prompt shown below.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 8500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const writing = canvas.getByRole("button", { name: "Writing" });
    await demo.click(writing);
    await expect(writing).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(canvas.queryByText("Code Review")).toBeNull());
    await demo.click(canvas.getByRole("button", { name: "Use template" }));
    await demo.type(canvas.getByRole("textbox", { name: "text" }), "Launch notes");
    await demo.click(canvas.getByRole("button", { name: "Insert" }));
    await expect(canvas.getByText(/^Inserted: Polish the following text/)).toHaveTextContent(
      /Launch notes$/,
    );
  }),
  render: (args) => <TemplatePicker {...args} />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
