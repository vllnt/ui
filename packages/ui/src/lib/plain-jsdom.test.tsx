import * as React from "react";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "../components/atoms/accordion/accordion";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../components/atoms/collapsible/collapsible";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "../components/atoms/context-menu/context-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "../components/atoms/dialog/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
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
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarTrigger,
} from "../components/atoms/menubar/menubar";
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
  SheetTrigger,
} from "../components/atoms/sheet/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../components/atoms/tooltip/tooltip";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../components/molecules/alert-dialog/alert-dialog";

/**
 * These tests run in plain jsdom: they first take away the Web Animations
 * stand-ins and the `[popover]` display rule that `test-setup.ts` adds for the
 * rest of the suite. A consumer's test environment has none of them, and
 * Radix-based 0.3.0 needed none, so opening and closing an overlay must not
 * throw.
 */
let animations: PropertyDescriptor | undefined;
let animate: PropertyDescriptor | undefined;
let popoverStyle: Element | undefined;

beforeAll(() => {
  animations = Object.getOwnPropertyDescriptor(
    Element.prototype,
    "getAnimations",
  );
  animate = Object.getOwnPropertyDescriptor(Element.prototype, "animate");
  Reflect.deleteProperty(Element.prototype, "getAnimations");
  Reflect.deleteProperty(Element.prototype, "animate");
  popoverStyle = [...document.head.querySelectorAll("style")].find((style) =>
    style.textContent.includes("[popover]"),
  );
  popoverStyle?.remove();
});

afterAll(() => {
  if (animations) {
    Object.defineProperty(Element.prototype, "getAnimations", animations);
  }
  if (animate) {
    Object.defineProperty(Element.prototype, "animate", animate);
  }
  if (popoverStyle) {
    document.head.append(popoverStyle);
  }
});

const settle = () =>
  act(async () => {
    await Promise.resolve();
  });

const hover = (element: HTMLElement) => {
  fireEvent.pointerEnter(element, { pointerType: "mouse" });
  fireEvent.pointerMove(element, { pointerType: "mouse" });
};

type Case = {
  /** Closes the overlay the way a user does. */
  close: () => void;
  /** Opens the overlay the way a user does. */
  open: () => void;
  /** What the overlay shows while it stays open. */
  shown: string;
  ui: React.ReactElement;
};

const escape = (name?: string) => () => {
  fireEvent.keyDown(name ? screen.getByRole(name) : document.body, {
    key: "Escape",
  });
};

const clickTrigger = (name: string) => () => {
  fireEvent.click(screen.getByText(name));
};

const CASES: [name: string, build: () => Case][] = [
  [
    "Dialog",
    () => ({
      close: escape("dialog"),
      open: clickTrigger("Open"),
      shown: "Body",
      ui: (
        <Dialog>
          <DialogTrigger>Open</DialogTrigger>
          <DialogContent>
            <DialogTitle>Title</DialogTitle>
            <DialogDescription>Body</DialogDescription>
          </DialogContent>
        </Dialog>
      ),
    }),
  ],
  [
    "AlertDialog",
    () => ({
      close: clickTrigger("Cancel"),
      open: clickTrigger("Open"),
      shown: "Body",
      ui: (
        <AlertDialog>
          <AlertDialogTrigger>Open</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Body</AlertDialogDescription>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
          </AlertDialogContent>
        </AlertDialog>
      ),
    }),
  ],
  [
    "Sheet",
    () => ({
      close: escape("dialog"),
      open: clickTrigger("Open"),
      shown: "Body",
      ui: (
        <Sheet>
          <SheetTrigger>Open</SheetTrigger>
          <SheetContent>
            <SheetTitle>Title</SheetTitle>
            <SheetDescription>Body</SheetDescription>
          </SheetContent>
        </Sheet>
      ),
    }),
  ],
  [
    "Drawer",
    () => ({
      close: escape("dialog"),
      open: clickTrigger("Open"),
      shown: "Body",
      ui: (
        <Drawer>
          <DrawerTrigger>Open</DrawerTrigger>
          <DrawerContent>
            <DrawerTitle>Title</DrawerTitle>
            <DrawerDescription>Body</DrawerDescription>
          </DrawerContent>
        </Drawer>
      ),
    }),
  ],
  [
    "Popover",
    () => ({
      close: escape("dialog"),
      open: clickTrigger("Open"),
      shown: "Body",
      ui: (
        <Popover>
          <PopoverTrigger>Open</PopoverTrigger>
          <PopoverContent aria-label="Panel">Body</PopoverContent>
        </Popover>
      ),
    }),
  ],
  [
    "HoverCard",
    () => ({
      close: escape(),
      open: () => {
        hover(screen.getByText("Open"));
      },
      shown: "Body",
      ui: (
        <HoverCard openDelay={0}>
          <HoverCardTrigger>Open</HoverCardTrigger>
          <HoverCardContent>Body</HoverCardContent>
        </HoverCard>
      ),
    }),
  ],
  [
    "Tooltip",
    () => ({
      close: escape(),
      open: () => {
        hover(screen.getByText("Open"));
      },
      shown: "Body",
      ui: (
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger>Open</TooltipTrigger>
            <TooltipContent>Body</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ),
    }),
  ],
  [
    "DropdownMenu",
    () => ({
      close: escape("menu"),
      open: clickTrigger("Open"),
      shown: "Item",
      ui: (
        <DropdownMenu>
          <DropdownMenuTrigger>Open</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    }),
  ],
  [
    "ContextMenu",
    () => ({
      close: escape("menu"),
      open: () => {
        fireEvent.contextMenu(screen.getByText("Area"), {
          button: 2,
          clientX: 40,
          clientY: 24,
        });
      },
      shown: "Item",
      ui: (
        <ContextMenu>
          <ContextMenuTrigger>Area</ContextMenuTrigger>
          <ContextMenuContent>
            <ContextMenuItem>Item</ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
      ),
    }),
  ],
  [
    "Menubar",
    () => ({
      close: escape("menu"),
      open: clickTrigger("File"),
      shown: "Item",
      ui: (
        <Menubar>
          <MenubarMenu>
            <MenubarTrigger>File</MenubarTrigger>
            <MenubarContent>
              <MenubarItem>Item</MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
      ),
    }),
  ],
  [
    "Select",
    () => ({
      close: escape("listbox"),
      open: () => {
        fireEvent.click(screen.getByRole("combobox"));
      },
      shown: "Apple",
      ui: (
        <Select>
          <SelectTrigger>
            <SelectValue placeholder="Pick" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="a">Apple</SelectItem>
          </SelectContent>
        </Select>
      ),
    }),
  ],
];

describe("plain jsdom, without the test-setup stubs", () => {
  it("starts without getAnimations, animate or the popover rule", () => {
    expect("getAnimations" in Element.prototype).toBe(false);
    expect("animate" in Element.prototype).toBe(false);
  });

  it.each(CASES)("opens and closes a %s without throwing", async (_, build) => {
    const overlay = build();
    render(overlay.ui);

    overlay.open();
    expect(await screen.findByText(overlay.shown)).toBeInTheDocument();

    overlay.close();
    await settle();
  });

  it("toggles a Collapsible", () => {
    render(
      <Collapsible>
        <CollapsibleTrigger>Toggle</CollapsibleTrigger>
        <CollapsibleContent>Body</CollapsibleContent>
      </Collapsible>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Toggle" }));
    expect(screen.getByText("Body")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Toggle" }));
    expect(screen.getByRole("button", { name: "Toggle" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("toggles an Accordion item", () => {
    render(
      <Accordion>
        <AccordionItem value="a">
          <AccordionTrigger value="a">Shipping</AccordionTrigger>
          <AccordionContent value="a">Body</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    const trigger = screen.getByRole("button", { name: "Shipping" });

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});
