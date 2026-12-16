import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StepNavigation } from "./step-navigation";

const FOCUS_RING_CLASSES = [
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring",
  "focus-visible:ring-offset-2",
];

describe("StepNavigation", () => {
  it("applies custom className", () => {
    const { container } = render(<StepNavigation className="custom-class" />);
    expect(container.firstChild).toHaveClass("custom-class");
  });

  it("is visible when rendered", () => {
    const { container } = render(<StepNavigation />);
    expect(container.firstChild).toBeVisible();
  });
});

/** A Tailwind palette colour (`bg-neutral-100`, `text-white`), not a theme token. */
const RAW_COLOR =
  /(?:^|:)(?:bg|text|border|ring|fill|stroke)-(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+)\b|#[\da-f]{3,8}\b|rgba?\(/i;

describe("StepNavigation theme", () => {
  it("paints with theme tokens only, so it follows light and dark", () => {
    const { container } = render(
      <StepNavigation canNext canPrev currentStep={2} totalSteps={5} />,
    );
    const classes = [container, ...container.querySelectorAll("*")].flatMap(
      (element) => [...element.classList],
    );
    expect(classes.filter((name) => RAW_COLOR.test(name))).toEqual([]);
  });

  it("pairs the accent hover fill with its foreground, so labels stay readable in every theme", () => {
    render(<StepNavigation canNext canPrev currentStep={2} totalSteps={5} />);
    const missing = screen
      .getAllByRole("button")
      .filter(
        (button) =>
          !button.classList.contains("hover:bg-accent") ||
          !button.classList.contains("hover:text-accent-foreground"),
      );
    expect(missing).toEqual([]);
  });
});

describe("StepNavigation names", () => {
  it("names the buttons by their visible, localizable labels (WCAG 2.5.3)", () => {
    render(
      <StepNavigation
        canNext
        canPrev
        nextLabel="Suivant"
        previousLabel="Précédent"
      />,
    );
    expect(
      screen.getByRole("button", { name: "Précédent" }),
    ).not.toHaveAttribute("aria-label");
    expect(screen.getByRole("button", { name: "Suivant" })).not.toHaveAttribute(
      "aria-label",
    );
  });
});

it("StepNavigation shows the --ring focus ring on Prev and Next", () => {
  render(<StepNavigation canNext canPrev currentStep={2} totalSteps={5} />);
  const buttons = screen.getAllByRole("button");
  expect(buttons).toHaveLength(2);
  buttons.forEach((button) => {
    expect(button).toHaveClass(...FOCUS_RING_CLASSES);
  });
});
