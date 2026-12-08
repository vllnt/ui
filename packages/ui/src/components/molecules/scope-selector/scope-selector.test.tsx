import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FOCUS_RING } from "../../../lib/focus-ring";

import { ScopeSelector } from "./scope-selector";

const nodes = [
  {
    children: [
      {
        children: [
          { id: "prod-us", label: "US East" },
          { id: "prod-eu", label: "EU West" },
        ],
        id: "production",
        label: "Production",
      },
      {
        children: [{ id: "staging-us", label: "US East" }],
        id: "staging",
        label: "Staging",
      },
    ],
    id: "environments",
    label: "Environments",
  },
  {
    children: [
      { id: "team-growth", label: "Growth" },
      { id: "team-data", label: "Data" },
    ],
    id: "teams",
    label: "Teams",
  },
];

describe("ScopeSelector", () => {
  it("renders the placeholder before a scope is selected", () => {
    render(<ScopeSelector nodes={nodes} placeholder="Pick a scope" />);

    expect(
      screen.getByRole("button", { name: /pick a scope/i }),
    ).toBeInTheDocument();
  });

  it("allows browsing nested scopes and selecting a leaf", () => {
    const handleValueChange = vi.fn();
    render(<ScopeSelector nodes={nodes} onValueChange={handleValueChange} />);

    const trigger = screen.getByRole("button", { name: /select scope/i });
    expect(trigger).toHaveClass(FOCUS_RING);
    fireEvent.click(trigger);
    expect(screen.getByRole("textbox")).toHaveClass(FOCUS_RING);
    expect(screen.getByRole("dialog")).toHaveClass(FOCUS_RING);

    const options = [/environments/i, /production/i, /eu west/i];
    options.forEach((name) => {
      const button = screen.getByRole("button", { name });
      expect(button).toHaveClass(FOCUS_RING);
      fireEvent.click(button);
    });

    expect(handleValueChange).toHaveBeenCalledWith(
      expect.objectContaining({
        node: expect.objectContaining({ id: "prod-eu", label: "EU West" }),
      }),
    );
    expect(
      screen.getByRole("button", {
        name: /environments \/ production \/ eu west/i,
      }),
    ).toBeInTheDocument();
  });

  it("filters scopes from search", () => {
    render(<ScopeSelector nodes={nodes} />);

    fireEvent.click(screen.getByRole("button", { name: /select scope/i }));
    fireEvent.change(screen.getByPlaceholderText("Search scopes..."), {
      target: { value: "growth" },
    });

    expect(screen.getByRole("button", { name: /growth/i })).toHaveClass(
      FOCUS_RING,
    );
    expect(
      screen.queryByRole("button", { name: /production/i }),
    ).not.toBeInTheDocument();
  });
});

describe("ScopeSelector open state", () => {
  it("starts open with defaultOpen", () => {
    render(<ScopeSelector defaultOpen nodes={nodes} />);
    const options = [/environments/i, /^teams$/i];
    options.forEach((name) => {
      expect(screen.getByRole("button", { name })).toHaveClass(FOCUS_RING);
    });

    fireEvent.click(screen.getByRole("button", { name: /environments/i }));
    expect(screen.getByRole("button", { name: /staging/i })).toHaveClass(
      FOCUS_RING,
    );
    expect(screen.getByRole("button", { name: "Back" })).toHaveClass(
      FOCUS_RING,
    );
  });

  it("reports open changes and follows `open` when controlled", () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <ScopeSelector nodes={nodes} onOpenChange={onOpenChange} open={false} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /select scope/i }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(
      screen.queryByRole("button", { name: /environments/i }),
    ).not.toBeInTheDocument();

    rerender(<ScopeSelector nodes={nodes} onOpenChange={onOpenChange} open />);
    expect(
      screen.getByRole("button", { name: /environments/i }),
    ).toBeInTheDocument();
  });
});
