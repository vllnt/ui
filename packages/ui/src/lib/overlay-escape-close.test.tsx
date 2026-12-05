import * as React from "react";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  afterAll,
  afterEach,
  beforeAll,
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
} from "../components/atoms/sheet/sheet";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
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

afterEach(() => {
  vi.restoreAllMocks();
});

type Controls = { onOpenChange: (open: boolean) => void; open: boolean };

type Overlay = (controls: Controls) => React.ReactElement;

const OVERLAYS: [name: string, overlay: Overlay][] = [
  [
    "Dialog",
    ({ onOpenChange, open }) => (
      <Dialog onOpenChange={onOpenChange} open={open}>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
          <input aria-label="Search" />
        </DialogContent>
      </Dialog>
    ),
  ],
  [
    "CommandDialog (the command palette)",
    ({ onOpenChange, open }) => (
      <CommandDialog onOpenChange={onOpenChange} open={open}>
        <Command>
          <CommandInput placeholder="Search" />
          <CommandList>
            <CommandItem>Go to Projects</CommandItem>
          </CommandList>
        </Command>
      </CommandDialog>
    ),
  ],
  [
    "AlertDialog",
    ({ onOpenChange, open }) => (
      <AlertDialog onOpenChange={onOpenChange} open={open}>
        <AlertDialogContent>
          <AlertDialogTitle>Title</AlertDialogTitle>
          <AlertDialogDescription>Body</AlertDialogDescription>
          <input aria-label="Search" />
        </AlertDialogContent>
      </AlertDialog>
    ),
  ],
  [
    "Sheet",
    ({ onOpenChange, open }) => (
      <Sheet onOpenChange={onOpenChange} open={open}>
        <SheetContent>
          <SheetTitle>Title</SheetTitle>
          <SheetDescription>Body</SheetDescription>
          <input aria-label="Search" />
        </SheetContent>
      </Sheet>
    ),
  ],
  [
    "Drawer",
    ({ onOpenChange, open }) => (
      <Drawer onOpenChange={onOpenChange} open={open}>
        <DrawerContent>
          <DrawerTitle>Title</DrawerTitle>
          <DrawerDescription>Body</DrawerDescription>
          <input aria-label="Search" />
        </DrawerContent>
      </Drawer>
    ),
  ],
];

/** A page like an app shell: ⌘K opens the overlay, and a link sits beside it. */
function Shell({
  onNavigate,
  overlay,
}: {
  onNavigate: () => void;
  overlay: Overlay;
}) {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    const toggle = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    document.addEventListener("keydown", toggle);

    return () => {
      document.removeEventListener("keydown", toggle);
    };
  }, []);

  return (
    <>
      <nav>
        <button onClick={onNavigate} type="button">
          Projects
        </button>
      </nav>
      {overlay({ onOpenChange: setOpen, open })}
    </>
  );
}

/** An exit of the element itself that ends after `endTime` milliseconds, as the browser's does. */
function runExitAnimations(endTime: number): void {
  vi.spyOn(Element.prototype, "getAnimations").mockImplementation(function (
    this: Element,
  ) {
    const animation = {
      effect: {
        getComputedTiming: () => ({ endTime, localTime: 0 }),
        target: this,
      },
      finished: new Promise((resolve) => {
        setTimeout(resolve, endTime);
      }),
    };

    return [animation] as unknown as Animation[];
  });
}

const CONDITIONS: [name: string, set: () => void][] = [
  ["has no animation, as in jsdom", vi.fn()],
  [
    "runs a 200 ms exit animation",
    () => {
      runExitAnimations(200);
    },
  ],
  [
    "runs a 0 ms exit animation",
    () => {
      runExitAnimations(0);
    },
  ],
];

const pressCommandK = () =>
  fireEvent.keyDown(document.body, { key: "k", metaKey: true });

const pressEscape = () =>
  fireEvent.keyDown(document.activeElement ?? document.body, {
    key: "Escape",
  });

const panel = (): Element | null =>
  document.querySelector('[role="dialog"], [role="alertdialog"]');

/** Everything the page marks as inert, whatever the reason. */
const inertElements = (): Element[] =>
  [...document.querySelectorAll<HTMLElement>("*")].filter(
    (element) => element.inert || element.hasAttribute("inert"),
  );

const hiddenFromReaders = (): Element[] => [
  ...document.querySelectorAll("[aria-hidden]"),
];

/** A click as a pointer makes it: press, release, click. */
function clickLikeAUser(element: Element): void {
  fireEvent.pointerDown(element);
  fireEvent.mouseDown(element);
  fireEvent.pointerUp(element);
  fireEvent.mouseUp(element);
  fireEvent.click(element);
}

const SETTLED = { timeout: 1500 };

/** Waits until the overlay has gone from the page, and the page takes input again. */
async function expectPageFree(): Promise<void> {
  await waitFor(() => {
    expect(document.querySelectorAll("[popover]")).toHaveLength(0);
  }, SETTLED);
  expect(panel()).toBeNull();
  expect(inertElements()).toHaveLength(0);
  expect(hiddenFromReaders()).toHaveLength(0);
  expect(document.querySelector("[data-ending-style]")).toBeNull();
  expect(screen.getByRole("button", { name: "Projects" })).toBeVisible();
}

/** Opens the overlay with ⌘K, closes it with Escape, and clicks the link. */
async function openCloseAndClick(): Promise<void> {
  pressCommandK();
  await waitFor(() => {
    expect(panel()).not.toBeNull();
  });
  pressEscape();
  await expectPageFree();
  clickLikeAUser(screen.getByRole("button", { name: "Projects" }));
}

describe("the page after Escape closed an overlay opened with ⌘K", () => {
  describe.each(OVERLAYS)("%s", (_name, overlay) => {
    describe.each(CONDITIONS)("when the exit %s", (_condition, set) => {
      it("takes the next click on a link, once it has opened", async () => {
        set();
        const onNavigate = vi.fn();
        render(<Shell onNavigate={onNavigate} overlay={overlay} />);
        pressCommandK();
        await waitFor(() => {
          expect(panel()).not.toBeNull();
        });

        pressEscape();
        await expectPageFree();
        clickLikeAUser(screen.getByRole("button", { name: "Projects" }));

        expect(onNavigate).toHaveBeenCalledTimes(1);
      });

      it("takes the next click on a link, when Escape follows ⌘K at once", async () => {
        set();
        const onNavigate = vi.fn();
        render(<Shell onNavigate={onNavigate} overlay={overlay} />);

        pressCommandK();
        pressEscape();
        await expectPageFree();
        clickLikeAUser(screen.getByRole("button", { name: "Projects" }));

        expect(onNavigate).toHaveBeenCalledTimes(1);
      });

      it("takes the next click on a link after the overlay opened and closed twice", async () => {
        set();
        const onNavigate = vi.fn();
        render(<Shell onNavigate={onNavigate} overlay={overlay} />);

        await openCloseAndClick();
        expect(onNavigate).toHaveBeenCalledTimes(1);
        await openCloseAndClick();
        expect(onNavigate).toHaveBeenCalledTimes(2);
      });
    });
  });
});
