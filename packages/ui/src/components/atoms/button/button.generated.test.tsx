// Generated from button.definition.ts by scripts/generate-definitions.ts. Do not edit: change the definition, then run `pnpm -F @vllnt/ui definitions:generate`.
import { composeStories } from "@storybook/react-vite";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Button } from "./button";
import * as stories from "./button.stories";

function renderRoot(element: React.ReactElement): HTMLElement {
  const root = render(element).container.firstElementChild;
  if (!(root instanceof HTMLElement)) {
    throw new TypeError("Button did not render an element");
  }
  return root;
}

describe("Button (button.definition.ts)", () => {
  it.each(Object.entries(composeStories(stories)))(
    "story %s renders",
    (_name, Story) => {
      const { container } = render(<Story />);
      expect(container.firstElementChild).toBeVisible();
    },
  );

  it.each([
    ["asChild=false", <Button asChild={false}>Button</Button>],
    ["disabled=true", <Button disabled>Button</Button>],
    ["disabled=false", <Button disabled={false}>Button</Button>],
    ["size=\"default\"", <Button size="default">Button</Button>],
    ["size=\"icon\"", <Button size="icon">Button</Button>],
    ["size=\"icon-lg\"", <Button size="icon-lg">Button</Button>],
    ["size=\"lg\"", <Button size="lg">Button</Button>],
    ["size=\"sm\"", <Button size="sm">Button</Button>],
    ["type=\"button\"", <Button type="button">Button</Button>],
    ["type=\"submit\"", <Button type="submit">Button</Button>],
    ["type=\"reset\"", <Button type="reset">Button</Button>],
    ["variant=\"default\"", <Button variant="default">Button</Button>],
    ["variant=\"destructive\"", <Button variant="destructive">Button</Button>],
    ["variant=\"ghost\"", <Button variant="ghost">Button</Button>],
    ["variant=\"link\"", <Button variant="link">Button</Button>],
    ["variant=\"outline\"", <Button variant="outline">Button</Button>],
    ["variant=\"secondary\"", <Button variant="secondary">Button</Button>],
    ["variant=\"unstyled\"", <Button variant="unstyled">Button</Button>],
  ] as const)("renders with every contract value: %s", (_label, element) => {
    expect(renderRoot(element)).toBeVisible();
  });

  it("uses only caller classes when unstyled", () => {
    const root = renderRoot(<Button className="px-2" size="icon" variant="unstyled">Button</Button>);
    expect(root).toHaveClass("px-2");
    expect(root).not.toHaveClass("size-10");
    expect(root).not.toHaveClass("ui-hit-area");
  });
});
