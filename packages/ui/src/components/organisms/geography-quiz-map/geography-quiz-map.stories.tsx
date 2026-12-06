import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  GeographyQuizMap,
  GeographyQuizMapPrompt,
  GeographyQuizMapResults,
  GeographyQuizMapScore,
  type QuizQuestion,
  type QuizRegion,
} from "./geography-quiz-map";

const REGIONS: QuizRegion[] = [
  {
    coordinates: [
      [-5, 51],
      [10, 51],
      [10, 41],
      [-5, 41],
      [-5, 51],
    ],
    id: "FR",
    name: "France",
  },
  {
    coordinates: [
      [5, 55],
      [15, 55],
      [15, 47],
      [5, 47],
      [5, 55],
    ],
    id: "DE",
    name: "Germany",
  },
  {
    coordinates: [
      [-9, 44],
      [3, 44],
      [3, 36],
      [-9, 36],
      [-9, 44],
    ],
    id: "ES",
    name: "Spain",
  },
  {
    coordinates: [
      [6, 47],
      [18, 47],
      [18, 37],
      [6, 37],
      [6, 47],
    ],
    id: "IT",
    name: "Italy",
  },
  {
    coordinates: [
      [21, 60],
      [40, 60],
      [40, 50],
      [21, 50],
      [21, 60],
    ],
    id: "PL",
    name: "Poland",
  },
];

const QUESTIONS: QuizQuestion[] = [
  { answerRegionId: "FR", id: "q1", prompt: "Click on France" },
  { answerRegionId: "DE", id: "q2", prompt: "Click on Germany" },
  { answerRegionId: "ES", id: "q3", prompt: "Click on Spain" },
  { answerRegionId: "IT", id: "q4", prompt: "Click on Italy" },
  { answerRegionId: "PL", id: "q5", prompt: "Click on Poland" },
];

const meta = {
  args: {
    questions: QUESTIONS,
    regions: REGIONS,
  },
  component: GeographyQuizMap,
  title: "Educational/GeographyQuizMap",
} satisfies Meta<typeof GeographyQuizMap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <GeographyQuizMap {...args}>
      <GeographyQuizMapPrompt />
      <GeographyQuizMapScore />
      <GeographyQuizMapResults />
    </GeographyQuizMap>
  ),
};

export const PromptOnly: Story = {
  render: (args) => (
    <GeographyQuizMap {...args}>
      <GeographyQuizMapPrompt />
    </GeographyQuizMap>
  ),
};

export const ShortQuiz: Story = {
  args: {
    questions: QUESTIONS.slice(0, 2),
  },
  render: (args) => (
    <GeographyQuizMap {...args}>
      <GeographyQuizMapPrompt />
      <GeographyQuizMapScore />
      <GeographyQuizMapResults />
    </GeographyQuizMap>
  ),
};

/**
 * Answers France with the keyboard (right), then Spain when asked for
 * Germany (wrong). The results list both and `onComplete` gets the answers.
 */
export const AnswerTwo: Story = {
  args: { onComplete: fn(), questions: QUESTIONS.slice(0, 2) },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText("Click on France")).toBeVisible();
    canvas.getByRole("button", { name: "France" }).focus();
    await userEvent.keyboard("{Enter}");
    await expect(
      canvas.getByRole("button", { name: "France" }),
    ).toHaveAttribute("data-state", "correct");
    await waitFor(
      () => expect(canvas.getByText("Click on Germany")).toBeVisible(),
      { timeout: 3000 },
    );
    await userEvent.click(canvas.getByRole("button", { name: "Spain" }));
    await expect(canvas.getByRole("button", { name: "Spain" })).toHaveAttribute(
      "data-state",
      "incorrect",
    );
    await waitFor(() => expect(args.onComplete).toHaveBeenCalledOnce(), {
      timeout: 3000,
    });
    await expect(args.onComplete).toHaveBeenCalledWith([
      expect.objectContaining({ correct: true }),
      expect.objectContaining({ correct: false }),
    ]);
  },
  render: Default.render,
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

/**
 * Answers three questions: France (right), Spain when asked for Germany
 * (wrong), then Italy (right). Each answer flashes its region before the next
 * prompt, and the score follows along. It ends on the results: 2 of 3.
 */
export const Demo: Story = {
  args: {
    questions: QUESTIONS.filter((question) =>
      ["q1", "q2", "q4"].includes(question.id),
    ),
  },
  parameters: { demo: { durationMs: 7000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const region = (name: string) => canvas.getByRole("button", { name });
    const nextPrompt = (prompt: string) =>
      waitFor(() => expect(canvas.getByText(prompt)).toBeVisible(), {
        timeout: 3000,
      });
    await expect(canvas.getByText("Click on France")).toBeVisible();
    await demo.click(region("France"));
    await expect(region("France")).toHaveAttribute("data-state", "correct");
    await expect(canvas.getByText("1 / 3 · 100%")).toBeVisible();
    await nextPrompt("Click on Germany");
    await demo.click(region("Spain"));
    await expect(region("Spain")).toHaveAttribute("data-state", "incorrect");
    await expect(canvas.getByText("1 / 3 · 50%")).toBeVisible();
    await nextPrompt("Click on Italy");
    await demo.click(region("Italy"));
    await expect(region("Italy")).toHaveAttribute("data-state", "correct");
    const results = await canvas.findByRole(
      "heading",
      { name: "Results · 2 / 3" },
      { timeout: 3000 },
    );
    const list = results.nextElementSibling;
    if (!(list instanceof HTMLElement)) throw new Error("No results list");
    await expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.dataset.answerCorrect),
    ).toEqual(["true", "false", "true"]);
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
