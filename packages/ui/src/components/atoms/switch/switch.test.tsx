import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type * as React from "react";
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

  it("keeps the element props ui-sdk leaves out off the DOM and the console", () => {
    const warn = vi.spyOn(console, "error").mockImplementation(vi.fn());
    render(
      <Switch
        aria-label="Wifi"
        defaultValue="x"
        onChange={vi.fn()}
        onSelect={vi.fn()}
      />,
    );
    const toggle = screen.getByRole("switch", { name: "Wifi" });
    expect(toggle).not.toHaveAttribute("defaultvalue");
    expect(toggle).not.toHaveAttribute("onchange");
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("Switch as a form control", () => {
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
        <Switch aria-label="Wifi" name="wifi" />
      </form>,
    );
    const toggle = screen.getByRole("switch", { name: "Wifi" });
    fireEvent.click(toggle);
    await waitFor(() => {
      expect(changes).toEqual(["wifi:true"]);
    });
    fireEvent.click(toggle);
    await waitFor(() => {
      expect(changes).toEqual(["wifi:true", "wifi:false"]);
    });
  });

  it("does not bubble a change when the app flips it through `checked`", async () => {
    const changes: string[] = [];
    const { rerender } = render(
      <form onChange={() => changes.push("change")}>
        <Switch aria-label="Wifi" checked={false} name="wifi" />
      </form>,
    );
    rerender(
      <form onChange={() => changes.push("change")}>
        <Switch aria-label="Wifi" checked name="wifi" />
      </form>,
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(changes).toEqual([]);
  });

  it("toggles once when its single child is not a form control", async () => {
    render(
      <Switch aria-label="Wifi" asChild name="wifi">
        <span />
      </Switch>,
    );
    const toggle = screen.getByRole("switch", { name: "Wifi" });
    fireEvent.click(toggle);
    await Promise.resolve();
    expect(toggle).toHaveAttribute("data-state", "checked");
  });

  it.each([
    [undefined, "on"],
    ["beta", "beta"],
    [1, "1"],
    [["a", "b"], "a,b"],
  ])("writes the value %j on the button as %j", (value, text) => {
    render(<Switch aria-label="Wifi" value={value} />);
    expect(screen.getByRole("switch", { name: "Wifi" })).toHaveAttribute(
      "value",
      text,
    );
  });
});

describe("Switch clicks inside a form", () => {
  it("lets an ancestor hear one click and the form one change", async () => {
    const handleClick = vi.fn();
    const handleChange = vi.fn();
    render(
      <form onChange={handleChange}>
        <div onClick={handleClick} role="presentation">
          <Switch aria-label="Wifi" name="wifi" />
        </div>
      </form>,
    );

    fireEvent.click(screen.getByRole("switch", { name: "Wifi" }));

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
          <Switch
            aria-label="Wifi"
            name="wifi"
            onClick={(event) => {
              event.stopPropagation();
            }}
          />
        </div>
      </form>,
    );
    const toggle = screen.getByRole("switch", { name: "Wifi" });

    fireEvent.click(toggle);

    await waitFor(() => {
      expect(toggle).toHaveAttribute("aria-checked", "true");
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
        <Switch aria-label="Wifi" name="wifi" />
      </div>,
    );
    const toggle = screen.getByRole("switch", { name: "Wifi" });

    fireEvent.click(toggle);

    await waitFor(() => {
      expect(toggle).toHaveAttribute("aria-checked", "true");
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
        <label htmlFor="wifi">
          <Switch id="wifi" name="wifi" onCheckedChange={handleCheckedChange} />
          Wifi
        </label>
      </form>,
    );

    fireEvent.click(screen.getByText("Wifi"));

    await waitFor(() => {
      expect(handleChange).toHaveBeenCalledTimes(1);
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(handleCheckedChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  });
});

describe("Switch Enter key, as in 0.3.0", () => {
  it.each([true, false])(
    "flips on Enter and does not submit the form (submit button: %s)",
    (withButton) => {
      const handleSubmit = vi.fn((event: React.SyntheticEvent) => {
        event.preventDefault();
      });
      const handleCheckedChange = vi.fn();
      render(
        <form onSubmit={handleSubmit}>
          <Switch aria-label="Wifi" onCheckedChange={handleCheckedChange} />
          {withButton ? <button type="submit">Go</button> : null}
        </form>,
      );
      const toggle = screen.getByRole("switch", { name: "Wifi" });

      fireEvent.keyDown(toggle, { key: "Enter" });

      expect(handleSubmit).not.toHaveBeenCalled();
      expect(toggle).toHaveAttribute("aria-checked", "true");
      expect(handleCheckedChange).toHaveBeenCalledTimes(1);
    },
  );

  it("lets the app's own key handler hear Enter first and stop it", () => {
    const handleSubmit = vi.fn((event: React.SyntheticEvent) => {
      event.preventDefault();
    });
    const handleKeyDown = vi.fn((event: React.KeyboardEvent) => {
      event.preventDefault();
    });
    render(
      <form onSubmit={handleSubmit}>
        <Switch aria-label="Wifi" onKeyDown={handleKeyDown} />
        <button type="submit">Go</button>
      </form>,
    );
    const toggle = screen.getByRole("switch", { name: "Wifi" });

    fireEvent.keyDown(toggle, { key: "Enter" });

    expect(handleKeyDown).toHaveBeenCalledTimes(1);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(handleSubmit).not.toHaveBeenCalled();
  });

  it("does nothing on Enter when its single child is not a button", () => {
    const handleSubmit = vi.fn((event: React.SyntheticEvent) => {
      event.preventDefault();
    });
    render(
      <form onSubmit={handleSubmit}>
        <Switch aria-label="Wifi" asChild>
          <span />
        </Switch>
        <button type="submit">Go</button>
      </form>,
    );
    const toggle = screen.getByRole("switch", { name: "Wifi" });

    fireEvent.keyDown(toggle, { key: "Enter" });

    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(handleSubmit).not.toHaveBeenCalled();
  });
});
