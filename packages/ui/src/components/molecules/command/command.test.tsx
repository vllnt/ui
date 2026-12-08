import { useState } from "react";

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dialog, DialogContent, DialogTitle } from "../../atoms/dialog/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../atoms/popover/popover";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "../alert-dialog/alert-dialog";

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "./command";

afterEach(() => {
  vi.restoreAllMocks();
});

function PaletteHarness(
  props: Pick<
    React.ComponentProps<typeof CommandDialog>,
    "fullScreenBelow" | "top"
  >,
) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => {
          setOpen(true);
        }}
        type="button"
      >
        Open palette
      </button>
      <CommandDialog onOpenChange={setOpen} open={open} {...props}>
        <CommandInput placeholder="Type a command" />
        <CommandList>
          <CommandItem>Profile</CommandItem>
        </CommandList>
      </CommandDialog>
    </>
  );
}

describe("Command", () => {
  it("renders a visible root that merges className and forwards ref", () => {
    const ref = { current: null };
    const { container } = render(
      <Command className="custom-class" ref={ref}>
        Test
      </Command>,
    );
    expect(container.firstChild).toBeVisible();
    expect(container.firstChild).toHaveClass("custom-class");
    expect(ref.current).toBeInstanceOf(HTMLElement);
  });

  it("dims only items cmdk marks as disabled (data-disabled=true)", () => {
    render(
      <Command>
        <CommandList>
          <CommandItem>Enabled</CommandItem>
          <CommandItem disabled>Disabled</CommandItem>
        </CommandList>
      </Command>,
    );
    const enabled = screen.getByRole("option", { name: "Enabled" });
    const disabled = screen.getByRole("option", { name: "Disabled" });

    expect(enabled).toHaveAttribute("data-disabled", "false");
    expect(disabled).toHaveAttribute("data-disabled", "true");
    [enabled, disabled].forEach((item) => {
      expect(item.className).not.toMatch(/data-\[disabled]:/);
      expect(item.className).toContain("data-[disabled=true]:opacity-50");
    });
  });
});

describe("CommandDialog", () => {
  it("returns focus to the element that opened it when closed with Escape", async () => {
    vi.spyOn(Element.prototype, "getClientRects").mockReturnValue(
      Object.assign([new DOMRect(0, 0, 1, 1)], { item: () => null }),
    );
    render(<PaletteHarness />);
    const opener = screen.getByRole("button", { name: "Open palette" });

    opener.focus();
    fireEvent.click(opener);
    const input = screen.getByPlaceholderText("Type a command");
    await waitFor(() => {
      expect(input).toHaveFocus();
    });

    fireEvent.keyDown(input, { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(opener).toHaveFocus();
    });
  });

  it("is a dialog named Command Menu that holds the palette", () => {
    render(
      <CommandDialog defaultOpen>
        <CommandInput placeholder="Type a command" />
        <CommandList>
          <CommandItem>Profile</CommandItem>
        </CommandList>
      </CommandDialog>,
    );
    const dialog = screen.getByRole("dialog", { name: "Command Menu" });

    expect(dialog).toContainElement(screen.getByRole("listbox"));
    expect(dialog.querySelector("[cmdk-root]")).not.toBeNull();
  });

  it("names the dialog from the title prop", () => {
    render(
      <CommandDialog defaultOpen title="Jump to page">
        <CommandInput placeholder="Type a command" />
        <CommandList>
          <CommandItem>Profile</CommandItem>
        </CommandList>
      </CommandDialog>,
    );

    expect(
      screen.getByRole("dialog", { name: "Jump to page" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("dialog", { name: "Command Menu" }),
    ).not.toBeInTheDocument();
  });

  it("names the search field and the list from the title", () => {
    const { rerender } = render(
      <CommandDialog defaultOpen>
        <CommandInput placeholder="Type a command" />
        <CommandList>
          <CommandItem>Profile</CommandItem>
        </CommandList>
      </CommandDialog>,
    );

    expect(
      screen.getByRole("combobox", { name: "Command Menu" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("listbox", { name: "Command Menu" }),
    ).toBeInTheDocument();
    rerender(
      <CommandDialog defaultOpen title="Jump to page">
        <CommandInput placeholder="Type a command" />
        <CommandList>
          <CommandItem>Profile</CommandItem>
        </CommandList>
      </CommandDialog>,
    );

    expect(
      screen.getByRole("combobox", { name: "Jump to page" }),
    ).toBeInTheDocument();
    rerender(
      <CommandDialog defaultOpen>
        <CommandInput aria-label="Search pages" placeholder="Type a command" />
        <CommandList>
          <CommandItem>Profile</CommandItem>
        </CommandList>
      </CommandDialog>,
    );

    expect(
      screen.getByRole("combobox", { name: "Search pages" }),
    ).toBeInTheDocument();
  });

  it("runs an item and reports the dialog closing through onOpenChange", () => {
    const onSelect = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <CommandDialog defaultOpen onOpenChange={onOpenChange}>
        <CommandList>
          <CommandItem onSelect={onSelect} value="profile">
            Profile
          </CommandItem>
        </CommandList>
      </CommandDialog>,
    );
    fireEvent.click(screen.getByRole("option", { name: "Profile" }));

    expect(onSelect).toHaveBeenCalledWith("profile");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

const dialogBackdrop = () =>
  document.querySelector('[data-slot="dialog-backdrop"]');

const pageScrollLocked = () =>
  document.documentElement.style.overflow === "hidden" ||
  document.body.style.overflow === "hidden";

const openPalette = (
  props: Omit<React.ComponentProps<typeof CommandDialog>, "children"> = {},
) => {
  render(
    <CommandDialog defaultOpen {...props}>
      <CommandInput placeholder="Type a command" />
      <CommandList>
        <CommandItem>Profile</CommandItem>
      </CommandList>
    </CommandDialog>,
  );

  return screen.getByRole("dialog", { name: "Command Menu" });
};

describe("CommandDialog placement", () => {
  it("stays a centred card at every width by default", () => {
    const dialog = openPalette();

    expect(dialog).toHaveClass("top-[50%]", "translate-y-[-50%]", "max-w-lg");
    expect(dialog).not.toHaveAttribute("data-fullscreen-below");
  });

  it.each([640, 768, 1024] as const)(
    "marks the dialog for the full-screen styles below fullScreenBelow=%i",
    (fullScreenBelow) => {
      const dialog = openPalette({ fullScreenBelow });

      expect(dialog).toHaveAttribute(
        "data-fullscreen-below",
        String(fullScreenBelow),
      );
      expect(dialog).toHaveClass("top-[50%]", "max-w-lg");
    },
  );

  it("keeps fullScreenBelow with presentation dialog", () => {
    const dialog = openPalette({
      fullScreenBelow: 768,
      presentation: "dialog",
    });

    expect(dialog).toHaveAttribute("data-fullscreen-below", "768");
  });

  it("pins the card's top edge at 20% with top upper-third", () => {
    const dialog = openPalette({ top: "upper-third" });

    expect(dialog).toHaveClass("top-[20%]", "translate-y-0");
    expect(dialog).not.toHaveClass("top-[50%]", "translate-y-[-50%]");
  });

  it("passes presentation to the dialog root untouched", () => {
    openPalette({ presentation: "dialog" });
    expect(dialogBackdrop()).toHaveAttribute("popover");
    cleanup();

    render(
      <CommandDialog defaultOpen presentation="sheet">
        <CommandInput placeholder="Type a command" />
      </CommandDialog>,
    );
    expect(dialogBackdrop()).not.toHaveAttribute("popover");
  });

  it("draws the close button unless closeButton is false", () => {
    openPalette();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("drops the close button with closeButton={false}", () => {
    openPalette({ closeButton: false });
    expect(
      screen.queryByRole("button", { name: "Close" }),
    ).not.toBeInTheDocument();
  });

  it("names the close button from labels.close", () => {
    openPalette({ labels: { close: "Fermer" } });
    expect(screen.getByRole("button", { name: "Fermer" })).toBeInTheDocument();
  });

  it("keeps the full-screen dialog modal: focus in the search, scroll lock, Escape, focus return", async () => {
    vi.spyOn(Element.prototype, "getClientRects").mockReturnValue(
      Object.assign([new DOMRect(0, 0, 1, 1)], { item: () => null }),
    );
    render(<PaletteHarness fullScreenBelow={768} top="upper-third" />);
    const opener = screen.getByRole("button", { name: "Open palette" });

    opener.focus();
    fireEvent.click(opener);
    const dialog = screen.getByRole("dialog", { name: "Command Menu" });
    const input = screen.getByPlaceholderText("Type a command");
    await waitFor(() => {
      expect(input).toHaveFocus();
    });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("data-fullscreen-below", "768");
    await waitFor(() => {
      expect(pageScrollLocked()).toBe(true);
    });

    fireEvent.keyDown(input, { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(opener).toHaveFocus();
    });
    await waitFor(() => {
      expect(pageScrollLocked()).toBe(false);
    });
  });
});

const separatorView = (separator: React.ReactNode) => (
  <Command>
    <CommandInput placeholder="Search" />
    <CommandList>
      <CommandGroup heading="One">
        <CommandItem>First</CommandItem>
      </CommandGroup>
      {separator}
      <CommandGroup heading="Two">
        <CommandItem>Second</CommandItem>
      </CommandGroup>
    </CommandList>
  </Command>
);

const axeViolations = async (separator: React.ReactNode) => {
  const { container, unmount } = render(separatorView(separator));
  const results = await axe.run(container, {
    runOnly: { type: "rule", values: ["aria-required-children"] },
  });
  unmount();
  return results.violations.map((violation) => violation.id);
};

describe("CommandSeparator", () => {
  it("keeps cmdk-separator and role separator, hides from assistive tech, and hides while searching", () => {
    const { container } = render(
      separatorView(<CommandSeparator data-testid="separator" />),
    );
    const separator = screen.getByTestId("separator");

    expect(separator).toHaveAttribute("cmdk-separator");
    expect(separator).toHaveAttribute("role", "separator");
    expect(separator).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("separator")).toBeNull();
    expect(screen.getByRole("separator", { hidden: true })).toBe(separator);
    expect(container.querySelector("[role=separator]")).toBe(separator);
    type("fir");
    expect(container.querySelector("[data-testid=separator]")).toBeNull();
  });

  it("opts out of aria-hidden with aria-hidden={false}", () => {
    render(
      separatorView(
        <CommandSeparator aria-hidden={false} data-testid="separator" />,
      ),
    );

    expect(screen.getByRole("separator")).toBe(screen.getByTestId("separator"));
  });

  it("passes axe aria-required-children in the listbox, which a visible separator role does not", async () => {
    expect(await axeViolations(<CommandSeparator />)).toEqual([]);
    expect(
      await axeViolations(<CommandSeparator aria-hidden={false} />),
    ).toEqual(["aria-required-children"]);
  });
});

describe("CommandInput focus", () => {
  it("marks the input row when the input has focus (WCAG 2.4.7)", () => {
    render(
      <Command>
        <CommandInput placeholder="Search" />
      </Command>,
    );
    const wrapper = screen
      .getByPlaceholderText("Search")
      .closest("[cmdk-input-wrapper]");
    expect(wrapper).toHaveClass("focus-within:border-ring");
  });
});

const names = () =>
  screen.queryAllByRole("option").map((option) => option.textContent);

describe("Command cmdk-style API", () => {
  it("emits the cmdk attributes that styles and tests select on", () => {
    const { container } = render(
      <Command>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandGroup heading="Suggestions">
            <CommandItem>Calendar</CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>,
    );
    const item = screen.getByRole("option", { name: "Calendar" });

    expect(container.querySelector("[cmdk-root]")).not.toBeNull();
    expect(screen.getByPlaceholderText("Search")).toHaveAttribute(
      "cmdk-input",
      "",
    );
    expect(screen.getByRole("listbox")).toHaveAttribute("cmdk-list", "");
    expect(item).toHaveAttribute("cmdk-item", "");
    expect(item.closest("[cmdk-group]")).not.toBeNull();
    expect(container.querySelector("[cmdk-group-heading]")).toHaveTextContent(
      "Suggestions",
    );
  });

  it("names the list Suggestions unless a label is given", () => {
    const { rerender } = render(
      <Command>
        <CommandList>
          <CommandItem>One</CommandItem>
        </CommandList>
      </Command>,
    );

    expect(
      screen.getByRole("listbox", { name: "Suggestions" }),
    ).toBeInTheDocument();
    rerender(
      <Command label="Models">
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandItem>One</CommandItem>
        </CommandList>
      </Command>,
    );
    expect(screen.getByRole("listbox", { name: "Models" })).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Models" }),
    ).toBeInTheDocument();
  });

  it("names the list by its label over the search field, and by the field without one", () => {
    const { rerender } = render(
      <Command>
        <CommandInput aria-label="Search" />
        <CommandList label="Results">
          <CommandItem>One</CommandItem>
        </CommandList>
      </Command>,
    );

    expect(screen.getByRole("listbox")).toHaveAccessibleName("Results");
    expect(screen.getByRole("combobox")).toHaveAccessibleName("Search");
    rerender(
      <Command>
        <CommandInput aria-label="Search" />
        <CommandList>
          <CommandItem>One</CommandItem>
        </CommandList>
      </Command>,
    );
    expect(screen.getByRole("listbox")).toHaveAccessibleName("Search");
  });

  it("filters by the item value and keywords, and shows the empty state", async () => {
    render(
      <Command>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandEmpty>Nothing found</CommandEmpty>
          <CommandItem keywords={["mail"]} value="inbox">
            Inbox
          </CommandItem>
          <CommandItem value="calendar">Calendar</CommandItem>
        </CommandList>
      </Command>,
    );
    const input = screen.getByPlaceholderText("Search");

    await waitFor(() => {
      expect(screen.getByRole("option", { name: "Inbox" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
    });
    expect(screen.queryByText("Nothing found")).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: "cal" } });
    expect(names()).toEqual(["Calendar"]);
    fireEvent.change(input, { target: { value: "mail" } });
    expect(names()).toEqual(["Inbox"]);
    fireEvent.change(input, { target: { value: "zzz" } });
    expect(names()).toEqual([]);
    expect(await screen.findByText("Nothing found")).toBeInTheDocument();
  });

  it("filters on the value, not the visible text, when a value is given", () => {
    render(
      <Command>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandItem value="alpha beta">Shown text</CommandItem>
        </CommandList>
      </Command>,
    );
    const input = screen.getByPlaceholderText("Search");

    fireEvent.change(input, { target: { value: "beta" } });
    expect(names()).toEqual(["Shown text"]);
    fireEvent.change(input, { target: { value: "shown" } });
    expect(names()).toEqual([]);
  });

  it("keeps every item when shouldFilter is false", () => {
    render(
      <Command shouldFilter={false}>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandItem>Alpha</CommandItem>
          <CommandItem>Beta</CommandItem>
        </CommandList>
      </Command>,
    );
    fireEvent.change(screen.getByPlaceholderText("Search"), {
      target: { value: "zzz" },
    });

    expect(names()).toEqual(["Alpha", "Beta"]);
  });

  it("calls onSelect with the value, or the text when there is no value", () => {
    const onSelect = vi.fn();
    render(
      <Command>
        <CommandList>
          <CommandItem onSelect={onSelect} value=" with-value ">
            One
          </CommandItem>
          <CommandItem onSelect={onSelect}>Two</CommandItem>
        </CommandList>
      </Command>,
    );
    fireEvent.click(screen.getByRole("option", { name: "One" }));
    fireEvent.click(screen.getByRole("option", { name: "Two" }));

    expect(onSelect).toHaveBeenNthCalledWith(1, "with-value");
    expect(onSelect).toHaveBeenNthCalledWith(2, "Two");
  });

  it("does not run a disabled item", () => {
    const onSelect = vi.fn();
    render(
      <Command>
        <CommandList>
          <CommandItem disabled onSelect={onSelect}>
            Locked
          </CommandItem>
        </CommandList>
      </Command>,
    );
    fireEvent.click(screen.getByRole("option", { name: "Locked" }));

    expect(onSelect).not.toHaveBeenCalled();
  });

  it("highlights the first item, moves with the arrow keys and runs it with Enter", async () => {
    const onSelect = vi.fn();
    const onValueChange = vi.fn();
    render(
      <Command onValueChange={onValueChange}>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandItem value="first">First</CommandItem>
          <CommandItem onSelect={onSelect} value="second">
            Second
          </CommandItem>
        </CommandList>
      </Command>,
    );
    const input = screen.getByPlaceholderText("Search");
    input.focus();
    await waitFor(() => {
      expect(screen.getByRole("option", { name: "First" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
    });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onValueChange).toHaveBeenCalledWith("second");
    expect(onSelect).toHaveBeenCalledWith("second");
  });

  it("controls the search text with value and onValueChange on the input", () => {
    const onValueChange = vi.fn();
    const view = (value: string) => (
      <Command>
        <CommandInput
          onValueChange={onValueChange}
          placeholder="Search"
          value={value}
        />
        <CommandList>
          <CommandItem>Alpha</CommandItem>
          <CommandItem>Beta</CommandItem>
        </CommandList>
      </Command>
    );
    const { rerender } = render(view("alp"));

    expect(screen.getByPlaceholderText("Search")).toHaveValue("alp");
    expect(names()).toEqual(["Alpha"]);
    fireEvent.change(screen.getByPlaceholderText("Search"), {
      target: { value: "bet" },
    });
    expect(onValueChange).toHaveBeenCalledWith("bet");
    rerender(view("bet"));
    expect(names()).toEqual(["Beta"]);
    rerender(view(""));
    expect(names()).toEqual(["Alpha", "Beta"]);
  });

  it("hides a group while none of its items matches", async () => {
    render(
      <Command>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandGroup heading="Letters">
            <CommandItem>Alpha</CommandItem>
          </CommandGroup>
          <CommandGroup heading="Numbers">
            <CommandItem>One</CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>,
    );
    fireEvent.change(screen.getByPlaceholderText("Search"), {
      target: { value: "alp" },
    });

    await waitFor(() => {
      expect(screen.getByText("Numbers")).not.toBeVisible();
    });
    expect(screen.getByText("Letters")).toBeVisible();
  });

  it("renders an asChild item as its child element", () => {
    render(
      <Command>
        <CommandList>
          <CommandItem asChild>
            <a href="#go">Go there</a>
          </CommandItem>
        </CommandList>
      </Command>,
    );

    expect(screen.getByRole("option", { name: "Go there" }).tagName).toBe("A");
  });
});

describe("CommandSeparator alwaysRender", () => {
  it("keeps the separator while searching when alwaysRender is set", () => {
    render(
      <Command>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandItem>First</CommandItem>
          <CommandSeparator alwaysRender data-testid="separator" />
          <CommandItem>Second</CommandItem>
        </CommandList>
      </Command>,
    );
    fireEvent.change(screen.getByPlaceholderText("Search"), {
      target: { value: "fir" },
    });

    expect(screen.getByTestId("separator")).toBeInTheDocument();
  });
});

describe("CommandEmpty layout", () => {
  it("takes no padding while items match, and stays out of the listbox's roles", () => {
    render(
      <Command>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandEmpty>No results</CommandEmpty>
          <CommandItem>First</CommandItem>
        </CommandList>
      </Command>,
    );
    const listbox = screen.getByRole("listbox");
    const empty = listbox.querySelector("[cmdk-empty]");

    expect(within(listbox).queryByRole("status")).toBeNull();
    expect(empty).toHaveAttribute("role", "presentation");
    expect(empty).not.toHaveAttribute("aria-live");
    expect(empty).toBeEmptyDOMElement();
    expect(empty).toHaveClass("py-6", "empty:py-0");
  });

  it("announces the message as a live region outside the list", () => {
    const { container } = render(
      <Command>
        <CommandInput placeholder="Search" />
        <CommandEmpty>No results</CommandEmpty>
        <CommandList>
          <CommandItem>First</CommandItem>
        </CommandList>
      </Command>,
    );

    expect(within(container).getByRole("status")).toHaveAttribute("aria-live");
  });
});

const shortestFirst = (value: string, search: string) =>
  value.toLowerCase().includes(search.toLowerCase()) ? 1 / value.length : 0;

const apps = [
  "Calendar",
  "Search emoji",
  "Calculator (offline)",
  "Profile",
  "Settings",
  "Keyboard shortcuts",
  "Toggle theme",
];

const keywordsOf: Record<string, string[]> = {
  Profile: ["account"],
  Settings: ["preferences", "config"],
  "Toggle theme": ["dark", "light"],
};

const appItems = (list: string[]) =>
  list.map((name) => (
    <CommandItem key={name} keywords={keywordsOf[name]} value={name}>
      {name}
    </CommandItem>
  ));

const type = (value: string) => {
  fireEvent.change(screen.getByPlaceholderText("Search"), {
    target: { value },
  });
};

const headings = () =>
  [...document.querySelectorAll("[cmdk-group-heading]")].map(
    (heading) => heading.textContent,
  );

const highlighted = () =>
  screen
    .queryAllByRole("option")
    .find((option) => option.getAttribute("aria-selected") === "true")
    ?.textContent;

const press = (key: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(screen.getByPlaceholderText("Search"), { key, ...init });

const highlightedAs = (name: string) =>
  waitFor(() => {
    expect(highlighted()).toBe(name);
  });

function Palette({ children }: { children: React.ReactNode }) {
  return (
    <Command>
      <CommandInput placeholder="Search" />
      <CommandList>{children}</CommandList>
    </Command>
  );
}

function AppRow({ name }: { name: string }) {
  return (
    <CommandItem keywords={keywordsOf[name]} value={name}>
      {name}
    </CommandItem>
  );
}

describe("Command ranking", () => {
  it("orders items by the cmdk score, best first, and keeps ties in written order", () => {
    render(<Palette>{appItems(apps)}</Palette>);

    type("c");
    expect(names()).toEqual([
      "Calendar",
      "Calculator (offline)",
      "Settings",
      "Search emoji",
      "Profile",
      "Keyboard shortcuts",
    ]);
    type("tt");
    expect(names()).toEqual([
      "Toggle theme",
      "Settings",
      "Profile",
      "Calculator (offline)",
      "Keyboard shortcuts",
    ]);
    type("e");
    expect(names()).toEqual([
      "Search emoji",
      "Calendar",
      "Calculator (offline)",
      "Profile",
      "Settings",
      "Keyboard shortcuts",
      "Toggle theme",
    ]);
  });

  it("matches keywords as extra words after the value", () => {
    render(<Palette>{appItems(apps)}</Palette>);

    type("acc");
    expect(names()[0]).toBe("Profile");
  });

  it("ranks the items of each group and keeps the groups where they are, as cmdk 1.1.1 does", () => {
    render(
      <Palette>
        <CommandGroup heading="Apps">{appItems(apps.slice(0, 3))}</CommandGroup>
        <CommandGroup heading="System">{appItems(apps.slice(3))}</CommandGroup>
      </Palette>,
    );

    type("tt");
    expect(names()).toEqual([
      "Calculator (offline)",
      "Toggle theme",
      "Settings",
      "Profile",
      "Keyboard shortcuts",
    ]);
    expect(headings()).toEqual(["Apps", "System"]);
  });

  it("ranks items that a component renders, and items in a wrapper element", () => {
    render(
      <Palette>
        {apps.slice(0, 3).map((name) => (
          <AppRow key={name} name={name} />
        ))}
        {apps.slice(3).map((name) => (
          <div key={name}>
            <AppRow name={name} />
          </div>
        ))}
      </Palette>,
    );

    type("tt");
    expect(names()).toEqual([
      "Toggle theme",
      "Settings",
      "Profile",
      "Calculator (offline)",
      "Keyboard shortcuts",
    ]);
  });

  it("puts the items back in written order when the search clears", () => {
    render(<Palette>{appItems(apps)}</Palette>);

    type("tt");
    type("");
    expect(names()).toEqual(apps);
  });

  it("highlights the best match, and the arrow keys follow the ranked order", async () => {
    render(<Palette>{appItems(apps)}</Palette>);
    const input = screen.getByPlaceholderText("Search");

    type("tt");
    await waitFor(() => {
      expect(highlighted()).toBe("Toggle theme");
    });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(highlighted()).toBe("Settings");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(highlighted()).toBe("Profile");
  });

  it("ranks an item that mounts while a search is active", async () => {
    function Late() {
      const [shown, setShown] = useState(false);
      return (
        <Palette>
          {appItems(apps.slice(0, 3))}
          {shown ? <AppRow name="Toggle theme" /> : null}
          <button
            onClick={() => {
              setShown(true);
            }}
            type="button"
          >
            Show
          </button>
        </Palette>
      );
    }
    render(<Late />);

    type("tt");
    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    await waitFor(() => {
      expect(names()).toEqual(["Toggle theme", "Calculator (offline)"]);
    });
  });

  it("keeps written order and every item when shouldFilter is false", () => {
    render(
      <Command shouldFilter={false}>
        <CommandInput placeholder="Search" />
        <CommandList>{appItems(apps)}</CommandList>
      </Command>,
    );

    type("tt");
    expect(names()).toEqual(apps);
  });

  it("ranks by the score a custom filter returns", () => {
    render(
      <Command filter={shortestFirst}>
        <CommandInput placeholder="Search" />
        <CommandList>{appItems(apps)}</CommandList>
      </Command>,
    );

    type("e");
    expect(names()).toEqual([
      "Profile",
      "Calendar",
      "Settings",
      "Search emoji",
      "Toggle theme",
      "Keyboard shortcuts",
      "Calculator (offline)",
    ]);
  });
});

describe("Command parts restored from 0.3.0", () => {
  it("merges the className of CommandEmpty over the built-in classes", () => {
    const { container } = render(
      <Palette>
        <CommandEmpty className="custom-empty">Nothing found</CommandEmpty>
        <CommandItem value="apple">Apple</CommandItem>
      </Palette>,
    );

    type("zzz");
    const empty = container.querySelector("[cmdk-empty]");

    expect(empty).toHaveClass("custom-empty");
    expect(empty).toHaveClass("text-center");
  });

  it("renders each part as its child element with asChild", () => {
    render(
      <Command>
        <CommandInput asChild>
          <input data-testid="own-input" placeholder="Search" />
        </CommandInput>
        <CommandList asChild>
          <section data-testid="own-list">
            <CommandGroup asChild heading="Fruit">
              <article data-testid="own-group">
                <CommandItem value="apple">Apple</CommandItem>
              </article>
            </CommandGroup>
            <CommandSeparator alwaysRender asChild>
              <hr data-testid="own-separator" />
            </CommandSeparator>
          </section>
        </CommandList>
        <CommandEmpty asChild>
          <p data-testid="own-empty">Nothing found</p>
        </CommandEmpty>
      </Command>,
    );
    const group = screen.getByTestId("own-group");

    expect(screen.getByTestId("own-input").tagName).toBe("INPUT");
    expect(screen.getByTestId("own-input")).toHaveAttribute("cmdk-input", "");
    expect(screen.getByRole("combobox")).toBe(screen.getByTestId("own-input"));
    expect(screen.getByRole("listbox")).toBe(screen.getByTestId("own-list"));
    expect(screen.getByTestId("own-list").tagName).toBe("SECTION");
    expect(group.tagName).toBe("ARTICLE");
    expect(group).toHaveAttribute("cmdk-group", "");
    expect(group.querySelector("[cmdk-group-heading]")).toHaveTextContent(
      "Fruit",
    );
    expect(group).toContainElement(
      screen.getByRole("option", { name: "Apple" }),
    );
    expect(screen.getByTestId("own-separator").tagName).toBe("HR");
    expect(screen.getByTestId("own-separator")).toHaveAttribute(
      "role",
      "separator",
    );
    expect(screen.getByTestId("own-separator")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    type("zzz");
    expect(screen.getByTestId("own-empty").tagName).toBe("P");
  });

  it("keeps an asChild empty state presentational inside the list", () => {
    render(
      <Palette>
        <CommandEmpty asChild>
          <p data-testid="own-empty">Nothing found</p>
        </CommandEmpty>
        <CommandItem value="apple">Apple</CommandItem>
      </Palette>,
    );

    type("zzz");

    expect(screen.getByTestId("own-empty")).toHaveAttribute(
      "role",
      "presentation",
    );
    expect(screen.getByTestId("own-empty")).not.toHaveAttribute("aria-live");
  });

  it("passes onChange to the item element", () => {
    const onChange = vi.fn();
    render(
      <Palette>
        <CommandItem onChange={onChange} value="volume">
          <input aria-label="Volume" />
        </CommandItem>
      </Palette>,
    );

    fireEvent.change(screen.getByLabelText("Volume"), {
      target: { value: "7" },
    });

    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe("Command filtering restored from 0.3.0", () => {
  it("keeps a forceMount item while the search hides the others", () => {
    render(
      <Palette>
        <CommandItem value="apple">Apple</CommandItem>
        <CommandItem forceMount value="create">
          Create new
        </CommandItem>
      </Palette>,
    );

    type("zzz");

    expect(names()).toEqual(["Create new"]);
    type("app");
    expect(names()).toEqual(["Apple", "Create new"]);
  });

  it("keeps the group and every item of a forceMount group", () => {
    const { container } = render(
      <Palette>
        <CommandGroup forceMount heading="Actions" value="actions">
          <CommandItem value="create">Create new</CommandItem>
        </CommandGroup>
        <CommandGroup heading="Fruit">
          <CommandItem value="apple">Apple</CommandItem>
        </CommandGroup>
      </Palette>,
    );

    type("zzz");
    const groups = [...container.querySelectorAll("[cmdk-group]")];

    expect(names()).toEqual(["Create new"]);
    expect(groups.map((group) => group.hasAttribute("hidden"))).toEqual([
      false,
      true,
    ]);
  });

  it("hides a forceMount group that holds no items, where cmdk showed it", () => {
    const { container } = render(
      <Palette>
        <CommandGroup forceMount heading="Empty" />
        <CommandItem>Apple</CommandItem>
      </Palette>,
    );

    expect(container.querySelector("[cmdk-group]")).toHaveAttribute("hidden");
  });

  it("names a group with its value in data-value", () => {
    const { container } = render(
      <Palette>
        <CommandGroup value="fruit">
          <CommandItem value="apple">Apple</CommandItem>
        </CommandGroup>
      </Palette>,
    );

    expect(container.querySelector("[cmdk-group]")).toHaveAttribute(
      "data-value",
      "fruit",
    );
  });

  it("ignores the defaultValue of the input, as cmdk did", () => {
    const onValueChange = vi.fn();
    const error = vi.spyOn(console, "error");
    render(
      <Command>
        <CommandInput
          defaultValue="app"
          onValueChange={onValueChange}
          placeholder="Search"
        />
        <CommandList>{appItems(["Apple", "Banana"])}</CommandList>
      </Command>,
    );

    expect(screen.getByPlaceholderText("Search")).toHaveValue("");
    expect(names()).toEqual(["Apple", "Banana"]);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});

const needsText = (value: string, search: string) =>
  search.trim() === ""
    ? 0
    : Number(value.toLowerCase().includes(search.trim().toLowerCase()));

describe("Command blank search", () => {
  it("keeps every item for a blank search, whatever a custom filter answers", () => {
    render(
      <Command filter={needsText}>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandEmpty>Nothing found</CommandEmpty>
          {appItems(["Apple", "Banana"])}
        </CommandList>
      </Command>,
    );

    expect(names()).toEqual(["Apple", "Banana"]);
    expect(screen.queryByText("Nothing found")).not.toBeInTheDocument();
    type("app");
    expect(names()).toEqual(["Apple"]);
    type("");
    expect(names()).toEqual(["Apple", "Banana"]);
  });

  it("treats a search of spaces as a search, as cmdk does", () => {
    render(
      <Palette>
        <CommandEmpty>Nothing found</CommandEmpty>
        {appItems(["Apple", "Search emoji"])}
      </Palette>,
    );

    type(" ");
    expect(names()).toEqual(["Search emoji"]);
    type("");
    expect(names()).toEqual(["Apple", "Search emoji"]);
  });
});

const itemNames = (container: HTMLElement) =>
  [...container.querySelectorAll("[cmdk-item]")].map(
    (item) => item.textContent,
  );

describe("Command items a search leaves out", () => {
  it("takes them out of the page, and puts them back in written order", () => {
    const { container } = render(<Palette>{appItems(apps)}</Palette>);

    type("tt");
    expect(itemNames(container)).toEqual(names());
    expect(screen.queryByText("Calendar")).not.toBeInTheDocument();
    type("e");
    type("");
    expect(itemNames(container)).toEqual(apps);
  });

  it("empties a group the search leaves out, and keeps its heading hidden", () => {
    const { container } = render(
      <Palette>
        <CommandGroup heading="Apps">{appItems(apps.slice(0, 3))}</CommandGroup>
        <CommandGroup heading="System">{appItems(apps.slice(3))}</CommandGroup>
      </Palette>,
    );

    type("calc");
    const [first, second] = [...container.querySelectorAll("[cmdk-group]")];

    expect(first?.querySelectorAll("[cmdk-item]")).toHaveLength(1);
    expect(second?.querySelectorAll("[cmdk-item]")).toHaveLength(0);
    expect(second).toHaveAttribute("hidden");
    type("");
    expect(itemNames(container)).toEqual(apps);
    expect(second).not.toHaveAttribute("hidden");
  });

  it("keeps an item with no value, which names itself by its text, in the search", () => {
    const { container } = render(
      <Palette>
        <CommandItem>Alpha</CommandItem>
        <CommandItem>Beta</CommandItem>
        <CommandItem>Gamma</CommandItem>
      </Palette>,
    );

    type("beta");
    expect(itemNames(container)).toEqual(["Beta"]);
    type("");
    expect(itemNames(container)).toEqual(["Alpha", "Beta", "Gamma"]);
  });

  it("moves the highlight to an item that stays when the highlighted one leaves", async () => {
    render(<Palette>{appItems(apps)}</Palette>);

    await highlightedAs("Calendar");
    type("tog");
    await highlightedAs("Toggle theme");
  });
});

describe("Command order of items", () => {
  const fruit = ["Apple", "Banana", "Cherry"];
  const view = (list: string[], shouldFilter: boolean) => (
    <Command shouldFilter={shouldFilter}>
      <CommandInput placeholder="Search" />
      <CommandList>{appItems(list)}</CommandList>
    </Command>
  );

  describe.each([
    ["shouldFilter is off", false],
    ["the search is empty", true],
  ])("while %s", (_when, shouldFilter) => {
    it("keeps the order you render again", async () => {
      const { rerender } = render(view(fruit, shouldFilter));
      await act(async () => {
        rerender(view(["Cherry", "Apple", "Banana"], shouldFilter));
      });

      expect(names()).toEqual(["Cherry", "Apple", "Banana"]);
    });

    it("keeps an item you add in front of the others in front", async () => {
      const { rerender } = render(view(["Apple", "Banana"], shouldFilter));
      await act(async () => {
        rerender(view(fruit.toReversed(), shouldFilter));
      });

      expect(names()).toEqual(["Cherry", "Banana", "Apple"]);
    });
  });

  it("puts the order you render back when a search clears", async () => {
    const written = apps.toReversed();
    const { rerender } = render(<Palette>{appItems(apps)}</Palette>);
    await act(async () => {
      rerender(<Palette>{appItems(written)}</Palette>);
    });
    type("e");
    type("");

    expect(names()).toEqual(written);
  });
});

describe("Command items with the same value", () => {
  it("keeps the other item, and no empty state, when one of them leaves", () => {
    const view = (both: boolean) => (
      <Palette>
        <CommandEmpty>Nothing found</CommandEmpty>
        <CommandItem value="same">First</CommandItem>
        {both ? <CommandItem value="same">Second</CommandItem> : undefined}
      </Palette>
    );
    const { rerender } = render(view(true));
    expect(names()).toEqual(["First", "Second"]);
    rerender(view(false));

    expect(names()).toEqual(["First"]);
    expect(screen.queryByText("Nothing found")).not.toBeInTheDocument();
  });
});

describe("CommandSeparator attribute", () => {
  it("marks the separator with cmdk-separator, as cmdk did", () => {
    render(
      <Command>
        <CommandList>
          <CommandItem>First</CommandItem>
          <CommandSeparator data-testid="separator" />
          <CommandItem>Second</CommandItem>
        </CommandList>
      </Command>,
    );

    expect(screen.getByTestId("separator")).toHaveAttribute("cmdk-separator");
  });
});

describe("Command values restored from 0.3.0", () => {
  it("uses the item text as data-value and as the highlight value", async () => {
    const onValueChange = vi.fn();
    render(
      <Command onValueChange={onValueChange}>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandItem>Calendar</CommandItem>
          <CommandItem>Search emoji</CommandItem>
        </CommandList>
      </Command>,
    );

    expect(screen.getByRole("option", { name: "Calendar" })).toHaveAttribute(
      "data-value",
      "Calendar",
    );
    await highlightedAs("Calendar");
    fireEvent.keyDown(screen.getByPlaceholderText("Search"), {
      key: "ArrowDown",
    });

    expect(onValueChange).toHaveBeenLastCalledWith("Search emoji");
    expect(
      onValueChange.mock.calls.every(([value]) =>
        ["Calendar", "Search emoji"].includes(String(value)),
      ),
    ).toBe(true);
  });

  it("highlights the valueless item whose text equals the controlled value", async () => {
    render(
      <Command value="Search emoji">
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandItem>Calendar</CommandItem>
          <CommandItem>Search emoji</CommandItem>
        </CommandList>
      </Command>,
    );

    await highlightedAs("Search emoji");
  });

  it("follows the text of a valueless item when it changes", () => {
    const { rerender } = render(
      <Palette>
        <CommandItem>Calendar</CommandItem>
      </Palette>,
    );

    rerender(
      <Palette>
        <CommandItem>Agenda</CommandItem>
      </Palette>,
    );

    expect(screen.getByRole("option", { name: "Agenda" })).toHaveAttribute(
      "data-value",
      "Agenda",
    );
  });

  it("keeps two valueless items with the same text", () => {
    render(
      <Palette>
        <CommandItem>Settings</CommandItem>
        <CommandItem>Settings</CommandItem>
      </Palette>,
    );

    expect(names()).toEqual(["Settings", "Settings"]);
  });
});

describe("Command keyboard and pointer restored from 0.3.0", () => {
  const rows = (
    <>
      <CommandItem value="one">One</CommandItem>
      <CommandItem value="two">Two</CommandItem>
      <CommandItem value="three">Three</CommandItem>
    </>
  );

  it("moves the highlight with Ctrl+J/K and Ctrl+N/P", async () => {
    render(<Palette>{rows}</Palette>);

    await highlightedAs("One");
    press("j", { ctrlKey: true });
    expect(highlighted()).toBe("Two");
    press("n", { ctrlKey: true });
    expect(highlighted()).toBe("Three");
    press("k", { ctrlKey: true });
    expect(highlighted()).toBe("Two");
    press("p", { ctrlKey: true });
    expect(highlighted()).toBe("One");
  });

  it("keeps Ctrl+J from reaching the browser", async () => {
    render(<Palette>{rows}</Palette>);

    await highlightedAs("One");
    expect(press("j", { cancelable: true, ctrlKey: true })).toBe(false);
  });

  it("leaves the keys alone when vimBindings is false", async () => {
    render(
      <Command vimBindings={false}>
        <CommandInput placeholder="Search" />
        <CommandList>{rows}</CommandList>
      </Command>,
    );

    await highlightedAs("One");
    press("j", { ctrlKey: true });

    expect(highlighted()).toBe("One");
  });

  it("jumps to the first and last item with Home and End", async () => {
    render(<Palette>{rows}</Palette>);

    await highlightedAs("One");
    press("End");
    expect(highlighted()).toBe("Three");
    press("Home");
    expect(highlighted()).toBe("One");
  });

  it("highlights the item the pointer moves onto", async () => {
    render(<Palette>{rows}</Palette>);

    await highlightedAs("One");
    fireEvent.pointerMove(screen.getByRole("option", { name: "Two" }));

    expect(highlighted()).toBe("Two");
  });

  it("keeps the highlight under the pointer with disablePointerSelection", async () => {
    const onSelect = vi.fn();
    render(
      <Command disablePointerSelection>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandItem value="one">One</CommandItem>
          <CommandItem onSelect={onSelect} value="two">
            Two
          </CommandItem>
        </CommandList>
      </Command>,
    );
    const two = screen.getByRole("option", { name: "Two" });

    await highlightedAs("One");
    fireEvent.pointerMove(two);
    expect(highlighted()).toBe("One");
    fireEvent.click(two);
    expect(onSelect).toHaveBeenCalledWith("two");
  });
});

describe("Command Escape restored from 0.3.0", () => {
  it("closes a CommandDialog on Escape while the search holds text", () => {
    const onOpenChange = vi.fn();
    render(
      <CommandDialog defaultOpen onOpenChange={onOpenChange}>
        <CommandInput placeholder="Type a command" />
        <CommandList>
          <CommandItem>Profile</CommandItem>
        </CommandList>
      </CommandDialog>,
    );
    const input = screen.getByPlaceholderText("Type a command");

    fireEvent.change(input, { target: { value: "pro" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("closes an alert dialog that holds a Command once, with text typed", () => {
    const onOpenChange = vi.fn();
    render(
      <AlertDialog defaultOpen onOpenChange={onOpenChange}>
        <AlertDialogContent>
          <AlertDialogTitle>Palette</AlertDialogTitle>
          <AlertDialogDescription>Search the palette.</AlertDialogDescription>
          <Palette>
            <CommandItem>Profile</CommandItem>
          </Palette>
        </AlertDialogContent>
      </AlertDialog>,
    );
    const input = screen.getByPlaceholderText("Search");

    fireEvent.change(input, { target: { value: "pro" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("clears the search text on Escape when no dialog is around it", () => {
    render(
      <Palette>
        <CommandItem value="apple">Apple</CommandItem>
      </Palette>,
    );

    type("app");
    fireEvent.keyDown(screen.getByPlaceholderText("Search"), {
      key: "Escape",
    });

    expect(screen.getByPlaceholderText("Search")).toHaveValue("");
  });

  it("keeps the text and the dialog when onEscapeKeyDown prevents the close", () => {
    const onOpenChange = vi.fn();
    const onEscapeKeyDown = vi.fn((event: KeyboardEvent) => {
      event.preventDefault();
    });
    render(
      <Dialog defaultOpen onOpenChange={onOpenChange}>
        <DialogContent onEscapeKeyDown={onEscapeKeyDown}>
          <DialogTitle>Palette</DialogTitle>
          <Palette>
            <CommandItem>Profile</CommandItem>
          </Palette>
        </DialogContent>
      </Dialog>,
    );
    const input = screen.getByPlaceholderText("Search");

    fireEvent.change(input, { target: { value: "pro" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(input).toHaveValue("pro");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("closes a popover that holds a Command once, with text typed", () => {
    const onOpenChange = vi.fn();
    render(
      <Popover defaultOpen onOpenChange={onOpenChange}>
        <PopoverTrigger>Open</PopoverTrigger>
        <PopoverContent>
          <Palette>
            <CommandItem>Profile</CommandItem>
          </Palette>
        </PopoverContent>
      </Popover>,
    );
    const input = screen.getByPlaceholderText("Search");

    fireEvent.change(input, { target: { value: "pro" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls[0]?.[0]).toBe(false);
  });
});

const options = () => screen.getAllByRole("option");

const optionAt = (index: number) => {
  const option = options()[index];
  if (!option) {
    throw new Error(`No option at ${String(index)}`);
  }
  return option;
};

describe("Command items with the same text", () => {
  it("runs the handler of the item the keyboard or the pointer chose", async () => {
    const account = vi.fn();
    const workspace = vi.fn();
    const onValueChange = vi.fn();
    render(
      <Command onValueChange={onValueChange}>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandGroup heading="Account">
            <CommandItem onSelect={account}>Settings</CommandItem>
          </CommandGroup>
          <CommandGroup heading="Workspace">
            <CommandItem onSelect={workspace}>Settings</CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>,
    );

    await waitFor(() => {
      expect(options()[0]).toHaveAttribute("aria-selected", "true");
    });
    press("ArrowDown");
    expect(options()[1]).toHaveAttribute("aria-selected", "true");
    expect(options()[0]).toHaveAttribute("aria-selected", "false");
    expect(onValueChange).toHaveBeenLastCalledWith("Settings");
    press("Enter");
    expect(workspace).toHaveBeenCalledTimes(1);
    expect(account).not.toHaveBeenCalled();

    fireEvent.click(optionAt(0));
    expect(account).toHaveBeenCalledTimes(1);
    expect(workspace).toHaveBeenCalledTimes(1);
  });

  it("highlights the first written of the items the defaultValue names", async () => {
    render(
      <Command defaultValue="Settings">
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandItem>Calendar</CommandItem>
          <CommandItem>Settings</CommandItem>
          <CommandItem>Settings</CommandItem>
        </CommandList>
      </Command>,
    );

    await waitFor(() => {
      expect(optionAt(1)).toHaveAttribute("aria-selected", "true");
    });
    expect(optionAt(2)).toHaveAttribute("aria-selected", "false");
  });

  it("highlights the valueless item named by the defaultValue", async () => {
    render(
      <Command defaultValue="Search emoji">
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandItem>Calendar</CommandItem>
          <CommandItem>Search emoji</CommandItem>
        </CommandList>
      </Command>,
    );

    await highlightedAs("Search emoji");
  });
});

describe("Command ranking around groups", () => {
  const view = () => (
    <Command filter={shortestFirst}>
      <CommandInput placeholder="Search" />
      <CommandList>
        <CommandGroup heading="A">
          <CommandItem value="Mid">Mid</CommandItem>
        </CommandGroup>
        <CommandItem value="Mini">Mini</CommandItem>
        <CommandGroup heading="B">
          <CommandItem value="Mi">Mi</CommandItem>
        </CommandGroup>
        <CommandItem value="Long item name">Long item name</CommandItem>
      </CommandList>
    </Command>
  );

  it("keeps the groups where they are and puts the items outside a group after them, as cmdk 1.1.1 does", () => {
    render(view());
    type("i");

    expect(headings()).toEqual(["A", "B"]);
    expect(names()).toEqual(["Mid", "Mi", "Mini", "Long item name"]);
  });

  it("puts the items outside a group after the groups wherever you wrote them", () => {
    render(
      <Command filter={shortestFirst}>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandItem value="Lii">Lii</CommandItem>
          <CommandGroup heading="G">
            <CommandItem value="Gi">Gi</CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>,
    );
    type("i");

    expect(names()).toEqual(["Gi", "Lii"]);
  });

  it("puts the groups and the items back in the order you wrote them when the search clears", () => {
    render(view());
    type("i");
    type("");

    expect(names()).toEqual(["Mid", "Mini", "Mi", "Long item name"]);
  });
});

type Scores = Record<string, Record<string, number>>;

function Scored({
  children,
  scores,
}: {
  children: React.ReactNode;
  scores: Scores;
}) {
  return (
    <Command filter={(value, search) => scores[search]?.[value] ?? 0}>
      <CommandInput placeholder="Search" />
      <CommandList>{children}</CommandList>
    </Command>
  );
}

describe("Command ranking details, as cmdk 1.1.1 does", () => {
  it("leaves a disabled item in front of the ranked items", () => {
    render(
      <Scored scores={{ p: { a: 1, b: 3, c: 2, dis: 0.5 } }}>
        <CommandItem value="a">a</CommandItem>
        <CommandItem disabled value="dis">
          dis
        </CommandItem>
        <CommandItem value="b">b</CommandItem>
        <CommandItem value="c">c</CommandItem>
      </Scored>,
    );
    type("p");

    expect(names()).toEqual(["dis", "b", "c", "a"]);
  });

  it("leaves a disabled item in front of the ranked items of its group", () => {
    render(
      <Scored scores={{ p: { g1: 1, g2: 3, gdis: 0.5 } }}>
        <CommandGroup heading="G">
          <CommandItem value="g1">g1</CommandItem>
          <CommandItem disabled value="gdis">
            gdis
          </CommandItem>
          <CommandItem value="g2">g2</CommandItem>
        </CommandGroup>
      </Scored>,
    );
    type("p");

    expect(names()).toEqual(["gdis", "g2", "g1"]);
  });

  it("ranks a forceMount item last, as if it scored 0, even when it matches best", () => {
    render(
      <Scored scores={{ p: { a: 1, b: 2, pin: 10 } }}>
        <CommandItem forceMount value="pin">
          pin
        </CommandItem>
        <CommandItem value="a">a</CommandItem>
        <CommandItem value="b">b</CommandItem>
      </Scored>,
    );
    type("p");

    expect(names()).toEqual(["b", "a", "pin"]);
  });

  it("does not rank the items of a forceMount group", () => {
    render(
      <Scored scores={{ p: { a: 2, x1: 1, x2: 3 } }}>
        <CommandGroup forceMount heading="F">
          <CommandItem value="x1">x1</CommandItem>
          <CommandItem value="x2">x2</CommandItem>
        </CommandGroup>
        <CommandItem value="a">a</CommandItem>
      </Scored>,
    );
    type("p");

    expect(headings()).toEqual(["F"]);
    expect(names()).toEqual(["x1", "x2", "a"]);
  });

  it("keeps the order you wrote for equal scores, where cmdk keeps the order the page has", () => {
    render(
      <Scored
        scores={{
          p: { alpha: 1, beta: 3, gamma: 2 },
          q: { alpha: 1, beta: 1, gamma: 1 },
        }}
      >
        <CommandItem value="alpha">alpha</CommandItem>
        <CommandItem value="beta">beta</CommandItem>
        <CommandItem value="gamma">gamma</CommandItem>
      </Scored>,
    );
    type("p");
    expect(names()).toEqual(["beta", "gamma", "alpha"]);
    type("q");

    expect(names()).toEqual(["alpha", "beta", "gamma"]);
  });
});

describe("Command defaultValue with explicit values", () => {
  const view = (onValueChange?: (value: string) => void) => (
    <Command defaultValue="x" onValueChange={onValueChange}>
      <CommandInput placeholder="Search" />
      <CommandList>
        <CommandItem value="alpha">Alpha</CommandItem>
        <CommandItem value="x">Xray</CommandItem>
        <CommandItem value="zulu">Zulu</CommandItem>
      </CommandList>
    </Command>
  );

  it("highlights the item the defaultValue names", async () => {
    render(view());

    await highlightedAs("Xray");
    expect(optionAt(0)).toHaveAttribute("aria-selected", "false");
  });

  it("reports the named item once and never the first item before it", async () => {
    const onValueChange = vi.fn();
    render(view(onValueChange));

    await highlightedAs("Xray");
    expect(onValueChange.mock.calls).toEqual([["x"]]);
  });
});

describe("Command onValueChange without a value prop", () => {
  it("reports each move of the highlight, which cmdk 1.1.1 reports only while value is controlled", async () => {
    const onValueChange = vi.fn();
    render(
      <Command onValueChange={onValueChange}>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandItem value="one">One</CommandItem>
          <CommandItem value="two">Two</CommandItem>
          <CommandItem value="three">Three</CommandItem>
        </CommandList>
      </Command>,
    );

    await highlightedAs("One");
    press("ArrowDown");
    fireEvent.pointerMove(optionAt(2));

    expect(onValueChange.mock.calls).toEqual([["two"], ["three"]]);
  });
});

describe("Command items with the same explicit value", () => {
  const view = (
    handles: { handleFirst?: () => void; handleSecond?: () => void } = {},
    props: React.ComponentProps<typeof Command> = {},
  ) => (
    <Command {...props}>
      <CommandInput placeholder="Search" />
      <CommandList>
        <CommandItem onSelect={handles.handleFirst} value="same">
          First
        </CommandItem>
        <CommandItem onSelect={handles.handleSecond} value="same">
          Second
        </CommandItem>
        <CommandItem value="other">Third</CommandItem>
      </CommandList>
    </Command>
  );

  it("highlights one item at a time with the keyboard, and Enter runs the highlighted one", async () => {
    const first = vi.fn();
    const second = vi.fn();
    const onValueChange = vi.fn();
    render(
      view({ handleFirst: first, handleSecond: second }, { onValueChange }),
    );

    await highlightedAs("First");
    press("ArrowDown");
    expect(highlighted()).toBe("Second");
    expect(onValueChange).toHaveBeenLastCalledWith("same");
    press("Enter");
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    press("ArrowDown");
    expect(highlighted()).toBe("Third");
    expect(onValueChange).toHaveBeenLastCalledWith("other");
  });

  it("highlights the one under the pointer", async () => {
    render(view());

    await highlightedAs("First");
    fireEvent.pointerMove(optionAt(1));
    expect(highlighted()).toBe("Second");
    fireEvent.pointerMove(optionAt(0));
    expect(highlighted()).toBe("First");
  });

  describe("with a controlled value", () => {
    function Controlled({ onChange }: { onChange: (value: string) => void }) {
      const [value, setValue] = useState("same");
      return (
        <>
          <button
            onClick={() => {
              setValue("other");
            }}
            type="button"
          >
            Pick other
          </button>
          <button
            onClick={() => {
              setValue("same");
            }}
            type="button"
          >
            Pick same
          </button>
          {view(
            {},
            {
              onValueChange: (next) => {
                onChange(next);
                setValue(next);
              },
              value,
            },
          )}
        </>
      );
    }

    it("highlights the first written one, and follows the value", async () => {
      render(<Controlled onChange={vi.fn()} />);

      await highlightedAs("First");
      expect(optionAt(1)).toHaveAttribute("aria-selected", "false");
      fireEvent.click(screen.getByText("Pick other"));
      await highlightedAs("Third");
      fireEvent.click(screen.getByText("Pick same"));
      await highlightedAs("First");
    });

    it("reports the shared value when the pointer moves to the other one", async () => {
      const onChange = vi.fn();
      render(<Controlled onChange={onChange} />);

      await highlightedAs("First");
      fireEvent.pointerMove(optionAt(1));
      expect(onChange).toHaveBeenLastCalledWith("same");
      expect(highlighted()).toBe("First");
    });

    it("stays on the first written one when the keyboard moves to the other", async () => {
      const onChange = vi.fn();
      render(<Controlled onChange={onChange} />);

      await highlightedAs("First");
      press("ArrowDown");
      expect(onChange).toHaveBeenLastCalledWith("same");
      expect(highlighted()).toBe("First");
    });
  });
});

const itemsOf = (list: string[], forceMount = false) =>
  list.map((name) => (
    <CommandItem forceMount={forceMount} key={name} value={name}>
      {name}
    </CommandItem>
  ));

describe.each([
  ["outside a group", (items: React.ReactNode) => items],
  [
    "inside a CommandGroup",
    (items: React.ReactNode) => (
      <CommandGroup heading="Items">{items}</CommandGroup>
    ),
  ],
])("Command order changes while a search is active, %s", (_where, wrap) => {
  it("does not follow items you reorder, also when the search clears", async () => {
    const { rerender } = render(
      <Palette>{wrap(itemsOf(["Item one", "Item two"]))}</Palette>,
    );
    type("item");
    await act(async () => {
      rerender(<Palette>{wrap(itemsOf(["Item two", "Item one"]))}</Palette>);
    });

    expect(names()).toEqual(["Item one", "Item two"]);
    type("");
    expect(names()).toEqual(["Item one", "Item two"]);
  });

  it("puts an item you add in front last, also when the search clears", async () => {
    const { rerender } = render(
      <Palette>{wrap(itemsOf(["Item one", "Item two"]))}</Palette>,
    );
    type("item");
    await act(async () => {
      rerender(
        <Palette>
          {wrap(itemsOf(["Item new", "Item one", "Item two"]))}
        </Palette>,
      );
    });

    expect(names()).toEqual(["Item one", "Item two", "Item new"]);
    type("");
    expect(names()).toEqual(["Item one", "Item two", "Item new"]);
  });

  it("does not follow forceMount items you reorder", async () => {
    const view = (matching: string[], pinned: string[]) => (
      <Palette>
        {wrap([...itemsOf(matching), ...itemsOf(pinned, true)])}
      </Palette>
    );
    const { rerender } = render(
      view(["Item one", "Item two"], ["Pin a", "Pin b"]),
    );
    type("item");
    await act(async () => {
      rerender(view(["Item two", "Item one"], ["Pin b", "Pin a"]));
    });

    expect(names()).toEqual(["Item one", "Item two", "Pin a", "Pin b"]);
    type("");
    expect(names()).toEqual(["Item one", "Item two", "Pin a", "Pin b"]);
  });
});

describe("Command empty state like cmdk", () => {
  it("shows CommandEmpty while only a forceMount item is left", () => {
    const { container } = render(
      <Palette>
        <CommandEmpty>No results</CommandEmpty>
        <CommandItem forceMount>Pinned</CommandItem>
        <CommandItem>Apple</CommandItem>
      </Palette>,
    );

    expect(within(container).queryByText("No results")).not.toBeInTheDocument();
    type("zzz");
    expect(within(container).getByText("No results")).toBeInTheDocument();
    expect(names()).toEqual(["Pinned"]);
    type("app");
    expect(within(container).queryByText("No results")).not.toBeInTheDocument();
    expect(names()).toEqual(["Apple", "Pinned"]);
  });
});

describe("Command Alt+Arrow", () => {
  const groups = (
    <>
      <CommandGroup heading="One">
        <CommandItem value="a1">A1</CommandItem>
        <CommandItem value="a2">A2</CommandItem>
      </CommandGroup>
      <CommandGroup heading="Two">
        <CommandItem disabled value="b0">
          B0
        </CommandItem>
        <CommandItem value="b1">B1</CommandItem>
      </CommandGroup>
      <CommandGroup heading="Three">
        <CommandItem value="c1">C1</CommandItem>
      </CommandGroup>
    </>
  );

  it("jumps to the first item of the next or the previous group", async () => {
    render(<Palette>{groups}</Palette>);

    await highlightedAs("A1");
    press("ArrowDown", { altKey: true });
    expect(highlighted()).toBe("B1");
    press("ArrowDown", { altKey: true });
    expect(highlighted()).toBe("C1");
    press("ArrowUp", { altKey: true });
    expect(highlighted()).toBe("B1");
    press("ArrowUp", { altKey: true });
    expect(highlighted()).toBe("A1");
  });

  it("moves one item when no group lies beyond", async () => {
    render(<Palette>{groups}</Palette>);

    await highlightedAs("A1");
    press("ArrowDown");
    expect(highlighted()).toBe("A2");
    press("ArrowUp", { altKey: true });
    expect(highlighted()).toBe("A1");
  });
});

describe("Command props inherited from the HTML elements", () => {
  it("passes onChange and onSelect on the root to the root element", () => {
    const onChange = vi.fn();
    const onSelect = vi.fn();
    render(
      <Command onChange={onChange} onSelect={onSelect}>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandItem>Apple</CommandItem>
        </CommandList>
      </Command>,
    );

    fireEvent.change(screen.getByPlaceholderText("Search"), {
      target: { value: "a" },
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    fireEvent.select(screen.getByPlaceholderText("Search"));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});

describe("CommandItem selection apart from the highlight", () => {
  it("keeps a given aria-selected while the highlight moves, and styles the highlight from data-selected", async () => {
    render(
      <Command>
        <CommandInput placeholder="Search" />
        <CommandList aria-multiselectable="true">
          <CommandItem aria-selected>Picked</CommandItem>
          <CommandItem aria-selected={false}>Unpicked</CommandItem>
          <CommandItem>Plain</CommandItem>
        </CommandList>
      </Command>,
    );

    await waitFor(() => {
      expect(optionAt(0)).toHaveAttribute("data-selected", "true");
    });
    expect(optionAt(1)).toHaveAttribute("aria-selected", "false");

    press("ArrowDown");
    await waitFor(() => {
      expect(optionAt(1)).toHaveAttribute("data-selected", "true");
    });
    await waitFor(() => {
      expect(optionAt(1)).toHaveAttribute("aria-selected", "false");
    });
    expect(optionAt(0)).toHaveAttribute("aria-selected", "true");
    expect(optionAt(1)).toHaveClass("data-[selected=true]:bg-accent");
    expect(optionAt(1).className).not.toContain("aria-selected:");

    press("ArrowDown");
    await waitFor(() => {
      expect(optionAt(2)).toHaveAttribute("aria-selected", "true");
    });
    expect(optionAt(0)).toHaveAttribute("aria-selected", "true");
    expect(optionAt(1)).toHaveAttribute("aria-selected", "false");
  });
});

describe("CommandShortcut", () => {
  it("announces the shortcut on the option and hides the visual copy", async () => {
    const { container } = render(
      <Command label="Commands">
        <CommandList>
          <CommandItem aria-keyshortcuts="Meta+P">
            Profile
            <CommandShortcut>⌘P</CommandShortcut>
          </CommandItem>
        </CommandList>
      </Command>,
    );

    const option = screen.getByRole("option", { name: "Profile" });
    expect(option).toHaveAttribute("aria-keyshortcuts", "Meta+P");
    expect(within(option).getByText("⌘P")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    const results = await axe.run(container);
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });

  it("keeps the shortcut readable on an option without aria-keyshortcuts", () => {
    render(
      <Command label="Commands">
        <CommandList>
          <CommandItem>
            Settings
            <CommandShortcut>⌘S</CommandShortcut>
          </CommandItem>
          <CommandItem aria-keyshortcuts="">
            Blank
            <CommandShortcut>⌘B</CommandShortcut>
          </CommandItem>
        </CommandList>
      </Command>,
    );

    expect(screen.getByText("⌘S")).not.toHaveAttribute("aria-hidden");
    expect(screen.getByText("⌘B")).not.toHaveAttribute("aria-hidden");
    expect(screen.getByRole("option", { name: "Settings⌘S" })).toBeVisible();
  });

  it("lets the caller set aria-hidden on the shortcut", () => {
    render(
      <Command label="Commands">
        <CommandList>
          <CommandItem aria-keyshortcuts="Meta+P">
            Profile
            <CommandShortcut aria-hidden={false}>⌘P</CommandShortcut>
          </CommandItem>
        </CommandList>
      </Command>,
    );

    expect(screen.getByText("⌘P")).toHaveAttribute("aria-hidden", "false");
  });

  it("stays readable outside an item", () => {
    render(<CommandShortcut>⌘K</CommandShortcut>);

    expect(screen.getByText("⌘K")).not.toHaveAttribute("aria-hidden");
  });
});
