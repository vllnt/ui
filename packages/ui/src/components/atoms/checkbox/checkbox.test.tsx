import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type * as React from "react";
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

  it("keeps the element props ui-sdk leaves out off the DOM and the console", () => {
    const warn = vi.spyOn(console, "error").mockImplementation(vi.fn());
    render(
      <Checkbox
        aria-label="Terms"
        defaultValue="x"
        onChange={vi.fn()}
        onSelect={vi.fn()}
      />,
    );
    const box = screen.getByRole("checkbox", { name: "Terms" });
    expect(box).not.toHaveAttribute("defaultvalue");
    expect(box).not.toHaveAttribute("onchange");
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("bubbles a change from its form input, as Radix did", async () => {
    const changes: string[] = [];
    render(
      <form
        onChange={(event) => {
          const input = event.target;
          if (input instanceof HTMLInputElement) {
            changes.push(`${input.name}:${input.checked}`);
          }
        }}
      >
        <Checkbox aria-label="Terms" name="terms" />
      </form>,
    );
    const box = screen.getByRole("checkbox", { name: "Terms" });
    fireEvent.click(box);
    await waitFor(() => {
      expect(changes).toEqual(["terms:true"]);
    });
    fireEvent.click(box);
    await waitFor(() => {
      expect(changes).toEqual(["terms:true", "terms:false"]);
    });
  });

  it("toggles once when its single child is not a form control", async () => {
    render(
      <Checkbox aria-label="Terms" asChild name="terms">
        <span />
      </Checkbox>,
    );
    const box = screen.getByRole("checkbox", { name: "Terms" });
    fireEvent.click(box);
    await Promise.resolve();
    expect(box).toHaveAttribute("data-state", "checked");
  });

  it.each([
    [undefined, "on"],
    ["yes", "yes"],
    [1, "1"],
    [["a", "b"], "a,b"],
  ])("writes the value %j on the button as %j", (value, text) => {
    render(<Checkbox aria-label="Terms" value={value} />);
    expect(screen.getByRole("checkbox", { name: "Terms" })).toHaveAttribute(
      "value",
      text,
    );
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

describe("Checkbox clicks inside a form", () => {
  it("lets an ancestor hear one click and the form one change", async () => {
    const handleClick = vi.fn();
    const handleChange = vi.fn();
    render(
      <form onChange={handleChange}>
        <div onClick={handleClick} role="presentation">
          <Checkbox aria-label="Terms" name="terms" />
        </div>
      </form>,
    );

    fireEvent.click(screen.getByRole("checkbox", { name: "Terms" }));

    await waitFor(() => {
      expect(handleChange).toHaveBeenCalledTimes(1);
    });
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it("keeps a click the app stops from reaching an ancestor", async () => {
    const handleClick = vi.fn();
    const handleChange = vi.fn();
    render(
      <form onChange={handleChange}>
        <div onClick={handleClick} role="presentation">
          <Checkbox
            aria-label="Terms"
            name="terms"
            onClick={(event) => {
              event.stopPropagation();
            }}
          />
        </div>
      </form>,
    );
    const box = screen.getByRole("checkbox", { name: "Terms" });

    fireEvent.click(box);

    await waitFor(() => {
      expect(box).toHaveAttribute("aria-checked", "true");
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(handleClick).not.toHaveBeenCalled();
    expect(handleChange).not.toHaveBeenCalled();
  });

  it("leaves the click alone outside a form, as Radix did", async () => {
    const handleClick = vi.fn();
    const handleChange = vi.fn();
    render(
      <div onChange={handleChange} onClick={handleClick} role="presentation">
        <Checkbox aria-label="Terms" name="terms" />
      </div>,
    );
    const box = screen.getByRole("checkbox", { name: "Terms" });

    fireEvent.click(box);

    await waitFor(() => {
      expect(box).toHaveAttribute("aria-checked", "true");
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(handleClick).toHaveBeenCalledTimes(1);
    expect(handleChange).not.toHaveBeenCalled();
  });

  it("toggles once and tells the form once when the user clicks its label", async () => {
    const handleChange = vi.fn();
    const handleCheckedChange = vi.fn();
    render(
      <form onChange={handleChange}>
        <label htmlFor="terms">
          <Checkbox
            id="terms"
            name="terms"
            onCheckedChange={handleCheckedChange}
          />
          Terms
        </label>
      </form>,
    );

    fireEvent.click(screen.getByText("Terms"));

    await waitFor(() => {
      expect(handleChange).toHaveBeenCalledTimes(1);
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(handleCheckedChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("checkbox")).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });
});

describe("Checkbox Enter key, as in 0.3.0", () => {
  it.each([true, false])(
    "keeps Enter from submitting the form (submit button: %s)",
    (withButton) => {
      const handleSubmit = vi.fn((event: React.SyntheticEvent) => {
        event.preventDefault();
      });
      render(
        <form onSubmit={handleSubmit}>
          <Checkbox aria-label="Terms" />
          {withButton ? <button type="submit">Go</button> : null}
        </form>,
      );
      const box = screen.getByRole("checkbox", { name: "Terms" });

      const notPrevented = fireEvent.keyDown(box, { key: "Enter" });

      expect(handleSubmit).not.toHaveBeenCalled();
      expect(notPrevented).toBe(false);
      expect(box).toHaveAttribute("aria-checked", "false");
    },
  );

  it("lets the app's own key handler hear Enter", () => {
    const handleKeyDown = vi.fn();
    render(<Checkbox aria-label="Terms" onKeyDown={handleKeyDown} />);

    fireEvent.keyDown(screen.getByRole("checkbox", { name: "Terms" }), {
      key: "Enter",
    });

    expect(handleKeyDown).toHaveBeenCalledTimes(1);
  });

  it("leaves the other keys to the browser", () => {
    render(<Checkbox aria-label="Terms" />);

    expect(
      fireEvent.keyDown(screen.getByRole("checkbox", { name: "Terms" }), {
        key: " ",
      }),
    ).toBe(true);
  });
});
