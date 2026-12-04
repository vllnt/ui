// Generated from badge.definition.ts by scripts/generate-definitions.ts. Do not edit: change the definition, then run `pnpm -F @vllnt/ui definitions:generate`.
import { composeStories } from "@storybook/react-vite";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Badge } from "./badge";
import * as stories from "./badge.stories";

function renderRoot(element: React.ReactElement): HTMLElement {
  const root = render(element).container.firstElementChild;
  if (!(root instanceof HTMLElement)) {
    throw new TypeError("Badge did not render an element");
  }
  return root;
}

describe("Badge (badge.definition.ts)", () => {
  it.each(Object.entries(composeStories(stories)))(
    "story %s renders",
    (_name, Story) => {
      const { container } = render(<Story />);
      expect(container.firstElementChild).toBeVisible();
    },
  );

  it.each([
    ["border=\"none\"", <Badge border="none">Badge</Badge>],
    ["border=\"strong\"", <Badge border="strong">Badge</Badge>],
    ["dot=true", <Badge dot>Badge</Badge>],
    ["dot=false", <Badge dot={false}>Badge</Badge>],
    ["size=\"default\"", <Badge size="default">Badge</Badge>],
    ["size=\"header\"", <Badge size="header">Badge</Badge>],
    ["size=\"inline\"", <Badge size="inline">Badge</Badge>],
    ["size=\"sm\"", <Badge size="sm">Badge</Badge>],
    ["tone=\"neutral\"", <Badge tone="neutral">Badge</Badge>],
    ["tone=\"primary\"", <Badge tone="primary">Badge</Badge>],
    ["tone=\"info\"", <Badge tone="info">Badge</Badge>],
    ["tone=\"success\"", <Badge tone="success">Badge</Badge>],
    ["tone=\"warning\"", <Badge tone="warning">Badge</Badge>],
    ["tone=\"danger\"", <Badge tone="danger">Badge</Badge>],
    ["tone=\"solid\"", <Badge tone="solid">Badge</Badge>],
    ["tone=\"danger-tint\"", <Badge tone="danger-tint">Badge</Badge>],
    ["tone=\"danger-solid\"", <Badge tone="danger-solid">Badge</Badge>],
    ["variant=\"default\"", <Badge variant="default">Badge</Badge>],
    ["variant=\"destructive\"", <Badge variant="destructive">Badge</Badge>],
    ["variant=\"outline\"", <Badge variant="outline">Badge</Badge>],
    ["variant=\"secondary\"", <Badge variant="secondary">Badge</Badge>],
    ["variant=\"soft\"", <Badge variant="soft">Badge</Badge>],
  ] as const)("renders with every contract value: %s", (_label, element) => {
    expect(renderRoot(element)).toBeVisible();
  });

  it("a status tone with no variant draws the secondary surface and a hidden dot", () => {
    const root = renderRoot(<Badge dot tone="success">Badge</Badge>);
    expect(root).toHaveClass("bg-secondary", "gap-1.5");
    expect(root).not.toHaveClass("bg-primary");
    expect(root.querySelector("[data-badge-dot][aria-hidden=\"true\"]")).not.toBeNull();
  });

  it("a surface tone replaces the variant", () => {
    const root = renderRoot(<Badge tone="danger-solid" variant="secondary">Badge</Badge>);
    expect(root).toHaveClass("bg-destructive");
    expect(root).not.toHaveClass("bg-secondary");
  });

  it("the inline size keeps a 1rem line so it sits in running text", () => {
    const root = renderRoot(<Badge size="inline">Badge</Badge>);
    expect(root).toHaveClass("leading-4");
  });
});
