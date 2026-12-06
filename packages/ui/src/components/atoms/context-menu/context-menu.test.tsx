import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "./context-menu";

const rightClick = (element: HTMLElement) => {
  fireEvent.contextMenu(element, { button: 2, clientX: 40, clientY: 24 });
};

describe("ContextMenu", () => {
  it("renders the trigger but keeps content closed by default", () => {
    render(
      <ContextMenu>
        <ContextMenuTrigger>Right-click target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Item</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    expect(screen.getByText("Right-click target")).toBeInTheDocument();
    expect(screen.queryByText("Item")).not.toBeInTheDocument();
  });

  it("renders Shortcut, Label, and Separator parts on their own", () => {
    render(
      <>
        <ContextMenuShortcut>Ctrl+S</ContextMenuShortcut>
        <ContextMenuLabel>Section heading</ContextMenuLabel>
        <ContextMenuSeparator />
      </>,
    );
    expect(screen.getByText("Ctrl+S")).toBeInTheDocument();
    expect(screen.getByText("Section heading")).toBeInTheDocument();
  });
});

describe("ContextMenu opening", () => {
  it("renders the trigger as a span, like Radix, and opens on right-click", () => {
    const onOpenChange = vi.fn();
    render(
      <ContextMenu onOpenChange={onOpenChange}>
        <ContextMenuTrigger>Right-click target</ContextMenuTrigger>
        <ContextMenuContent className="extra">
          <ContextMenuItem>Item</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    const trigger = screen.getByText("Right-click target");
    expect(trigger.tagName).toBe("SPAN");
    expect(trigger).toHaveAttribute("data-state", "closed");

    rightClick(trigger);

    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(onOpenChange.mock.calls[0]).toHaveLength(1);
    expect(trigger).toHaveAttribute("data-state", "open");
    const menu = screen.getByRole("menu");
    expect(menu).toHaveAttribute("data-state", "open");
    expect(menu).toHaveClass("extra");
    expect(menu).toHaveAttribute("data-side");
  });

  it("renders the child as the trigger with asChild", () => {
    render(
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <section aria-label="Canvas">Canvas</section>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Item</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    const canvas = screen.getByLabelText("Canvas");
    expect(canvas.tagName).toBe("SECTION");
    rightClick(canvas);
    expect(canvas).toHaveAttribute("data-state", "open");
  });

  it("does not open from a disabled trigger", () => {
    render(
      <ContextMenu>
        <ContextMenuTrigger disabled>Right-click target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Item</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    rightClick(screen.getByText("Right-click target"));
    expect(screen.queryByText("Item")).not.toBeInTheDocument();
  });

  it("keeps the menu open when onEscapeKeyDown calls preventDefault, and closes on Escape otherwise", () => {
    const onEscapeKeyDown = vi.fn((event: KeyboardEvent) => {
      event.preventDefault();
    });
    const { rerender } = render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent onEscapeKeyDown={onEscapeKeyDown}>
          <ContextMenuItem>Item</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Target")).toHaveAttribute("data-state", "open");

    rerender(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Item</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.getByText("Target")).toHaveAttribute("data-state", "closed");
  });

  it("forwards the content ref", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent ref={ref}>
          <ContextMenuItem>Item</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    expect(ref.current).toBe(screen.getByRole("menu"));
  });
});

describe("ContextMenu items", () => {
  // #1025: Enter and Space click the item, as in Radix, so an asChild
  // button's onClick runs once with onSelect.
  it.each(["Enter", " "])(
    "runs an asChild button's onClick and onSelect once on %j",
    (key) => {
      const onClick = vi.fn();
      const onSelect = vi.fn();
      render(
        <ContextMenu defaultOpen>
          <ContextMenuTrigger>Target</ContextMenuTrigger>
          <ContextMenuContent>
            <ContextMenuItem asChild onSelect={onSelect}>
              <button onClick={onClick} type="button">
                Save
              </button>
            </ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>,
      );
      const menu = screen.getByRole("menu");
      fireEvent.keyDown(menu, { key: "Home" });
      fireEvent.keyDown(menu, { key });
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledTimes(1);
    },
  );

  it("stops at the last item, and wraps to the first only with loop, like Radix", () => {
    const { unmount } = render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>One</ContextMenuItem>
          <ContextMenuItem>Two</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: "End" });
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(screen.getByRole("menuitem", { name: "Two" })).toHaveAttribute(
      "data-highlighted",
    );
    unmount();

    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent loop>
          <ContextMenuItem>One</ContextMenuItem>
          <ContextMenuItem>Two</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    const looping = screen.getByRole("menu");
    fireEvent.keyDown(looping, { key: "End" });
    fireEvent.keyDown(looping, { key: "ArrowDown" });
    expect(screen.getByRole("menuitem", { name: "One" })).toHaveAttribute(
      "data-highlighted",
    );
  });

  it("runs onSelect and closes the menu, unless onSelect calls preventDefault", () => {
    const onSelect = vi.fn();
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onSelect={onSelect}>Copy</ContextMenuItem>
          <ContextMenuItem
            onSelect={(event) => {
              event.preventDefault();
            }}
          >
            Stay
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    fireEvent.click(screen.getByRole("menuitem", { name: "Stay" }));
    expect(screen.getByText("Target")).toHaveAttribute("data-state", "open");

    fireEvent.click(screen.getByRole("menuitem", { name: "Copy" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Target")).toHaveAttribute("data-state", "closed");
  });

  it("toggles a checkbox item with the Radix data-state values", () => {
    const onCheckedChange = vi.fn();
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuCheckboxItem
            closeOnSelect={false}
            onCheckedChange={onCheckedChange}
          >
            Grid
          </ContextMenuCheckboxItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    const box = screen.getByRole("menuitemcheckbox", { name: /Grid/ });
    expect(box).toHaveAttribute("data-state", "unchecked");

    fireEvent.click(box);

    expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything());
    expect(box).toHaveAttribute("data-state", "checked");
  });

  it("selects a radio item and reports its value as a string", () => {
    const onValueChange = vi.fn();
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuRadioGroup onValueChange={onValueChange} value="a">
            <ContextMenuRadioItem value="a">Alpha</ContextMenuRadioItem>
            <ContextMenuRadioItem value="b">Beta</ContextMenuRadioItem>
          </ContextMenuRadioGroup>
        </ContextMenuContent>
      </ContextMenu>,
    );
    expect(
      screen.getByRole("menuitemradio", { name: /Alpha/ }),
    ).toHaveAttribute("data-state", "checked");
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Beta/ }));
    expect(onValueChange.mock.calls[0]?.[0]).toBe("b");
  });

  it("opens a submenu from its trigger", () => {
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuSub>
            <ContextMenuSubTrigger inset>More</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem>Nested</ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
        </ContextMenuContent>
      </ContextMenu>,
    );
    const subTrigger = screen.getByRole("menuitem", { name: /More/ });
    expect(subTrigger).toHaveAttribute("data-state", "closed");
    expect(subTrigger).toHaveClass("pl-8");

    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowRight" });

    expect(subTrigger).toHaveAttribute("data-state", "open");
    expect(screen.getByText("Nested")).toBeInTheDocument();
  });
});

describe("ContextMenu accessibility attributes", () => {
  it("exposes a mixed checkbox item as aria-checked=mixed, like Radix", () => {
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuCheckboxItem checked="indeterminate">
            Mixed
          </ContextMenuCheckboxItem>
          <ContextMenuCheckboxItem checked>On</ContextMenuCheckboxItem>
          <ContextMenuCheckboxItem checked={false}>Off</ContextMenuCheckboxItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    const mixed = screen.getByRole("menuitemcheckbox", { name: /Mixed/ });
    expect(mixed).toHaveAttribute("aria-checked", "mixed");
    expect(mixed).toHaveAttribute("data-state", "indeterminate");
    expect(
      screen.getByRole("menuitemcheckbox", { name: /On/ }),
    ).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByRole("menuitemcheckbox", { name: /Off/ }),
    ).toHaveAttribute("aria-checked", "false");
  });

  it("leaves the menu without a trigger label, like Radix, and labels a submenu by its sub trigger", () => {
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuSub defaultOpen>
            <ContextMenuSubTrigger>More</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem>Nested</ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
        </ContextMenuContent>
      </ContextMenu>,
    );
    const [menu, subMenu] = screen.getAllByRole("menu");
    expect(menu).not.toHaveAttribute("aria-labelledby");
    expect(subMenu).toHaveAttribute(
      "aria-labelledby",
      screen.getByRole("menuitem", { name: /More/ }).id,
    );
  });
});

describe("ContextMenu onSelect on checkbox and radio items", () => {
  it("keeps the menu open when a checkbox onSelect calls preventDefault", () => {
    const onSelect = vi.fn((event: Event) => {
      event.preventDefault();
    });
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuCheckboxItem onSelect={onSelect}>
            Grid
          </ContextMenuCheckboxItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: /Grid/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Target")).toHaveAttribute("data-state", "open");
  });

  it("keeps the menu open when a radio onSelect calls preventDefault", () => {
    const onSelect = vi.fn((event: Event) => {
      event.preventDefault();
    });
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuRadioGroup value="a">
            <ContextMenuRadioItem value="a">Alpha</ContextMenuRadioItem>
            <ContextMenuRadioItem onSelect={onSelect} value="b">
              Beta
            </ContextMenuRadioItem>
          </ContextMenuRadioGroup>
        </ContextMenuContent>
      </ContextMenu>,
    );
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Beta/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Target")).toHaveAttribute("data-state", "open");
  });

  it("renders the child as the item with asChild", () => {
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuCheckboxItem asChild>
            <button type="button">Grid</button>
          </ContextMenuCheckboxItem>
          <ContextMenuRadioGroup value="a">
            <ContextMenuRadioItem asChild value="a">
              <button type="button">Alpha</button>
            </ContextMenuRadioItem>
          </ContextMenuRadioGroup>
        </ContextMenuContent>
      </ContextMenu>,
    );
    expect(screen.getByRole("menuitemcheckbox", { name: /Grid/ }).tagName).toBe(
      "BUTTON",
    );
    expect(screen.getByRole("menuitemradio", { name: /Alpha/ }).tagName).toBe(
      "BUTTON",
    );
  });

  it("skips disabled items with the arrow keys", () => {
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>One</ContextMenuItem>
          <ContextMenuItem disabled>Two</ContextMenuItem>
          <ContextMenuItem>Three</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: "Home" });
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(screen.getByRole("menuitem", { name: "Three" })).toHaveAttribute(
      "data-highlighted",
    );
  });
});

describe("ContextMenu select event and re-choosing, like Radix", () => {
  it("dispatches onSelect on the item and reports the chosen radio value again", () => {
    const calls: string[] = [];
    const seen: (EventTarget | null)[] = [];
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuCheckboxItem
            onCheckedChange={() => calls.push("checked")}
            onSelect={(event) => {
              calls.push("check select");
              seen.push(event.target, event.currentTarget);
            }}
          >
            Grid
          </ContextMenuCheckboxItem>
          <ContextMenuRadioGroup
            onValueChange={(value) => calls.push(`change ${value}`)}
            value="a"
          >
            <ContextMenuRadioItem
              onSelect={() => calls.push("radio select")}
              value="a"
            >
              Alpha
            </ContextMenuRadioItem>
          </ContextMenuRadioGroup>
        </ContextMenuContent>
      </ContextMenu>,
    );
    const box = screen.getByRole("menuitemcheckbox", { name: /Grid/ });
    fireEvent.click(box);
    expect(calls).toEqual(["check select", "checked"]);
    expect(seen).toEqual([box, box]);
  });

  it("reports the chosen radio value again and sets the indicator data-state", () => {
    const calls: string[] = [];
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuRadioGroup
            onValueChange={(value) => calls.push(`change ${value}`)}
            value="a"
          >
            <ContextMenuRadioItem
              onSelect={() => calls.push("select")}
              value="a"
            >
              Alpha
            </ContextMenuRadioItem>
          </ContextMenuRadioGroup>
        </ContextMenuContent>
      </ContextMenu>,
    );
    const radio = screen.getByRole("menuitemradio", { name: /Alpha/ });
    expect(radio.querySelector("span[aria-hidden]")).toHaveAttribute(
      "data-state",
      "checked",
    );
    fireEvent.click(radio);
    expect(calls).toEqual(["select", "change a"]);
  });
});

describe("ContextMenu props inherited from the HTML elements, like Radix", () => {
  it("passes onChange on an item to the element, where a child input reports", () => {
    const onChange = vi.fn();
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onChange={onChange}>
            <input aria-label="Rename" />
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    fireEvent.change(screen.getByLabelText("Rename"), {
      target: { value: "x" },
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("gives the trigger ref a span, as Radix did", () => {
    const ref = { current: null as HTMLSpanElement | null };
    render(
      <ContextMenu>
        <ContextMenuTrigger ref={ref}>Target</ContextMenuTrigger>
      </ContextMenu>,
    );
    expect(ref.current).toBeInstanceOf(HTMLSpanElement);
  });
});

describe("ContextMenu dir", () => {
  it("opens the submenu with ArrowLeft, not ArrowRight, when dir is rtl", () => {
    render(
      <ContextMenu dir="rtl">
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuSub>
            <ContextMenuSubTrigger>More</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem>Nested</ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
        </ContextMenuContent>
      </ContextMenu>,
    );
    rightClick(screen.getByText("Target"));
    const subTrigger = screen.getByRole("menuitem", { name: /More/ });
    expect(screen.getByRole("menu")).toHaveAttribute("dir", "rtl");

    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowRight" });
    expect(subTrigger).toHaveAttribute("data-state", "closed");

    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowLeft" });
    expect(subTrigger).toHaveAttribute("data-state", "open");
    expect(screen.getAllByRole("menu")[1]).toHaveAttribute("data-side", "left");
  });
});

/**
 * #1046: Enter and Space click a checkbox or radio item, as a pointer does, so
 * an `asChild` button's `onClick` runs once with the value change.
 */
describe("ContextMenu keys on asChild checkbox and radio items", () => {
  type Run = { log: string[]; state: null | string };

  /**
   * Renders `items` in an open menu, highlights an item with `highlight`, then
   * picks it with `press` ("click" is a pointer click on `name`).
   */
  function pick(
    items: React.ReactNode,
    {
      highlight,
      name,
      press,
    }: { highlight: string; name: RegExp; press: string },
  ): Run {
    const { unmount } = render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>{items}</ContextMenuContent>
      </ContextMenu>,
    );
    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: highlight });
    if (press === "click") {
      fireEvent.click(screen.getByText(name));
    } else {
      fireEvent.keyDown(menu, { key: press });
    }
    const state = screen.getByText("Target").getAttribute("data-state");
    unmount();

    return { log, state };
  }

  let log: string[] = [];
  const note = (entry: string) => () => log.push(entry);

  const checkbox = (props: { disabled?: boolean; preventClick?: boolean }) => (
    <ContextMenuCheckboxItem
      asChild
      disabled={props.disabled}
      onCheckedChange={(next) => log.push(`checked:${String(next)}`)}
      onSelect={note("select")}
    >
      <button
        onClick={(event) => {
          log.push("click");
          if (props.preventClick) {
            event.preventDefault();
          }
        }}
        type="button"
      >
        Grid
      </button>
    </ContextMenuCheckboxItem>
  );

  const radios = (preventClick = false) => (
    <ContextMenuRadioGroup
      onValueChange={(next) => log.push(`radio:${next}`)}
      value="a"
    >
      {["a", "b"].map((value) => (
        <ContextMenuRadioItem
          asChild
          key={value}
          onSelect={note(`select:${value}`)}
          value={value}
        >
          <button
            onClick={(event) => {
              log.push(`click:${value}`);
              if (preventClick) {
                event.preventDefault();
              }
            }}
            type="button"
          >
            {value === "a" ? "Alpha" : "Beta"}
          </button>
        </ContextMenuRadioItem>
      ))}
    </ContextMenuRadioGroup>
  );

  /** Runs `press`, then a pointer click, and returns both runs. */
  function withPointer(
    items: React.ReactNode,
    target: { highlight: string; name: RegExp },
    press: string,
  ): [Run, Run] {
    log = [];
    const keyed = pick(items, { ...target, press });
    log = [];
    const clicked = pick(items, { ...target, press: "click" });

    return [keyed, clicked];
  }

  it.each(["Enter", " "])(
    "runs the checkbox child's onClick and onCheckedChange once on %j, as a click does",
    (press) => {
      const [keyed, clicked] = withPointer(
        checkbox({}),
        { highlight: "Home", name: /Grid/u },
        press,
      );
      expect(clicked).toEqual({
        log: ["click", "select", "checked:true"],
        state: "closed",
      });
      expect(keyed).toEqual(clicked);
    },
  );

  it.each([
    { highlight: "End", name: /Beta/u, press: "Enter", value: "b" },
    { highlight: "End", name: /Beta/u, press: " ", value: "b" },
    { highlight: "Home", name: /Alpha/u, press: "Enter", value: "a" },
    { highlight: "Home", name: /Alpha/u, press: " ", value: "a" },
  ])(
    "runs the radio child's onClick and onValueChange once on $press (from $highlight), as a click does",
    ({ highlight, name, press, value }) => {
      const [keyed, clicked] = withPointer(
        radios(),
        { highlight, name },
        press,
      );
      expect(clicked).toEqual({
        log: [`click:${value}`, `select:${value}`, `radio:${value}`],
        state: "closed",
      });
      expect(keyed).toEqual(clicked);
    },
  );

  it.each([
    {
      click: "click",
      highlight: "Home",
      items: checkbox({ preventClick: true }),
      kind: "checkbox",
      name: /Grid/u,
    },
    {
      click: "click:b",
      highlight: "End",
      items: radios(true),
      kind: "new radio",
      name: /Beta/u,
    },
    {
      click: "click:a",
      highlight: "Home",
      items: radios(true),
      kind: "chosen radio",
      name: /Alpha/u,
    },
  ])(
    "cancels the keyboard pick of a $kind when the child's onClick calls preventDefault, as a click does",
    ({ click, highlight, items, name }) => {
      const [keyed, clicked] = withPointer(items, { highlight, name }, "Enter");
      expect(clicked).toEqual({ log: [click], state: "open" });
      expect(keyed).toEqual(clicked);
    },
  );

  it("does nothing on Enter on a disabled item", () => {
    log = [];
    expect(
      pick(checkbox({ disabled: true }), {
        highlight: "Home",
        name: /Grid/u,
        press: "Enter",
      }),
    ).toEqual({ log: [], state: "open" });
  });

  it("clicks once per key press, repeats included, when the item stays open", () => {
    const onClick = vi.fn();
    const onCheckedChange = vi.fn();
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuCheckboxItem
            asChild
            closeOnSelect={false}
            onCheckedChange={onCheckedChange}
          >
            <button onClick={onClick} type="button">
              Grid
            </button>
          </ContextMenuCheckboxItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: "Home" });
    fireEvent.keyDown(menu, { key: "Enter" });
    fireEvent.keyDown(menu, { key: "Enter", repeat: true });
    expect(onClick).toHaveBeenCalledTimes(2);
    expect(onCheckedChange).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Target")).toHaveAttribute("data-state", "open");
  });

  it("keeps Space in a typeahead search instead of picking the item", () => {
    const onClick = vi.fn();
    const onCheckedChange = vi.fn();
    render(
      <ContextMenu defaultOpen>
        <ContextMenuTrigger>Target</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Wide</ContextMenuItem>
          <ContextMenuCheckboxItem asChild onCheckedChange={onCheckedChange}>
            <button onClick={onClick} type="button">
              Word wrap
            </button>
          </ContextMenuCheckboxItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    const menu = screen.getByRole("menu");
    ["W", "o", "r", "d", " "].forEach((key) => {
      fireEvent.keyDown(menu, { key });
    });
    expect(onClick).not.toHaveBeenCalled();
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(
      screen.getByRole("menuitemcheckbox", { name: /Word wrap/u }),
    ).toHaveAttribute("data-highlighted");
  });
});
