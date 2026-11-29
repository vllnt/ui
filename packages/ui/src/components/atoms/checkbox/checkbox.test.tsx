import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Checkbox } from "./checkbox";

describe("Checkbox", () => {
  it("renders a visible checkbox that merges className and forwards ref", () => {
    const ref = { current: null };
    render(<Checkbox className="custom-class" ref={ref} />);
    expect(screen.getByRole("checkbox")).toBeVisible();
    expect(screen.getByRole("checkbox")).toHaveClass("custom-class");
    expect(ref.current).toBeInstanceOf(HTMLElement);
  });
});

/** What the form around `container` would submit. */
function submitted(container: HTMLElement): FormData {
  const form = container.querySelector("form");
  if (!form) {
    throw new Error("no <form> rendered");
  }
  return new FormData(form);
}

describe("Checkbox 0.3.0 API", () => {
  it("renders its single child as the checkbox with asChild", () => {
    render(
      <Checkbox aria-label="Terms" asChild>
        <span data-testid="custom" />
      </Checkbox>,
    );
    const element = screen.getByRole("checkbox", { name: "Terms" });
    expect(element.tagName).toBe("SPAN");
    expect(element).toHaveAttribute("data-testid", "custom");
    fireEvent.click(element);
    expect(element).toHaveAttribute("data-state", "checked");
    expect(element.querySelector("svg")).not.toBeNull();
  });

  it("accepts children as before and ignores them without asChild", () => {
    render(<Checkbox aria-label="Terms">ignored</Checkbox>);
    expect(screen.queryByText("ignored")).toBeNull();
  });

  it.each([
    [1, "1"],
    [["a", "b"], "a,b"],
    ["yes", "yes"],
  ])("posts the value %j as %j when checked", (value, text) => {
    const { container } = render(
      <form>
        <Checkbox
          aria-label="Terms"
          defaultChecked
          name="terms"
          value={value}
        />
      </form>,
    );
    expect(submitted(container).get("terms")).toBe(text);
  });

  it("accepts the element props ui-sdk leaves out", () => {
    const handleChange = vi.fn();
    render(
      <Checkbox aria-label="Terms" defaultValue="x" onChange={handleChange} />,
    );
    expect(screen.getByRole("checkbox", { name: "Terms" })).toBeInTheDocument();
  });

  it("shows the indeterminate state and checks it on press", () => {
    const handleChange = vi.fn();
    render(
      <Checkbox
        aria-label="All"
        checked="indeterminate"
        onCheckedChange={handleChange}
      />,
    );
    const box = screen.getByRole("checkbox", { name: "All" });
    expect(box).toHaveAttribute("aria-checked", "mixed");
    expect(box).toHaveAttribute("data-state", "indeterminate");
    expect(box.querySelector("[data-state='indeterminate']")).not.toBeNull();
    fireEvent.click(box);
    expect(handleChange).toHaveBeenCalledWith(true, expect.anything());
  });
});
