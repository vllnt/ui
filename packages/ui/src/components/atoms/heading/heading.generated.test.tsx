// Generated from heading.definition.ts by scripts/generate-definitions.ts. Do not edit: change the definition, then run `pnpm -F @vllnt/ui definitions:generate`.
import { composeStories } from "@storybook/react-vite";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Heading } from "./heading";
import * as stories from "./heading.stories";

function renderRoot(element: React.ReactElement): HTMLElement {
  const root = render(element).container.firstElementChild;
  if (!(root instanceof HTMLElement)) {
    throw new TypeError("Heading did not render an element");
  }
  return root;
}

describe("Heading (heading.definition.ts)", () => {
  it.each(Object.entries(composeStories(stories)))(
    "story %s renders",
    (_name, Story) => {
      const { container } = render(<Story />);
      expect(container.firstElementChild).toBeVisible();
    },
  );

  it.each([
    ["level=1", <Heading level={1}>The quick brown fox</Heading>],
    ["level=2", <Heading level={2}>The quick brown fox</Heading>],
    ["level=3", <Heading level={3}>The quick brown fox</Heading>],
    ["level=4", <Heading level={4}>The quick brown fox</Heading>],
    ["level=5", <Heading level={5}>The quick brown fox</Heading>],
    ["level=6", <Heading level={6}>The quick brown fox</Heading>],
    ["size=1", <Heading size={1}>The quick brown fox</Heading>],
    ["size=2", <Heading size={2}>The quick brown fox</Heading>],
    ["size=3", <Heading size={3}>The quick brown fox</Heading>],
    ["size=4", <Heading size={4}>The quick brown fox</Heading>],
    ["size=5", <Heading size={5}>The quick brown fox</Heading>],
    ["size=6", <Heading size={6}>The quick brown fox</Heading>],
  ] as const)("renders with every contract value: %s", (_label, element) => {
    expect(renderRoot(element)).toBeVisible();
  });

  it("defaults to the level 2 scale", () => {
    const root = renderRoot(<Heading>The quick brown fox</Heading>);
    expect(root).toHaveClass("text-[length:var(--font-size-h2)]");
  });

  it("uses the requested scale in place of the level's scale", () => {
    const root = renderRoot(<Heading level={2} size={1}>The quick brown fox</Heading>);
    expect(root).toHaveClass("text-[length:var(--font-size-h1)]");
    expect(root).not.toHaveClass("text-[length:var(--font-size-h2)]");
  });
});
