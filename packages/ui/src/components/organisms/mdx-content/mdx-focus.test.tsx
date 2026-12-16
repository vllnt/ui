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
  '<span role="link" tabIndex={0}>Custom link</span>',
  '<a href="">Current page</a>',
  "<span tabIndex={0}>Tabbable text</span>",
  '<span role="button" tabIndex={-1}>Skipped control</span>',
  "<button tabIndex={-1}>Skipped button</button>",
  "<button disabled>Disabled action</button>",
  '<input aria-label="Disabled text" disabled />',
  '<input aria-label="Hidden field" type="hidden" />',
  "<a>Anchor placeholder</a>",
].join("\n\n");

function expectLiteralControlsToHaveRings() {
  const permalink = screen.getByRole("link", { name: "Permalink" });
  const currentPage = screen.getByText("Current page");
  expect(permalink).toHaveClass("permalink");
  expect(currentPage).toHaveAttribute("href", "");
  [
    permalink,
    screen.getByText("More"),
    screen.getByRole("button", { name: "Action" }),
    screen.getByRole("textbox", { name: "Text" }),
    screen.getByRole("combobox", { name: "Choice" }),
    screen.getByRole("textbox", { name: "Notes" }),
    screen.getByRole("button", { name: "Focusable" }),
    screen.getByRole("link", { name: "Custom link" }),
    currentPage,
  ].forEach((element) => {
    expect.soft(element).toHaveClass(...FOCUS_RING.split(" "));
  });
  [
    screen.getByText("Tabbable text"),
    screen.getByRole("button", { name: "Skipped control" }),
    screen.getByRole("button", { name: "Skipped button" }),
    screen.getByRole("button", { name: "Disabled action" }),
    screen.getByRole("textbox", { name: "Disabled text" }),
    screen.getByLabelText("Hidden field"),
    screen.getByText("Anchor placeholder"),
  ].forEach((element) => {
    expect.soft(element).not.toHaveClass("focus-visible:ring-2");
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
