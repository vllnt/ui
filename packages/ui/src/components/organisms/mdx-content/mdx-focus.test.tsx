import { act, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { FOCUS_RING } from "../../../lib/focus-ring";
import { TutorialMDX } from "../tutorial-mdx/tutorial-mdx";

import { MDXContent } from "./mdx-content";

const content = [
  '<Callout title="Note">Example content</Callout>',
  '## <a className="permalink" href="#guide">Permalink</a>',
  "<details><summary>More</summary>Details</details>",
  "<button>Action</button>",
  '<input aria-label="Text" />',
  '<select aria-label="Choice"><option>One</option></select>',
  '<textarea aria-label="Notes" />',
  '<span role="button" tabIndex={0}>Focusable</span>',
].join("\n\n");

function expectLiteralControlsToHaveRings() {
  const permalink = screen.getByRole("link", { name: "Permalink" });
  expect(permalink).toHaveClass("permalink");
  [
    permalink,
    screen.getByText("More"),
    screen.getByRole("button", { name: "Action" }),
    screen.getByRole("textbox", { name: "Text" }),
    screen.getByRole("combobox", { name: "Choice" }),
    screen.getByRole("textbox", { name: "Notes" }),
    screen.getByRole("button", { name: "Focusable" }),
  ].forEach((element) => {
    expect.soft(element).toHaveClass(...FOCUS_RING.split(" "));
  });
}

it("rings literal controls in server-rendered MDX", async () => {
  render(await MDXContent({ components: { Callout: () => null }, content }));
  expectLiteralControlsToHaveRings();
});

it("rings literal controls in tutorial MDX", async () => {
  await act(async () => {
    render(<TutorialMDX content={content} />);
  });
  expectLiteralControlsToHaveRings();
});
