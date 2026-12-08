import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type * as React from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { FOCUS_RING } from "../../../lib/focus-ring";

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

    expect(trigger).toHaveClass(...FOCUS_RING.split(" "));
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });

    expect(
      screen.getByRole("combobox", { name: "Search options" }),
    ).toHaveClass(...FOCUS_RING.split(" "));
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
    const list = screen.getByRole("listbox");

    await waitFor(() => {
      expect(list).toHaveFocus();
    });
    expect(list).toHaveClass(
      "focus-visible:ring-2",
      "focus-visible:ring-inset",
      "focus-visible:ring-ring",
    );
    expect(screen.getByRole("dialog")).not.toHaveClass(
      "has-[[cmdk-list]:focus-visible]:ring-2",
    );
  });
});

const KEY_OPTIONS = [
  { label: "React", value: "react" },
  { disabled: true, label: "Svelte", value: "svelte" },
  { label: "Vue", value: "vue" },
  { label: "Solid", value: "solid" },
];

/** Opens a MultiSelect without search from the keyboard; returns its focused list. */
async function openWithoutSearch(
  props: Partial<React.ComponentProps<typeof MultiSelect>> = {},
) {
  render(<MultiSelect options={KEY_OPTIONS} {...props} />);
  const trigger = screen.getByRole("combobox");
  trigger.focus();
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  const list = screen.getByRole("listbox");
  await waitFor(() => {
    expect(list).toHaveFocus();
  });
  return list;
}

async function expectActive(list: HTMLElement, name: string) {
  const option = screen.getByRole("option", { name });
  await waitFor(() => {
    expect(option).toHaveAttribute("data-selected", "true");
  });
  expect(list).toHaveAttribute("aria-activedescendant", option.id);
}

describe("MultiSelect without search, from the keyboard (#960)", () => {
  it("highlights the first option when it opens", async () => {
    const list = await openWithoutSearch();
    await expectActive(list, "React");
  });

  it("moves the highlight with ArrowDown and ArrowUp, skipping disabled options", async () => {
    const list = await openWithoutSearch();
    await expectActive(list, "React");

    fireEvent.keyDown(list, { key: "ArrowDown" });
    await expectActive(list, "Vue");
    fireEvent.keyDown(list, { key: "ArrowDown" });
    await expectActive(list, "Solid");
    fireEvent.keyDown(list, { key: "ArrowDown" });
    await expectActive(list, "Solid");
    fireEvent.keyDown(list, { key: "ArrowUp" });
    await expectActive(list, "Vue");
    fireEvent.keyDown(list, { key: "ArrowUp" });
    await expectActive(list, "React");
  });

  it("jumps to the first and last option with Home and End", async () => {
    const list = await openWithoutSearch();

    fireEvent.keyDown(list, { key: "End" });
    await expectActive(list, "Solid");
    fireEvent.keyDown(list, { key: "Home" });
    await expectActive(list, "React");
  });

  it("toggles the highlighted option with Enter and Space", async () => {
    const onValueChange = vi.fn();
    const list = await openWithoutSearch({ onValueChange });

    fireEvent.keyDown(list, { key: "ArrowDown" });
    await expectActive(list, "Vue");
    fireEvent.keyDown(list, { key: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith(["vue"]);
    await waitFor(() => {
      expect(screen.getByRole("option", { name: "Vue" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
    });

    fireEvent.keyDown(list, { key: " " });
    expect(onValueChange).toHaveBeenLastCalledWith([]);
    expect(list).toHaveFocus();
  });

  it("closes with Escape and gives focus back to the trigger", async () => {
    const onOpenChange = vi.fn();
    const list = await openWithoutSearch({ onOpenChange });

    fireEvent.keyDown(list, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    });
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    await waitFor(() => {
      expect(screen.getByRole("combobox")).toHaveFocus();
    });
  });

  it("names the focused list after the MultiSelect label", async () => {
    await openWithoutSearch({ "aria-label": "Frameworks" });
    expect(screen.getByRole("listbox", { name: "Frameworks" })).toHaveFocus();
  });

  it.each([
    [
      "every option is disabled",
      KEY_OPTIONS.map((o) => ({ ...o, disabled: true })),
    ],
    ["there are no options", []],
  ])("keeps the page still on list keys when %s", async (_case, options) => {
    const onValueChange = vi.fn();
    const list = await openWithoutSearch({ onValueChange, options });

    const passed = [" ", "Enter", "ArrowDown", "ArrowUp", "Home", "End"].filter(
      (key) => fireEvent.keyDown(list, { key }),
    );
    expect(passed).toEqual([]);
    expect(fireEvent.keyDown(list, { key: "a" })).toBe(true);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("reaches each option when two share a label (#1010)", async () => {
    const onValueChange = vi.fn();
    const list = await openWithoutSearch({
      onValueChange,
      options: [
        { label: "Alpha", value: "a1" },
        { label: "Alpha", value: "a2" },
        { label: "Beta", value: "b" },
      ],
    });
    const [first, second] = screen.getAllByRole("option", { name: "Alpha" });
    const beta = screen.getByRole("option", { name: "Beta" });
    expect(first?.id).not.toBe(second?.id);
    expect(list).toHaveAttribute("aria-activedescendant", first?.id);

    fireEvent.keyDown(list, { key: "ArrowDown" });
    await waitFor(() => {
      expect(list).toHaveAttribute("aria-activedescendant", second?.id);
    });
    expect(second).toHaveAttribute("data-selected", "true");
    expect(first).not.toHaveAttribute("data-selected", "true");
    fireEvent.keyDown(list, { key: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith(["a2"]);

    fireEvent.keyDown(list, { key: "ArrowDown" });
    await waitFor(() => {
      expect(list).toHaveAttribute("aria-activedescendant", beta.id);
    });
    fireEvent.keyDown(list, { key: "ArrowUp" });
    await waitFor(() => {
      expect(list).toHaveAttribute("aria-activedescendant", second?.id);
    });
    fireEvent.keyDown(list, { key: "Home" });
    fireEvent.keyDown(list, { key: "ArrowDown" });
    await waitFor(() => {
      expect(list).toHaveAttribute("aria-activedescendant", second?.id);
    });
    fireEvent.keyDown(list, { key: "End" });
    await waitFor(() => {
      expect(list).toHaveAttribute("aria-activedescendant", beta.id);
    });
  });

  it("leaves the searchable list to its search field", async () => {
    render(<MultiSelect defaultOpen options={KEY_OPTIONS} searchable />);
    const list = screen.getByRole("listbox");

    expect(list).not.toHaveAttribute("tabindex");
    expect(list).not.toHaveAttribute("aria-activedescendant");

    const search = screen.getByRole("combobox", { name: "Search options" });
    search.focus();
    fireEvent.keyDown(search, { key: "End" });
    const solid = screen.getByRole("option", { name: "Solid" });
    await waitFor(() => {
      expect(search).toHaveAttribute("aria-activedescendant", solid.id);
    });
  });
});

const TYPE_OPTIONS = [
  { label: "Apple", value: "apple" },
  { label: "Banana", value: "banana" },
  { label: "Blueberry", value: "blueberry" },
  { disabled: true, label: "Cherry", value: "cherry" },
  { label: "Avocado", value: "avocado" },
  { label: "Dragon fruit", value: "dragon" },
  { label: "Date", value: "date" },
];

describe("MultiSelect without search, typeahead (#1010)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("jumps to the next option starting with a typed letter, wrapping and cycling", async () => {
    const list = await openWithoutSearch({ options: TYPE_OPTIONS });

    expect(fireEvent.keyDown(list, { key: "b" })).toBe(false);
    await expectActive(list, "Banana");
    fireEvent.keyDown(list, { key: "b" });
    await expectActive(list, "Blueberry");
    fireEvent.keyDown(list, { key: "b" });
    await expectActive(list, "Banana");
  });

  it("wraps around past the end of the list, and skips disabled options", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const list = await openWithoutSearch({ options: TYPE_OPTIONS });

    fireEvent.keyDown(list, { key: "End" });
    await expectActive(list, "Date");
    fireEvent.keyDown(list, { key: "A" });
    await expectActive(list, "Apple");
    vi.advanceTimersByTime(600);
    fireEvent.keyDown(list, { key: "c" });
    await expectActive(list, "Apple");
  });

  it("builds a prefix from keys typed within 500 ms, and starts over after", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const list = await openWithoutSearch({ options: TYPE_OPTIONS });

    fireEvent.keyDown(list, { key: "d" });
    await expectActive(list, "Dragon fruit");
    fireEvent.keyDown(list, { key: "a" });
    await expectActive(list, "Date");

    vi.advanceTimersByTime(600);
    fireEvent.keyDown(list, { key: "a" });
    await expectActive(list, "Apple");
  });

  it("ignores letters typed with Ctrl, Alt or Meta", async () => {
    const list = await openWithoutSearch({ options: TYPE_OPTIONS });

    const passed = ["ctrlKey", "altKey", "metaKey"].map((modifier) =>
      fireEvent.keyDown(list, { key: "b", [modifier]: true }),
    );
    expect(passed).toEqual([true, true, true]);
    await expectActive(list, "Apple");
  });

  it("keeps Space as a toggle, unless it continues a typed prefix", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onValueChange = vi.fn();
    const list = await openWithoutSearch({
      onValueChange,
      options: TYPE_OPTIONS,
    });

    fireEvent.keyDown(list, { key: " " });
    expect(onValueChange).toHaveBeenLastCalledWith(["apple"]);

    expect(
      ["d", "r", "a", "g", "o", "n", " ", "f"].map((key) =>
        fireEvent.keyDown(list, { key }),
      ),
    ).not.toContain(true);
    await expectActive(list, "Dragon fruit");
    expect(onValueChange).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(600);
    fireEvent.keyDown(list, { key: "b" });
    await expectActive(list, "Banana");
    fireEvent.keyDown(list, { key: " " });
    expect(onValueChange).toHaveBeenLastCalledWith(["apple", "banana"]);
  });
});
