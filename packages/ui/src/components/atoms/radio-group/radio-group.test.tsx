import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type * as React from "react";
import { useForm } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";

import { RadioGroup, RadioGroupItem } from "./radio-group";

describe("RadioGroup", () => {
  it("renders a visible root that merges className and forwards ref", () => {
    const ref = { current: null };
    const { container } = render(
      <RadioGroup className="custom-class" ref={ref} />,
    );
    expect(container.firstChild).toBeVisible();
    expect(container.firstChild).toHaveClass("custom-class");
    expect(ref.current).toBeInstanceOf(HTMLElement);
  });
});

describe("RadioGroup Radix-compatible API", () => {
  const renderGroup = (props: React.ComponentProps<typeof RadioGroup> = {}) =>
    render(
      <RadioGroup aria-label="Plan" {...props}>
        <RadioGroupItem aria-label="Free" value="free" />
        <RadioGroupItem aria-label="Pro" value="pro" />
      </RadioGroup>,
    );

  it("mirrors the checked state in data-state on the items", () => {
    renderGroup({ defaultValue: "free" });
    const free = screen.getByRole("radio", { name: "Free" });
    const pro = screen.getByRole("radio", { name: "Pro" });
    expect(free).toHaveAttribute("data-state", "checked");
    expect(pro).toHaveAttribute("data-state", "unchecked");
    fireEvent.click(pro);
    expect(free).toHaveAttribute("data-state", "unchecked");
    expect(pro).toHaveAttribute("data-state", "checked");
  });

  it("calls onValueChange with the chosen string", () => {
    const handleChange = vi.fn();
    renderGroup({ onValueChange: handleChange });
    fireEvent.click(screen.getByRole("radio", { name: "Pro" }));
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledWith("pro");
  });

  it("names its orientation for assistive tech and styling", () => {
    renderGroup({ orientation: "horizontal" });
    const group = screen.getByRole("radiogroup", { name: "Plan" });
    expect(group).toHaveAttribute("aria-orientation", "horizontal");
    expect(group).toHaveAttribute("data-orientation", "horizontal");
  });
});

function renderPlan(props: React.ComponentProps<typeof RadioGroup> = {}) {
  return render(
    <RadioGroup aria-label="Plan" {...props}>
      <RadioGroupItem aria-label="Free" value="free" />
      <RadioGroupItem aria-label="Pro" value="pro" />
    </RadioGroup>,
  );
}

describe("RadioGroup 0.3.0 API", () => {
  it("renders its single child as the group with asChild", () => {
    render(
      <RadioGroup asChild>
        <section aria-label="Plan" data-testid="group">
          <RadioGroupItem aria-label="Free" value="free" />
        </section>
      </RadioGroup>,
    );
    const group = screen.getByTestId("group");
    expect(group.tagName).toBe("SECTION");
    expect(group).toHaveAttribute("role", "radiogroup");
    expect(screen.getByRole("radio", { name: "Free" })).toBeInTheDocument();
  });

  it("renders its single child as the item with asChild", () => {
    render(
      <RadioGroup aria-label="Plan">
        <RadioGroupItem aria-label="Free" asChild value="free">
          <span data-testid="item" />
        </RadioGroupItem>
      </RadioGroup>,
    );
    const item = screen.getByRole("radio", { name: "Free" });
    expect(item.tagName).toBe("SPAN");
    fireEvent.click(item);
    expect(item).toHaveAttribute("data-state", "checked");
  });

  it("disables every item natively when the group is disabled", () => {
    const handleChange = vi.fn();
    renderPlan({ disabled: true, onValueChange: handleChange });
    const items = screen.getAllByRole("radio");
    expect(items).toHaveLength(2);
    expect(items.map((item) => item.hasAttribute("disabled"))).toEqual([
      true,
      true,
    ]);
    expect(
      items.every((item) => item.classList.contains("disabled:opacity-50")),
    ).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Pro" }));
    expect(handleChange).not.toHaveBeenCalled();
  });

  it("makes the group required in a form when an item is required", () => {
    const { container } = render(
      <form>
        <RadioGroup aria-label="Plan" name="plan">
          <RadioGroupItem aria-label="Free" required value="free" />
          <RadioGroupItem aria-label="Pro" value="pro" />
        </RadioGroup>
      </form>,
    );
    const form = container.querySelector("form");
    expect(form?.checkValidity()).toBe(false);
    fireEvent.click(screen.getByRole("radio", { name: "Pro" }));
    expect(form?.checkValidity()).toBe(true);
  });

  it("ignores item checked: the group value decides", () => {
    render(
      <RadioGroup aria-label="Plan" defaultValue="free">
        <RadioGroupItem aria-label="Free" checked={false} value="free" />
        <RadioGroupItem aria-label="Pro" checked value="pro" />
      </RadioGroup>,
    );
    const free = screen.getByRole("radio", { name: "Free" });
    const pro = screen.getByRole("radio", { name: "Pro" });
    expect(free).toHaveAttribute("data-state", "checked");
    expect(pro).toHaveAttribute("data-state", "unchecked");
    expect(pro).not.toHaveAttribute("checked");
    fireEvent.click(pro);
    expect(free).toHaveAttribute("data-state", "unchecked");
    expect(pro).toHaveAttribute("data-state", "checked");
  });

  it("writes each item's value on its button, as Radix did", () => {
    const { container } = renderPlan();
    expect(
      [...container.querySelectorAll("button[role='radio']")].map((button) =>
        button.getAttribute("value"),
      ),
    ).toEqual(["free", "pro"]);
    expect(screen.getByRole("radio", { name: "Pro" })).toBe(
      container.querySelector("button[value='pro']"),
    );
  });

  it("accepts children on an item without asChild and ignores them", () => {
    render(
      <RadioGroup aria-label="Plan">
        <RadioGroupItem aria-label="Free" value="free">
          ignored
        </RadioGroupItem>
      </RadioGroup>,
    );
    expect(screen.queryByText("ignored")).toBeNull();
  });
});

describe("RadioGroup as a form control", () => {
  it("bubbles a change from the chosen item's input to the group's onChange", async () => {
    const changes: string[] = [];
    render(
      <form>
        <RadioGroup
          aria-label="Plan"
          name="plan"
          onChange={(event) => {
            const input = event.target;
            if (input instanceof HTMLInputElement) {
              changes.push(`${input.name}=${input.value}:${input.checked}`);
            }
          }}
        >
          <RadioGroupItem aria-label="Free" value="free" />
          <RadioGroupItem aria-label="Pro" value="pro" />
        </RadioGroup>
      </form>,
    );
    fireEvent.click(screen.getByRole("radio", { name: "Pro" }));
    await waitFor(() => {
      expect(changes).toEqual(["plan=pro:true"]);
    });
    fireEvent.click(screen.getByRole("radio", { name: "Free" }));
    await waitFor(() => {
      expect(changes).toEqual(["plan=pro:true", "plan=free:true"]);
    });
  });

  it("bubbles a change to a form's onChange", async () => {
    const changes: string[] = [];
    render(
      <form
        onChange={(event) => {
          const input = event.target;
          if (input instanceof HTMLInputElement) {
            changes.push(`${input.name}=${input.value}`);
          }
        }}
      >
        <RadioGroup aria-label="Plan" name="plan">
          <RadioGroupItem aria-label="Free" value="free" />
          <RadioGroupItem aria-label="Pro" value="pro" />
        </RadioGroup>
      </form>,
    );
    fireEvent.click(screen.getByRole("radio", { name: "Pro" }));
    await waitFor(() => {
      expect(changes).toEqual(["plan=pro"]);
    });
  });

  it("does not change when the group is disabled", async () => {
    const handleChange = vi.fn();
    renderPlan({ disabled: true, name: "plan", onChange: handleChange });
    fireEvent.click(screen.getByRole("radio", { name: "Pro" }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(handleChange).not.toHaveBeenCalled();
  });

  it("feeds react-hook-form's register()", async () => {
    const seen: string[] = [];
    function PlanForm() {
      const { register } = useForm({ defaultValues: { plan: "free" } });
      return (
        <form>
          <RadioGroup
            aria-label="Plan"
            defaultValue="free"
            {...register("plan", {
              onChange: (event: { target: HTMLInputElement }) => {
                seen.push(`${event.target.name}=${event.target.value}`);
              },
            })}
          >
            <RadioGroupItem aria-label="Free" value="free" />
            <RadioGroupItem aria-label="Pro" value="pro" />
          </RadioGroup>
        </form>
      );
    }
    render(<PlanForm />);
    fireEvent.click(screen.getByRole("radio", { name: "Pro" }));
    await waitFor(() => {
      expect(seen).toEqual(["plan=pro"]);
    });
  });
});

describe("RadioGroup clicks inside a form", () => {
  it("lets an ancestor hear one click and the form one change", async () => {
    const handleClick = vi.fn();
    const handleChange = vi.fn();
    render(
      <form onChange={handleChange}>
        <div onClick={handleClick} role="presentation">
          <RadioGroup aria-label="Plan" name="plan">
            <RadioGroupItem aria-label="Free" value="free" />
            <RadioGroupItem aria-label="Pro" value="pro" />
          </RadioGroup>
        </div>
      </form>,
    );

    fireEvent.click(screen.getByRole("radio", { name: "Pro" }));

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
          <RadioGroup aria-label="Plan" name="plan">
            <RadioGroupItem aria-label="Free" value="free" />
            <RadioGroupItem
              aria-label="Pro"
              onClick={(event) => {
                event.stopPropagation();
              }}
              value="pro"
            />
          </RadioGroup>
        </div>
      </form>,
    );
    const pro = screen.getByRole("radio", { name: "Pro" });

    fireEvent.click(pro);

    await waitFor(() => {
      expect(pro).toHaveAttribute("aria-checked", "true");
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
        <RadioGroup aria-label="Plan" name="plan">
          <RadioGroupItem aria-label="Free" value="free" />
          <RadioGroupItem aria-label="Pro" value="pro" />
        </RadioGroup>
      </div>,
    );
    const pro = screen.getByRole("radio", { name: "Pro" });

    fireEvent.click(pro);

    await waitFor(() => {
      expect(pro).toHaveAttribute("aria-checked", "true");
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(handleClick).toHaveBeenCalledTimes(1);
    expect(handleChange).not.toHaveBeenCalled();
  });

  it("tells an ancestor nothing when the user clicks a radio that is already checked", async () => {
    const handleClick = vi.fn();
    const handleChange = vi.fn();
    render(
      <form onChange={handleChange}>
        <div onClick={handleClick} role="presentation">
          <RadioGroup aria-label="Plan" defaultValue="free" name="plan">
            <RadioGroupItem aria-label="Free" value="free" />
            <RadioGroupItem aria-label="Pro" value="pro" />
          </RadioGroup>
        </div>
      </form>,
    );

    fireEvent.click(screen.getByRole("radio", { name: "Free" }));

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(handleClick).not.toHaveBeenCalled();
    expect(handleChange).not.toHaveBeenCalled();
  });

  it("does not let a stopped click on a checked radio silence a later keyboard change", async () => {
    const handleChange = vi.fn();
    render(
      <form onChange={handleChange}>
        <RadioGroup aria-label="Plan" defaultValue="free" name="plan">
          <RadioGroupItem
            aria-label="Free"
            onClick={(event) => {
              event.stopPropagation();
            }}
            value="free"
          />
          <RadioGroupItem aria-label="Pro" value="pro" />
        </RadioGroup>
      </form>,
    );
    const free = screen.getByRole("radio", { name: "Free" });
    const pro = screen.getByRole("radio", { name: "Pro" });

    fireEvent.click(free);
    fireEvent.click(pro);
    await waitFor(() => {
      expect(handleChange).toHaveBeenCalledTimes(1);
    });
    pro.focus();
    fireEvent.keyDown(pro, { key: "ArrowUp" });

    await waitFor(() => {
      expect(free).toHaveAttribute("aria-checked", "true");
    });
    await waitFor(() => {
      expect(handleChange).toHaveBeenCalledTimes(2);
    });
  });

  it("toggles once and tells the form once when the user clicks a radio's label", async () => {
    const handleChange = vi.fn();
    const handleValueChange = vi.fn();
    render(
      <form onChange={handleChange}>
        <RadioGroup
          aria-label="Plan"
          name="plan"
          onValueChange={handleValueChange}
        >
          <label htmlFor="plan-free">
            <RadioGroupItem id="plan-free" value="free" />
            Free
          </label>
          <label htmlFor="plan-pro">
            <RadioGroupItem id="plan-pro" value="pro" />
            Pro
          </label>
        </RadioGroup>
      </form>,
    );

    fireEvent.click(screen.getByText("Pro"));

    await waitFor(() => {
      expect(handleChange).toHaveBeenCalledTimes(1);
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(handleValueChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole("radio")[1]).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });
});

describe("RadioGroup Enter key, as in 0.3.0", () => {
  it.each([true, false])(
    "keeps Enter from submitting the form (submit button: %s)",
    (withButton) => {
      const handleSubmit = vi.fn((event: React.SyntheticEvent) => {
        event.preventDefault();
      });
      render(
        <form onSubmit={handleSubmit}>
          <RadioGroup aria-label="Plan">
            <RadioGroupItem aria-label="Free" value="free" />
            <RadioGroupItem aria-label="Pro" value="pro" />
          </RadioGroup>
          {withButton ? <button type="submit">Go</button> : null}
        </form>,
      );
      const free = screen.getByRole("radio", { name: "Free" });

      const notPrevented = fireEvent.keyDown(free, { key: "Enter" });

      expect(handleSubmit).not.toHaveBeenCalled();
      expect(notPrevented).toBe(false);
      expect(free).toHaveAttribute("aria-checked", "false");
    },
  );

  it("lets the app's own key handler hear Enter", () => {
    const handleKeyDown = vi.fn();
    render(
      <RadioGroup aria-label="Plan">
        <RadioGroupItem
          aria-label="Free"
          onKeyDown={handleKeyDown}
          value="free"
        />
      </RadioGroup>,
    );

    fireEvent.keyDown(screen.getByRole("radio", { name: "Free" }), {
      key: "Enter",
    });

    expect(handleKeyDown).toHaveBeenCalledTimes(1);
  });
});
