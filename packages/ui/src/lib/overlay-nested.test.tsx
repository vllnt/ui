import * as React from "react";

import { render, screen, waitFor } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../components/atoms/dropdown-menu/dropdown-menu";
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

type Modal = (props: {
  children?: React.ReactNode;
  label: string;
  open: boolean;
}) => React.ReactElement;

/** The four modals. Each shows its label as title and holds a `<label> action` button. */
const MODALS: Record<string, Modal> = {
  AlertDialog: ({ children, label, open }) => (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogTitle>{label}</AlertDialogTitle>
        <AlertDialogDescription>Body</AlertDialogDescription>
        <button type="button">{label} action</button>
        {children}
      </AlertDialogContent>
    </AlertDialog>
  ),
  Dialog: ({ children, label, open }) => (
    <Dialog open={open}>
      <DialogContent>
        <DialogTitle>{label}</DialogTitle>
        <DialogDescription>Body</DialogDescription>
        <button type="button">{label} action</button>
        {children}
      </DialogContent>
    </Dialog>
  ),
  Drawer: ({ children, label, open }) => (
    <Drawer open={open}>
      <DrawerContent>
        <DrawerTitle>{label}</DrawerTitle>
        <DrawerDescription>Body</DrawerDescription>
        <button type="button">{label} action</button>
        {children}
      </DrawerContent>
    </Drawer>
  ),
  Sheet: ({ children, label, open }) => (
    <Sheet open={open}>
      <SheetContent>
        <SheetTitle>{label}</SheetTitle>
        <SheetDescription>Body</SheetDescription>
        <button type="button">{label} action</button>
        {children}
      </SheetContent>
    </Sheet>
  ),
};

const OUTER = Object.entries(MODALS);
const INNER = Object.entries(MODALS).filter(([name]) =>
  ["AlertDialog", "Sheet"].includes(name),
);

type Open = { inner: boolean; outer: boolean };

/**
 * A page with an outer modal and an inner one. The inner modal sits in the
 * outer panel (`nest`), as a trigger inside a dialog renders it, or beside it,
 * opened by state the outer panel sets.
 */
function stack({
  inner,
  nest,
  open,
  outer,
}: {
  inner: Modal;
  nest: boolean;
  open: Open;
  outer: Modal;
}): React.ReactElement {
  const second = inner({ label: "Inner", open: open.inner });

  return (
    <>
      <main>
        <button type="button">Outside</button>
      </main>
      {outer({
        children: nest ? second : null,
        label: "Outer",
        open: open.outer,
      })}
      {nest ? null : second}
    </>
  );
}

const action = (label: string) =>
  screen.queryByRole("button", { name: `${label} action` });
const outside = () => screen.queryByRole("button", { name: "Outside" });
const hidden = (element: Element | undefined) =>
  !!element?.closest('[aria-hidden="true"]');

/** The modal panels a role query finds: those no `aria-hidden` covers. */
const panels = (): Element[] =>
  [...document.querySelectorAll('[aria-modal="true"]')].filter(
    (panel) => !hidden(panel),
  );

/** The veil of a modal, in the order the modals sit in the page. */
const veils = (): Element[] => [
  ...document.querySelectorAll('[data-slot$="-backdrop"]'),
];

describe("a modal that opens above another modal", () => {
  describe.each(OUTER)("%s below", (_outerName, outerModal) => {
    describe.each(INNER)(
      "and a %s above, beside it",
      (_innerName, innerModal) => {
        const ui = (open: Open) =>
          stack({ inner: innerModal, nest: false, open, outer: outerModal });

        it("hides the outer panel and its veil, and shows both again once the inner one closes", async () => {
          const view = render(ui({ inner: false, outer: true }));
          await waitFor(() => {
            expect(outside()).toBeNull();
          });
          expect(panels()).toHaveLength(1);

          view.rerender(ui({ inner: true, outer: true }));

          await waitFor(() => {
            expect(panels()).toHaveLength(1);
          });
          expect(panels()[0]).toHaveTextContent("Inner");
          expect(action("Outer")).toBeNull();
          expect(action("Inner")).not.toBeNull();
          expect(hidden(veils()[0])).toBe(true);
          expect(hidden(veils()[1])).toBe(false);

          view.rerender(ui({ inner: false, outer: true }));

          await waitFor(() => {
            expect(action("Outer")).not.toBeNull();
          });
          expect(panels()).toHaveLength(1);
          expect(panels()[0]).toHaveTextContent("Outer");
          expect(hidden(veils()[0])).toBe(false);
          expect(outside()).toBeNull();
        });

        it("keeps the page hidden when the outer modal closes first, and frees it after the inner one", async () => {
          const view = render(ui({ inner: false, outer: true }));
          await waitFor(() => {
            expect(outside()).toBeNull();
          });
          view.rerender(ui({ inner: true, outer: true }));
          await waitFor(() => {
            expect(action("Outer")).toBeNull();
          });

          view.rerender(ui({ inner: true, outer: false }));

          await waitFor(() => {
            expect(
              screen.queryByRole("button", {
                hidden: true,
                name: "Outer action",
              }),
            ).toBeNull();
          });
          expect(outside()).toBeNull();
          expect(panels()).toHaveLength(1);
          expect(panels()[0]).toHaveTextContent("Inner");

          view.rerender(ui({ inner: false, outer: false }));

          await waitFor(() => {
            expect(outside()).not.toBeNull();
          });
          expect(document.querySelectorAll("[aria-hidden]")).toHaveLength(0);
        });
      },
    );

    describe.each(INNER)(
      "and a %s above, inside it",
      (_innerName, innerModal) => {
        const ui = (open: Open) =>
          stack({ inner: innerModal, nest: true, open, outer: outerModal });

        it("hides what the outer panel holds and its veil, and shows them again once the inner one closes", async () => {
          const view = render(ui({ inner: false, outer: true }));
          await waitFor(() => {
            expect(outside()).toBeNull();
          });

          view.rerender(ui({ inner: true, outer: true }));

          await waitFor(() => {
            expect(action("Outer")).toBeNull();
          });
          expect(action("Inner")).not.toBeNull();
          expect(hidden(veils()[0])).toBe(true);

          view.rerender(ui({ inner: false, outer: true }));

          await waitFor(() => {
            expect(action("Outer")).not.toBeNull();
          });
          expect(hidden(veils()[0])).toBe(false);
          expect(outside()).toBeNull();
        });
      },
    );
  });
});

type Popup = (props: { children?: React.ReactNode }) => React.ReactElement;

/** Popups that open from inside a modal. Each shows an `In popup` item. */
const POPUPS: Record<string, Popup> = {
  DropdownMenu: () => (
    <DropdownMenu open>
      <DropdownMenuTrigger>More</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>In popup</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  Popover: () => (
    <Popover open>
      <PopoverTrigger>More</PopoverTrigger>
      <PopoverContent>
        <button type="button">In popup</button>
      </PopoverContent>
    </Popover>
  ),
  Select: () => (
    <Select open>
      <SelectTrigger>
        <SelectValue placeholder="Pick" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="one">In popup</SelectItem>
      </SelectContent>
    </Select>
  ),
  Tooltip: () => (
    <TooltipProvider>
      <Tooltip open>
        <TooltipTrigger>More</TooltipTrigger>
        <TooltipContent>In popup</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  ),
};

describe("a popup that is open in a modal above another modal", () => {
  it.each(Object.entries(POPUPS))(
    "%s stays reachable",
    async (_name, Popup) => {
      const outerModal = MODALS.Dialog;
      const innerModal = MODALS.Sheet;
      if (!outerModal || !innerModal) {
        throw new Error("modal missing");
      }
      const ui = (inner: boolean) => (
        <>
          <main>
            <button type="button">Outside</button>
          </main>
          {outerModal({ label: "Outer", open: true })}
          {innerModal({
            children: <Popup />,
            label: "Inner",
            open: inner,
          })}
        </>
      );
      const view = render(ui(false));
      await waitFor(() => {
        expect(outside()).toBeNull();
      });

      view.rerender(ui(true));

      await waitFor(() => {
        expect(action("Outer")).toBeNull();
      });
      expect(screen.getByText("In popup", { selector: "*" })).toBeVisible();
      expect(hidden(screen.getByText("In popup", { selector: "*" }))).toBe(
        false,
      );
    },
  );
});
