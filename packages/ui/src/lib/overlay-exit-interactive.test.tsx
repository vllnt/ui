import * as React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act, fireEvent, render, screen } from "@testing-library/react";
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
  DialogTitle,
} from "../components/atoms/dialog/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "../components/atoms/drawer/drawer";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "../components/atoms/sheet/sheet";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../components/molecules/alert-dialog/alert-dialog";
import {
  Command,
  CommandDialog,
  CommandInput,
  CommandItem,
  CommandList,
} from "../components/molecules/command/command";

/**
 * A browser with the Popover API renders a popup in place, in the top layer.
 * jsdom has none, and ui-sdk then takes another path. Stand in for the two
 * methods so ui-sdk takes the path a real browser takes.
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

/**
 * The exits run on the test's clock, not the wall clock: a busy machine cannot
 * end a 150 ms exit before the test has looked at it.
 */
beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.head.querySelectorAll('style[data-test="veil"]').forEach((style) => {
    style.remove();
  });
});

const EXIT = 150;

/** An animation of `target` that ends after `endTime` milliseconds, as the browser's does. */
function finishingAnimation(target: Element, endTime: number) {
  return {
    effect: { getComputedTiming: () => ({ endTime, localTime: 0 }), target },
    finished: new Promise((resolve) => {
      setTimeout(resolve, endTime);
    }),
  };
}

/** One frame of the test's clock, in milliseconds. */
const FRAME = 16;

/**
 * Moves the test's clock on by `milliseconds`, a frame at a time, and runs
 * what comes due. React renders between frames, as it does in a browser.
 */
async function pause(milliseconds: number): Promise<void> {
  const step = Math.min(milliseconds, FRAME);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(step);
  });
  if (milliseconds > step) {
    await pause(milliseconds - step);
  }
}

const box = (area: {
  height: number;
  left: number;
  top: number;
  width: number;
}) => ({
  ...area,
  bottom: area.top + area.height,
  right: area.left + area.width,
  toJSON: () => ({}),
  x: area.left,
  y: area.top,
});

const VIEWPORT = box({ height: 700, left: 0, top: 0, width: 1000 });
const PANEL = box({ height: 300, left: 300, top: 200, width: 400 });
const NOWHERE = box({ height: 0, left: 0, top: 0, width: 0 });

/** The veil covers the viewport and the panel sits in the middle, as on a screen. */
function placeOnScreen(): void {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function place(this: Element) {
      if ((this.getAttribute("data-slot") ?? "").endsWith("-backdrop")) {
        return VIEWPORT;
      }

      return this.getAttribute("aria-modal") === "true" ? PANEL : NOWHERE;
    },
  );
}

/** A real exit, as the browser runs one: an animation that takes `EXIT` ms. */
function runExit(): void {
  vi.spyOn(Element.prototype, "getAnimations").mockImplementation(function (
    this: Element,
  ) {
    return [finishingAnimation(this, EXIT)] as unknown as Animation[];
  });
}

/** Where the page's own button is: over the veil, outside the panel. */
const OUTSIDE = { x: 20, y: 20 };

/** A mouse press and release on the element. Returns false when something called `preventDefault()` on `pointerdown`. */
function press(element: Element, point: { x: number; y: number }): boolean {
  const init = {
    button: 0,
    clientX: point.x,
    clientY: point.y,
    pointerType: "mouse",
  };
  const left = fireEvent.pointerDown(element, init);
  fireEvent.pointerUp(element, init);
  fireEvent.click(element, init);

  return left;
}

type Overlay = (props: {
  children: React.ReactNode;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => React.ReactElement;

/** The four modals and the command palette. Each takes `open` from the page, as a palette does. */
const OVERLAYS: [name: string, overlay: Overlay][] = [
  [
    "Dialog",
    ({ children, onOpenChange, open }) => (
      <Dialog onOpenChange={onOpenChange} open={open}>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
          {children}
        </DialogContent>
      </Dialog>
    ),
  ],
  [
    "AlertDialog",
    ({ children, onOpenChange, open }) => (
      <AlertDialog onOpenChange={onOpenChange} open={open}>
        <AlertDialogContent>
          <AlertDialogTitle>Title</AlertDialogTitle>
          <AlertDialogDescription>Body</AlertDialogDescription>
          {children}
        </AlertDialogContent>
      </AlertDialog>
    ),
  ],
  [
    "Sheet",
    ({ children, onOpenChange, open }) => (
      <Sheet onOpenChange={onOpenChange} open={open}>
        <SheetContent>
          <SheetTitle>Title</SheetTitle>
          <SheetDescription>Body</SheetDescription>
          {children}
        </SheetContent>
      </Sheet>
    ),
  ],
  [
    "Drawer",
    ({ children, onOpenChange, open }) => (
      <Drawer onOpenChange={onOpenChange} open={open}>
        <DrawerContent>
          <DrawerTitle>Title</DrawerTitle>
          <DrawerDescription>Body</DrawerDescription>
          {children}
        </DrawerContent>
      </Drawer>
    ),
  ],
  [
    "CommandDialog (the command palette)",
    ({ children, onOpenChange, open }) => (
      <CommandDialog onOpenChange={onOpenChange} open={open}>
        <Command>
          <CommandInput placeholder="Search" />
          <CommandList>
            <CommandItem>Go to Projects</CommandItem>
          </CommandList>
        </Command>
        {children}
      </CommandDialog>
    ),
  ],
];

/**
 * The page beside a modal: a button that counts its clicks, the triggers of
 * a sheet and an alert dialog, and the modal under test, open at first.
 */
function Page({
  onOutside,
  overlay,
}: {
  onOutside: () => void;
  overlay: Overlay;
}) {
  const [open, setOpen] = React.useState(true);

  return (
    <>
      <button onClick={onOutside} type="button">
        Projects
      </button>
      <button
        onClick={() => {
          setOpen(true);
        }}
        type="button"
      >
        Reopen
      </button>
      <Sheet>
        <SheetTrigger>Open navigation</SheetTrigger>
        <SheetContent>
          <SheetTitle>Navigation</SheetTitle>
          <SheetDescription>Links</SheetDescription>
        </SheetContent>
      </Sheet>
      <AlertDialog>
        <AlertDialogTrigger>Delete</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogTitle>Delete it?</AlertDialogTitle>
          <AlertDialogDescription>
            This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogContent>
      </AlertDialog>
      {overlay({
        children: (
          <>
            <input aria-label="Secret" type="text" />
            <button
              onClick={() => {
                setOpen(false);
              }}
              type="button"
            >
              Done
            </button>
          </>
        ),
        onOpenChange: setOpen,
        open,
      })}
    </>
  );
}

/**
 * The rule of `styles.css` that keeps the veil of a closed modal off the
 * pointer. jsdom has no layout, but it matches a selector against the real
 * element and reads the property that matches. The test fails when the file
 * has no such rule.
 */
function veilRule(): string {
  const css = readFileSync(join(__dirname, "../../styles.css"), "utf8");
  const rule = /\[data-slot\$="-backdrop"\]\[popover\][^{]*\{[^}]*\}/.exec(css);
  if (!rule) {
    throw new Error("styles.css has no rule for the veil of a closed modal");
  }

  return rule[0];
}

const pointerOf = (element: Element | null): string =>
  element ? getComputedStyle(element).pointerEvents : "no element";

const panel = (): HTMLElement | null =>
  document.querySelector('[aria-modal="true"]');

const closing = (): HTMLElement | null =>
  document.querySelector('[aria-modal="true"][data-ending-style]');

/** Opens the page with the modal, and starts its exit with Escape. */
async function closeWithEscape(overlay: Overlay) {
  const onOutside = vi.fn();
  render(<Page onOutside={onOutside} overlay={overlay} />);
  await pause(0);
  screen.getByRole("textbox", { name: "Secret" });
  fireEvent.keyDown(panel() ?? document.body, { key: "Escape" });
  await pause(50);
  expect(closing()).not.toBeNull();

  return onOutside;
}

describe("a page while a modal runs its exit", () => {
  describe.each(OVERLAYS)("%s", (_name, overlay) => {
    it("runs the handler of a page button pressed while the modal closes", async () => {
      placeOnScreen();
      runExit();
      const onOutside = await closeWithEscape(overlay);

      const left = press(
        screen.getByRole("button", { name: "Projects" }),
        OUTSIDE,
      );

      expect(left).toBe(true);
      expect(onOutside).toHaveBeenCalledTimes(1);
    });

    it("opens another modal from the page at once, and keeps it open after the exit", async () => {
      placeOnScreen();
      runExit();
      await closeWithEscape(overlay);

      press(screen.getByRole("button", { name: "Open navigation" }), OUTSIDE);
      await pause(EXIT + 150);

      expect(screen.getByRole("dialog", { name: "Navigation" })).toBeVisible();
    });

    it("opens an alert dialog from the page right after its own action closed it", async () => {
      placeOnScreen();
      runExit();
      render(<Page onOutside={vi.fn()} overlay={overlay} />);
      await pause(0);
      screen.getByRole("textbox", { name: "Secret" });
      fireEvent.click(screen.getByRole("button", { name: "Done" }));
      await pause(50);
      expect(closing()).not.toBeNull();

      press(screen.getByRole("button", { name: "Delete" }), OUTSIDE);
      await pause(EXIT + 150);

      expect(
        screen.getByRole("alertdialog", { name: "Delete it?" }),
      ).toBeVisible();
    });

    it("leaves nothing outside the panel inert or hidden, and hides the panel that closes", async () => {
      placeOnScreen();
      runExit();
      await closeWithEscape(overlay);

      const page = [
        ...document.querySelectorAll("[inert], [aria-hidden='true']"),
      ].filter((element) => element.closest("[popover]") === null);
      expect(page).toEqual([]);
      const leaving = closing();
      expect(leaving).toHaveProperty("inert", true);
      expect(leaving).toHaveAttribute("aria-hidden", "true");
      expect(
        screen.queryByRole("textbox", { name: "Secret" }),
      ).not.toBeInTheDocument();
    });

    it("takes the veil off the pointer once the modal has closed, and not before", async () => {
      placeOnScreen();
      runExit();
      const style = document.createElement("style");
      style.dataset.test = "veil";
      style.textContent = veilRule();
      document.head.append(style);
      const onOutside = vi.fn();
      render(<Page onOutside={onOutside} overlay={overlay} />);
      await pause(0);
      screen.getByRole("textbox", { name: "Secret" });
      const veil = document.querySelector('[data-slot$="-backdrop"]');
      expect(pointerOf(veil)).not.toBe("none");

      fireEvent.keyDown(panel() ?? document.body, { key: "Escape" });
      await pause(50);

      expect(closing()).not.toBeNull();
      expect(pointerOf(veil)).toBe("none");
    });

    it("opens again when the page asks during the exit, hides the page again and still closes with Escape", async () => {
      placeOnScreen();
      runExit();
      await closeWithEscape(overlay);

      press(screen.getByRole("button", { name: "Reopen" }), OUTSIDE);
      await pause(EXIT + 150);

      const reopened = panel();
      expect(reopened).toHaveAttribute("data-state", "open");
      expect(reopened).not.toHaveAttribute("aria-hidden");
      expect(reopened).toHaveProperty("inert", false);
      expect(screen.getByRole("textbox", { name: "Secret" })).toBeVisible();
      expect(
        screen.queryByRole("button", { name: "Projects" }),
      ).not.toBeInTheDocument();
      fireEvent.keyDown(reopened ?? document.body, { key: "Escape" });
      await pause(50);
      expect(closing()).not.toBeNull();
      expect(
        screen.getByRole("button", { name: "Projects" }),
      ).toBeInTheDocument();
    });
  });
});

/** An outer dialog that opens a sheet from inside, and a button on each side. */
function Nested({ onOuter }: { onOuter: () => void }) {
  const [outer, setOuter] = React.useState(true);
  const [inner, setInner] = React.useState(false);

  return (
    <>
      <button type="button">Projects</button>
      <Dialog onOpenChange={setOuter} open={outer}>
        <DialogContent>
          <DialogTitle>Outer</DialogTitle>
          <DialogDescription>Body</DialogDescription>
          <button onClick={onOuter} type="button">
            Outer action
          </button>
          <button
            onClick={() => {
              setInner(true);
            }}
            type="button"
          >
            Open inner
          </button>
          <Sheet onOpenChange={setInner} open={inner}>
            <SheetContent>
              <SheetTitle>Inner</SheetTitle>
              <SheetDescription>Body</SheetDescription>
            </SheetContent>
          </Sheet>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** A dialog that stays mounted while closed, and a button that opens it again. */
function Kept() {
  const [open, setOpen] = React.useState(true);

  return (
    <>
      <button type="button">Projects</button>
      <button
        onClick={() => {
          setOpen(true);
        }}
        type="button"
      >
        Reopen
      </button>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent forceMount>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
          <input aria-label="Secret" type="text" />
        </DialogContent>
      </Dialog>
    </>
  );
}

describe("a modal inside another modal", () => {
  it("leaves the outer modal open and reachable while the inner one runs its exit", async () => {
    placeOnScreen();
    runExit();
    const onOuter = vi.fn();
    render(<Nested onOuter={onOuter} />);
    await pause(0);
    fireEvent.click(screen.getByRole("button", { name: "Open inner" }));
    await pause(0);
    screen.getByRole("dialog", { name: "Inner" });
    expect(
      screen.queryByRole("button", { name: "Outer action" }),
    ).not.toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: "Escape" });
    await pause(50);

    const leaving = closing();
    expect(leaving).toHaveTextContent("Inner");
    const outer = document.querySelector(
      '[aria-modal="true"]:not([data-ending-style])',
    );
    expect(outer).toHaveTextContent("Outer");
    expect(outer).toHaveAttribute("data-state", "open");
    expect(outer).not.toHaveAttribute("aria-hidden");
    expect(
      screen.queryByRole("button", { name: "Projects" }),
    ).not.toBeInTheDocument();
    const left = press(
      screen.getByRole("button", { name: "Outer action" }),
      OUTSIDE,
    );
    expect(left).toBe(true);
    expect(onOuter).toHaveBeenCalledTimes(1);

    await pause(EXIT + 150);

    expect(panel()).toHaveTextContent("Outer");
    expect(panel()).toHaveAttribute("data-state", "open");
    expect(document.querySelectorAll('[aria-modal="true"]')).toHaveLength(1);
    expect(
      screen.queryByRole("button", { name: "Projects" }),
    ).not.toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: "Escape" });
    await pause(50);
    expect(closing()).toHaveTextContent("Outer");
  });
});

describe("a dialog that stays mounted while closed", () => {
  it("gives the page back when it has closed, and takes it again when it opens", async () => {
    placeOnScreen();
    runExit();
    render(<Kept />);
    await pause(0);
    screen.getByRole("textbox", { name: "Secret" });
    expect(
      screen.queryByRole("button", { name: "Projects" }),
    ).not.toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: "Escape" });
    await pause(EXIT + 150);

    expect(
      screen.getByRole("button", { name: "Projects" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", { name: "Secret" }),
    ).not.toBeInTheDocument();

    press(screen.getByRole("button", { name: "Reopen" }), OUTSIDE);
    await pause(EXIT + 150);

    const reopened = panel();
    expect(reopened).toHaveAttribute("data-state", "open");
    expect(reopened).not.toHaveAttribute("aria-hidden");
    expect(reopened).toHaveProperty("inert", false);
    expect(screen.getByRole("textbox", { name: "Secret" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Projects" }),
    ).not.toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: "Escape" });
    await pause(50);
    expect(closing()).not.toBeNull();
  });
});
