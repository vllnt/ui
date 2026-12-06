import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Annotation, Highlight } from "./annotation";

describe("Annotation", () => {
  it("renders highlight text", () => {
    render(<Highlight>Important term</Highlight>);
    expect(screen.getByText("Important term").tagName).toBe("MARK");
  });

  it("shows the annotation content when opened", () => {
    render(
      <Annotation annotation="A named value stored for reuse.">
        variable
      </Annotation>,
    );
    fireEvent.click(screen.getByRole("button", { name: /variable/i }));
    expect(
      screen.getByText("A named value stored for reuse."),
    ).toBeInTheDocument();
  });

  it("keeps the open popover valid inside a paragraph", () => {
    /**
     * A browser with top layer renders the panel in place, inside the
     * paragraph. jsdom lacks it, so ui-sdk would move the panel to the body
     * and hide the bug: give jsdom the methods ui-sdk checks for.
     */
    const prototype = HTMLElement.prototype;
    const stubbed = typeof prototype.showPopover !== "function";
    if (stubbed) {
      prototype.showPopover = () => {
        return;
      };
      prototype.hidePopover = () => {
        return;
      };
    }
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {
      return;
    });
    try {
      const { container } = render(
        <p>
          In guided reading,{" "}
          <Annotation annotation="Temporary support for a learner.">
            scaffolding
          </Annotation>{" "}
          helps.
        </p>,
      );
      const trigger = screen.getByRole("button", { name: /scaffolding/i });
      fireEvent.click(trigger);
      const panel = screen.getByRole("dialog");
      const nestingErrors = consoleError.mock.calls
        .map((call) => call.map(String).join(" "))
        .filter((message) =>
          /validateDOMNesting|cannot be a descendant of|cannot contain a nested/.test(
            message,
          ),
        );
      expect(container.querySelector("p")).toContainElement(panel);
      expect(trigger).toHaveAttribute("aria-controls", panel.id);
      expect(panel).toHaveClass("w-72", "max-w-xs", "space-y-2");
      expect(panel).toHaveTextContent("Temporary support for a learner.");
      expect(nestingErrors).toEqual([]);
    } finally {
      consoleError.mockRestore();
      if (stubbed) {
        Reflect.deleteProperty(prototype, "showPopover");
        Reflect.deleteProperty(prototype, "hidePopover");
      }
    }
  });
});
