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

const isOpen = (panel: HTMLElement): boolean =>
  panel.getAttribute("data-state") === "open";

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(CASES)("$name outside handling", (overlay) => {
  it("accepts deferPointerDownOutside without a warning or a DOM attribute", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => null);
    render(overlay.render({ deferPointerDownOutside: true }));

    expect(error).not.toHaveBeenCalled();
    const names = overlay.panel().getAttributeNames().join(" ");
    expect(names).not.toMatch(/defer/i);
  });

  it("closes when a press outside ends, not when it starts, whatever deferPointerDownOutside says", async () => {
    render(overlay.render({ deferPointerDownOutside: false }));
    const panel = overlay.panel();

    fireEvent.pointerDown(document.body);
    expect(isOpen(panel)).toBe(true);

    fireEvent.pointerUp(document.body);
    fireEvent.click(document.body);
    if (overlay.closesOnOutsidePress) {
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    } else {
      expect(isOpen(panel)).toBe(true);
    }
  });

  it("calls onFocusOutside with the focusin event when focus lands outside, and stays open", () => {
    const onFocusOutside = vi.fn<(event: Event) => void>();
    render(overlay.render({ onFocusOutside }));
    const panel = overlay.panel();

    fireEvent.focusIn(screen.getByRole("button", { name: "outside" }));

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

    fireEvent.focusIn(screen.getByRole("button", { name: "outside" }));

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
      screen.getByRole("button", { name: "outside" }).focus();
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
      screen.getByRole("button", { name: "outside" }).focus();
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
});
