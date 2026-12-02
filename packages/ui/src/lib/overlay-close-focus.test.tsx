import * as React from "react";

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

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

/** Renders the modal beside an unrelated field, and opens it from its trigger. */
async function openModal(handlers: Handlers, modal: Modal) {
  render(
    <>
      <input aria-label="Elsewhere" />
      {modal(handlers)}
    </>,
  );
  const trigger = screen.getByRole("button", { name: "Open" });
  trigger.focus();
  fireEvent.click(trigger);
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
