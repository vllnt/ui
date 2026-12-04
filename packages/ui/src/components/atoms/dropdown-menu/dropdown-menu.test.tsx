import * as React from "react";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./dropdown-menu";

const item = (name: string) => screen.getByRole("menuitem", { name });

describe("DropdownMenu", () => {
  it("renders the trigger but keeps content closed by default", () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(screen.getByText("Menu")).toBeInTheDocument();
    expect(screen.queryByText("Item")).not.toBeInTheDocument();
  });

  it("renders the content when defaultOpen is true", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>Label</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(screen.getByText("Label")).toBeInTheDocument();
    expect(screen.getByText("Item")).toBeInTheDocument();
  });

  it('marks the content glass by default and solid with material="solid"', () => {
    const { rerender } = render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(screen.getByRole("menu")).toHaveAttribute("data-material", "glass");
    rerender(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent material="solid">
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(screen.getByRole("menu")).toHaveAttribute("data-material", "solid");
  });

  it("DropdownMenuShortcut renders the shortcut text", () => {
    render(<DropdownMenuShortcut>Cmd+K</DropdownMenuShortcut>);
    expect(screen.getByText("Cmd+K")).toBeInTheDocument();
  });

  it("renders the label and the separator as plain elements, with or without a menu", () => {
    render(
      <>
        <DropdownMenuLabel inset>Alone</DropdownMenuLabel>
        <DropdownMenuSeparator data-testid="rule" />
      </>,
    );
    expect(screen.getByText("Alone")).toHaveClass("pl-8", "font-semibold");
    expect(screen.getByTestId("rule")).toHaveAttribute("role", "separator");
    expect(screen.getByTestId("rule")).toHaveClass("bg-border");
  });

  it("renders Portal children in place", () => {
    render(
      <DropdownMenuPortal>
        <span>Portaled</span>
      </DropdownMenuPortal>,
    );
    expect(screen.getByText("Portaled")).toBeInTheDocument();
  });
});

describe("DropdownMenu opening", () => {
  it("opens from the trigger with the Radix attributes, and reports it as a boolean", () => {
    const onOpenChange = vi.fn();
    render(
      <DropdownMenu onOpenChange={onOpenChange}>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent className="extra">
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const trigger = screen.getByRole("button", { name: "Menu" });
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveAttribute("data-state", "closed");

    fireEvent.click(trigger);

    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(onOpenChange.mock.calls[0]).toHaveLength(1);
    expect(trigger).toHaveAttribute("data-state", "open");
    const menu = screen.getByRole("menu");
    expect(menu).toHaveAttribute("data-state", "open");
    expect(menu).toHaveAttribute("data-orientation", "vertical");
    expect(menu).toHaveAttribute("data-side", "bottom");
    expect(menu).toHaveAttribute("data-align", "center");
    expect(menu).toHaveClass("extra");
  });

  it("follows a controlled open prop and asks to close on Escape", () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <DropdownMenu onOpenChange={onOpenChange} open>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.keyDown(screen.getByRole("menu"), {
      key: "Escape",
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.getByText("Item")).toBeInTheDocument();

    rerender(
      <DropdownMenu onOpenChange={onOpenChange} open={false}>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute(
      "data-state",
      "closed",
    );
  });

  it("keeps the menu open when onEscapeKeyDown calls preventDefault", () => {
    const onEscapeKeyDown = vi.fn((event: KeyboardEvent) => {
      event.preventDefault();
    });
    const onOpenChange = vi.fn();
    render(
      <DropdownMenu defaultOpen onOpenChange={onOpenChange}>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent onEscapeKeyDown={onEscapeKeyDown}>
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.keyDown(screen.getByRole("menu"), {
      key: "Escape",
    });
    expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute(
      "data-state",
      "open",
    );
  });

  it("keeps the content in the page while closed with forceMount", () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent forceMount>
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(screen.getByText("Item")).toBeInTheDocument();
    expect(screen.getByRole("menu", { hidden: true })).toHaveAttribute(
      "data-state",
      "closed",
    );
  });

  it("forwards the content ref", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent ref={ref}>
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(ref.current).toBe(screen.getByRole("menu"));
  });

  it("renders the child as the trigger with asChild", () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <a href="#menu">Open</a>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const link = screen.getByRole("link", { name: "Open" });
    expect(link).toHaveAttribute("aria-haspopup", "menu");
    expect(link).toHaveAttribute("data-state", "closed");
  });

  it("returns focus to the trigger when it closes", async () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    item("Item").focus();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByRole("button", { name: "Menu" })).toHaveFocus();
  });

  it("leaves focus where onCloseAutoFocus put it after preventDefault", async () => {
    const onCloseAutoFocus = vi.fn((event: Event) => {
      event.preventDefault();
    });
    render(
      <>
        <input aria-label="Elsewhere" />
        <DropdownMenu defaultOpen>
          <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
          <DropdownMenuContent onCloseAutoFocus={onCloseAutoFocus}>
            <DropdownMenuItem>Item</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </>,
    );
    const elsewhere = screen.getByLabelText("Elsewhere");
    item("Item").focus();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    elsewhere.focus();
    await act(async () => {
      await Promise.resolve();
    });
    expect(onCloseAutoFocus).toHaveBeenCalledTimes(1);
    expect(elsewhere).toHaveFocus();
  });
});

describe("DropdownMenu items", () => {
  it("runs onSelect and onClick, then closes the menu", () => {
    const onSelect = vi.fn();
    const onClick = vi.fn();
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={onClick} onSelect={onSelect}>
            Copy
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(item("Copy"));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0]?.[0]).toBeInstanceOf(Event);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute(
      "data-state",
      "closed",
    );
  });

  it("keeps the menu open when onSelect calls preventDefault", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault();
            }}
          >
            Stay
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(item("Stay"));
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute(
      "data-state",
      "open",
    );
  });

  it("marks a disabled item and does not run it", () => {
    const onSelect = vi.fn();
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem disabled onSelect={onSelect}>
            Off
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(item("Off")).toHaveAttribute("data-disabled");
    fireEvent.click(item("Off"));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("renders the child as the item with asChild and indents with inset", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem asChild inset>
            <a href="#docs">Docs</a>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const link = screen.getByRole("menuitem", { name: "Docs" });
    expect(link.tagName).toBe("A");
    expect(link).toHaveAttribute("href", "#docs");
    expect(link).toHaveClass("pl-8");
  });

  it("stops at the last item, and wraps to the first only with loop, like Radix", () => {
    const { unmount } = render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent loop>
          <DropdownMenuItem>One</DropdownMenuItem>
          <DropdownMenuItem>Two</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: "End" });
    expect(item("Two")).toHaveAttribute("data-highlighted");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(item("One")).toHaveAttribute("data-highlighted");
    unmount();

    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>One</DropdownMenuItem>
          <DropdownMenuItem>Two</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const stopping = screen.getByRole("menu");
    fireEvent.keyDown(stopping, { key: "End" });
    fireEvent.keyDown(stopping, { key: "ArrowDown" });
    expect(item("Two")).toHaveAttribute("data-highlighted");
  });

  it("groups items", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuGroup data-testid="group">
            <DropdownMenuItem>One</DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(screen.getByTestId("group")).toHaveAttribute("role", "group");
  });
});

describe("DropdownMenu glyphs", () => {
  it("keeps the check, radio and submenu glyphs out of the item names", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem checked>Bold</DropdownMenuCheckboxItem>
          <DropdownMenuRadioGroup value="small">
            <DropdownMenuRadioItem value="small">Small</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    expect(
      screen.getByRole("menuitemcheckbox", { name: "Bold" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitemradio", { name: "Small" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "More" })).toBeInTheDocument();
    expect(
      ["✓", "○", "›"].map((glyph) =>
        screen.getByText(glyph).getAttribute("aria-hidden"),
      ),
    ).toEqual(["true", "true", "true"]);
  });
});

describe("DropdownMenu checkable items", () => {
  it("toggles a checkbox item with the Radix data-state values", () => {
    const onCheckedChange = vi.fn();
    const Example = () => {
      const [checked, setChecked] = React.useState(false);

      return (
        <DropdownMenu defaultOpen>
          <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuCheckboxItem
              checked={checked}
              closeOnSelect={false}
              onCheckedChange={(next) => {
                onCheckedChange(next);
                setChecked(next);
              }}
            >
              Bold
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    };
    render(<Example />);
    const box = screen.getByRole("menuitemcheckbox", { name: /Bold/ });
    expect(box).toHaveAttribute("data-state", "unchecked");
    expect(box).toHaveAttribute("aria-checked", "false");

    fireEvent.click(box);

    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(box).toHaveAttribute("data-state", "checked");
    expect(box).toHaveAttribute("aria-checked", "true");
  });

  it("closes the menu after a checkbox item is chosen, like Radix", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem>Bold</DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: /Bold/ }));
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute(
      "data-state",
      "closed",
    );
  });

  it("keeps the menu open for a checkbox item with closeOnSelect false", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem closeOnSelect={false}>
            Bold
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: /Bold/ }));
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute(
      "data-state",
      "open",
    );
  });

  it("reports an indeterminate checkbox item as indeterminate", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem checked="indeterminate">
            Some
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(
      screen.getByRole("menuitemcheckbox", { name: /Some/ }),
    ).toHaveAttribute("data-state", "indeterminate");
  });

  it("selects a radio item, reports its value as a string and closes the menu", () => {
    const onValueChange = vi.fn();
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup onValueChange={onValueChange} value="a">
            <DropdownMenuRadioItem value="a">Alpha</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="b">Beta</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const alpha = screen.getByRole("menuitemradio", {
      name: /Alpha/,
    });
    const beta = screen.getByRole("menuitemradio", {
      name: /Beta/,
    });
    expect(alpha).toHaveAttribute("data-state", "checked");
    expect(beta).toHaveAttribute("data-state", "unchecked");

    fireEvent.click(beta);

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange.mock.calls[0]?.[0]).toBe("b");
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute(
      "data-state",
      "closed",
    );
  });
});

describe("DropdownMenu submenus", () => {
  it("opens a submenu from its trigger with the Radix data-state values", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger inset>More</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="extra">
              <DropdownMenuItem>Nested</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const subTrigger = screen.getByRole("menuitem", {
      name: /More/,
    });
    expect(subTrigger).toHaveAttribute("data-state", "closed");
    expect(subTrigger).toHaveClass("pl-8");
    expect(screen.queryByText("Nested")).not.toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowRight" });

    expect(subTrigger).toHaveAttribute("data-state", "open");
    expect(screen.getByText("Nested")).toBeInTheDocument();
    const menus = screen.getAllByRole("menu");
    expect(menus[1]).toHaveClass("extra");
    expect(menus[1]).toHaveAttribute("data-state", "open");
  });
});

describe("DropdownMenu accessibility attributes", () => {
  it("exposes a mixed checkbox item as aria-checked=mixed, like Radix", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem checked="indeterminate">
            Mixed
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem checked>On</DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem checked={false}>
            Off
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>,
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

  it("names the menu after its trigger, whether it opened by click or by prop", () => {
    const { unmount } = render(
      <DropdownMenu>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const trigger = screen.getByRole("button", { name: "Menu" });
    fireEvent.click(trigger);
    expect(trigger.id).not.toBe("");
    expect(screen.getByRole("menu")).toHaveAttribute(
      "aria-labelledby",
      trigger.id,
    );
    unmount();

    render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(screen.getByRole("menu")).toHaveAttribute(
      "aria-labelledby",
      screen.getByRole("button", { name: "Menu" }).id,
    );
  });

  it("names a submenu after its sub trigger", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuSub defaultOpen>
            <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem>Nested</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const subTrigger = screen.getByRole("menuitem", { name: /More/ });
    expect(screen.getAllByRole("menu")[1]).toHaveAttribute(
      "aria-labelledby",
      subTrigger.id,
    );
  });
});

const menuTrigger = () => screen.getByRole("button", { name: "Menu" });
const keepOpen = (event: Event) => {
  event.preventDefault();
};

describe("DropdownMenu onSelect on checkbox and radio items", () => {
  it("runs onSelect with an event, still toggles, and closes the menu", () => {
    const onSelect = vi.fn();
    const onCheckedChange = vi.fn();
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem
            onCheckedChange={onCheckedChange}
            onSelect={onSelect}
          >
            Bold
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: /Bold/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0]?.[0]).toBeInstanceOf(Event);
    expect(onCheckedChange).toHaveBeenCalledTimes(1);
    expect(menuTrigger()).toHaveAttribute("data-state", "closed");
  });

  it("keeps the menu open when a checkbox onSelect calls preventDefault, and still toggles", () => {
    const onCheckedChange = vi.fn();
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem
            onCheckedChange={onCheckedChange}
            onSelect={keepOpen}
          >
            Bold
          </DropdownMenuCheckboxItem>
          <DropdownMenuItem>Other</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const box = screen.getByRole("menuitemcheckbox", { name: /Bold/ });
    fireEvent.click(box);
    expect(onCheckedChange).toHaveBeenCalledTimes(1);
    expect(box).toHaveAttribute("data-state", "checked");
    expect(menuTrigger()).toHaveAttribute("data-state", "open");

    fireEvent.click(item("Other"));
    expect(menuTrigger()).toHaveAttribute("data-state", "closed");
  });

  it("keeps the menu open when Enter selects a checkbox item whose onSelect calls preventDefault", () => {
    const onSelect = vi.fn(keepOpen);
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem onSelect={onSelect}>
            Bold
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    fireEvent.keyDown(menu, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(menuTrigger()).toHaveAttribute("data-state", "open");
  });

  it("runs a checkbox onSelect when closeOnSelect is false", () => {
    const onSelect = vi.fn();
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem closeOnSelect={false} onSelect={onSelect}>
            Bold
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: /Bold/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(menuTrigger()).toHaveAttribute("data-state", "open");
  });

  it("runs a radio onSelect, keeps the menu open on preventDefault and still reports the value", () => {
    const onSelect = vi.fn(keepOpen);
    const onValueChange = vi.fn();
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup onValueChange={onValueChange} value="a">
            <DropdownMenuRadioItem value="a">Alpha</DropdownMenuRadioItem>
            <DropdownMenuRadioItem onSelect={onSelect} value="b">
              Beta
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Beta/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0]?.[0]).toBeInstanceOf(Event);
    expect(onValueChange.mock.calls[0]?.[0]).toBe("b");
    expect(menuTrigger()).toHaveAttribute("data-state", "open");
  });

  it("runs a radio onSelect when the chosen item is already selected, and keeps the menu open on preventDefault", () => {
    const onSelect = vi.fn(keepOpen);
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup value="a">
            <DropdownMenuRadioItem onSelect={onSelect} value="a">
              Alpha
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Alpha/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(menuTrigger()).toHaveAttribute("data-state", "open");
  });

  it("closes the menu after a radio onSelect that does not call preventDefault", () => {
    const onSelect = vi.fn();
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup value="a">
            <DropdownMenuRadioItem value="a">Alpha</DropdownMenuRadioItem>
            <DropdownMenuRadioItem onSelect={onSelect} value="b">
              Beta
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Beta/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(menuTrigger()).toHaveAttribute("data-state", "closed");
  });
});

describe("DropdownMenu asChild on checkbox and radio items", () => {
  it("renders the child as a checkbox item and keeps its indicator", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem asChild closeOnSelect={false}>
            <button type="button">Bold</button>
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const box = screen.getByRole("menuitemcheckbox", { name: /Bold/ });
    expect(box.tagName).toBe("BUTTON");
    expect(box).toHaveAttribute("data-state", "unchecked");
    expect(box).not.toHaveTextContent("✓");

    fireEvent.click(box);

    expect(box).toHaveAttribute("data-state", "checked");
    expect(box).toHaveTextContent("✓");
    expect(box).toHaveTextContent("Bold");
  });

  it("renders the child as a radio item and keeps its indicator", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup value="a">
            <DropdownMenuRadioItem asChild value="a">
              <a href="#alpha">Alpha</a>
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const radio = screen.getByRole("menuitemradio", { name: /Alpha/ });
    expect(radio.tagName).toBe("A");
    expect(radio).toHaveAttribute("href", "#alpha");
    expect(radio).toHaveAttribute("data-state", "checked");
    expect(radio).toHaveTextContent("○");
  });
});

describe("DropdownMenu textValue on a sub trigger", () => {
  it("accepts textValue without putting it on the element", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger textValue="More tools">
              Tools
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem>Inner</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(item("Tools")).not.toHaveAttribute("textvalue");
    expect(item("Tools")).not.toHaveAttribute("textValue");
  });
});

describe("DropdownMenu keyboard navigation and disabled items", () => {
  it("skips disabled items with the arrow keys, Home and End, like Radix", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem disabled>Zero</DropdownMenuItem>
          <DropdownMenuItem>One</DropdownMenuItem>
          <DropdownMenuItem disabled>Two</DropdownMenuItem>
          <DropdownMenuItem>Three</DropdownMenuItem>
          <DropdownMenuItem disabled>Four</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: "Home" });
    expect(item("One")).toHaveAttribute("data-highlighted");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(item("Three")).toHaveAttribute("data-highlighted");
    expect(item("Two")).not.toHaveAttribute("data-highlighted");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(item("Three")).toHaveAttribute("data-highlighted");
    expect(item("Four")).not.toHaveAttribute("data-highlighted");
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    expect(item("One")).toHaveAttribute("data-highlighted");
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    expect(item("One")).toHaveAttribute("data-highlighted");
    fireEvent.keyDown(menu, { key: "End" });
    expect(item("Three")).toHaveAttribute("data-highlighted");
  });

  it("wraps past disabled items with loop", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent loop>
          <DropdownMenuItem>One</DropdownMenuItem>
          <DropdownMenuItem disabled>Two</DropdownMenuItem>
          <DropdownMenuItem>Three</DropdownMenuItem>
          <DropdownMenuItem disabled>Four</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: "End" });
    expect(item("Three")).toHaveAttribute("data-highlighted");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(item("One")).toHaveAttribute("data-highlighted");
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    expect(item("Three")).toHaveAttribute("data-highlighted");
  });

  it("starts from the last enabled item when ArrowUp opens the list", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>One</DropdownMenuItem>
          <DropdownMenuItem>Two</DropdownMenuItem>
          <DropdownMenuItem disabled>Three</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowUp" });
    expect(item("Two")).toHaveAttribute("data-highlighted");
  });

  it("skips disabled checkbox and radio items too", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>One</DropdownMenuItem>
          <DropdownMenuCheckboxItem disabled>Two</DropdownMenuCheckboxItem>
          <DropdownMenuRadioGroup value="a">
            <DropdownMenuRadioItem disabled value="a">
              Three
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="b">Four</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: "Home" });
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(screen.getByRole("menuitemradio", { name: /Four/ })).toHaveAttribute(
      "data-highlighted",
    );
  });

  it("does not find disabled items by typeahead", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Cherry</DropdownMenuItem>
          <DropdownMenuItem disabled>Banana</DropdownMenuItem>
          <DropdownMenuItem>Blueberry</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.keyDown(screen.getByRole("menu"), { key: "b" });
    expect(item("Blueberry")).toHaveAttribute("data-highlighted");
    expect(item("Banana")).not.toHaveAttribute("data-highlighted");
  });
});

const indicator = (name: RegExp, role: string) =>
  screen.getByRole(role, { name }).querySelector("span[aria-hidden]");

describe("DropdownMenu select event and re-choosing, like Radix", () => {
  it("dispatches a checkbox onSelect on the item, before onCheckedChange", () => {
    const calls: string[] = [];
    const seen: (EventTarget | null)[] = [];
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem
            onCheckedChange={() => calls.push("change")}
            onSelect={(event) => {
              calls.push("select");
              seen.push(event.target, event.currentTarget);
            }}
          >
            Bold
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const box = screen.getByRole("menuitemcheckbox", { name: /Bold/ });
    fireEvent.click(box);
    expect(calls).toEqual(["select", "change"]);
    expect(seen).toEqual([box, box]);
  });

  it("dispatches a radio onSelect on the item, before onValueChange", () => {
    const calls: string[] = [];
    const seen: (EventTarget | null)[] = [];
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup
            onValueChange={(value) => calls.push(`change ${value}`)}
            value="a"
          >
            <DropdownMenuRadioItem value="a">Alpha</DropdownMenuRadioItem>
            <DropdownMenuRadioItem
              onSelect={(event) => {
                calls.push("select");
                seen.push(event.target, event.currentTarget);
              }}
              value="b"
            >
              Beta
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const radio = screen.getByRole("menuitemradio", { name: /Beta/ });
    fireEvent.click(radio);
    expect(calls).toEqual(["select", "change b"]);
    expect(seen).toEqual([radio, radio]);
  });

  it("sets the item as the target of a select picked with the keyboard", () => {
    const seen: (EventTarget | null)[] = [];
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem
            onSelect={(event) => seen.push(event.target)}
          >
            Bold
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const menu = screen.getByRole("menu");
    const box = screen.getByRole("menuitemcheckbox");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    fireEvent.keyDown(menu, { key: "Enter" });
    expect(seen).toEqual([box]);
  });

  it("reports the value again, after onSelect, when the chosen radio item is picked", () => {
    const calls: string[] = [];
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup
            onValueChange={(value) => calls.push(`change ${value}`)}
            value="a"
          >
            <DropdownMenuRadioItem
              onSelect={() => calls.push("select")}
              value="a"
            >
              Alpha
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Alpha/ }));
    expect(calls).toEqual(["select", "change a"]);
    expect(menuTrigger()).toHaveAttribute("data-state", "closed");
  });

  it("reports the chosen value even when onSelect keeps the menu open", () => {
    const onValueChange = vi.fn();
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup onValueChange={onValueChange} value="a">
            <DropdownMenuRadioItem onSelect={keepOpen} value="a">
              Alpha
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Alpha/ }));
    expect(onValueChange.mock.calls[0]?.[0]).toBe("a");
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(menuTrigger()).toHaveAttribute("data-state", "open");
  });

  it("reports the chosen value again when Enter picks it", () => {
    const onValueChange = vi.fn();
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup onValueChange={onValueChange} value="a">
            <DropdownMenuRadioItem value="a">Alpha</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    fireEvent.keyDown(menu, { key: "Enter" });
    expect(onValueChange.mock.calls[0]?.[0]).toBe("a");
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it("puts the Radix data-state on the item indicators", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem checked>Bold</DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem checked="indeterminate">
            Italic
          </DropdownMenuCheckboxItem>
          <DropdownMenuRadioGroup value="a">
            <DropdownMenuRadioItem value="a">Alpha</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="b">Beta</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(indicator(/Bold/, "menuitemcheckbox")).toHaveAttribute(
      "data-state",
      "checked",
    );
    expect(indicator(/Italic/, "menuitemcheckbox")).toHaveAttribute(
      "data-state",
      "indeterminate",
    );
    expect(indicator(/Alpha/, "menuitemradio")).toHaveAttribute(
      "data-state",
      "checked",
    );
    expect(indicator(/Beta/, "menuitemradio")).toBeNull();
  });
});

describe("DropdownMenu props inherited from the HTML elements, like Radix", () => {
  it("passes onChange on an item to the element, where a child input reports", () => {
    const onChange = vi.fn();
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onChange={onChange}>
            <input aria-label="Rename" />
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.change(screen.getByLabelText("Rename"), {
      target: { value: "x" },
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("passes value and onChange on the trigger to the button", () => {
    const onChange = vi.fn();
    render(
      <DropdownMenu>
        <DropdownMenuTrigger onChange={onChange} value="tools">
          <input aria-label="Filter" />
        </DropdownMenuTrigger>
      </DropdownMenu>,
    );
    expect(screen.getByRole("button")).toHaveAttribute("value", "tools");
    fireEvent.change(screen.getByLabelText("Filter"), {
      target: { value: "x" },
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("passes onChange on a sub trigger to the element", () => {
    const onChange = vi.fn();
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger onChange={onChange}>
              <input aria-label="Filter" />
            </DropdownMenuSubTrigger>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.change(screen.getByLabelText("Filter"), {
      target: { value: "x" },
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("accepts a number as the radio group defaultValue, as Radix typed it", () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup defaultValue={1}>
            <DropdownMenuRadioItem value="1">One</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(screen.getByRole("menuitemradio", { name: /One/ })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });
});

function renderSubmenu(direction?: "ltr" | "rtl") {
  return render(
    <DropdownMenu defaultOpen dir={direction}>
      <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem>Nested</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>,
  );
}

describe("DropdownMenu dir", () => {
  it("opens the submenu with ArrowLeft, not ArrowRight, when dir is rtl", () => {
    renderSubmenu("rtl");
    const subTrigger = screen.getByRole("menuitem", { name: /More/ });

    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowRight" });
    expect(subTrigger).toHaveAttribute("data-state", "closed");

    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowLeft" });
    expect(subTrigger).toHaveAttribute("data-state", "open");
    expect(screen.getByText("Nested")).toBeInTheDocument();
  });

  it("opens the submenu on the left in rtl and on the right otherwise", () => {
    const { unmount } = renderSubmenu("rtl");
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowLeft" });
    expect(screen.getAllByRole("menu")[1]).toHaveAttribute("data-side", "left");
    unmount();

    renderSubmenu("ltr");
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowRight" });
    expect(screen.getAllByRole("menu")[1]).toHaveAttribute(
      "data-side",
      "right",
    );
  });

  it("puts dir on the menu and on its submenu, and leaves it off without a dir", () => {
    const { unmount } = renderSubmenu("rtl");
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowLeft" });
    screen.getAllByRole("menu").forEach((menu) => {
      expect(menu).toHaveAttribute("dir", "rtl");
    });
    unmount();

    renderSubmenu();
    expect(screen.getByRole("menu")).not.toHaveAttribute("dir");
  });

  it("lets a dir on the content win over the dir of the root", () => {
    render(
      <DropdownMenu defaultOpen dir="rtl">
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent dir="ltr">
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    expect(screen.getByRole("menu")).toHaveAttribute("dir", "ltr");
  });
});

describe("DropdownMenuTrigger HTML props", () => {
  it("puts value on the trigger element", () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger
          defaultValue="fallback"
          onChange={vi.fn()}
          onSelect={vi.fn()}
          value="menu-1"
        >
          Menu
        </DropdownMenuTrigger>
      </DropdownMenu>,
    );

    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute(
      "value",
      "menu-1",
    );
  });
});

/** Lets ui-sdk's focus work and the menu's highlight observer run. */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });

/** The item the menu's `aria-activedescendant` names. */
const activeItem = (menu: HTMLElement) =>
  document.querySelector(
    `[id="${menu.getAttribute("aria-activedescendant") ?? ""}"]`,
  );

/**
 * Records every focus move from now on, as "TAG name" of the element that took
 * focus, so a test can assert focus never left the element holding it.
 */
function recordFocusMoves(): () => string[] {
  const moves: string[] = [];
  document.addEventListener(
    "focusin",
    ({ target }) => {
      if (target instanceof HTMLElement) {
        moves.push(`${target.tagName} ${target.getAttribute("role") ?? ""}`);
      }
    },
    true,
  );

  return () => moves;
}

/** Opens the menu from its trigger with ArrowDown, as a keyboard user does. */
async function openWithKeyboard(trigger: HTMLElement) {
  trigger.focus();
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  await settle();

  return screen.getByRole("menu");
}

/** Presses `key` on the menu, which holds focus in the virtual model. */
async function press(menu: HTMLElement, key: string) {
  fireEvent.keyDown(menu, { key });
  await settle();
}

describe("DropdownMenu virtual focus", () => {
  function renderMenu(onSelect = vi.fn()) {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent focusModel="virtual">
          <DropdownMenuItem onSelect={() => onSelect("Cut")}>
            Cut
          </DropdownMenuItem>
          <DropdownMenuItem disabled onSelect={() => onSelect("Copy")}>
            Copy
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onSelect("Paste")}>
            Paste
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onSelect("Delete")}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    return screen.getByRole("button", { name: "Actions" });
  }

  it("keeps focus on the menu and names the highlighted item in aria-activedescendant", async () => {
    const menu = await openWithKeyboard(renderMenu());

    expect(menu).toHaveFocus();
    expect(activeItem(menu)).toBe(item("Cut"));
    expect(item("Cut")).toHaveAttribute("data-highlighted");
    const items = screen.getAllByRole("menuitem");
    expect(new Set(items.map((found) => found.id)).size).toBe(4);

    await press(menu, "ArrowDown");
    expect(activeItem(menu)).toBe(item("Paste"));
    expect(item("Paste")).toHaveAttribute("data-highlighted");
    expect(item("Cut")).not.toHaveAttribute("data-highlighted");
    await press(menu, "End");
    expect(activeItem(menu)).toBe(item("Delete"));
    await press(menu, "ArrowUp");
    expect(activeItem(menu)).toBe(item("Paste"));
    await press(menu, "Home");
    expect(activeItem(menu)).toBe(item("Cut"));
    expect(menu).toHaveFocus();
  });

  it("skips disabled items on the keyboard and never runs them", async () => {
    const onSelect = vi.fn();
    const menu = await openWithKeyboard(renderMenu(onSelect));

    await press(menu, "ArrowDown");
    expect(activeItem(menu)).toBe(item("Paste"));
    await press(menu, "ArrowUp");
    expect(activeItem(menu)).toBe(item("Cut"));
    expect(menu).toHaveFocus();

    fireEvent.click(item("Copy"));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("moves the highlight by typeahead", async () => {
    const menu = await openWithKeyboard(renderMenu());

    await press(menu, "d");
    expect(activeItem(menu)).toBe(item("Delete"));
    await press(menu, "c");
    expect(activeItem(menu)).not.toBe(item("Copy"));
    expect(menu).toHaveFocus();
  });

  it.each(["Enter", " "])(
    "runs the highlighted item on %j, closes and returns focus to the trigger",
    async (key) => {
      const onSelect = vi.fn();
      const trigger = renderMenu(onSelect);
      const menu = await openWithKeyboard(trigger);

      await press(menu, "ArrowDown");
      expect(menu).toHaveFocus();
      expect(activeItem(menu)).toBe(item("Paste"));
      await press(menu, key);

      expect(onSelect).toHaveBeenCalledExactlyOnceWith("Paste");
      expect(trigger).toHaveAttribute("data-state", "closed");
      expect(trigger).toHaveFocus();
    },
  );

  it("closes on Escape and returns focus to the trigger", async () => {
    const trigger = renderMenu();
    const menu = await openWithKeyboard(trigger);
    expect(menu).toHaveFocus();

    await press(menu, "Escape");

    expect(trigger).toHaveAttribute("data-state", "closed");
    expect(trigger).toHaveFocus();
  });

  it("closes on Tab", async () => {
    const trigger = renderMenu();
    const menu = await openWithKeyboard(trigger);
    expect(menu).toHaveFocus();

    await press(menu, "Tab");

    expect(trigger).toHaveAttribute("data-state", "closed");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("follows the pointer and runs the item it presses", async () => {
    const onSelect = vi.fn();
    const trigger = renderMenu(onSelect);
    fireEvent.click(trigger);
    await settle();
    const menu = screen.getByRole("menu");
    expect(menu).toHaveFocus();

    fireEvent.pointerMove(item("Delete"), {
      clientX: 5,
      clientY: 40,
      pointerType: "mouse",
    });
    await settle();
    expect(activeItem(menu)).toBe(item("Delete"));
    expect(menu).toHaveFocus();

    fireEvent.click(item("Delete"));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("Delete");
    expect(trigger).toHaveAttribute("data-state", "closed");
  });

  it("toggles checkbox and radio items from the keyboard", async () => {
    const onCheckedChange = vi.fn();
    const onValueChange = vi.fn();
    const selected: string[] = [];
    const onSelect = ({ target }: Event) => {
      if (target instanceof Element) {
        selected.push(`${target.getAttribute("role")} ${target.textContent}`);
      }
    };
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>View</DropdownMenuTrigger>
        <DropdownMenuContent focusModel="virtual">
          <DropdownMenuCheckboxItem
            checked={false}
            onCheckedChange={onCheckedChange}
            onSelect={onSelect}
          >
            Grid
          </DropdownMenuCheckboxItem>
          <DropdownMenuRadioGroup onValueChange={onValueChange} value="a">
            <DropdownMenuRadioItem value="a">A</DropdownMenuRadioItem>
            <DropdownMenuRadioItem onSelect={onSelect} value="b">
              B
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const trigger = screen.getByRole("button", { name: "View" });
    let menu = await openWithKeyboard(trigger);
    expect(activeItem(menu)).toBe(
      screen.getByRole("menuitemcheckbox", { name: /Grid/ }),
    );
    await press(menu, "Enter");
    expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything());

    menu = await openWithKeyboard(trigger);
    await press(menu, "End");
    expect(activeItem(menu)).toBe(
      screen.getByRole("menuitemradio", { name: /B/ }),
    );
    await press(menu, " ");
    expect(onValueChange).toHaveBeenCalledWith("b", expect.anything());
    expect(selected).toStrictEqual([
      "menuitemcheckbox Grid",
      "menuitemradio B",
    ]);
  });

  it("moves focus into a submenu and back, each menu naming its highlighted item", async () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent focusModel="virtual">
          <DropdownMenuItem>First</DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem>Nested</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const menu = await openWithKeyboard(
      screen.getByRole("button", { name: "Menu" }),
    );
    const subTrigger = screen.getByRole("menuitem", { name: /More/ });

    await press(menu, "ArrowDown");
    expect(activeItem(menu)).toBe(subTrigger);
    await press(menu, "ArrowRight");
    const submenu = screen.getAllByRole("menu")[1];
    expect(submenu).toHaveFocus();
    expect(activeItem(submenu)).toBe(item("Nested"));

    await press(submenu, "ArrowLeft");
    expect(screen.getAllByRole("menu")).toHaveLength(1);
    expect(menu).toHaveFocus();
    expect(activeItem(menu)).toBe(subTrigger);
  });

  it("keeps focus on the submenu while the keyboard or the pointer moves in it", async () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent focusModel="virtual">
          <DropdownMenuItem>First</DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem>One</DropdownMenuItem>
              <DropdownMenuItem>Two</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const menu = await openWithKeyboard(
      screen.getByRole("button", { name: "Menu" }),
    );
    await press(menu, "ArrowDown");
    await press(menu, "ArrowRight");
    const submenu = screen.getAllByRole("menu")[1];
    const moves = recordFocusMoves();

    await press(submenu, "ArrowDown");
    expect(activeItem(submenu)).toBe(item("Two"));
    await press(submenu, "ArrowUp");
    expect(activeItem(submenu)).toBe(item("One"));
    fireEvent.pointerLeave(submenu, {
      pointerType: "mouse",
      relatedTarget: document.body,
    });
    await settle();

    expect(moves()).toStrictEqual([]);
    expect(submenu).toHaveFocus();
    expect(submenu).not.toHaveAttribute("aria-activedescendant");
    expect(screen.getAllByRole("menu")).toHaveLength(2);
  });

  it("keeps focus on the menu with asChild link items", async () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent focusModel="virtual">
          <DropdownMenuItem asChild>
            <a href="#one">Link one</a>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <a href="#two">Link two</a>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const moves = recordFocusMoves();
    const menu = await openWithKeyboard(
      screen.getByRole("button", { name: "Menu" }),
    );
    await press(menu, "ArrowDown");

    expect(activeItem(menu)).toBe(item("Link two"));
    expect(menu).toHaveFocus();
    expect(moves().filter((target) => target.startsWith("A"))).toStrictEqual(
      [],
    );
  });

  it("stops naming a highlighted item once it leaves the menu", async () => {
    const actions = (names: string[]) => (
      <DropdownMenu>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent focusModel="virtual">
          {names.map((name) => (
            <DropdownMenuItem key={name}>{name}</DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
    const { rerender } = render(actions(["One", "Two", "Three"]));
    const menu = await openWithKeyboard(
      screen.getByRole("button", { name: "Menu" }),
    );
    await press(menu, "ArrowDown");
    expect(activeItem(menu)).toBe(item("Two"));

    rerender(actions(["One", "Three"]));
    await settle();

    expect(menu).not.toHaveAttribute("aria-activedescendant");
    await press(menu, "ArrowDown");
    expect(activeItem(menu)).not.toBeNull();
  });

  it("renders its items without ui-sdk warnings", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => null);
    const menu = await openWithKeyboard(renderMenu());
    await press(menu, "ArrowDown");

    expect(
      warn.mock.calls.filter(([message]) =>
        String(message).includes("[ui-sdk]"),
      ),
    ).toStrictEqual([]);
    warn.mockRestore();
  });

  it.each(["roving", "virtual"] as const)(
    "leaves an empty %s menu opened by the keyboard as roving focus does",
    async (focusModel) => {
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
          <DropdownMenuContent focusModel={focusModel} />
        </DropdownMenu>,
      );
      const trigger = screen.getByRole("button", { name: "Menu" });
      const menu = await openWithKeyboard(trigger);

      expect(trigger).toHaveFocus();
      expect(menu).toHaveAttribute("tabindex", "-1");
    },
  );

  it("keeps roving focus by default", async () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>One</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const menu = await openWithKeyboard(
      screen.getByRole("button", { name: "Menu" }),
    );

    expect(item("One")).toHaveFocus();
    expect(item("One")).toHaveAttribute("tabindex", "-1");
    expect(menu).toHaveAttribute("tabindex", "-1");
    expect(menu).not.toHaveAttribute("aria-activedescendant");
  });
});
