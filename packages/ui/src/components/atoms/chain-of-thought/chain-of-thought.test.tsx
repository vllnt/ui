import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ChainOfThought, type ChainOfThoughtStep } from "./chain-of-thought";

const STEPS: ChainOfThoughtStep[] = [
  { status: "complete", title: "Read the file" },
  { status: "active", title: "Apply the edit" },
  { title: "Run the tests" },
];

describe("ChainOfThought", () => {
  it("keys steps with the same title without a React key warning", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => null);

    render(
      <ChainOfThought
        steps={[{ title: "Retry" }, { title: "Retry" }, { title: "Retry" }]}
      />,
    );

    const messages = consoleError.mock.calls.map((call) => call.join(" "));
    consoleError.mockRestore();

    expect(
      messages.filter(
        (message) =>
          message.includes('unique "key"') || message.includes("same key"),
      ),
    ).toEqual([]);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("renders an ordered list with one item per step and merges className", () => {
    const { container } = render(
      <ChainOfThought className="custom-class" steps={STEPS} />,
    );
    expect(container.firstChild).toHaveClass("custom-class");
    expect(container.querySelector("ol")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(STEPS.length);
  });

  it("renders titles and descriptions", () => {
    render(
      <ChainOfThought
        steps={[{ description: "loaded index.ts", title: "Read the file" }]}
      />,
    );
    expect(screen.getByText("Read the file")).toBeInTheDocument();
    expect(screen.getByText("loaded index.ts")).toBeInTheDocument();
  });

  it("numbers pending steps", () => {
    render(<ChainOfThought steps={[{ title: "Only step" }]} />);
    expect(screen.getByText("1")).toBeInTheDocument();
  });
});
