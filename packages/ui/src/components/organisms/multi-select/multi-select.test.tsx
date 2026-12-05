import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type * as React from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { MultiSelect } from "./multi-select";

const OPTIONS = [
  { label: "React", value: "react" },
  { label: "Vue", value: "vue" },
  { disabled: true, label: "Svelte", value: "svelte" },
];

class ResizeObserverMock {
  observe() {
    return;
  }

  disconnect() {
    return;
  }

  unobserve() {
    return;
  }
}

beforeAll(() => {
  if (window.ResizeObserver === undefined) {
    Object.defineProperty(window, "ResizeObserver", {
      configurable: true,
      value: ResizeObserverMock,
      writable: true,
    });
  }

  if (HTMLElement.prototype.scrollIntoView === undefined) {
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: vi.fn(),
      writable: true,
    });
  }
});

describe("MultiSelect", () => {
  it("supports uncontrolled selection and displays the selected value", () => {
    render(
      <MultiSelect
        defaultValue={["react"]}
        options={OPTIONS}
        placeholder="Pick frameworks"
      />,
    );

    expect(screen.getByRole("combobox")).toHaveTextContent("React");

    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: "Vue" }));

    expect(screen.getByRole("combobox")).toHaveTextContent("React");
    expect(screen.getByRole("combobox")).toHaveTextContent("Vue");
  });

  it("supports controlled selection via onValueChange", () => {
    const handleValueChange = vi.fn();

    render(
      <MultiSelect
        onValueChange={handleValueChange}
        options={OPTIONS}
        value={["react"]}
      />,
    );

    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: "Vue" }));

    expect(handleValueChange).toHaveBeenCalledWith(["react", "vue"]);
    expect(screen.getByRole("combobox")).not.toHaveTextContent("Vue");
  });

  it("prevents interaction when disabled", () => {
    render(<MultiSelect disabled options={OPTIONS} />);

    const trigger = screen.getByRole("combobox");

    expect(trigger).toBeDisabled();

    fireEvent.click(trigger);

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("opens from the keyboard and exposes multi-select accessibility state", () => {
    render(<MultiSelect options={OPTIONS} searchable />);

    const trigger = screen.getByRole("combobox");

    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("listbox")).toHaveAttribute(
      "aria-multiselectable",
      "true",
    );

    const selectedOption = screen.getByRole("option", { name: "React" });
    const disabledOption = screen.getByRole("option", { name: "Svelte" });

    fireEvent.click(selectedOption);

    expect(selectedOption).toHaveAttribute("aria-selected", "true");
    expect(disabledOption).toHaveAttribute("aria-disabled", "true");
  });

  it.each(["Enter", " ", "ArrowDown"])("opens from the %j key", (key) => {
    render(<MultiSelect options={OPTIONS} />);
    const trigger = screen.getByRole("combobox");

    fireEvent.keyDown(trigger, { key });

    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("stays closed when the caller's onKeyDown prevents the default", () => {
    const onKeyDown = vi.fn((event: React.KeyboardEvent) => {
      event.preventDefault();
    });
    render(<MultiSelect onKeyDown={onKeyDown} options={OPTIONS} />);
    const trigger = screen.getByRole("combobox");

    fireEvent.keyDown(trigger, { key: "Enter" });

    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("ignores keys when disabled, and keys that do not open it", () => {
    const onKeyDown = vi.fn();
    const { unmount } = render(
      <MultiSelect disabled onKeyDown={onKeyDown} options={OPTIONS} />,
    );
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("combobox")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    unmount();

    render(<MultiSelect options={OPTIONS} />);
    const trigger = screen.getByRole("combobox");
    ["a", "Tab", "ArrowUp", "Escape"].forEach((key) => {
      fireEvent.keyDown(trigger, { key });
    });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("names its popover dialog after the trigger label or popoverLabel", () => {
    const { unmount } = render(
      <MultiSelect aria-label="Frameworks" options={OPTIONS} />,
    );
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Frameworks" }), {
      key: "ArrowDown",
    });
    expect(
      screen.getByRole("dialog", { name: "Frameworks" }),
    ).toBeInTheDocument();
    unmount();

    render(
      <MultiSelect
        aria-label="Frameworks"
        options={OPTIONS}
        popoverLabel="Choose frameworks"
      />,
    );
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
    expect(
      screen.getByRole("dialog", { name: "Choose frameworks" }),
    ).toBeInTheDocument();
  });
});

describe("MultiSelect open state", () => {
  it("starts open with defaultOpen", () => {
    render(<MultiSelect defaultOpen options={OPTIONS} />);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });

  it("names the search field, with a default and a custom label", () => {
    const { unmount } = render(
      <MultiSelect defaultOpen options={OPTIONS} searchable />,
    );
    expect(document.querySelector("[cmdk-input]")).toHaveAccessibleName(
      "Search options",
    );
    unmount();

    render(
      <MultiSelect
        defaultOpen
        options={OPTIONS}
        searchable
        searchAriaLabel="Rechercher un framework"
        searchPlaceholder="Rechercher..."
      />,
    );
    expect(document.querySelector("[cmdk-input]")).toHaveAccessibleName(
      "Rechercher un framework",
    );
  });

  it("reports open changes and follows `open` when controlled", () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <MultiSelect
        onOpenChange={onOpenChange}
        open={false}
        options={OPTIONS}
      />,
    );
    fireEvent.click(screen.getByRole("combobox"));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    rerender(
      <MultiSelect onOpenChange={onOpenChange} open options={OPTIONS} />,
    );
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });
});

describe("MultiSelect selection and highlight", () => {
  it("keeps aria-selected on the picks while the highlight moves (#951)", async () => {
    render(<MultiSelect defaultOpen options={OPTIONS} searchable />);
    const react = screen.getByRole("option", { name: "React" });
    const vue = screen.getByRole("option", { name: "Vue" });
    const search = screen.getByRole("combobox", { name: "Search options" });
    search.focus();
    await waitFor(() => {
      expect(react).toHaveAttribute("data-selected", "true");
    });

    fireEvent.click(react);
    fireEvent.keyDown(search, { key: "ArrowDown" });
    await waitFor(() => {
      expect(vue).toHaveAttribute("data-selected", "true");
    });
    await waitFor(() => {
      expect(react).toHaveAttribute("aria-selected", "true");
    });
    expect(vue).toHaveAttribute("aria-selected", "false");

    fireEvent.click(vue);
    fireEvent.click(react);
    fireEvent.pointerMove(react);
    await waitFor(() => {
      expect(react).toHaveAttribute("data-selected", "true");
    });
    await waitFor(() => {
      expect(vue).toHaveAttribute("aria-selected", "true");
    });
    expect(react).toHaveAttribute("aria-selected", "false");
  });

  it("draws a focus ring on the open list when it takes focus itself (#952)", async () => {
    render(<MultiSelect options={OPTIONS} />);
    const trigger = screen.getByRole("combobox");
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    const panel = screen.getByRole("dialog");

    await waitFor(() => {
      expect(panel).toHaveFocus();
    });
    expect(panel).toHaveClass(
      "focus-visible:ring-2",
      "focus-visible:ring-ring",
    );
  });
});
