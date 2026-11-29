import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Switch } from "./switch";

describe("Switch", () => {
  it("applies custom className", () => {
    render(<Switch className="custom-class" />);
    expect(screen.getByRole("switch")).toHaveClass("custom-class");
  });

  it("forwards ref to DOM element", () => {
    const ref = { current: null };
    render(<Switch ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLElement);
  });

  it("has accessible switch role", () => {
    render(<Switch />);
    expect(screen.getByRole("switch")).toBeVisible();
  });
});

describe("Switch Radix-compatible state", () => {
  it("mirrors the checked state in data-state on the root and the thumb", () => {
    render(<Switch aria-label="Wifi" />);
    const toggle = screen.getByRole("switch", { name: "Wifi" });
    const thumb = toggle.querySelector("span");
    expect(toggle).toHaveAttribute("data-state", "unchecked");
    expect(thumb).toHaveAttribute("data-state", "unchecked");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("data-state", "checked");
    expect(thumb).toHaveAttribute("data-state", "checked");
  });

  it("reports the new state through onCheckedChange", () => {
    const handleChange = vi.fn();
    render(<Switch aria-label="Wifi" onCheckedChange={handleChange} />);
    fireEvent.click(screen.getByRole("switch", { name: "Wifi" }));
    expect(handleChange).toHaveBeenCalledWith(true, expect.anything());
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

describe("Switch 0.3.0 API", () => {
  it("renders its single child as the switch with asChild", () => {
    render(
      <Switch aria-label="Wifi" asChild>
        <a href="#wifi">Wifi</a>
      </Switch>,
    );
    const element = screen.getByRole("switch", { name: "Wifi" });
    expect(element.tagName).toBe("A");
    expect(element).toHaveAttribute("href", "#wifi");
    expect(element).toHaveAttribute("data-state", "unchecked");
    fireEvent.click(element);
    expect(element).toHaveAttribute("data-state", "checked");
  });

  it("accepts children as before and ignores them without asChild", () => {
    render(<Switch aria-label="Wifi">ignored</Switch>);
    expect(screen.queryByText("ignored")).toBeNull();
  });

  it.each([
    [1, "1"],
    [["a", "b"], "a,b"],
    ["on", "on"],
  ])("posts the value %j as %j when on", (value, text) => {
    const { container } = render(
      <form>
        <Switch aria-label="Wifi" defaultChecked name="wifi" value={value} />
      </form>,
    );
    expect(submitted(container).get("wifi")).toBe(text);
  });

  it("accepts the element props ui-sdk leaves out", () => {
    const handleChange = vi.fn();
    render(
      <Switch aria-label="Wifi" defaultValue="x" onChange={handleChange} />,
    );
    expect(screen.getByRole("switch", { name: "Wifi" })).toBeInTheDocument();
  });
});
