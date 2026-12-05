import * as React from "react";

import { act, render, screen, waitFor } from "@testing-library/react";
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
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

type Overlay = (props: { open: boolean; tag?: string }) => React.ReactElement;

const OVERLAYS: [name: string, overlay: Overlay][] = [
  [
    "Dialog",
    ({ open, tag = "Body" }) => (
      <Dialog open={open}>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>{tag}</DialogDescription>
          <input aria-label="Secret" type="password" />
        </DialogContent>
      </Dialog>
    ),
  ],
  [
    "AlertDialog",
    ({ open, tag = "Body" }) => (
      <AlertDialog open={open}>
        <AlertDialogContent>
          <AlertDialogTitle>Title</AlertDialogTitle>
          <AlertDialogDescription>{tag}</AlertDialogDescription>
          <input aria-label="Secret" type="password" />
        </AlertDialogContent>
      </AlertDialog>
    ),
  ],
  [
    "Sheet",
    ({ open, tag = "Body" }) => (
      <Sheet open={open}>
        <SheetContent>
          <SheetTitle>Title</SheetTitle>
          <SheetDescription>{tag}</SheetDescription>
          <input aria-label="Secret" type="password" />
        </SheetContent>
      </Sheet>
    ),
  ],
  [
    "Drawer",
    ({ open, tag = "Body" }) => (
      <Drawer open={open}>
        <DrawerContent>
          <DrawerTitle>Title</DrawerTitle>
          <DrawerDescription>{tag}</DrawerDescription>
          <input aria-label="Secret" type="password" />
        </DrawerContent>
      </Drawer>
    ),
  ],
  [
    "CommandDialog (the command palette)",
    ({ open, tag = "Body" }) => (
      <CommandDialog open={open}>
        <Command>
          <CommandInput placeholder="Search" />
          <CommandList>
            <CommandItem>{tag}</CommandItem>
          </CommandList>
        </Command>
        <input aria-label="Secret" type="password" />
      </CommandDialog>
    ),
  ],
];

/** What the browser reports for the animations of an element. */
type FakeAnimation = {
  effect: {
    getComputedTiming: () => { endTime: number; localTime: number };
    target: Element;
  };
  finished: Promise<unknown>;
};

/**
 * An animation of `target` that ends after `endTime` milliseconds, as the
 * browser's does.
 */
function finishingAnimation(target: Element, endTime: number): FakeAnimation {
  return {
    effect: { getComputedTiming: () => ({ endTime, localTime: 0 }), target },
    finished: new Promise((resolve) => {
      setTimeout(resolve, endTime);
    }),
  };
}

/** An endless animation of `target`, like a spinner: it never finishes. */
function endlessAnimation(target: Element): FakeAnimation {
  return {
    effect: {
      getComputedTiming: () => ({
        endTime: Number.POSITIVE_INFINITY,
        localTime: 0,
      }),
      target,
    },
    finished: new Promise(vi.fn()),
  };
}

/** An element inside `element`, or another element when it has no child. */
function inside(element: Element): Element {
  return element.firstElementChild ?? element.ownerDocument.body;
}

/**
 * Has `getAnimations` report what `make` returns for the element the caller
 * asks. `subtree` is true when the caller also asked for the animations of the
 * element's descendants: `make` adds those then and not otherwise, as the
 * browser does.
 */
function reportAnimations(
  make: (element: Element, subtree: boolean) => FakeAnimation[],
): void {
  vi.spyOn(Element.prototype, "getAnimations").mockImplementation(function (
    this: Element,
    options?: GetAnimationsOptions,
  ) {
    return make(this, options?.subtree === true) as unknown as Animation[];
  });
}

/** The exit of the element itself, of `endTime` milliseconds. */
function ownExit(endTime: number): (element: Element) => FakeAnimation[] {
  return (element) => [finishingAnimation(element, endTime)];
}

function preferReducedMotion(): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      addEventListener: vi.fn(),
      addListener: vi.fn(),
      dispatchEvent: () => false,
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      removeEventListener: vi.fn(),
      removeListener: vi.fn(),
    })),
  );
}

const CONDITIONS: [name: string, set: () => void][] = [
  ["has no animation or transition, as in jsdom", vi.fn()],
  [
    "prefers reduced motion, and the rule shortens the animation to 0.01 ms",
    () => {
      preferReducedMotion();
      reportAnimations(ownExit(0.01));
    },
  ],
  [
    "has a duration of 0",
    () => {
      reportAnimations(ownExit(0));
    },
  ],
  [
    "runs a 200 ms exit animation",
    () => {
      reportAnimations(ownExit(200));
    },
  ],
  [
    "holds an endless animation inside, which never ends",
    () => {
      reportAnimations((element, subtree) => [
        finishingAnimation(element, 200),
        ...(subtree ? [endlessAnimation(inside(element))] : []),
      ]);
    },
  ],
  [
    "holds a 20 s animation inside, like a progress bar that fills",
    () => {
      reportAnimations((element, subtree) => [
        finishingAnimation(element, 200),
        ...(subtree ? [finishingAnimation(inside(element), 20_000)] : []),
      ]);
    },
  ],
];

const EXIT_TIMEOUT = { timeout: 1500 };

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

/** The panel of the modal, whatever its dialog role. */
const panel = (): Element | null =>
  document.querySelector('[role="dialog"], [role="alertdialog"]');

/** The panels and veils that are in the page. */
const popups = (): Element[] => [...document.querySelectorAll("[popover]")];

describe("a modal that closes", () => {
  describe.each(OVERLAYS)("%s", (_name, overlay) => {
    it.each(CONDITIONS)(
      "removes its panel and its veil when it %s",
      async (_condition, set) => {
        set();
        const view = render(overlay({ open: true }));
        await waitFor(() => {
          expect(panel()).not.toBeNull();
        });
        expect(popups().length).toBeGreaterThan(0);

        view.rerender(overlay({ open: false }));

        await waitFor(() => {
          expect(popups()).toHaveLength(0);
        }, EXIT_TIMEOUT);
        expect(panel()).toBeNull();
        expect(document.querySelector("[data-ending-style]")).toBeNull();
      },
    );

    it("keeps its panel and its veil in the page while its own 200 ms exit runs", async () => {
      vi.useFakeTimers();
      reportAnimations((element, subtree) => [
        finishingAnimation(element, 200),
        ...(subtree ? [finishingAnimation(inside(element), 20_000)] : []),
      ]);
      const view = render(overlay({ open: true }));
      await pause(0);
      expect(panel()).not.toBeNull();

      view.rerender(overlay({ open: false }));
      await pause(100);

      expect(panel()).not.toBeNull();
      expect(popups().length).toBeGreaterThan(0);
      await pause(EXIT_TIMEOUT.timeout);
      expect(popups()).toHaveLength(0);
    });

    it("leaves no password field in the page once it has closed", async () => {
      const view = render(overlay({ open: true }));
      await screen.findByLabelText("Secret");

      view.rerender(overlay({ open: false }));

      await waitFor(() => {
        expect(document.querySelectorAll("input[type=password]")).toHaveLength(
          0,
        );
      }, EXIT_TIMEOUT);
    });

    it("opens again after it closed, with nothing left of the first exit", async () => {
      reportAnimations(ownExit(200));
      const view = render(overlay({ open: true }));
      await waitFor(() => {
        expect(panel()).not.toBeNull();
      });
      view.rerender(overlay({ open: false }));
      await waitFor(() => {
        expect(popups()).toHaveLength(0);
      }, EXIT_TIMEOUT);

      view.rerender(overlay({ open: true }));

      await waitFor(() => {
        expect(panel()).not.toBeNull();
      });
      const dialog = panel();
      expect(dialog).not.toHaveAttribute("data-ending-style");
      expect(dialog?.closest("[inert]")).toBeNull();
      expect(dialog).toHaveAttribute("data-state", "open");
    });
  });

  it.each(OVERLAYS)(
    "%s: another modal opens right after it, while its exit runs",
    async (_name, overlay) => {
      reportAnimations(ownExit(200));
      const view = render(
        <>
          {overlay({ open: true, tag: "First" })}
          <section data-testid="second">
            {overlay({ open: false, tag: "Second" })}
          </section>
        </>,
      );
      await waitFor(() => {
        expect(panel()).not.toBeNull();
      });

      view.rerender(
        <>
          {overlay({ open: false, tag: "First" })}
          <section data-testid="second">
            {overlay({ open: true, tag: "Second" })}
          </section>
        </>,
      );

      await waitFor(() => {
        expect(
          document.querySelectorAll('[role="dialog"], [role="alertdialog"]'),
        ).toHaveLength(1);
      }, EXIT_TIMEOUT);
      const dialog = panel();
      expect(dialog).toHaveTextContent("Second");
      expect(dialog?.closest("[inert]")).toBeNull();
      expect(dialog).toHaveAttribute("data-state", "open");
    },
  );
});
