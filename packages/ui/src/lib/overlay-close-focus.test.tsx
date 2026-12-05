import * as React from "react";

import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { DialogContent as DialogContentPart } from "@ui-sdk/react/dialog";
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
  DrawerTrigger,
} from "../components/atoms/drawer/drawer";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "../components/atoms/sheet/sheet";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../components/molecules/alert-dialog/alert-dialog";

import { useDialogPopup } from "./ui-sdk-dialog";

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

type Handlers = {
  finalFocus?: () => HTMLElement | null;
  onCloseAutoFocus?: (event: Event) => void;
  onOpenAutoFocus?: (event: Event) => void;
};

type Modal = (handlers: Handlers) => React.ReactElement;

/** Each modal with a trigger `Open` and a close button `Done`. */
const MODALS: [name: string, modal: Modal][] = [
  [
    "Dialog",
    (handlers) => (
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent {...handlers}>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
          <DialogClose>Done</DialogClose>
        </DialogContent>
      </Dialog>
    ),
  ],
  [
    "AlertDialog",
    (handlers) => (
      <AlertDialog>
        <AlertDialogTrigger>Open</AlertDialogTrigger>
        <AlertDialogContent {...handlers}>
          <AlertDialogTitle>Title</AlertDialogTitle>
          <AlertDialogDescription>Body</AlertDialogDescription>
          <AlertDialogCancel>Done</AlertDialogCancel>
        </AlertDialogContent>
      </AlertDialog>
    ),
  ],
  [
    "Sheet",
    (handlers) => (
      <Sheet>
        <SheetTrigger>Open</SheetTrigger>
        <SheetContent {...handlers}>
          <SheetTitle>Title</SheetTitle>
          <SheetDescription>Body</SheetDescription>
          <SheetClose>Done</SheetClose>
        </SheetContent>
      </Sheet>
    ),
  ],
  [
    "Drawer",
    (handlers) => (
      <Drawer>
        <DrawerTrigger>Open</DrawerTrigger>
        <DrawerContent {...handlers}>
          <DrawerTitle>Title</DrawerTitle>
          <DrawerDescription>Body</DrawerDescription>
          <DrawerClose>Done</DrawerClose>
        </DrawerContent>
      </Drawer>
    ),
  ],
];

const panel = (): HTMLElement | null =>
  document.querySelector('[role="dialog"], [role="alertdialog"]');

/** Lets the timers and the events a change starts run out. */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
  });

/** Renders the modal beside an unrelated field, and clicks its trigger. */
function showModal(handlers: Handlers, modal: Modal): HTMLElement {
  render(
    <>
      <input aria-label="Elsewhere" />
      {modal(handlers)}
    </>,
  );
  const trigger = screen.getByRole("button", { name: "Open" });
  trigger.focus();
  fireEvent.click(trigger);

  return trigger;
}

/** Renders the modal beside an unrelated field, and opens it from its trigger. */
async function openModal(handlers: Handlers, modal: Modal) {
  const trigger = showModal(handlers, modal);
  await waitFor(() => {
    expect(panel()).not.toBeNull();
  });
  const content = panel();
  if (!content) {
    throw new Error("the modal did not open");
  }

  return { content, trigger };
}

function closeModal(): void {
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
}

describe("the focus handlers of a modal", () => {
  describe.each(MODALS)("%s", (_name, modal) => {
    it("does not move focus at all when onCloseAutoFocus prevents the default", async () => {
      const onCloseAutoFocus = vi.fn((event: Event) => {
        event.preventDefault();
      });
      const { trigger } = await openModal({ onCloseAutoFocus }, modal);

      closeModal();

      await waitFor(() => {
        expect(onCloseAutoFocus).toHaveBeenCalledTimes(1);
      });
      await settle();
      expect(trigger).not.toHaveFocus();
      expect(panel()).toBeNull();
    });

    it("runs onCloseAutoFocus on the content, after it has gone, and keeps the focus the handler set", async () => {
      let seen: undefined | { connected: boolean; target: EventTarget | null };
      const onCloseAutoFocus = (event: Event) => {
        seen = {
          connected:
            event.target instanceof Node ? event.target.isConnected : true,
          target: event.target,
        };
        event.preventDefault();
        screen.getByLabelText("Elsewhere").focus();
      };
      const { content, trigger } = await openModal({ onCloseAutoFocus }, modal);

      closeModal();

      await waitFor(() => {
        expect(seen).toBeDefined();
      });
      await settle();
      expect(seen?.target).toBe(content);
      expect(seen?.connected).toBe(false);
      expect(screen.getByLabelText("Elsewhere")).toHaveFocus();
      expect(trigger).not.toHaveFocus();
    });

    it("returns focus to the trigger when there is no handler", async () => {
      const { trigger } = await openModal({}, modal);

      closeModal();

      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
    });

    it("returns focus to the trigger after the exit when the handler leaves the default", async () => {
      let connected: boolean | undefined;
      let triggerFocused: boolean | undefined;
      const { trigger } = await openModal(
        {
          onCloseAutoFocus: (event) => {
            connected =
              event.target instanceof Node ? event.target.isConnected : true;
            triggerFocused = document.activeElement === trigger;
          },
        },
        modal,
      );

      closeModal();

      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
      expect(connected).toBe(false);
      expect(triggerFocused).toBe(false);
    });

    it("keeps focus out of the content when onOpenAutoFocus prevents the default", async () => {
      const onOpenAutoFocus = vi.fn((event: Event) => {
        event.preventDefault();
      });
      const { content } = await openModal({ onOpenAutoFocus }, modal);

      await waitFor(() => {
        expect(onOpenAutoFocus).toHaveBeenCalledTimes(1);
      });
      await settle();
      expect(onOpenAutoFocus.mock.calls[0]?.[0].target).toBe(content);
      expect(content.contains(document.activeElement)).toBe(false);
    });
  });
});

const elsewhere = () => screen.getByLabelText("Elsewhere");
const own = () => document.querySelector<HTMLElement>("input");

describe("a modal with its own finalFocus", () => {
  describe.each(MODALS)("%s", (_name, modal) => {
    it("moves focus once when the handler leaves the default", async () => {
      const onCloseAutoFocus = vi.fn();
      const { trigger } = await openModal(
        { finalFocus: own, onCloseAutoFocus },
        modal,
      );
      const refocus = vi.spyOn(trigger, "focus");

      closeModal();

      await waitFor(() => {
        expect(onCloseAutoFocus).toHaveBeenCalledTimes(1);
      });
      await settle();
      expect(elsewhere()).toHaveFocus();
      expect(refocus).not.toHaveBeenCalled();
    });

    it("keeps the focus its finalFocus gave when the handler prevents the default", async () => {
      const onCloseAutoFocus = vi.fn((event: Event) => {
        event.preventDefault();
      });
      const { trigger } = await openModal(
        { finalFocus: own, onCloseAutoFocus },
        modal,
      );
      const refocus = vi.spyOn(trigger, "focus");

      closeModal();

      await waitFor(() => {
        expect(onCloseAutoFocus).toHaveBeenCalledTimes(1);
      });
      await settle();
      expect(elsewhere()).toHaveFocus();
      expect(refocus).not.toHaveBeenCalled();
    });
  });
});

describe("useDialogPopup", () => {
  it("keeps the closeFocus it handed a panel, next to the returnFocus that waits for the exit", () => {
    const onCloseAutoFocus = vi.fn();
    const { result } = renderHook(() =>
      useDialogPopup({ names: {}, onCloseAutoFocus }),
    );

    expect(result.current.closeFocus).toBeTypeOf("function");
    expect(result.current.returnFocus).toBe("none");
  });

  it("hands no returnFocus to a panel with its own finalFocus or no handler", () => {
    const own = renderHook(() =>
      useDialogPopup({
        hasFinalFocus: true,
        names: {},
        onCloseAutoFocus: vi.fn(),
      }),
    );
    const none = renderHook(() => useDialogPopup({ names: {} }));

    expect(own.result.current.returnFocus).toBeUndefined();
    expect(none.result.current.returnFocus).toBeUndefined();
    expect(none.result.current.closeFocus).toBeUndefined();
  });
});

/**
 * A panel as the registry shipped it before `returnFocus`: it gives ui-sdk the
 * `closeFocus` of the hook as its `finalFocus`, and nothing else.
 */
function CopiedPanel({
  children,
  onCloseAutoFocus,
}: {
  children: React.ReactNode;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const { closeFocus, openFocus, panelChildren, panelReference, render } =
    useDialogPopup({ children, names: {}, onCloseAutoFocus });

  return (
    <DialogContentPart
      finalFocus={closeFocus}
      initialFocus={openFocus}
      ref={panelReference}
      render={render}
    >
      {panelChildren}
    </DialogContentPart>
  );
}

describe("a panel copied before returnFocus existed", () => {
  it("runs onCloseAutoFocus once: as ui-sdk closes the dialog, and not again after the exit", async () => {
    const onCloseAutoFocus = vi.fn();
    await openModal({ onCloseAutoFocus }, (handlers) => (
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <CopiedPanel onCloseAutoFocus={handlers.onCloseAutoFocus ?? vi.fn()}>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
          <DialogClose>Done</DialogClose>
        </CopiedPanel>
      </Dialog>
    ));

    closeModal();
    await waitFor(() => {
      expect(panel()).toBeNull();
    });
    await settle();

    expect(onCloseAutoFocus).toHaveBeenCalledTimes(1);
  });
});

/** An animation of `target` that ends after `endTime` milliseconds, as the browser's does. */
function finishingAnimation(target: Element, endTime: number) {
  return {
    effect: { getComputedTiming: () => ({ endTime, localTime: 0 }), target },
    finished: new Promise((resolve) => {
      setTimeout(resolve, endTime);
    }),
  };
}

const EXIT = 200;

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

/**
 * Has every element run a 200 ms exit on the test's clock, not the wall clock:
 * a busy machine cannot end the exit before the test has looked at it.
 */
function runExitOnTestClock(): void {
  vi.useFakeTimers();
  vi.spyOn(Element.prototype, "getAnimations").mockImplementation(function (
    this: Element,
  ) {
    return [finishingAnimation(this, EXIT)] as unknown as Animation[];
  });
}

describe("a modal that is closing, while a 200 ms exit runs", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe.each(MODALS)("%s", (_name, modal) => {
    it("is gone from the page behind it at once, and returns focus after the exit", async () => {
      runExitOnTestClock();
      const onCloseAutoFocus = vi.fn();
      const trigger = showModal({ onCloseAutoFocus }, modal);
      await pause(0);
      expect(panel()).not.toBeNull();
      expect(screen.queryByRole("textbox", { name: "Elsewhere" })).toBeNull();

      closeModal();
      await pause(10);

      expect(document.querySelector("[data-ending-style]")).not.toBeNull();
      expect(screen.getByRole("textbox", { name: "Elsewhere" })).toBeVisible();
      const blocked = [...document.querySelectorAll("*")].filter(
        (element) =>
          (element.getAttribute("aria-hidden") === "true" ||
            (element instanceof HTMLElement && element.inert)) &&
          !element.closest("[popover]") &&
          element.tagName !== "svg",
      );
      expect(blocked).toEqual([]);
      expect(onCloseAutoFocus).not.toHaveBeenCalled();
      expect(trigger).not.toHaveFocus();

      await pause(EXIT + 150);
      expect(trigger).toHaveFocus();
      expect(onCloseAutoFocus).toHaveBeenCalledTimes(1);
    });
  });
});

/**
 * A panel copied before `returnFocus`, with an inline `ref`: the callback is a
 * new function on each render, so React detaches the panel and attaches it
 * again each time the parent renders.
 */
function InlineRefPanel({
  children,
  onCloseAutoFocus,
}: {
  children: React.ReactNode;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const { closeFocus, openFocus, panelChildren, panelReference, render } =
    useDialogPopup({ children, names: {}, onCloseAutoFocus });

  return (
    <DialogContentPart
      finalFocus={closeFocus}
      initialFocus={openFocus}
      ref={(node) => {
        panelReference(node);
      }}
      render={render}
    >
      {panelChildren}
    </DialogContentPart>
  );
}

/** The panel, and a button that renders its parent again. */
function RenderingParent({
  onCloseAutoFocus,
}: {
  onCloseAutoFocus: (event: Event) => void;
}) {
  const [renders, setRenders] = React.useState(0);

  return (
    <>
      <button
        aria-label="Render again"
        data-renders={renders}
        onClick={() => {
          setRenders((count) => count + 1);
        }}
        type="button"
      />
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <InlineRefPanel onCloseAutoFocus={onCloseAutoFocus}>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
          <DialogClose>Done</DialogClose>
        </InlineRefPanel>
      </Dialog>
    </>
  );
}

describe("a panel copied before returnFocus existed, with an inline ref", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("runs onCloseAutoFocus once when its parent renders twice during the exit", async () => {
    runExitOnTestClock();
    const onCloseAutoFocus = vi.fn();
    showModal({ onCloseAutoFocus }, (handlers) => (
      <RenderingParent
        onCloseAutoFocus={handlers.onCloseAutoFocus ?? vi.fn()}
      />
    ));
    await pause(0);
    expect(panel()).not.toBeNull();

    closeModal();
    await pause(20);
    expect(document.querySelector("[data-ending-style]")).not.toBeNull();
    const again = screen.getByRole("button", { name: "Render again" });
    fireEvent.click(again);
    await pause(20);
    fireEvent.click(again);
    await pause(EXIT + 150);
    expect(panel()).toBeNull();

    expect(again).toHaveAttribute("data-renders", "2");
    expect(onCloseAutoFocus).toHaveBeenCalledTimes(1);
  });
});
