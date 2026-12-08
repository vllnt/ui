import * as React from "react";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FOCUS_RING } from "../../../lib/focus-ring";

import { Combobox } from "./combobox";

const options = [
  { label: "Next.js", value: "next.js" },
  { label: "React", value: "react" },
  { label: "SvelteKit", value: "sveltekit" },
];

describe("Combobox", () => {
  it("renders placeholder text", () => {
    render(<Combobox options={options} placeholder="Select framework" />);
    expect(screen.getByRole("combobox")).toHaveTextContent("Select framework");
  });

  it("calls onValueChange when an option is selected", () => {
    const onValueChange = vi.fn();
    render(<Combobox onValueChange={onValueChange} options={options} />);
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(screen.getByText("React"));
    expect(onValueChange).toHaveBeenCalledWith("react");
  });

  it("forwards an accessible name and id to the trigger", () => {
    render(
      <>
        <label htmlFor="framework">Framework</label>
        <Combobox id="framework" options={options} />
        <Combobox aria-label="Runtime" options={options} />
      </>,
    );
    expect(
      screen.getByRole("combobox", { name: "Framework Select an option" }),
    ).toHaveAttribute("id", "framework");
    expect(
      screen.getByRole("combobox", { name: "Runtime Select an option" }),
    ).toBeInTheDocument();
  });

  it("keeps the chosen option in the trigger's name, whichever way it is named", () => {
    render(
      <>
        <label htmlFor="by-label">Framework</label>
        <Combobox id="by-label" options={options} value="react" />
        <Combobox aria-label="Runtime" options={options} value="react" />
        <span id="stack">Stack</span>
        <Combobox aria-labelledby="stack" options={options} value="react" />
      </>,
    );
    expect(
      screen.getByRole("combobox", { name: "Framework React" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Runtime React" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Stack React" }),
    ).toBeInTheDocument();
  });

  it("marks the chosen option checked, whichever option is highlighted", () => {
    render(<Combobox aria-label="Framework" options={options} value="react" />);
    const trigger = screen.getByRole("combobox");
    expect(trigger).toHaveClass(...FOCUS_RING.split(" "));
    fireEvent.click(trigger);
    expect(
      screen.getByRole("combobox", { name: "Search options" }),
    ).toHaveClass(...FOCUS_RING.split(" "));
    const checked = () =>
      screen
        .getAllByRole("option")
        .map((option) => option.getAttribute("aria-checked"));
    expect(checked()).toEqual(["false", "true", "false"]);
    // The highlight moves on its own and leaves the chosen option alone.
    fireEvent.keyDown(screen.getByPlaceholderText("Search options..."), {
      key: "ArrowDown",
    });
    expect(checked()).toEqual(["false", "true", "false"]);
  });

  it("names its popover dialog and points aria-controls at it when open", () => {
    render(<Combobox aria-label="Framework" options={options} />);
    const trigger = screen.getByRole("combobox", {
      name: "Framework Select an option",
    });
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    expect(trigger).toHaveAttribute("aria-controls");
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Framework" });
    expect(trigger).toHaveAttribute("aria-controls", dialog.id);
  });

  it("accepts a custom popover label", () => {
    render(
      <Combobox
        aria-label="Framework"
        options={options}
        popoverLabel="Choose a framework"
      />,
    );
    fireEvent.click(screen.getByRole("combobox"));
    expect(
      screen.getByRole("dialog", { name: "Choose a framework" }),
    ).toBeInTheDocument();
  });

  it("shows the selected option label", () => {
    render(<Combobox options={options} value="next.js" />);
    expect(screen.getByRole("combobox")).toHaveTextContent("Next.js");
  });
});

describe("Combobox state props", () => {
  it("starts on defaultValue and follows the user's choice", () => {
    render(<Combobox defaultValue="react" options={options} />);
    expect(screen.getByRole("combobox")).toHaveTextContent("React");
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(screen.getByText("SvelteKit"));
    expect(screen.getByRole("combobox")).toHaveTextContent("SvelteKit");
  });

  it("starts open with defaultOpen", () => {
    render(<Combobox defaultOpen options={options} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("reports open changes and follows `open` when controlled", () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <Combobox onOpenChange={onOpenChange} open={false} options={options} />,
    );
    fireEvent.click(screen.getByRole("combobox"));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    rerender(<Combobox onOpenChange={onOpenChange} open options={options} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("disables the trigger", () => {
    render(<Combobox disabled options={options} />);
    expect(screen.getByRole("combobox")).toBeDisabled();
  });
});

describe("Combobox Escape with text typed", () => {
  it("closes on one Escape while the search holds text", async () => {
    render(<Combobox options={options} />);
    fireEvent.click(screen.getByRole("combobox"));
    const search = screen.getByPlaceholderText("Search options...");

    fireEvent.change(search, { target: { value: "rea" } });
    fireEvent.keyDown(search, { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});

describe("Combobox pick", () => {
  it("closes the popover, sets the value and puts focus back on the trigger", async () => {
    const onValueChange = vi.fn();
    render(<Combobox onValueChange={onValueChange} options={options} />);
    const trigger = screen.getByRole("combobox");
    fireEvent.click(trigger);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.click(screen.getByText("SvelteKit"));

    expect(onValueChange).toHaveBeenCalledWith("sveltekit");
    expect(trigger).toHaveTextContent("SvelteKit");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(trigger).toHaveFocus();
  });

  it("returns focus to the trigger when a controlled `open` refuses to close", async () => {
    const onOpenChange = vi.fn();
    render(
      <Combobox
        aria-label="Framework"
        onOpenChange={onOpenChange}
        open
        options={options}
      />,
    );
    const trigger = screen.getByRole("combobox", { name: /^Framework/ });

    expect(() => {
      fireEvent.click(screen.getByText("React"));
    }).not.toThrow();
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });

    expect(trigger).toHaveFocus();
    expect(trigger).toHaveTextContent("React");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    // The pick asks once; focus on the trigger is not focus leaving the
    // popover, so ui-sdk asks for no second close, and nothing loops.
    expect(onOpenChange.mock.calls).toEqual([[false]]);
  });

  it("names the search field, with a default and a custom label", () => {
    const { unmount } = render(<Combobox defaultOpen options={options} />);
    expect(document.querySelector("[cmdk-input]")).toHaveAccessibleName(
      "Search options",
    );
    unmount();

    render(
      <Combobox
        defaultOpen
        options={options}
        searchAriaLabel="Rechercher un framework"
        searchPlaceholder="Rechercher..."
      />,
    );
    expect(document.querySelector("[cmdk-input]")).toHaveAccessibleName(
      "Rechercher un framework",
    );
  });

  it("still passes the trigger to the caller's ref", () => {
    const reference = React.createRef<HTMLButtonElement>();
    render(<Combobox options={options} ref={reference} />);
    expect(reference.current).toBe(screen.getByRole("combobox"));
  });
});
