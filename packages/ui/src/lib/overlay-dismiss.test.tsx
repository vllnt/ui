import * as React from "react";

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "../components/atoms/dialog/dialog";
import {
  Drawer,
  DrawerClose,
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
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "../components/atoms/sheet/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "../components/molecules/alert-dialog/alert-dialog";

type Handlers = {
  deferPointerDownOutside?: boolean;
  onFocusOutside?: (event: Event) => void;
  onInteractOutside?: (event: Event) => void;
  onPointerDownOutside?: (event: Event) => void;
};

type Case = {
  closesOnOutsidePress: boolean;
  name: string;
  panel: () => HTMLElement;
  render: (handlers: Handlers) => React.ReactElement;
};

const Outside = () => <button type="button">outside</button>;

/**
 * One entry per overlay. `AlertDialog` ignores a press outside by design and
 * has no `onInteractOutside`, so it takes the handlers it declares.
 */
const DIALOG: Case = {
  closesOnOutsidePress: true,
  name: "Dialog",
  panel: () => screen.getByRole("dialog"),
  render: (handlers) => (
    <>
      <Outside />
      <Dialog defaultOpen>
        <DialogContent {...handlers}>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
        </DialogContent>
      </Dialog>
    </>
  ),
};

const CASES: Case[] = [
  DIALOG,
  {
    closesOnOutsidePress: false,
    name: "AlertDialog",
    panel: () => screen.getByRole("alertdialog"),
    render: ({ deferPointerDownOutside, onFocusOutside }) => (
      <>
        <Outside />
        <AlertDialog defaultOpen>
          <AlertDialogContent
            deferPointerDownOutside={deferPointerDownOutside}
            onFocusOutside={onFocusOutside}
          >
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Body</AlertDialogDescription>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
          </AlertDialogContent>
        </AlertDialog>
      </>
    ),
  },
  {
    closesOnOutsidePress: true,
    name: "Sheet",
    panel: () => screen.getByRole("dialog"),
    render: (handlers) => (
      <>
        <Outside />
        <Sheet defaultOpen>
          <SheetContent {...handlers}>
            <SheetTitle>Title</SheetTitle>
            <SheetDescription>Body</SheetDescription>
          </SheetContent>
        </Sheet>
      </>
    ),
  },
  {
    closesOnOutsidePress: true,
    name: "Drawer",
    panel: () => screen.getByRole("dialog"),
    render: (handlers) => (
      <>
        <Outside />
        <Drawer defaultOpen>
          <DrawerContent {...handlers}>
            <DrawerTitle>Title</DrawerTitle>
            <DrawerDescription>Body</DrawerDescription>
          </DrawerContent>
        </Drawer>
      </>
    ),
  },
];

/** A closed panel that left the page keeps its last `data-state`, so test the connection too. */
const isOpen = (panel: HTMLElement): boolean =>
  panel.isConnected && panel.getAttribute("data-state") === "open";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe.each(CASES)("$name outside handling", (overlay) => {
  it("accepts deferPointerDownOutside without a warning or a DOM attribute", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => null);
    render(overlay.render({ deferPointerDownOutside: true }));

    expect(error).not.toHaveBeenCalled();
    const names = overlay.panel().getAttributeNames().join(" ");
    expect(names).not.toMatch(/defer/i);
  });

  it.each([false, true])(
    "closes on a mouse press outside as it starts, with deferPointerDownOutside set to %s",
    async (deferPointerDownOutside) => {
      render(overlay.render({ deferPointerDownOutside }));
      const panel = overlay.panel();

      fireEvent.pointerDown(document.body, {
        button: 0,
        pointerType: "mouse",
      });

      if (overlay.closesOnOutsidePress) {
        await waitFor(() => {
          expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });
      } else {
        fireEvent.pointerUp(document.body);
        fireEvent.click(document.body);
        expect(isOpen(panel)).toBe(true);
      }
    },
  );

  it("closes on the click that ends a touch press outside, not before", async () => {
    render(overlay.render({}));
    const panel = overlay.panel();

    fireEvent.pointerDown(document.body, { pointerType: "touch" });
    fireEvent.pointerUp(document.body, { pointerType: "touch" });
    expect(isOpen(panel)).toBe(true);

    fireEvent.click(document.body);
    if (overlay.closesOnOutsidePress) {
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    } else {
      expect(isOpen(panel)).toBe(true);
    }
  });

  it("stays open for a press that starts inside the panel, and ends no press of the page", () => {
    const pointerUp = vi.fn();
    document.addEventListener("pointerup", pointerUp);
    render(overlay.render({}));
    const panel = overlay.panel();

    fireEvent.pointerDown(panel, { button: 0, pointerType: "mouse" });

    expect(pointerUp).not.toHaveBeenCalled();
    expect(isOpen(panel)).toBe(true);
    document.removeEventListener("pointerup", pointerUp);
  });

  it("calls onFocusOutside with the focusin event when focus lands outside, and stays open", () => {
    const onFocusOutside = vi.fn<(event: Event) => void>();
    render(overlay.render({ onFocusOutside }));
    const panel = overlay.panel();

    fireEvent.focusIn(
      screen.getByRole("button", { hidden: true, name: "outside" }),
    );

    expect(onFocusOutside).toHaveBeenCalledTimes(1);
    const [event] = onFocusOutside.mock.calls[0] ?? [];
    expect(event).toBeInstanceOf(CustomEvent);
    expect(event).toHaveProperty("detail.originalEvent.type", "focusin");
    expect(isOpen(panel)).toBe(true);
  });

  it("does not call onFocusOutside when focus moves inside the panel", () => {
    const onFocusOutside = vi.fn<(event: Event) => void>();
    render(overlay.render({ onFocusOutside }));

    fireEvent.focusIn(overlay.panel());

    expect(onFocusOutside).not.toHaveBeenCalled();
  });
});

/** A mouse press that starts and ends on `target`, with the click it ends in. */
const pressOutside = (target: Element, init: PointerEventInit = {}) => {
  fireEvent.pointerDown(target, { button: 0, pointerType: "mouse", ...init });
  fireEvent.pointerUp(target, { button: 0, pointerType: "mouse", ...init });
  fireEvent.click(target, init);
};

/** Lets the release, the click and the timers a press starts run out. */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
  });

/** A press that opens the context menu of the system, and does not click. */
const CONTEXT_PRESSES: [name: string, init: PointerEventInit][] = [
  ["right-click", { button: 2 }],
  ["Ctrl+left-click", { button: 0, ctrlKey: true }],
];

/** Every button but the primary one; Radix closed on these, ui-sdk's modal layer does not. */
const SECONDARY_BUTTONS: [name: string, button: number][] = [
  ["middle", 1],
  ["back", 3],
  ["forward", 4],
];

describe.each(CASES.filter((overlay) => overlay.closesOnOutsidePress))(
  "$name onPointerDownOutside",
  (overlay) => {
    it("runs as a mouse press outside starts, with that press in detail.originalEvent", async () => {
      const onPointerDownOutside = vi.fn<(event: Event) => void>();
      render(overlay.render({ onPointerDownOutside }));

      fireEvent.pointerDown(document.body, { button: 0, pointerType: "mouse" });

      await waitFor(() => {
        expect(onPointerDownOutside).toHaveBeenCalledTimes(1);
      });
      const [event] = onPointerDownOutside.mock.calls[0] ?? [];
      expect(event).toHaveProperty("detail.originalEvent.type", "pointerdown");
      expect(event).toHaveProperty(
        "detail.originalEvent.target",
        document.body,
      );
    });

    it("keeps the dialog open when the handler calls preventDefault, through the release and the click", async () => {
      const onPointerDownOutside = vi.fn((event: Event) => {
        event.preventDefault();
      });
      render(overlay.render({ onPointerDownOutside }));
      const panel = overlay.panel();

      pressOutside(document.body);
      await settle();

      expect(onPointerDownOutside).toHaveBeenCalledTimes(1);
      expect(isOpen(panel)).toBe(true);
    });

    it.each(CONTEXT_PRESSES)(
      "keeps the dialog open on a %s outside, as Radix does",
      async (_, init) => {
        render(overlay.render({}));
        const panel = overlay.panel();

        pressOutside(document.body, init);
        await settle();

        expect(isOpen(panel)).toBe(true);
      },
    );

    it.each(SECONDARY_BUTTONS)(
      "does not close on a %s click outside, which ui-sdk's modal layer ignores",
      async (_, button) => {
        render(overlay.render({}));
        const panel = overlay.panel();

        pressOutside(document.body, { button });
        await settle();

        expect(isOpen(panel)).toBe(true);
      },
    );

    it("still closes on a plain left click outside", async () => {
      render(overlay.render({}));

      pressOutside(document.body);

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    it("runs on the click of a touch press with the touch pointer down in detail.originalEvent, as Radix did", async () => {
      const onPointerDownOutside = vi.fn<(event: Event) => void>();
      render(overlay.render({ onPointerDownOutside }));

      fireEvent.pointerDown(document.body, { pointerType: "touch" });
      fireEvent.pointerUp(document.body, { pointerType: "touch" });
      expect(onPointerDownOutside).not.toHaveBeenCalled();
      fireEvent.click(document.body);

      await waitFor(() => {
        expect(onPointerDownOutside).toHaveBeenCalledTimes(1);
      });
      const [event] = onPointerDownOutside.mock.calls[0] ?? [];
      expect(event).toHaveProperty("detail.originalEvent.type", "pointerdown");
      expect(event).toHaveProperty("detail.originalEvent.pointerType", "touch");
    });

    it("does not click the page behind the veil", async () => {
      const clicked = vi.fn();
      document.addEventListener("click", clicked);
      render(overlay.render({}));

      // Chromium hit-tests the veil while the background is inert. jsdom
      // dispatches to the element the test names, regardless of hit testing.
      const veil = document.querySelector(
        '[role="presentation"][data-state="open"]',
      );
      expect(veil).toBeInTheDocument();
      if (!veil) throw new Error("The modal veil is missing");
      pressOutside(veil);

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
      expect(clicked).not.toHaveBeenCalled();
      document.removeEventListener("click", clicked);
    });
  },
);

describe("the early release of a press outside a dialog", () => {
  const dialog = (
    <>
      <button type="button">outside</button>
      <Dialog defaultOpen>
        <DialogContent overlay="none">
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
        </DialogContent>
      </Dialog>
    </>
  );

  it("shows the page one pointer down and the one pointer up the browser sends, with no veil", async () => {
    render(dialog);
    const seen: string[] = [];
    const listening = new AbortController();
    const record = (event: Event) => {
      seen.push(event.type);
    };
    document.addEventListener("pointerdown", record, {
      signal: listening.signal,
    });
    document.addEventListener("pointerup", record, {
      signal: listening.signal,
    });
    const outside = screen.getByRole("button", {
      hidden: true,
      name: "outside",
    });

    fireEvent.pointerDown(outside, { button: 0, pointerType: "mouse" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    const afterPress = [...seen];
    fireEvent.pointerUp(outside, { button: 0, pointerType: "mouse" });
    listening.abort();

    expect(afterPress).toEqual(["pointerdown"]);
    expect(seen).toEqual(["pointerdown", "pointerup"]);
  });

  it("reaches a listener on the html element itself, in the target phase, ahead of the press", async () => {
    render(dialog);
    const seen: string[] = [];
    const listening = new AbortController();
    const root = document.documentElement;
    root.addEventListener(
      "pointerup",
      (event) => {
        seen.push(
          `pointerup ${event.eventPhase === Event.AT_TARGET ? "at target" : "elsewhere"}, ${event.isTrusted ? "trusted" : "untrusted"}`,
        );
      },
      { signal: listening.signal },
    );
    root.addEventListener(
      "pointerdown",
      (event) => {
        seen.push(event.type);
      },
      { signal: listening.signal },
    );

    fireEvent.pointerDown(
      screen.getByRole("button", { hidden: true, name: "outside" }),
      { button: 0, pointerType: "mouse" },
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    listening.abort();

    expect(seen).toEqual(["pointerup at target, untrusted", "pointerdown"]);
  });

  it("does nothing where PointerEvent does not exist, and closes on the real release", async () => {
    render(dialog);
    const panel = screen.getByRole("dialog");
    const outside = screen.getByRole("button", {
      hidden: true,
      name: "outside",
    });
    const errors: string[] = [];
    const listening = new AbortController();
    window.addEventListener(
      "error",
      (event) => {
        errors.push(event.message);
        event.preventDefault();
      },
      { signal: listening.signal },
    );
    const press = new PointerEvent("pointerdown", {
      bubbles: true,
      button: 0,
      cancelable: true,
      pointerType: "mouse",
    });

    const missing: unknown = undefined;
    vi.stubGlobal("PointerEvent", missing);
    fireEvent(outside, press);
    vi.unstubAllGlobals();
    listening.abort();

    expect(errors).toEqual([]);
    expect(isOpen(panel)).toBe(true);
    fireEvent.pointerUp(outside, { button: 0, pointerType: "mouse" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});

describe("PopoverContent deferPointerDownOutside", () => {
  const popover = (deferPointerDownOutside?: boolean) => (
    <>
      <Outside />
      <Popover defaultOpen>
        <PopoverTrigger>Toggle</PopoverTrigger>
        <PopoverContent deferPointerDownOutside={deferPointerDownOutside}>
          Body
        </PopoverContent>
      </Popover>
    </>
  );

  it("accepts it without a warning or a DOM attribute", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => null);
    render(popover(true));

    expect(error).not.toHaveBeenCalled();
    const names = screen.getByRole("dialog").getAttributeNames().join(" ");
    expect(names).not.toMatch(/defer/i);
  });

  it.each([false, true])(
    "closes on a press outside, as it did in 0.3.0, with it set to %s",
    async (value) => {
      render(popover(value));
      expect(screen.getByRole("dialog")).toHaveAttribute("data-state", "open");

      fireEvent.pointerDown(document.body);

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    },
  );
});

describe("Dialog onInteractOutside", () => {
  it("runs for focus that lands outside, like Radix", () => {
    const onInteractOutside = vi.fn<(event: Event) => void>();
    render(DIALOG.render({ onInteractOutside }));

    fireEvent.focusIn(
      screen.getByRole("button", { hidden: true, name: "outside" }),
    );

    expect(onInteractOutside).toHaveBeenCalledTimes(1);
    expect(isOpen(screen.getByRole("dialog"))).toBe(true);
  });
});

async function openPanel() {
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
  await screen.findByRole("dialog");
}

describe("focus that leaves a dialog panel", () => {
  const panelWithButton = (handlers: Handlers) => (
    <>
      <Outside />
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent {...handlers}>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
          <button type="button">inner</button>
          <DialogClose>Done</DialogClose>
        </DialogContent>
      </Dialog>
    </>
  );

  it("runs onFocusOutside when focus moves from inside the panel to outside", async () => {
    const onFocusOutside = vi.fn<(event: Event) => void>();
    render(panelWithButton({ onFocusOutside }));
    await openPanel();

    act(() => {
      screen.getByRole("button", { name: "inner" }).focus();
    });
    expect(onFocusOutside).not.toHaveBeenCalled();
    act(() => {
      screen.getByRole("button", { hidden: true, name: "outside" }).focus();
    });

    expect(onFocusOutside).toHaveBeenCalledTimes(1);
  });

  it("still runs it after the focused element left the page without a blur", async () => {
    const onFocusOutside = vi.fn<(event: Event) => void>();
    render(panelWithButton({ onFocusOutside }));
    await openPanel();
    const inner = screen.getByRole("button", { name: "inner" });
    act(() => {
      inner.focus();
    });

    inner.remove();
    act(() => {
      screen.getByRole("button", { hidden: true, name: "outside" }).focus();
    });

    expect(onFocusOutside).toHaveBeenCalledTimes(1);
  });

  it("does not run for the focus that returns to the trigger when the panel closes", async () => {
    const onFocusOutside = vi.fn<(event: Event) => void>();
    const onInteractOutside = vi.fn<(event: Event) => void>();
    render(panelWithButton({ onFocusOutside, onInteractOutside }));
    await openPanel();
    act(() => {
      screen.getByRole("button", { name: "inner" }).focus();
    });

    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
    });
    expect(onFocusOutside).not.toHaveBeenCalled();
    expect(onInteractOutside).not.toHaveBeenCalled();
  });
});

type CloseValue = number | readonly string[] | string;

describe("close value", () => {
  const CLOSES: [
    name: string,
    close: (value: CloseValue) => React.ReactElement,
  ][] = [
    [
      "DialogClose",
      (value) => (
        <Dialog defaultOpen>
          <DialogContent closeButton={false}>
            <DialogTitle>Title</DialogTitle>
            <DialogDescription>Body</DialogDescription>
            <DialogClose value={value}>Done</DialogClose>
          </DialogContent>
        </Dialog>
      ),
    ],
    [
      "SheetClose",
      (value) => (
        <Sheet defaultOpen>
          <SheetContent closeButton={false}>
            <SheetTitle>Title</SheetTitle>
            <SheetDescription>Body</SheetDescription>
            <SheetClose value={value}>Done</SheetClose>
          </SheetContent>
        </Sheet>
      ),
    ],
    [
      "DrawerClose",
      (value) => (
        <Drawer defaultOpen>
          <DrawerContent>
            <DrawerTitle>Title</DrawerTitle>
            <DrawerDescription>Body</DrawerDescription>
            <DrawerClose value={value}>Done</DrawerClose>
          </DrawerContent>
        </Drawer>
      ),
    ],
    [
      "AlertDialogAction",
      (value) => (
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Body</AlertDialogDescription>
            <AlertDialogAction value={value}>Done</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      ),
    ],
    [
      "AlertDialogCancel",
      (value) => (
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Body</AlertDialogDescription>
            <AlertDialogCancel value={value}>Done</AlertDialogCancel>
          </AlertDialogContent>
        </AlertDialog>
      ),
    ],
  ];

  it.each(CLOSES)(
    "%s writes a number as the text a button holds",
    (_, close) => {
      render(close(3));

      expect(screen.getByRole("button", { name: "Done" })).toHaveAttribute(
        "value",
        "3",
      );
    },
  );

  it.each(CLOSES)("%s joins a list of strings with commas", (_, close) => {
    render(close(["a", "b"]));

    expect(screen.getByRole("button", { name: "Done" })).toHaveAttribute(
      "value",
      "a,b",
    );
  });

  it.each(CLOSES)("%s keeps a string as it is", (_, close) => {
    render(close("ok"));

    expect(screen.getByRole("button", { name: "Done" })).toHaveAttribute(
      "value",
      "ok",
    );
  });
});

type Popup = [
  name: string,
  popup: React.ReactElement,
  /** What the open popup holds. */
  find: () => HTMLElement | null,
];

/** Each popup starts open, so a closed one after the press is the press's doing. */
const POPUPS: Popup[] = [
  [
    "Popover",
    <Popover defaultOpen key="popover">
      <PopoverTrigger>Open</PopoverTrigger>
      <PopoverContent>Popup body</PopoverContent>
    </Popover>,
    () => screen.queryByText("Popup body"),
  ],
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
    () => screen.queryByRole("option", { name: "Alpha" }),
  ],
  [
    "DropdownMenu",
    <DropdownMenu defaultOpen key="menu">
      <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>Alpha</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>,
    () => screen.queryByRole("menuitem", { name: "Alpha" }),
  ],
  [
    "HoverCard",
    <HoverCard defaultOpen key="card">
      <HoverCardTrigger>Card</HoverCardTrigger>
      <HoverCardContent>Popup body</HoverCardContent>
    </HoverCard>,
    () => screen.queryByText("Popup body"),
  ],
];

/** Whether the popup is in the page and not hidden: closed is either gone or hidden. */
function isShown(find: Popup[2]): boolean {
  const node = find();

  return node !== null && node.closest("[hidden]") === null;
}

describe("a press outside a popup", () => {
  it("gives a Popover's onPointerDownOutside the touch pointer down, as Radix did", async () => {
    const onPointerDownOutside = vi.fn<(event: Event) => void>();
    render(
      <Popover defaultOpen>
        <PopoverTrigger>Open</PopoverTrigger>
        <PopoverContent onPointerDownOutside={onPointerDownOutside}>
          Popup body
        </PopoverContent>
      </Popover>,
    );

    fireEvent.pointerDown(document.body, { pointerType: "touch" });
    fireEvent.pointerUp(document.body, { pointerType: "touch" });
    fireEvent.click(document.body);

    await waitFor(() => {
      expect(onPointerDownOutside).toHaveBeenCalledTimes(1);
    });
    const [event] = onPointerDownOutside.mock.calls[0] ?? [];
    expect(event).toHaveProperty("detail.originalEvent.type", "pointerdown");
    expect(event).toHaveProperty("detail.originalEvent.pointerType", "touch");
  });

  it.each(POPUPS)(
    "closes the %s on the press itself, before the press ends",
    async (_, popup, find) => {
      render(popup);
      await waitFor(() => {
        expect(isShown(find)).toBe(true);
      });

      fireEvent.pointerDown(document.body, { button: 0, pointerType: "mouse" });
      fireEvent.mouseDown(document.body);

      await waitFor(() => {
        expect(isShown(find)).toBe(false);
      });
    },
  );

  it.each(POPUPS)(
    "closes the %s on the click that ends a touch press, not before",
    async (_, popup, find) => {
      render(popup);
      await waitFor(() => {
        expect(isShown(find)).toBe(true);
      });

      fireEvent.pointerDown(document.body, { pointerType: "touch" });
      fireEvent.pointerUp(document.body, { pointerType: "touch" });
      expect(isShown(find)).toBe(true);

      fireEvent.click(document.body);
      await waitFor(() => {
        expect(isShown(find)).toBe(false);
      });
    },
  );
});
