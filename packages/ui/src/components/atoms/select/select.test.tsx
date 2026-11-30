import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "./select";

describe("Select", () => {
  it("renders the trigger as a combobox with the placeholder but keeps the menu closed by default", () => {
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>Fruits</SelectLabel>
            <SelectItem value="a">Apple</SelectItem>
            <SelectItem value="b">Banana</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>,
    );
    expect(screen.getByRole("combobox")).toBeInTheDocument();
    expect(screen.getByText("Pick")).toBeInTheDocument();
    expect(screen.queryByText("Apple")).not.toBeInTheDocument();
  });

  it("shows the selected item's text on the closed trigger", () => {
    render(
      <Select defaultValue="b">
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Apple</SelectItem>
          <SelectItem value="b">Banana</SelectItem>
        </SelectContent>
      </Select>,
    );
    expect(screen.getByRole("combobox")).toHaveTextContent("Banana");
    expect(screen.queryByText("Pick")).not.toBeInTheDocument();
  });

  it("reads an empty string value as nothing selected, like Radix", () => {
    render(
      <Select value="">
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Apple</SelectItem>
        </SelectContent>
      </Select>,
    );
    expect(screen.getByRole("combobox")).toHaveTextContent("Pick");
    expect(screen.getByRole("combobox")).toHaveAttribute("data-placeholder");
  });

  it("shows SelectValue children only once a value is selected", () => {
    const { rerender } = render(
      <Select value="">
        <SelectTrigger>
          <SelectValue placeholder="Pick">Custom</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Apple</SelectItem>
        </SelectContent>
      </Select>,
    );
    expect(screen.getByRole("combobox")).toHaveTextContent("Pick");

    rerender(
      <Select value="a">
        <SelectTrigger>
          <SelectValue placeholder="Pick">Custom</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Apple</SelectItem>
        </SelectContent>
      </Select>,
    );
    expect(screen.getByRole("combobox")).toHaveTextContent("Custom");
  });

  it("opens on press, reports the chosen value as a string and closes", async () => {
    const onValueChange = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <Select onOpenChange={onOpenChange} onValueChange={onValueChange}>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Apple</SelectItem>
          <SelectItem value="b">Banana</SelectItem>
        </SelectContent>
      </Select>,
    );
    const trigger = screen.getByRole("combobox");
    expect(trigger).toHaveAttribute("data-state", "closed");

    fireEvent.click(trigger);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(trigger).toHaveAttribute("data-state", "open");

    fireEvent.click(screen.getByRole("option", { name: "Banana" }));
    expect(onValueChange).toHaveBeenCalledWith("b");
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    await act(async () => {
      await Promise.resolve();
    });
    expect(trigger).toHaveTextContent("Banana");
  });

  it("emits the Radix state attributes and className on the open parts", () => {
    render(
      <Select defaultOpen defaultValue="a">
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="extra">
          <SelectItem value="a">Apple</SelectItem>
          <SelectItem disabled value="b">
            Banana
          </SelectItem>
        </SelectContent>
      </Select>,
    );
    expect(screen.getByRole("listbox")).toHaveAttribute("data-state", "open");
    expect(screen.getByRole("listbox")).toHaveClass("extra");
    expect(screen.getByRole("option", { name: "Apple" })).toHaveAttribute(
      "data-state",
      "checked",
    );
    const banana = screen.getByRole("option", { name: "Banana" });
    expect(banana).toHaveAttribute("data-state", "unchecked");
    expect(banana).toHaveAttribute("data-disabled");
  });

  it("names the group by its label and renders a separator", async () => {
    render(
      <Select defaultOpen>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>Fruits</SelectLabel>
            <SelectItem value="a">Apple</SelectItem>
          </SelectGroup>
          <SelectSeparator data-testid="separator" />
          <SelectItem value="b">Banana</SelectItem>
        </SelectContent>
      </Select>,
    );
    expect(
      await screen.findByRole("group", { name: "Fruits" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("separator")).toHaveClass("bg-border");
  });

  it("forwards the content ref and shows the item's own children on the trigger, as Radix did, with a textValue set", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(
      <Select defaultOpen defaultValue="a">
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent ref={ref}>
          <SelectItem textValue="Apple" value="a">
            <em>Apple!</em>
          </SelectItem>
        </SelectContent>
      </Select>,
    );
    expect(ref.current).toBe(screen.getByRole("listbox"));
    expect(screen.getByRole("combobox")).toHaveTextContent(/^Apple!$/);
  });

  it("closes on Escape and reports it as a boolean", () => {
    const onOpenChange = vi.fn();
    render(
      <Select defaultOpen onOpenChange={onOpenChange}>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Apple</SelectItem>
        </SelectContent>
      </Select>,
    );
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onOpenChange.mock.calls[0]).toHaveLength(1);
  });

  it("lets onEscapeKeyDown keep the list open with preventDefault", () => {
    const onEscapeKeyDown = vi.fn((event: KeyboardEvent) => {
      event.preventDefault();
    });
    render(
      <Select defaultOpen>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent onEscapeKeyDown={onEscapeKeyDown}>
          <SelectItem value="a">Apple</SelectItem>
        </SelectContent>
      </Select>,
    );
    fireEvent.keyDown(screen.getByRole("listbox"), {
      key: "Escape",
    });
    expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("combobox")).toHaveAttribute("data-state", "open");
  });
});

describe("Select 0.3.0 props", () => {
  it("mirrors the rich content of the chosen item on the closed trigger", () => {
    render(
      <Select defaultValue="a">
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">
            <svg data-testid="icon" />
            Apple
          </SelectItem>
          <SelectItem value="b">Banana</SelectItem>
        </SelectContent>
      </Select>,
    );
    const trigger = screen.getByRole("combobox");

    expect(within(trigger).getByTestId("icon")).toBeInTheDocument();
    expect(trigger).toHaveTextContent("Apple");
  });

  it("shows the rich content of an item picked from the open list", async () => {
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">
            <svg data-testid="icon" />
            Apple
          </SelectItem>
        </SelectContent>
      </Select>,
    );
    const trigger = screen.getByRole("combobox");
    expect(within(trigger).queryByTestId("icon")).not.toBeInTheDocument();

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("option", { name: "Apple" }));
    await act(async () => {
      await Promise.resolve();
    });

    expect(within(trigger).getByTestId("icon")).toBeInTheDocument();
  });

  it("accepts an element as the SelectValue placeholder", () => {
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder={<em data-testid="hint">Pick one</em>} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Apple</SelectItem>
        </SelectContent>
      </Select>,
    );
    const trigger = screen.getByRole("combobox");

    expect(within(trigger).getByTestId("hint")).toHaveTextContent("Pick one");
    expect(trigger).toHaveAttribute("data-placeholder");
  });

  it("keeps SelectContent mounted while closed with forceMount", () => {
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent forceMount>
          <SelectItem value="a">Apple</SelectItem>
        </SelectContent>
      </Select>,
    );

    expect(screen.getByRole("combobox")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(
      screen.getByRole("option", { hidden: true, name: "Apple" }),
    ).toBeInTheDocument();
  });

  it("renders the child of SelectTrigger asChild as the combobox", () => {
    render(
      <Select>
        <SelectTrigger asChild>
          <a className="mine" data-testid="custom" href="#pick">
            <SelectValue placeholder="Pick" />
          </a>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Apple</SelectItem>
        </SelectContent>
      </Select>,
    );
    const trigger = screen.getByRole("combobox");

    expect(trigger).toBe(screen.getByTestId("custom"));
    expect(trigger.tagName).toBe("A");
    expect(trigger).toHaveClass("mine");
    expect(trigger).toHaveTextContent("Pick");
    expect(trigger.querySelector("svg")).toBeInTheDocument();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("renders the child of SelectItem asChild as the option and keeps its check", () => {
    const onValueChange = vi.fn();
    render(
      <Select defaultOpen defaultValue="a" onValueChange={onValueChange}>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem asChild value="a">
            <a data-testid="link" href="#apple">
              Apple
            </a>
          </SelectItem>
          <SelectItem asChild value="b">
            <a data-testid="other" href="#banana">
              Banana
            </a>
          </SelectItem>
        </SelectContent>
      </Select>,
    );
    const apple = screen.getByRole("option", { name: "Apple" });

    expect(apple).toBe(screen.getByTestId("link"));
    expect(apple.tagName).toBe("A");
    expect(apple).toHaveAttribute("data-state", "checked");
    expect(apple.querySelector("svg")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Banana" }));
    expect(onValueChange).toHaveBeenCalledWith("b");
  });
});

describe("Select validity", () => {
  it("marks an invalid trigger with the destructive border, never on words", () => {
    render(
      <Select>
        <SelectTrigger aria-invalid="true" aria-label="Fruit">
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
      </Select>,
    );
    const trigger = screen.getByRole("combobox", { name: "Fruit" });
    expect(trigger).toHaveAttribute("aria-invalid", "true");
    expect(trigger).toHaveClass("aria-[invalid=true]:border-destructive");
    expect(trigger.className).not.toMatch(/(?:^|\s)text-destructive(?:\s|$)/);
  });
});

function FruitOption({ label, value }: { label: string; value: string }) {
  return (
    <SelectItem value={value}>
      <svg data-testid={`icon-${value}`} />
      {label}
    </SelectItem>
  );
}

describe("Select items inside components of your own", () => {
  it("shows the rich content of an item such a component renders once it is picked", async () => {
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <FruitOption label="Apple" value="a" />
          <FruitOption label="Banana" value="b" />
        </SelectContent>
      </Select>,
    );
    const trigger = screen.getByRole("combobox");

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("option", { name: "Banana" }));
    await act(async () => {
      await Promise.resolve();
    });

    expect(within(trigger).getByTestId("icon-b")).toBeInTheDocument();
    expect(within(trigger).queryByTestId("icon-a")).not.toBeInTheDocument();
    expect(trigger).toHaveTextContent(/^Banana$/);
  });
});

describe("Select parts Radix kept", () => {
  it("marks the scrolling list with data-radix-select-viewport", () => {
    render(
      <Select defaultOpen>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Apple</SelectItem>
        </SelectContent>
      </Select>,
    );

    expect(
      screen.getByRole("listbox").querySelector("[data-radix-select-viewport]"),
    ).toContainElement(screen.getByRole("option", { name: "Apple" }));
  });
});

describe("SelectTrigger HTML props", () => {
  it("puts value on the trigger element", () => {
    render(
      <Select>
        <SelectTrigger
          defaultValue="fallback"
          onChange={vi.fn()}
          onSelect={vi.fn()}
          value="select-trigger"
        >
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Apple</SelectItem>
        </SelectContent>
      </Select>,
    );

    expect(screen.getByRole("combobox")).toHaveAttribute(
      "value",
      "select-trigger",
    );
  });
});

describe("Select dir", () => {
  const renderSelect = (
    selectDirection?: "ltr" | "rtl",
    content?: "ltr" | "rtl",
  ) =>
    render(
      <Select defaultOpen dir={selectDirection}>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent dir={content}>
          <SelectItem value="a">Apple</SelectItem>
        </SelectContent>
      </Select>,
    );

  it("puts the dir of the select on its list, as Radix did", () => {
    renderSelect("rtl");

    expect(screen.getByRole("listbox")).toHaveAttribute("dir", "rtl");
  });

  it("lets a dir on the content win over the select", () => {
    renderSelect("rtl", "ltr");

    expect(screen.getByRole("listbox")).toHaveAttribute("dir", "ltr");
  });

  it("sets no dir on the list without one", () => {
    renderSelect();

    expect(screen.getByRole("listbox")).not.toHaveAttribute("dir");
  });
});

describe("SelectItem textValue", () => {
  it("is the text typing finds, not the children", () => {
    render(
      <Select defaultOpen>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem textValue="Apple" value="a">
            <em>First</em>
          </SelectItem>
          <SelectItem textValue="Banana" value="b">
            <em>Second</em>
          </SelectItem>
        </SelectContent>
      </Select>,
    );
    const [apple, banana] = screen.getAllByRole("option");

    fireEvent.keyDown(screen.getByRole("listbox"), { key: "b" });
    expect(banana).toHaveAttribute("data-highlighted");
    expect(apple).not.toHaveAttribute("data-highlighted");
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "f" });
    expect(banana).toHaveAttribute("data-highlighted");
  });
});
