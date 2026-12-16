import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Quiz, type QuizOption } from "./quiz";

const FOCUS_RING = [
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring",
  "focus-visible:ring-offset-2",
];

function lacksRing(element: HTMLElement): boolean {
  return !FOCUS_RING.every((name) => element.classList.contains(name));
}

const options: QuizOption[] = [
  {
    correct: true,
    explanation: "Paris is the capital of France.",
    label: "Paris",
  },
  {
    explanation: "London is the capital of the United Kingdom.",
    label: "London",
  },
];

function renderQuiz(onAnswer = vi.fn()) {
  render(
    <Quiz
      explanation={<p>Paris is correct.</p>}
      hint="Think of the Eiffel Tower."
      onAnswer={onAnswer}
      options={options}
      question="What is the capital of France?"
    />,
  );

  return { onAnswer };
}

describe("Quiz", () => {
  it("renders normal public option objects without duplicate key warnings", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(vi.fn());

    renderQuiz();

    const messages = consoleError.mock.calls.map((call) => call.join(" "));
    consoleError.mockRestore();

    expect(messages).not.toEqual(
      expect.arrayContaining([
        expect.stringContaining("Encountered two children with the same key"),
      ]),
    );
  });

  it("keys options with the same label without a React key warning", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => null);

    render(
      <Quiz
        options={[{ correct: true, label: "Yes" }, { label: "Yes" }]}
        question="Pick one"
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
    expect(screen.getAllByRole("radio", { name: /Yes/ })).toHaveLength(2);
  });

  it("renders the question and disables submission until an option is selected", () => {
    renderQuiz();

    expect(
      screen.getByText("What is the capital of France?"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check Answer" })).toBeDisabled();

    fireEvent.click(screen.getByRole("radio", { name: "Paris" }));

    expect(
      screen.getByRole("button", { name: "Check Answer" }),
    ).not.toBeDisabled();
  });

  it("reveals the hint before submission", () => {
    renderQuiz();

    fireEvent.click(screen.getByRole("button", { name: "Show hint" }));

    expect(screen.getByText("Think of the Eiffel Tower.")).toBeInTheDocument();
  });

  it("submits a correct answer and resets state", () => {
    const { onAnswer } = renderQuiz();

    fireEvent.click(screen.getByRole("radio", { name: "Paris" }));
    fireEvent.click(screen.getByRole("button", { name: "Check Answer" }));

    expect(onAnswer).toHaveBeenCalledWith(true);
    expect(screen.getByText("Correct!")).toBeInTheDocument();
    expect(screen.getByText("Paris is correct.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));

    expect(screen.getByRole("button", { name: "Check Answer" })).toBeDisabled();
    expect(screen.queryByText("Correct!")).not.toBeInTheDocument();
  });

  it("submits an incorrect answer", () => {
    const { onAnswer } = renderQuiz();

    fireEvent.click(screen.getByRole("radio", { name: "London" }));
    fireEvent.click(screen.getByRole("button", { name: "Check Answer" }));

    expect(onAnswer).toHaveBeenCalledWith(false);
    expect(screen.getByText("Not quite right.")).toBeInTheDocument();
    expect(
      screen.getByText("London is the capital of the United Kingdom."),
    ).toBeInTheDocument();
  });

  it("shows the --ring focus ring on every button, before and after submit", () => {
    renderQuiz();
    expect(
      [
        ...screen.getAllByRole("button"),
        ...screen.getAllByRole("radio"),
      ].filter(lacksRing),
    ).toEqual([]);
    fireEvent.click(screen.getByRole("radio", { name: "Paris" }));
    fireEvent.click(screen.getByRole("button", { name: "Check Answer" }));
    expect(screen.getByRole("button", { name: "Try Again" })).toHaveClass(
      ...FOCUS_RING,
    );
  });

  it("exposes the options as a radio group named by the question", () => {
    renderQuiz();

    expect(
      screen.getByRole("radiogroup", {
        name: "What is the capital of France?",
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("radio", { checked: false })).toHaveLength(2);

    fireEvent.click(screen.getByRole("radio", { name: "Paris" }));

    expect(
      screen.getByRole("radio", { checked: true, name: "Paris" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { checked: false, name: "London" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "London" }));

    expect(
      screen.getByRole("radio", { checked: true, name: "London" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { checked: false, name: "Paris" }),
    ).toBeInTheDocument();
  });

  it("keeps the picked option checked once the answer is submitted", () => {
    renderQuiz();

    fireEvent.click(screen.getByRole("radio", { name: "London" }));
    fireEvent.click(screen.getByRole("button", { name: "Check Answer" }));

    expect(
      screen.getByRole("radio", { checked: true, name: /London/ }),
    ).toBeDisabled();
  });

  it("moves the choice with the arrow keys and keeps one tab stop", () => {
    renderQuiz();
    const paris = screen.getByRole("radio", { name: "Paris" });
    const london = screen.getByRole("radio", { name: "London" });

    expect([paris.tabIndex, london.tabIndex]).toEqual([0, -1]);

    paris.focus();
    fireEvent.keyDown(paris, { key: "ArrowDown" });

    expect(london).toHaveFocus();
    expect(london).toHaveAttribute("aria-checked", "true");
    expect([paris.tabIndex, london.tabIndex]).toEqual([-1, 0]);

    fireEvent.keyDown(london, { key: "ArrowUp" });

    expect(paris).toHaveFocus();
    expect(paris).toHaveAttribute("aria-checked", "true");

    fireEvent.keyDown(paris, { key: "ArrowLeft" });

    expect(london).toHaveFocus();

    fireEvent.keyDown(london, { key: "ArrowRight" });

    expect(paris).toHaveFocus();
    expect(paris).toHaveAttribute("aria-checked", "true");
  });

  it.each(["altKey", "ctrlKey", "metaKey"] as const)(
    "leaves arrow keys pressed with %s to the browser",
    (modifier) => {
      renderQuiz();
      const paris = screen.getByRole("radio", { name: "Paris" });
      const london = screen.getByRole("radio", { name: "London" });
      fireEvent.click(paris);
      paris.focus();

      const notPrevented = fireEvent.keyDown(paris, {
        key: "ArrowLeft",
        [modifier]: true,
      });

      expect(notPrevented).toBe(true);
      expect(paris).toHaveFocus();
      expect(paris).toHaveAttribute("aria-checked", "true");
      expect(london).toHaveAttribute("aria-checked", "false");
    },
  );

  it("moves the choice to the first and last option with Home and End", () => {
    render(
      <Quiz
        options={[{ label: "A" }, { label: "B" }, { label: "C" }]}
        question="Pick one"
      />,
    );
    const first = screen.getByRole("radio", { name: "A" });
    const middle = screen.getByRole("radio", { name: "B" });
    const last = screen.getByRole("radio", { name: "C" });
    middle.focus();

    fireEvent.keyDown(middle, { key: "End" });

    expect(last).toHaveFocus();
    expect(last).toHaveAttribute("aria-checked", "true");

    fireEvent.keyDown(last, { key: "Home" });

    expect(first).toHaveFocus();
    expect(first).toHaveAttribute("aria-checked", "true");
  });

  it("leaves Enter and Space to the option button", () => {
    renderQuiz();
    const paris = screen.getByRole("radio", { name: "Paris" });
    paris.focus();

    expect(fireEvent.keyDown(paris, { key: "Enter" })).toBe(true);
    expect(fireEvent.keyDown(paris, { key: " " })).toBe(true);
  });

  it("locks the options and keeps focus on the action after submitting", () => {
    renderQuiz();
    const paris = screen.getByRole("radio", { name: "Paris" });
    const london = screen.getByRole("radio", { name: "London" });
    fireEvent.click(paris);
    const check = screen.getByRole("button", { name: "Check Answer" });
    check.focus();
    fireEvent.click(check);

    expect(screen.getByRole("button", { name: "Try Again" })).toHaveFocus();
    expect(paris).toBeDisabled();
    expect(london).toBeDisabled();

    fireEvent.keyDown(paris, { key: "ArrowDown" });
    fireEvent.keyDown(paris, { key: "End" });

    expect(paris).toHaveAttribute("aria-checked", "true");
    expect(london).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("button", { name: "Try Again" })).toHaveFocus();
  });
});
