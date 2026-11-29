import { fireEvent, render, screen } from "@testing-library/react";
import type * as React from "react";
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
        <RadioGroupItem aria-label="Free" value="free" />
        <RadioGroupItem aria-label="Pro" checked value="pro" />
      </RadioGroup>,
    );
    const pro = screen.getByRole("radio", { name: "Pro" });
    expect(pro).toHaveAttribute("data-state", "unchecked");
    expect(pro).not.toHaveAttribute("checked");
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
