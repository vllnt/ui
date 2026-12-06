import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import { demoPlay, entered } from "../../../../.storybook/demo";
import { Button } from "../../atoms/button/button";

import { type ModelInfo, ModelSelector } from "./model-selector";

const meta = {
  args: {
    models: [
      {
        description: "Most capable model",
        id: "anthropic/claude-opus-4-6",
        name: "Claude Opus 4.6",
      },
      {
        description: "Balanced performance",
        id: "anthropic/claude-sonnet-4-6",
        name: "Claude Sonnet 4.6",
      },
    ],
    onOpenChange: () => {},
    onSelectModel: () => {},
    open: true,
    selectedModelId: "claude-opus-4-6",
  },
  component: ModelSelector,
  title: "Form/ModelSelector",
} satisfies Meta<typeof ModelSelector>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const DEMO_MODELS: ModelInfo[] = [
  {
    description: "Most capable model",
    id: "anthropic/claude-opus-4-6",
    name: "Claude Opus 4.6",
    pricing: { input: 15, output: 75 },
  },
  {
    description: "Balanced performance",
    id: "anthropic/claude-sonnet-4-6",
    name: "Claude Sonnet 4.6",
    pricing: { input: 3, output: 15 },
  },
  {
    description: "Long context, multimodal",
    id: "google/gemini-2-5-pro",
    name: "Gemini 2.5 Pro",
    pricing: { input: 1.25, output: 10 },
  },
  {
    description: "Fast and low cost",
    id: "google/gemini-2-5-flash",
    name: "Gemini 2.5 Flash",
    pricing: { input: 0.3, output: 2.5 },
  },
];

function ModelPicker() {
  const [open, setOpen] = React.useState(false);
  const [modelId, setModelId] = React.useState(DEMO_MODELS[0]?.id ?? "");
  const current = DEMO_MODELS.find((model) => model.id === modelId);
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm text-muted-foreground" role="status">
        Model: {current?.name}
      </p>
      <Button
        onClick={() => {
          setOpen(true);
        }}
        variant="outline"
      >
        Choose model
      </Button>
      <ModelSelector
        models={DEMO_MODELS}
        onOpenChange={setOpen}
        onSelectModel={setModelId}
        open={open}
        selectedModelId={modelId}
      />
    </div>
  );
}

/**
 * Opens the selector, keeps only Google models with the provider filter, sorts
 * them by price from high to low and picks Gemini 2.5 Flash. It ends with the
 * selector closed and the page showing the new model.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 10000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const status = canvas.getByRole("status");
    await expect(status).toHaveTextContent("Model: Claude Opus 4.6");
    await demo.click(canvas.getByRole("button", { name: "Choose model" }));
    const dialog = await entered(
      await page.findByRole("dialog", { name: "Select Model" }),
    );
    const models = within(dialog).getByRole("listbox", { name: "Models" });
    await expect(within(models).getAllByRole("option")).toHaveLength(4);

    await demo.click(
      within(dialog).getByRole("button", { name: "All Providers" }),
    );
    const providers = await entered(
      await page.findByRole("menu", { name: "All Providers" }),
    );
    await demo.click(
      within(providers).getByRole("menuitemradio", { name: "google" }),
    );
    await waitFor(() =>
      expect(within(models).getAllByRole("option")).toHaveLength(2),
    );
    await expect(
      within(models).queryByRole("option", { name: /Claude/ }),
    ).toBeNull();

    await demo.click(within(dialog).getByRole("button", { name: "Sort" }));
    const sort = await entered(await page.findByRole("menu", { name: "Sort" }));
    await demo.click(
      within(sort).getByRole("menuitemradio", { name: "Price: High to Low" }),
    );
    await waitFor(() =>
      expect(
        within(models)
          .getAllByRole("option")
          .map((option) => option.textContent),
      ).toEqual([
        expect.stringMatching(/^Gemini 2\.5 Pro/),
        expect.stringMatching(/^Gemini 2\.5 Flash/),
      ]),
    );

    await demo.click(
      within(models).getByRole("option", { name: /Gemini 2\.5 Flash/ }),
    );
    await waitFor(() =>
      expect(page.queryByRole("dialog", { name: "Select Model" })).toBeNull(),
    );
    await expect(status).toHaveTextContent("Model: Gemini 2.5 Flash");
  }),
  render: () => <ModelPicker />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
