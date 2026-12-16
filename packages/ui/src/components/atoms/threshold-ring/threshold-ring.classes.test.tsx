import { composeStories } from "@storybook/react-vite";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { classOutput } from "../../../lib/__tests__/class-output";

import { ThresholdRing, type ThresholdRingTone } from "./threshold-ring";
import * as stories from "./threshold-ring.stories";

const TONES: readonly ThresholdRingTone[] = [
  "danger",
  "neutral",
  "success",
  "warn",
  "warning",
];

type Case = {
  className?: string;
  name: string;
  threshold?: number;
  tone: ThresholdRingTone;
};

const PLAIN = "no className";

/**
 * One case per axis: every tone, each caller className DataRing passes (on the
 * neutral tone), and the threshold notch once.
 */
const CASES: readonly Case[] = [
  ...TONES.map((tone) => ({ name: PLAIN, tone })),
  {
    className: "col-start-1 row-start-1",
    name: "the grid cell DataRing sets",
    tone: "neutral",
  },
  {
    className: "col-start-1 row-start-1 [&_[data-threshold-ring-arc]]:hidden",
    name: "the hidden arc DataRing sets for a series without a value",
    tone: "neutral",
  },
  { name: PLAIN, threshold: 0.7, tone: "neutral" },
];

/**
 * The snapshots hold the class output recorded on main, while ThresholdRing
 * still joined its classes with `cn`. They guard against a change: they pass
 * on main and on the branch, so they do not fail first. Moving it to `cx` must
 * not change a single class for any story or variant the repo renders.
 */
describe("ThresholdRing class output", () => {
  it.each(Object.entries(composeStories(stories)))(
    "story %s",
    (_name, Story) => {
      const { container } = render(<Story />);
      expect(classOutput(container)).toMatchSnapshot();
    },
  );

  it.each(CASES)(
    "tone $tone, threshold $threshold, $name",
    ({ className, threshold, tone }) => {
      const { container } = render(
        <ThresholdRing
          centerLabel="68%"
          className={className}
          threshold={threshold}
          tone={tone}
          value={0.68}
        />,
      );
      expect(classOutput(container)).toMatchSnapshot();
    },
  );
});

describe("ThresholdRing className", () => {
  it("keeps a caller class after its own inline-block", () => {
    const { container } = render(
      <ThresholdRing className="mt-2" value={0.5} />,
    );
    expect(container.querySelector("svg")).toHaveAttribute(
      "class",
      "inline-block mt-2",
    );
  });

  it("joins a conflicting class without resolving it", () => {
    const { container } = render(
      <ThresholdRing className="flex" value={0.5} />,
    );
    expect(container.querySelector("svg")).toHaveAttribute(
      "class",
      "inline-block flex",
    );
  });
});
