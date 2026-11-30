import * as React from "react";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  Collapsible,
  CollapsibleTrigger,
} from "../components/atoms/collapsible/collapsible";
import {
  ContextMenu,
  ContextMenuTrigger,
} from "../components/atoms/context-menu/context-menu";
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
  DropdownMenu,
  DropdownMenuTrigger,
} from "../components/atoms/dropdown-menu/dropdown-menu";
import {
  HoverCard,
  HoverCardTrigger,
} from "../components/atoms/hover-card/hover-card";
import {
  Menubar,
  MenubarMenu,
  MenubarTrigger,
} from "../components/atoms/menubar/menubar";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "../components/atoms/navigation-menu/navigation-menu";
import { Popover, PopoverTrigger } from "../components/atoms/popover/popover";
import { Select, SelectTrigger } from "../components/atoms/select/select";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "../components/atoms/sheet/sheet";
import { Tooltip, TooltipTrigger } from "../components/atoms/tooltip/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../components/molecules/alert-dialog/alert-dialog";

/**
 * The HTML props every Radix trigger and close button took. ui-sdk's part types
 * leave some of them out. Each case names them as attributes, which is the type
 * probe: `tsc` fails on a part whose props do not include them (a spread would
 * not). The handlers take any event, so one probe fits a button, a link and a
 * span.
 */
type Inherited = {
  defaultValue?: string;
  onChange?: (event: React.SyntheticEvent) => void;
  onSelect?: (event: React.SyntheticEvent) => void;
  value?: string;
};

type PartCase = [
  name: string,
  part: (props: Inherited, asChild: boolean) => React.ReactElement,
  /** Whether the element has a `value` attribute: a button does, a link or a span does not. */
  hasValue: boolean,
];

/** What a part holds: its label, or, to probe events, a wrapper that holds an input. */
const content = (asChild: boolean, label: string) =>
  asChild ? (
    <div role="button">
      <input aria-label="field" />
    </div>
  ) : (
    label
  );

const TRIGGERS: PartCase[] = [
  [
    "DialogTrigger",
    ({ defaultValue, onChange, onSelect, value }, asChild) => (
      <Dialog>
        <DialogTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          onSelect={onSelect}
          value={value}
        >
          {content(asChild, "Open")}
        </DialogTrigger>
      </Dialog>
    ),
    true,
  ],
  [
    "SheetTrigger",
    ({ defaultValue, onChange, onSelect, value }, asChild) => (
      <Sheet>
        <SheetTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          onSelect={onSelect}
          value={value}
        >
          {content(asChild, "Open")}
        </SheetTrigger>
      </Sheet>
    ),
    true,
  ],
  [
    "DrawerTrigger",
    ({ defaultValue, onChange, onSelect, value }, asChild) => (
      <Drawer>
        <DrawerTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          onSelect={onSelect}
          value={value}
        >
          {content(asChild, "Open")}
        </DrawerTrigger>
      </Drawer>
    ),
    true,
  ],
  [
    "AlertDialogTrigger",
    ({ defaultValue, onChange, onSelect, value }, asChild) => (
      <AlertDialog>
        <AlertDialogTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          onSelect={onSelect}
          value={value}
        >
          {content(asChild, "Open")}
        </AlertDialogTrigger>
      </AlertDialog>
    ),
    true,
  ],
  [
    "PopoverTrigger",
    ({ defaultValue, onChange, onSelect, value }, asChild) => (
      <Popover>
        <PopoverTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          onSelect={onSelect}
          value={value}
        >
          {content(asChild, "Open")}
        </PopoverTrigger>
      </Popover>
    ),
    true,
  ],
  [
    "TooltipTrigger",
    ({ defaultValue, onChange, onSelect, value }, asChild) => (
      <Tooltip>
        <TooltipTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          onSelect={onSelect}
          value={value}
        >
          {content(asChild, "Open")}
        </TooltipTrigger>
      </Tooltip>
    ),
    true,
  ],
  [
    "HoverCardTrigger",
    ({ defaultValue, onChange, onSelect }, asChild) => (
      <HoverCard>
        <HoverCardTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          onSelect={onSelect}
        >
          {content(asChild, "Open")}
        </HoverCardTrigger>
      </HoverCard>
    ),
    false,
  ],
  [
    "CollapsibleTrigger",
    ({ defaultValue, onChange, onSelect, value }, asChild) => (
      <Collapsible>
        <CollapsibleTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          onSelect={onSelect}
          value={value}
        >
          {content(asChild, "Open")}
        </CollapsibleTrigger>
      </Collapsible>
    ),
    true,
  ],
  [
    "ContextMenuTrigger",
    ({ defaultValue, onChange, onSelect }, asChild) => (
      <ContextMenu>
        <ContextMenuTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          onSelect={onSelect}
        >
          {content(asChild, "Open")}
        </ContextMenuTrigger>
      </ContextMenu>
    ),
    false,
  ],
  [
    "DropdownMenuTrigger",
    ({ defaultValue, onChange, onSelect, value }, asChild) => (
      <DropdownMenu>
        <DropdownMenuTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          onSelect={onSelect}
          value={value}
        >
          {content(asChild, "Open")}
        </DropdownMenuTrigger>
      </DropdownMenu>
    ),
    true,
  ],
  [
    "MenubarTrigger",
    ({ defaultValue, onChange, onSelect, value }, asChild) => (
      <Menubar>
        <MenubarMenu>
          <MenubarTrigger
            asChild={asChild}
            defaultValue={defaultValue}
            onChange={onChange}
            onSelect={onSelect}
            value={value}
          >
            {content(asChild, "Open")}
          </MenubarTrigger>
        </MenubarMenu>
      </Menubar>
    ),
    true,
  ],
];

/** The close buttons, each inside the open panel they close. */
const CLOSE_PARTS: PartCase[] = [
  [
    "DialogClose",
    ({ defaultValue, onChange, onSelect, value }, asChild) => (
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
          <DialogClose
            asChild={asChild}
            defaultValue={defaultValue}
            onChange={onChange}
            onSelect={onSelect}
            value={value}
          >
            {content(asChild, "Open")}
          </DialogClose>
        </DialogContent>
      </Dialog>
    ),
    true,
  ],
  [
    "SheetClose",
    ({ defaultValue, onChange, onSelect, value }, asChild) => (
      <Sheet defaultOpen>
        <SheetContent>
          <SheetTitle>Title</SheetTitle>
          <SheetDescription>Body</SheetDescription>
          <SheetClose
            asChild={asChild}
            defaultValue={defaultValue}
            onChange={onChange}
            onSelect={onSelect}
            value={value}
          >
            {content(asChild, "Open")}
          </SheetClose>
        </SheetContent>
      </Sheet>
    ),
    true,
  ],
  [
    "DrawerClose",
    ({ defaultValue, onChange, onSelect, value }, asChild) => (
      <Drawer defaultOpen>
        <DrawerContent>
          <DrawerTitle>Title</DrawerTitle>
          <DrawerDescription>Body</DrawerDescription>
          <DrawerClose
            asChild={asChild}
            defaultValue={defaultValue}
            onChange={onChange}
            onSelect={onSelect}
            value={value}
          >
            {content(asChild, "Open")}
          </DrawerClose>
        </DrawerContent>
      </Drawer>
    ),
    true,
  ],
  [
    "AlertDialogAction",
    ({ defaultValue, onChange, onSelect, value }, asChild) => (
      <AlertDialog defaultOpen>
        <AlertDialogContent>
          <AlertDialogTitle>Title</AlertDialogTitle>
          <AlertDialogDescription>Body</AlertDialogDescription>
          <AlertDialogAction
            asChild={asChild}
            defaultValue={defaultValue}
            onChange={onChange}
            onSelect={onSelect}
            value={value}
          >
            {content(asChild, "Open")}
          </AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>
    ),
    true,
  ],
  [
    "AlertDialogCancel",
    ({ defaultValue, onChange, onSelect, value }, asChild) => (
      <AlertDialog defaultOpen>
        <AlertDialogContent>
          <AlertDialogTitle>Title</AlertDialogTitle>
          <AlertDialogDescription>Body</AlertDialogDescription>
          <AlertDialogCancel
            asChild={asChild}
            defaultValue={defaultValue}
            onChange={onChange}
            onSelect={onSelect}
            value={value}
          >
            {content(asChild, "Open")}
          </AlertDialogCancel>
        </AlertDialogContent>
      </AlertDialog>
    ),
    true,
  ],
];

/**
 * Triggers whose props do not name `defaultValue`, `onChange`, `onSelect` or
 * `value` yet. These cases pass the props as an object, so `tsc` does not probe
 * them, and check what reaches the page.
 */
const UNTYPED_TRIGGERS: PartCase[] = [
  [
    "SelectTrigger",
    (props, asChild) => (
      <Select>
        <SelectTrigger {...props}>{content(asChild, "Open")}</SelectTrigger>
      </Select>
    ),
    true,
  ],
];

/**
 * React reports a selection for the focused text field on a key release. A
 * raw `select` event never reaches `onSelect`, so focus the field first.
 */
function selectInField(): void {
  const field = screen.getByLabelText("field");
  act(() => {
    field.focus();
  });
  fireEvent.keyUp(field);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each([...TRIGGERS, ...CLOSE_PARTS, ...UNTYPED_TRIGGERS])(
  "%s inherited HTML props",
  (_, part, hasValue) => {
    it("writes value where the element has one and takes defaultValue without a warning", () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => null);
      render(part({ defaultValue: "d", value: "v" }, false));

      const element = screen.getByText("Open");
      if (hasValue) {
        expect(element).toHaveAttribute("value", "v");
      }
      expect(element).not.toHaveAttribute("defaultvalue");
      expect(error).not.toHaveBeenCalled();
    });

    it("runs onChange for a change inside an asChild child", () => {
      const onChange = vi.fn<NonNullable<Inherited["onChange"]>>();
      render(part({ onChange }, true));

      fireEvent.change(screen.getByLabelText("field"), {
        target: { value: "x" },
      });

      expect(onChange).toHaveBeenCalledTimes(1);
    });

    it("runs onSelect for a selection inside an asChild child", () => {
      const onSelect = vi.fn<NonNullable<Inherited["onSelect"]>>();
      render(part({ onSelect }, true));

      selectInField();

      expect(onSelect).toHaveBeenCalledTimes(1);
    });
  },
);

describe("NavigationMenuContent inherited props", () => {
  const menu = (props: React.ComponentProps<typeof NavigationMenuContent>) => (
    <NavigationMenu defaultValue="guides">
      <NavigationMenuList>
        <NavigationMenuItem value="guides">
          <NavigationMenuTrigger>Guides</NavigationMenuTrigger>
          <NavigationMenuContent {...props}>
            <input aria-label="field" />
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  );

  it("takes deferPointerDownOutside and defaultValue without a warning or a DOM attribute", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => null);
    render(menu({ defaultValue: "d", deferPointerDownOutside: true }));

    const panel = screen.getByLabelText("field").parentElement;
    expect(panel?.getAttributeNames().join(" ")).not.toMatch(/defer|default/i);
    expect(error).not.toHaveBeenCalled();
  });

  it("runs onChange for a change inside the content", () => {
    const onChange =
      vi.fn<NonNullable<React.ComponentProps<"div">["onChange"]>>();
    render(menu({ onChange }));

    fireEvent.change(screen.getByLabelText("field"), {
      target: { value: "x" },
    });

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("runs onSelect for a selection inside the content", () => {
    const onSelect =
      vi.fn<NonNullable<React.ComponentProps<"div">["onSelect"]>>();
    render(menu({ onSelect }));

    selectInField();

    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
