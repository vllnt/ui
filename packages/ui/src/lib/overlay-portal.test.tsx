import * as React from "react";

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from "../components/atoms/dialog/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "../components/atoms/drawer/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../components/atoms/dropdown-menu/dropdown-menu";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "../components/atoms/hover-card/hover-card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../components/atoms/popover/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/atoms/select/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "../components/atoms/sheet/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../components/atoms/tooltip/tooltip";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "../components/molecules/alert-dialog/alert-dialog";
import { Combobox } from "../components/organisms/combobox/combobox";

import { DialogFocusMoveContext, useDialogFocusMove } from "./ui-sdk-dismiss";

/**
 * A browser with the Popover API renders a popup in place, in the top layer.
 * jsdom has no top layer and ui-sdk then moves every popup to `document.body`
 * by itself, which hides the bug these tests are about. Stand in for the two
 * methods so ui-sdk takes the in-place path a real browser takes.
 */
const POPOVER_METHOD = {
  configurable: true,
  value: (): undefined => undefined,
  writable: true,
};

beforeAll(() => {
  Object.defineProperties(HTMLElement.prototype, {
    hidePopover: POPOVER_METHOD,
    showPopover: POPOVER_METHOD,
  });
});

afterAll(() => {
  Reflect.deleteProperty(HTMLElement.prototype, "hidePopover");
  Reflect.deleteProperty(HTMLElement.prototype, "showPopover");
});

type Container = React.ComponentProps<typeof Dialog>["container"];

const DIALOGS: [
  name: string,
  open: (container?: Container) => React.ReactElement,
][] = [
  [
    "Dialog",
    (container) => (
      <Dialog container={container} defaultOpen>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
        </DialogContent>
      </Dialog>
    ),
  ],
  [
    "AlertDialog",
    (container) => (
      <AlertDialog container={container} defaultOpen>
        <AlertDialogContent>
          <AlertDialogTitle>Title</AlertDialogTitle>
          <AlertDialogDescription>Body</AlertDialogDescription>
        </AlertDialogContent>
      </AlertDialog>
    ),
  ],
  [
    "Sheet",
    (container) => (
      <Sheet container={container} defaultOpen>
        <SheetContent>
          <SheetTitle>Title</SheetTitle>
          <SheetDescription>Body</SheetDescription>
        </SheetContent>
      </Sheet>
    ),
  ],
  [
    "Drawer",
    (container) => (
      <Drawer container={container} defaultOpen>
        <DrawerContent>
          <DrawerTitle>Title</DrawerTitle>
          <DrawerDescription>Body</DrawerDescription>
        </DrawerContent>
      </Drawer>
    ),
  ],
];

describe("overlays render into document.body by default", () => {
  it.each(DIALOGS)(
    "%s does not nest inside the form it is written in",
    async (_name, open) => {
      render(<form data-testid="outer">{open()}</form>);

      const body = await screen.findByText("Body");
      const outer = screen.getByTestId("outer");

      expect(outer).not.toContainElement(body);
      expect(body.closest("[popover]")?.parentElement).toBe(document.body);
    },
  );

  it.each(DIALOGS)(
    "%s renders into document.body with container={null}, as Radix's portal did",
    async (_name, open) => {
      render(<form data-testid="outer">{open(null)}</form>);

      const body = await screen.findByText("Body");

      expect(screen.getByTestId("outer")).not.toContainElement(body);
      expect(body.closest("[popover]")?.parentElement).toBe(document.body);
    },
  );

  it.each(DIALOGS)(
    "%s moves from document.body into a container that was null on the first render",
    async (_name, open) => {
      const host = document.createElement("div");
      document.body.append(host);
      const view = render(<form>{open(null)}</form>);
      const body = await screen.findByText("Body");
      expect(body.closest("[popover]")?.parentElement).toBe(document.body);

      view.rerender(<form>{open(host)}</form>);

      await waitFor(() => {
        expect(host).toContainElement(screen.getByText("Body"));
      });
      host.remove();
    },
  );

  it.each(DIALOGS)(
    "%s renders into the element given as container",
    async (_name, open) => {
      const host = document.createElement("div");
      document.body.append(host);

      render(<form>{open(host)}</form>);

      expect(host).toContainElement(await screen.findByText("Body"));
      host.remove();
    },
  );

  it("accepts a DocumentFragment as container: a shadow root", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const shadow = host.attachShadow({ mode: "open" });

    render(
      <Dialog container={shadow} defaultOpen>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
        </DialogContent>
      </Dialog>,
    );

    await waitFor(() => {
      expect(shadow.textContent).toContain("Body");
    });
    host.remove();
  });
});

describe("DialogPortal container", () => {
  it("moves the overlay and the panel into the element", async () => {
    const host = document.createElement("div");
    document.body.append(host);

    render(
      <form data-testid="outer">
        <Dialog defaultOpen>
          <DialogPortal container={host}>
            <DialogContent>
              <DialogTitle>Title</DialogTitle>
              <DialogDescription>Body</DialogDescription>
            </DialogContent>
          </DialogPortal>
        </Dialog>
      </form>,
    );

    await waitFor(() => {
      expect(host).toContainElement(screen.getByText("Body"));
    });
    expect(host.querySelectorAll("[popover]").length).toBeGreaterThan(1);
    host.remove();
  });
});

type Nested = {
  find: () => Promise<HTMLElement>;
  name: string;
  popup: React.ReactElement;
};

/**
 * One popup per kind that can sit in a dialog panel, each open and holding the
 * text "Nested body" in its content. `Combobox` has no row here: it renders in
 * a `Popover`, which has one, and a `Combobox` opens by a click in the
 * "a popup that opens inside a modal dialog" tests below.
 */
const NESTED: Nested[] = [
  {
    find: () => screen.findByRole("option", { name: "Nested body" }),
    name: "Select",
    popup: (
      <Select open>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Nested body</SelectItem>
        </SelectContent>
      </Select>
    ),
  },
  {
    find: () => screen.findByRole("menuitem", { name: "Nested body" }),
    name: "DropdownMenu",
    popup: (
      <DropdownMenu open>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Nested body</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  },
  {
    find: () => screen.findByText("Nested body"),
    name: "Popover",
    popup: (
      <Popover open>
        <PopoverTrigger>Open</PopoverTrigger>
        <PopoverContent>Nested body</PopoverContent>
      </Popover>
    ),
  },
  {
    find: () => screen.findByRole("tooltip"),
    name: "Tooltip",
    popup: (
      <TooltipProvider>
        <Tooltip open>
          <TooltipTrigger>Hint</TooltipTrigger>
          <TooltipContent>Nested body</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    ),
  },
  {
    find: () => screen.findByText("Nested body"),
    name: "HoverCard",
    popup: (
      <HoverCard open>
        <HoverCardTrigger>Card</HoverCardTrigger>
        <HoverCardContent>Nested body</HoverCardContent>
      </HoverCard>
    ),
  },
];

function dialogWith(popup: React.ReactElement, container?: Container) {
  return (
    <Dialog container={container} defaultOpen>
      <DialogContent>
        <DialogTitle>Title</DialogTitle>
        <DialogDescription>Body</DialogDescription>
        {popup}
      </DialogContent>
    </Dialog>
  );
}

describe("a popup inside a dialog panel", () => {
  it.each(NESTED)(
    "$name renders into the dialog's container, document.body by default, not in place",
    async ({ find, popup }) => {
      render(dialogWith(popup));

      const nested = await find();

      expect(
        screen.getByRole("dialog", { name: "Title" }),
      ).not.toContainElement(nested);
      expect(nested.closest("[popover]")?.parentElement).toBe(document.body);
    },
  );

  it.each(NESTED)(
    "$name renders into the element given as the dialog's container",
    async ({ find, popup }) => {
      const host = document.createElement("div");
      document.body.append(host);
      render(dialogWith(popup, host));

      const nested = await find();

      expect(nested.closest("[popover]")?.parentElement).toBe(host);
      host.remove();
    },
  );
});

type Choice = {
  /** Whether the popup closes after the user chooses. */
  closesOnChoice: boolean;
  name: string;
  /** What the popup offers; a click on it makes the choice. */
  option: () => Promise<HTMLElement>;
  /** The popup's root, given the spy that records the choice. */
  popup: (choose: () => void) => React.ReactElement;
  /** What opens the popup. */
  trigger: () => HTMLElement;
};

/** The four popups that hold something to choose, written as a user opens them. */
const CHOICES: Choice[] = [
  {
    closesOnChoice: true,
    name: "Select",
    option: () => screen.findByRole("option", { name: "Alpha" }),
    popup: (choose) => (
      <Select onValueChange={choose}>
        <SelectTrigger aria-label="Pick">
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="alpha">Alpha</SelectItem>
        </SelectContent>
      </Select>
    ),
    trigger: () => screen.getByRole("combobox", { name: "Pick" }),
  },
  {
    closesOnChoice: true,
    name: "DropdownMenu",
    option: () => screen.findByRole("menuitem", { name: "Alpha" }),
    popup: (choose) => (
      <DropdownMenu>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={choose}>Alpha</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
    trigger: () => screen.getByRole("button", { name: "Menu" }),
  },
  {
    closesOnChoice: false,
    name: "Popover",
    option: () => screen.findByRole("button", { name: "Alpha" }),
    popup: (choose) => (
      <Popover>
        <PopoverTrigger>Open</PopoverTrigger>
        <PopoverContent>
          <button onClick={choose} type="button">
            Alpha
          </button>
        </PopoverContent>
      </Popover>
    ),
    trigger: () => screen.getByRole("button", { name: "Open" }),
  },
  {
    closesOnChoice: true,
    name: "Combobox",
    option: () => screen.findByRole("option", { name: "Alpha" }),
    popup: (choose) => (
      <Combobox
        aria-label="Framework"
        onValueChange={choose}
        options={[{ label: "Alpha", value: "alpha" }]}
      />
    ),
    trigger: () => screen.getByRole("combobox", { name: /^Framework/ }),
  },
];

/** A modal dialog over a page, with the popup inside the dialog's panel. */
function modalWith(popup: React.ReactElement) {
  return (
    <>
      <main>Page</main>
      {dialogWith(popup)}
    </>
  );
}

/**
 * Renders the modal and waits until the dialog has taken focus. A user cannot
 * press anything before that happens. The tests of a popup that is open
 * before then are further down.
 */
async function openModal(popup: React.ReactElement) {
  const view = render(modalWith(popup));
  await waitFor(() => {
    expect(screen.getByRole("dialog", { name: "Title" })).toHaveFocus();
  });

  return view;
}

/**
 * Whether the element or an ancestor is inert. ui-sdk sets `inert` as a
 * property on the container that holds the page, which jsdom does not reflect
 * to an attribute.
 */
function isInert(element: Element | null): boolean {
  return (
    element !== null &&
    ((element instanceof HTMLElement && element.inert) ||
      isInert(element.parentElement))
  );
}

/** Whether the popup that holds the element is in the page and open. */
function isPopupOpen(element: HTMLElement): boolean {
  return (
    element.isConnected &&
    element.closest("[popover]")?.getAttribute("data-state") === "open"
  );
}

function pressEscape(): void {
  fireEvent.keyDown(document.activeElement ?? document.body, {
    key: "Escape",
  });
}

/** Lets the timers and the events a change starts run out. */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
  });

/** Waits until focus lands anywhere in the dialog panel. */
const dialogHasFocus = () =>
  waitFor(() => {
    expect(
      screen
        .getByRole("dialog", { name: "Title" })
        .contains(document.activeElement),
    ).toBe(true);
  });

describe("a popup that opens inside a modal dialog", () => {
  it.each(CHOICES)(
    "$name is not inert, though the page behind the dialog is",
    async ({ option, popup, trigger }) => {
      await openModal(popup(vi.fn()));
      const page = screen.getByRole("main", { hidden: true });
      await waitFor(() => {
        expect(isInert(page)).toBe(true);
      });

      fireEvent.click(trigger());
      const choice = await option();

      expect(isInert(choice)).toBe(false);
      expect(isInert(trigger())).toBe(false);
      expect(isInert(screen.getByRole("dialog", { name: "Title" }))).toBe(
        false,
      );
    },
  );

  it.each(CHOICES)(
    "clicking an option of $name makes the choice and leaves the dialog open",
    async ({ closesOnChoice, option, popup, trigger }) => {
      const choose = vi.fn();
      await openModal(popup(choose));

      fireEvent.click(trigger());
      const choice = await option();
      fireEvent.click(choice);

      expect(choose).toHaveBeenCalledTimes(1);
      await waitFor(() => {
        expect(isPopupOpen(choice)).toBe(!closesOnChoice);
      });
      expect(screen.getByRole("dialog", { name: "Title" })).toHaveAttribute(
        "data-state",
        "open",
      );
    },
  );

  it.each(CHOICES)(
    "Escape closes the $name popup first, and a second Escape closes the dialog",
    async ({ option, popup, trigger }) => {
      await openModal(popup(vi.fn()));

      fireEvent.click(trigger());
      const choice = await option();
      expect(isPopupOpen(choice)).toBe(true);

      pressEscape();
      await waitFor(() => {
        expect(isPopupOpen(choice)).toBe(false);
      });
      expect(screen.getByRole("dialog", { name: "Title" })).toHaveAttribute(
        "data-state",
        "open",
      );

      pressEscape();
      await waitFor(() => {
        expect(
          screen.queryByRole("dialog", { name: "Title" }),
        ).not.toBeInTheDocument();
      });
    },
  );
});

type OpenAtMount = [
  name: string,
  popup: React.ReactElement,
  /** What the open popup holds. */
  find: () => Promise<HTMLElement>,
];

/** Popups that start open, inside a dialog that starts open. */
const OPEN_AT_MOUNT: OpenAtMount[] = [
  [
    "Select",
    <Select defaultOpen key="select">
      <SelectTrigger aria-label="Pick">
        <SelectValue placeholder="Pick" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="alpha">Alpha</SelectItem>
      </SelectContent>
    </Select>,
    () => screen.findByRole("option", { name: "Alpha" }),
  ],
  [
    "DropdownMenu",
    <DropdownMenu defaultOpen key="menu">
      <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>Alpha</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>,
    () => screen.findByRole("menuitem", { name: "Alpha" }),
  ],
  [
    "Popover",
    <Popover defaultOpen key="popover">
      <PopoverTrigger>Open</PopoverTrigger>
      <PopoverContent>
        <button type="button">Alpha</button>
      </PopoverContent>
    </Popover>,
    () => screen.findByRole("button", { name: "Alpha" }),
  ],
];

/** What a caller gives `initialFocus`, in place of the panel's own pick. */
const CALLER_FOCUS: [
  name: string,
  initialFocus: React.ComponentProps<typeof DialogContent>["initialFocus"],
][] = [
  ["the content", "content"],
  ["an element", () => screen.queryByRole("button", { name: "First" })],
];

describe("a popup that is open before the dialog takes focus", () => {
  it.each(OPEN_AT_MOUNT)(
    "stays open when the dialog moves focus into its panel: %s",
    async (_, popup, find) => {
      render(modalWith(popup));
      const item = await find();
      await waitFor(() => {
        expect(screen.getByRole("dialog", { name: "Title" })).toHaveFocus();
      });
      await settle();

      expect(isPopupOpen(item)).toBe(true);
      expect(screen.getByRole("dialog", { name: "Title" })).toHaveAttribute(
        "data-state",
        "open",
      );
    },
  );

  it.each(CALLER_FOCUS)(
    "stays open when the caller's initialFocus moves focus into the panel: %s",
    async (_, initialFocus) => {
      render(
        <Dialog defaultOpen>
          <DialogContent initialFocus={initialFocus}>
            <DialogTitle>Title</DialogTitle>
            <DialogDescription>Body</DialogDescription>
            <button type="button">First</button>
            <Popover defaultOpen>
              <PopoverTrigger>Open</PopoverTrigger>
              <PopoverContent>
                <button type="button">Alpha</button>
              </PopoverContent>
            </Popover>
          </DialogContent>
        </Dialog>,
      );
      const item = await screen.findByRole("button", { name: "Alpha" });
      await dialogHasFocus();
      await settle();

      expect(isPopupOpen(item)).toBe(true);
    },
  );

  it("still closes on a later focus move out of the popup", async () => {
    render(
      modalWith(
        <>
          <Popover defaultOpen>
            <PopoverTrigger>Open</PopoverTrigger>
            <PopoverContent>
              <button type="button">Alpha</button>
            </PopoverContent>
          </Popover>
          <button type="button">Elsewhere</button>
        </>,
      ),
    );
    const item = await screen.findByRole("button", { name: "Alpha" });
    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: "Title" })).toHaveFocus();
    });
    await settle();
    expect(isPopupOpen(item)).toBe(true);

    act(() => {
      screen.getByRole("button", { name: "Elsewhere" }).focus();
    });

    await waitFor(() => {
      expect(isPopupOpen(item)).toBe(false);
    });
    expect(screen.getByRole("dialog", { name: "Title" })).toHaveAttribute(
      "data-state",
      "open",
    );
  });
});

/** A `forceMount` dialog that closes and opens again, with a popup that opens with it. */
function ReopeningDialog() {
  const [open, setOpen] = React.useState(true);
  const [popup, setPopup] = React.useState(false);

  return (
    <>
      <main>
        <button
          onClick={() => {
            setPopup(true);
            setOpen(true);
          }}
          type="button"
        >
          Reopen
        </button>
      </main>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent forceMount>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
          <Popover onOpenChange={setPopup} open={popup}>
            <PopoverTrigger>Open</PopoverTrigger>
            <PopoverContent>
              <button type="button">Alpha</button>
            </PopoverContent>
          </Popover>
          <button
            onClick={() => {
              setPopup(false);
              setOpen(false);
            }}
            type="button"
          >
            Done
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Renders the dialog and closes it; returns a button inside its closed panel. */
async function closeDialog(): Promise<HTMLElement> {
  render(<ReopeningDialog />);
  await dialogHasFocus();
  const done = screen.getByRole("button", { name: "Done" });
  fireEvent.click(done);
  await waitFor(() => {
    expect(isPopupOpen(done)).toBe(false);
  });
  expect(done.closest("[popover]")).toHaveAttribute("data-state", "closed");

  return done;
}

/** Opens the closed dialog again with its popup; returns an item of the popup. */
async function reopenDialog(): Promise<HTMLElement> {
  fireEvent.click(screen.getByRole("button", { hidden: true, name: "Reopen" }));
  const item = await screen.findByRole("button", { name: "Alpha" });
  await dialogHasFocus();
  await settle();

  return item;
}

describe("a forceMount dialog panel that opens again", () => {
  it("keeps a popup open that opens with it", async () => {
    await closeDialog();

    expect(isPopupOpen(await reopenDialog())).toBe(true);
  });

  it("keeps a popup open when focus landed in the panel while it was closed", async () => {
    const done = await closeDialog();
    fireEvent.focusIn(done);
    await settle();

    expect(isPopupOpen(await reopenDialog())).toBe(true);
  });
});

describe("the focus flag of a dialog panel", () => {
  function Panel({ state = "open" }: { state?: "closed" | "open" }) {
    const panel = React.useRef<HTMLDivElement>(null);
    useDialogFocusMove(panel);

    return (
      <div data-state={state} ref={panel}>
        <button type="button">Inside</button>
      </div>
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["clearTimeout", "setTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("goes down when the panel unmounts, and its timer no longer runs", () => {
    const moving = { current: false };
    const view = render(
      <DialogFocusMoveContext value={moving}>
        <Panel />
      </DialogFocusMoveContext>,
    );

    fireEvent.focusIn(screen.getByRole("button", { name: "Inside" }));
    expect(moving.current).toBe(true);
    view.unmount();
    expect(moving.current).toBe(false);
    moving.current = true;
    vi.runAllTimers();

    expect(moving.current).toBe(true);
  });

  it("stays down for focus that lands in the panel while it is closed", () => {
    const moving = { current: false };
    render(
      <DialogFocusMoveContext value={moving}>
        <Panel state="closed" />
      </DialogFocusMoveContext>,
    );

    fireEvent.focusIn(
      screen.getByRole("button", { hidden: true, name: "Inside" }),
    );

    expect(moving.current).toBe(false);
  });

  it("goes down by itself when the task that raised it ends", () => {
    const moving = { current: false };
    render(
      <DialogFocusMoveContext value={moving}>
        <Panel />
      </DialogFocusMoveContext>,
    );

    fireEvent.focusIn(screen.getByRole("button", { name: "Inside" }));
    expect(moving.current).toBe(true);
    vi.runAllTimers();

    expect(moving.current).toBe(false);
  });
});

describe("a press inside a dialog panel while a modal menu is open", () => {
  it("ends once, after it starts, and not before", async () => {
    render(
      modalWith(
        <>
          <DropdownMenu>
            <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Alpha</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <button type="button">Inside</button>
        </>,
      ),
    );
    await dialogHasFocus();
    const trigger = screen.getByRole("button", { name: "Menu" });
    fireEvent.pointerDown(trigger, { button: 0, pointerType: "mouse" });
    fireEvent.pointerUp(trigger, { button: 0, pointerType: "mouse" });
    fireEvent.click(trigger);
    await screen.findByRole("menuitem", { name: "Alpha" });
    await settle();
    const seen: string[] = [];
    const listening = new AbortController();
    const record = (event: Event) => {
      seen.push(event.type);
    };
    const options = { capture: true, signal: listening.signal };
    window.addEventListener("pointerdown", record, options);
    window.addEventListener("pointerup", record, options);
    const inside = screen.getByRole("button", { hidden: true, name: "Inside" });

    fireEvent.pointerDown(inside, { button: 0, pointerType: "mouse" });
    fireEvent.pointerUp(inside, { button: 0, pointerType: "mouse" });
    fireEvent.click(inside);
    await settle();
    listening.abort();

    expect(seen).toEqual(["pointerdown", "pointerup"]);
  });
});

describe("a custom container inside the app root", () => {
  function App({ onAct }: { onAct: () => void }) {
    const [slot, setSlot] = React.useState<HTMLElement | null>(null);

    return (
      <div data-testid="app">
        <main>Page</main>
        <div data-testid="slot" ref={setSlot} />
        <Dialog container={slot} defaultOpen>
          <DialogContent>
            <DialogTitle>Title</DialogTitle>
            <DialogDescription>Body</DialogDescription>
            <button onClick={onAct} type="button">
              Act
            </button>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  it("stays interactive while a modal dialog is open, and the page next to it does not", async () => {
    const onAct = vi.fn();
    render(<App onAct={onAct} />);
    const slot = screen.getByTestId("slot");
    await waitFor(() => {
      expect(slot).toContainElement(screen.getByRole("dialog"));
    });
    await waitFor(() => {
      expect(isInert(screen.getByRole("main", { hidden: true }))).toBe(true);
    });

    expect(isInert(slot)).toBe(false);
    expect(isInert(screen.getByTestId("app"))).toBe(false);
    expect(isInert(screen.getByRole("dialog"))).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Act" }));
    expect(onAct).toHaveBeenCalledTimes(1);
  });
});

/** Whether the page's scroller has `overflow: hidden`, as a modal sets it. */
function scrollLocked(): boolean {
  return [document.documentElement, document.body].some(
    (scroller) => scroller.style.getPropertyValue("overflow") === "hidden",
  );
}

/** What a modal changes on the page: the scroll lock, the inert page and the scrollbar variable. */
function pageState(page: HTMLElement) {
  return {
    inert: page.inert,
    scrollbarWidth:
      document.documentElement.style.getPropertyValue("--scrollbar-width"),
    scrollLocked: scrollLocked(),
  };
}

const MODAL = (
  <>
    <main>Page</main>
    <Dialog defaultOpen>
      <DialogContent>
        <DialogTitle>Title</DialogTitle>
        <DialogDescription>Body</DialogDescription>
      </DialogContent>
    </Dialog>
  </>
);

describe("the page behind a modal", () => {
  it("is locked, inert and has no change left once the modal unmounts while open", async () => {
    const view = render(MODAL);
    await waitFor(() => {
      expect(pageState(view.container)).toMatchObject({
        inert: true,
        scrollLocked: true,
      });
    });

    view.unmount();

    expect(pageState(view.container)).toEqual({
      inert: false,
      scrollbarWidth: "",
      scrollLocked: false,
    });
  });

  it("gets the same release when the modal closes with Escape", async () => {
    const view = render(MODAL);
    await waitFor(() => {
      expect(pageState(view.container).scrollLocked).toBe(true);
    });

    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Escape",
    });

    await waitFor(() => {
      expect(pageState(view.container)).toEqual({
        inert: false,
        scrollbarWidth: "",
        scrollLocked: false,
      });
    });
  });
});

describe("nested dialogs", () => {
  it("closes only the top dialog on Escape, then its parent", async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Parent</DialogTitle>
          <DialogDescription>Parent body</DialogDescription>
          <Dialog>
            <DialogTrigger>Open child</DialogTrigger>
            <DialogContent>
              <DialogTitle>Child</DialogTitle>
              <DialogDescription>Child body</DialogDescription>
            </DialogContent>
          </Dialog>
        </DialogContent>
      </Dialog>,
    );

    fireEvent.click(await screen.findByText("Open child"));
    await screen.findByText("Child body");

    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Escape",
    });
    await waitFor(() => {
      expect(screen.queryByText("Child body")).not.toBeInTheDocument();
    });
    expect(screen.getByText("Parent body")).toBeInTheDocument();

    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Escape",
    });
    await waitFor(() => {
      expect(screen.queryByText("Parent body")).not.toBeInTheDocument();
    });
  });
});
