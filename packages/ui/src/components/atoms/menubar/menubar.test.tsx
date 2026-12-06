import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from "./menubar";

type BarProps = Partial<React.ComponentProps<typeof Menubar>>;

const Bar = (props: BarProps) => (
  <Menubar aria-label="Editor" {...props}>
    <MenubarMenu value="file">
      <MenubarTrigger>File</MenubarTrigger>
      <MenubarContent>
        <MenubarItem>
          New tab <MenubarShortcut>⌘T</MenubarShortcut>
        </MenubarItem>
        <MenubarSeparator />
        <MenubarItem disabled>Share</MenubarItem>
      </MenubarContent>
    </MenubarMenu>
    <MenubarMenu value="edit">
      <MenubarTrigger>Edit</MenubarTrigger>
      <MenubarContent>
        <MenubarItem>Undo</MenubarItem>
      </MenubarContent>
    </MenubarMenu>
  </Menubar>
);

describe("Menubar", () => {
  it("renders a visible root that merges className and forwards ref", () => {
    const ref = { current: null };
    const { container } = render(
      <Menubar className="custom-class" ref={ref} />,
    );
    expect(container.firstChild).toBeVisible();
    expect(container.firstChild).toHaveClass("custom-class");
    expect(container.firstChild).toHaveClass("h-10");
    expect(ref.current).toBeInstanceOf(HTMLElement);
  });

  it("keeps every menu closed by default", () => {
    render(<Bar />);
    expect(screen.getByRole("menuitem", { name: "File" })).toHaveAttribute(
      "data-state",
      "closed",
    );
    expect(screen.queryByText("New tab")).not.toBeInTheDocument();
  });
});

describe("Menubar menus", () => {
  it("opens a menu from its trigger with the Radix state attributes", () => {
    render(<Bar />);
    const trigger = screen.getByRole("menuitem", { name: "File" });

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute("data-state", "open");
    const menu = screen.getByRole("menu");
    expect(menu).toHaveAttribute("data-state", "open");
    expect(menu).toHaveAttribute("data-side");
    expect(menu).toHaveAttribute("data-align");
    expect(menu).toHaveClass("min-w-[12rem]");
    expect(screen.getByText("⌘T")).toBeInTheDocument();
  });

  it("starts with the menu named by defaultValue open", () => {
    render(<Bar defaultValue="edit" />);
    expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveAttribute(
      "data-state",
      "open",
    );
    expect(screen.getByText("Undo")).toBeInTheDocument();
  });

  it("reports the open menu's value, and an empty string once it closes", () => {
    const onValueChange = vi.fn();
    render(<Bar onValueChange={onValueChange} />);

    fireEvent.click(screen.getByRole("menuitem", { name: "File" }));
    expect(onValueChange).toHaveBeenLastCalledWith("file");

    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(onValueChange).toHaveBeenLastCalledWith("");
  });

  it("follows a controlled value", () => {
    const { rerender } = render(<Bar value="" />);
    expect(screen.getByRole("menuitem", { name: "File" })).toHaveAttribute(
      "data-state",
      "closed",
    );

    rerender(<Bar value="file" />);
    expect(screen.getByRole("menuitem", { name: "File" })).toHaveAttribute(
      "data-state",
      "open",
    );
    expect(screen.getByText("New tab")).toBeInTheDocument();
  });

  it("keeps a controlled menu open when onEscapeKeyDown calls preventDefault", () => {
    const onEscapeKeyDown = vi.fn((event: KeyboardEvent) => {
      event.preventDefault();
    });
    render(
      <Menubar defaultValue="file">
        <MenubarMenu value="file">
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent onEscapeKeyDown={onEscapeKeyDown}>
            <MenubarItem>New tab</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("menuitem", { name: "File" })).toHaveAttribute(
      "data-state",
      "open",
    );
  });

  it("moves between the triggers with the arrow keys", () => {
    render(<Bar />);
    const file = screen.getByRole("menuitem", { name: "File" });
    const edit = screen.getByRole("menuitem", { name: "Edit" });
    file.focus();

    fireEvent.keyDown(file, { key: "ArrowRight" });

    expect(edit).toHaveFocus();
  });

  it("wraps around the ends, unless loop is false", () => {
    const { rerender } = render(<Bar />);
    const file = screen.getByRole("menuitem", { name: "File" });
    const edit = screen.getByRole("menuitem", { name: "Edit" });
    edit.focus();
    fireEvent.keyDown(edit, { key: "ArrowRight" });
    expect(file).toHaveFocus();

    rerender(<Bar loop={false} />);
    edit.focus();
    fireEvent.keyDown(edit, { key: "ArrowRight" });
    expect(edit).toHaveFocus();
  });

  it("switches the open menu when another trigger is pressed", () => {
    render(<Bar defaultValue="file" />);

    fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));

    expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveAttribute(
      "data-state",
      "open",
    );
    expect(screen.getByRole("menuitem", { name: "File" })).toHaveAttribute(
      "data-state",
      "closed",
    );
  });

  it("renders the child as the trigger with asChild", () => {
    render(
      <Menubar>
        <MenubarMenu>
          <MenubarTrigger asChild>
            <a href="#file">File</a>
          </MenubarTrigger>
          <MenubarContent>
            <MenubarItem>New tab</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    expect(screen.getByRole("menuitem", { name: "File" }).tagName).toBe("A");
  });
});

describe("Menubar items", () => {
  it("stops at the last item of a menu, and wraps only with loop on the content", () => {
    const Menu = ({ loop }: { loop?: boolean }) => (
      <Menubar defaultValue="file">
        <MenubarMenu value="file">
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent loop={loop}>
            <MenubarItem>One</MenubarItem>
            <MenubarItem>Two</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>
    );
    const { unmount } = render(<Menu />);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "End" });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    expect(screen.getByRole("menuitem", { name: "Two" })).toHaveAttribute(
      "data-highlighted",
    );
    unmount();

    render(<Menu loop />);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "End" });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    expect(screen.getByRole("menuitem", { name: "One" })).toHaveAttribute(
      "data-highlighted",
    );
  });

  // #1025: Enter and Space click the item, as in Radix, so an asChild
  // button's onClick runs once with onSelect.
  it.each(["Enter", " "])(
    "runs an asChild button's onClick and onSelect once on %j",
    (key) => {
      const onClick = vi.fn();
      const onSelect = vi.fn();
      render(
        <Menubar defaultValue="file">
          <MenubarMenu value="file">
            <MenubarTrigger>File</MenubarTrigger>
            <MenubarContent>
              <MenubarItem asChild onSelect={onSelect}>
                <button onClick={onClick} type="button">
                  Save
                </button>
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>,
      );
      const menu = screen.getByRole("menu");
      fireEvent.keyDown(menu, { key: "Home" });
      fireEvent.keyDown(menu, { key });
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledTimes(1);
    },
  );

  it("runs onSelect and closes the menu, unless the item is disabled", () => {
    const onSelect = vi.fn();
    render(
      <Menubar defaultValue="file">
        <MenubarMenu value="file">
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent>
            <MenubarItem disabled onSelect={onSelect}>
              Share
            </MenubarItem>
            <MenubarItem onSelect={onSelect}>Print</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    const share = screen.getByRole("menuitem", { name: "Share" });
    expect(share).toHaveAttribute("data-disabled");
    fireEvent.click(share);
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("menuitem", { name: "Print" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("menuitem", { name: "File" })).toHaveAttribute(
      "data-state",
      "closed",
    );
  });

  it("toggles a checkbox item with the Radix data-state values", () => {
    const onCheckedChange = vi.fn();
    render(
      <Menubar defaultValue="view">
        <MenubarMenu value="view">
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent>
            <MenubarCheckboxItem
              closeOnSelect={false}
              onCheckedChange={onCheckedChange}
            >
              Sidebar
            </MenubarCheckboxItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    const box = screen.getByRole("menuitemcheckbox", { name: /Sidebar/ });
    expect(box).toHaveAttribute("data-state", "unchecked");

    fireEvent.click(box);

    expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything());
    expect(box).toHaveAttribute("data-state", "checked");
  });

  it("selects a radio item and reports its value as a string", () => {
    const onValueChange = vi.fn();
    render(
      <Menubar defaultValue="view">
        <MenubarMenu value="view">
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent>
            <MenubarRadioGroup onValueChange={onValueChange} value="a">
              <MenubarRadioItem value="a">Alpha</MenubarRadioItem>
              <MenubarRadioItem value="b">Beta</MenubarRadioItem>
            </MenubarRadioGroup>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    expect(
      screen.getByRole("menuitemradio", { name: /Alpha/ }),
    ).toHaveAttribute("data-state", "checked");

    fireEvent.click(screen.getByRole("menuitemradio", { name: /Beta/ }));

    expect(onValueChange.mock.calls[0]?.[0]).toBe("b");
  });

  it("opens a submenu from its trigger", () => {
    render(
      <Menubar defaultValue="file">
        <MenubarMenu value="file">
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent>
            <MenubarSub>
              <MenubarSubTrigger inset>Share</MenubarSubTrigger>
              <MenubarSubContent>
                <MenubarItem>Email link</MenubarItem>
              </MenubarSubContent>
            </MenubarSub>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    const subTrigger = screen.getByRole("menuitem", { name: /Share/ });
    expect(subTrigger).toHaveAttribute("data-state", "closed");
    expect(subTrigger).toHaveClass("pl-8");

    fireEvent.keyDown(screen.getByRole("menu"), {
      key: "ArrowDown",
    });
    fireEvent.keyDown(screen.getByRole("menu"), {
      key: "ArrowRight",
    });

    expect(subTrigger).toHaveAttribute("data-state", "open");
    expect(screen.getByText("Email link")).toBeInTheDocument();
  });
});

describe("Menubar accessibility attributes", () => {
  it("exposes a mixed checkbox item as aria-checked=mixed, like Radix", () => {
    render(
      <Menubar defaultValue="view">
        <MenubarMenu value="view">
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent>
            <MenubarCheckboxItem checked="indeterminate">
              Mixed
            </MenubarCheckboxItem>
            <MenubarCheckboxItem checked>On</MenubarCheckboxItem>
            <MenubarCheckboxItem checked={false}>Off</MenubarCheckboxItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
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

  it("names each menu after its trigger, and a submenu after its sub trigger", () => {
    render(
      <Menubar defaultValue="file">
        <MenubarMenu value="file">
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent>
            <MenubarSub defaultOpen>
              <MenubarSubTrigger>Share</MenubarSubTrigger>
              <MenubarSubContent>
                <MenubarItem>Email link</MenubarItem>
              </MenubarSubContent>
            </MenubarSub>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    const trigger = screen.getByRole("menuitem", { name: "File" });
    const [menu, subMenu] = screen.getAllByRole("menu");
    expect(trigger.id).not.toBe("");
    expect(menu).toHaveAttribute("aria-labelledby", trigger.id);
    expect(subMenu).toHaveAttribute(
      "aria-labelledby",
      screen.getByRole("menuitem", { name: /Share/ }).id,
    );
  });
});

describe("Menubar restored from 0.3.0", () => {
  it("renders the child as the bar with asChild", () => {
    render(
      <Menubar asChild>
        <nav aria-label="Editor">
          <MenubarMenu value="file">
            <MenubarTrigger>File</MenubarTrigger>
            <MenubarContent>
              <MenubarItem>New tab</MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        </nav>
      </Menubar>,
    );
    const bar = screen.getByRole("menubar");
    expect(bar.tagName).toBe("NAV");
    expect(bar).toHaveClass("h-10");
  });

  it("keeps the menu open when a checkbox onSelect calls preventDefault", () => {
    const onSelect = vi.fn((event: Event) => {
      event.preventDefault();
    });
    render(
      <Menubar defaultValue="view">
        <MenubarMenu value="view">
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent>
            <MenubarCheckboxItem onSelect={onSelect}>
              Sidebar
            </MenubarCheckboxItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: /Sidebar/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("menuitem", { name: "View" })).toHaveAttribute(
      "data-state",
      "open",
    );
  });

  it("keeps the menu open when a radio onSelect calls preventDefault", () => {
    const onSelect = vi.fn((event: Event) => {
      event.preventDefault();
    });
    render(
      <Menubar defaultValue="view">
        <MenubarMenu value="view">
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent>
            <MenubarRadioGroup value="a">
              <MenubarRadioItem value="a">Alpha</MenubarRadioItem>
              <MenubarRadioItem onSelect={onSelect} value="b">
                Beta
              </MenubarRadioItem>
            </MenubarRadioGroup>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Beta/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("menuitem", { name: "View" })).toHaveAttribute(
      "data-state",
      "open",
    );
  });

  it("renders the child as the item with asChild", () => {
    render(
      <Menubar defaultValue="view">
        <MenubarMenu value="view">
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent>
            <MenubarCheckboxItem asChild>
              <button type="button">Sidebar</button>
            </MenubarCheckboxItem>
            <MenubarRadioGroup value="a">
              <MenubarRadioItem asChild value="a">
                <button type="button">Alpha</button>
              </MenubarRadioItem>
            </MenubarRadioGroup>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    expect(
      screen.getByRole("menuitemcheckbox", { name: /Sidebar/ }).tagName,
    ).toBe("BUTTON");
    expect(screen.getByRole("menuitemradio", { name: /Alpha/ }).tagName).toBe(
      "BUTTON",
    );
  });

  it("skips disabled items with the arrow keys", () => {
    render(
      <Menubar defaultValue="file">
        <MenubarMenu value="file">
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent>
            <MenubarItem>One</MenubarItem>
            <MenubarItem disabled>Two</MenubarItem>
            <MenubarItem>Three</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: "Home" });
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(screen.getByRole("menuitem", { name: "Three" })).toHaveAttribute(
      "data-highlighted",
    );
  });
});

describe("Menubar select event and re-choosing, like Radix", () => {
  it("dispatches onSelect on the item, before onCheckedChange", () => {
    const calls: string[] = [];
    const seen: (EventTarget | null)[] = [];
    render(
      <Menubar defaultValue="view">
        <MenubarMenu value="view">
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent>
            <MenubarCheckboxItem
              onCheckedChange={() => calls.push("checked")}
              onSelect={(event) => {
                calls.push("select");
                seen.push(event.target, event.currentTarget);
              }}
            >
              Sidebar
            </MenubarCheckboxItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    const box = screen.getByRole("menuitemcheckbox", { name: /Sidebar/ });
    fireEvent.click(box);
    expect(calls).toEqual(["select", "checked"]);
    expect(seen).toEqual([box, box]);
  });

  it("reports the chosen radio value again and sets the indicator data-state", () => {
    const calls: string[] = [];
    render(
      <Menubar defaultValue="view">
        <MenubarMenu value="view">
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent>
            <MenubarRadioGroup
              onValueChange={(value) => calls.push(`change ${value}`)}
              value="a"
            >
              <MenubarRadioItem onSelect={() => calls.push("select")} value="a">
                Alpha
              </MenubarRadioItem>
            </MenubarRadioGroup>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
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

describe("Menubar props inherited from the HTML elements, like Radix", () => {
  it("passes onChange on an item and value on a trigger to the elements", () => {
    const onChange = vi.fn();
    render(
      <Menubar>
        <MenubarMenu value="file">
          <MenubarTrigger value="tools">File</MenubarTrigger>
          <MenubarContent forceMount>
            <MenubarItem onChange={onChange}>
              <input aria-label="Rename" />
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    expect(screen.getByRole("menuitem", { name: "File" })).toHaveAttribute(
      "value",
      "tools",
    );
    fireEvent.change(screen.getByLabelText("Rename", { selector: "input" }), {
      target: { value: "x" },
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe("Menubar dir", () => {
  it("opens a submenu with ArrowLeft, not ArrowRight, when dir is rtl", () => {
    render(
      <Menubar defaultValue="file" dir="rtl">
        <MenubarMenu value="file">
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent>
            <MenubarSub>
              <MenubarSubTrigger>Share</MenubarSubTrigger>
              <MenubarSubContent>
                <MenubarItem>Email link</MenubarItem>
              </MenubarSubContent>
            </MenubarSub>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    const subTrigger = screen.getByRole("menuitem", { name: /Share/ });
    expect(screen.getByRole("menu")).toHaveAttribute("dir", "rtl");

    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowRight" });
    expect(subTrigger).toHaveAttribute("data-state", "closed");

    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowLeft" });
    expect(subTrigger).toHaveAttribute("data-state", "open");
    expect(screen.getAllByRole("menu")[1]).toHaveAttribute("data-side", "left");
  });

  it("puts dir on the bar", () => {
    render(<Bar dir="rtl" />);
    expect(screen.getByRole("menubar")).toHaveAttribute("dir", "rtl");
  });

  it.each([
    { dir: "rtl", from: "File", key: "ArrowLeft", to: "Edit" },
    { dir: "rtl", from: "File", key: "ArrowRight", to: "View" },
    { dir: "ltr", from: "File", key: "ArrowLeft", to: "View" },
    { dir: "ltr", from: "File", key: "ArrowRight", to: "Edit" },
  ] as const)(
    "moves from $from to $to with $key when dir is $dir",
    ({ dir, from, key, to }) => {
      render(
        <Menubar aria-label="Editor" dir={dir}>
          {["File", "Edit", "View"].map((name) => (
            <MenubarMenu key={name} value={name}>
              <MenubarTrigger>{name}</MenubarTrigger>
              <MenubarContent>
                <MenubarItem>{name} item</MenubarItem>
              </MenubarContent>
            </MenubarMenu>
          ))}
        </Menubar>,
      );
      const start = screen.getByRole("menuitem", { name: from });
      start.focus();

      fireEvent.keyDown(start, { key });

      expect(screen.getByRole("menuitem", { name: to })).toHaveFocus();
    },
  );
});

describe("MenubarTrigger HTML props", () => {
  it("puts value on the trigger element", () => {
    render(
      <Menubar aria-label="Editor">
        <MenubarMenu value="file">
          <MenubarTrigger
            defaultValue="fallback"
            onChange={vi.fn()}
            onSelect={vi.fn()}
            value="file-trigger"
          >
            File
          </MenubarTrigger>
        </MenubarMenu>
      </Menubar>,
    );

    expect(screen.getByRole("menuitem", { name: "File" })).toHaveAttribute(
      "value",
      "file-trigger",
    );
  });
});

/**
 * #1046: Enter and Space click a checkbox or radio item, as a pointer does, so
 * an `asChild` button's `onClick` runs once with the value change.
 */
describe("Menubar keys on asChild checkbox and radio items", () => {
  /**
   * Opens a menu of an `asChild` checkbox and two `asChild` radio items (the
   * first chosen), highlights an item with the `highlight` keys, then picks it with
   * `press` ("click" is a pointer click on `name`). Returns what ran and the
   * menu's state.
   */
  function pick(highlight: string[], name: RegExp, press: string) {
    const log: string[] = [];
    const { unmount } = render(
      <Menubar defaultValue="view">
        <MenubarMenu value="view">
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent>
            <MenubarCheckboxItem
              asChild
              onCheckedChange={(next) => log.push(`checked:${String(next)}`)}
            >
              <button onClick={() => log.push("click")} type="button">
                Grid
              </button>
            </MenubarCheckboxItem>
            <MenubarRadioGroup
              onValueChange={(next) => log.push(`radio:${next}`)}
              value="a"
            >
              {["a", "b"].map((value) => (
                <MenubarRadioItem asChild key={value} value={value}>
                  <button
                    onClick={() => log.push(`click:${value}`)}
                    type="button"
                  >
                    {value === "a" ? "Alpha" : "Beta"}
                  </button>
                </MenubarRadioItem>
              ))}
            </MenubarRadioGroup>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    const menu = screen.getByRole("menu");
    highlight.forEach((key) => {
      fireEvent.keyDown(menu, { key });
    });
    if (press === "click") {
      fireEvent.click(screen.getByText(name));
    } else {
      fireEvent.keyDown(menu, { key: press });
    }
    const state = screen.getByText("View").getAttribute("data-state");
    unmount();

    return { log, state };
  }

  const CASES = [
    {
      highlight: ["Home"],
      kind: "checkbox",
      log: ["click", "checked:true"],
      name: /Grid/u,
    },
    {
      highlight: ["End"],
      kind: "new radio",
      log: ["click:b", "radio:b"],
      name: /Beta/u,
    },
    {
      highlight: ["Home", "ArrowDown"],
      kind: "chosen radio",
      log: ["click:a", "radio:a"],
      name: /Alpha/u,
    },
  ];

  it.each(
    CASES.flatMap((item) => [
      { ...item, press: "Enter" },
      { ...item, press: " " },
    ]),
  )(
    "runs the child's onClick and the change once on $press on a $kind, as a click does",
    ({ highlight, log, name, press }) => {
      const clicked = pick(highlight, name, "click");
      expect(clicked).toEqual({ log, state: "closed" });
      expect(pick(highlight, name, press)).toEqual(clicked);
    },
  );
});
