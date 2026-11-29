import * as React from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dialog, DialogTrigger } from "../components/atoms/dialog/dialog";
import { Drawer, DrawerTrigger } from "../components/atoms/drawer/drawer";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "../components/atoms/navigation-menu/navigation-menu";
import { Popover, PopoverTrigger } from "../components/atoms/popover/popover";
import { Sheet, SheetTrigger } from "../components/atoms/sheet/sheet";
import { Tooltip, TooltipTrigger } from "../components/atoms/tooltip/tooltip";
import {
  AlertDialog,
  AlertDialogTrigger,
} from "../components/molecules/alert-dialog/alert-dialog";

/**
 * The HTML button props every Radix trigger took. ui-sdk's trigger types leave
 * them out. Each case names them as attributes, which is the type probe: `tsc`
 * fails on a trigger whose props do not include them (a spread would not).
 */
type Inherited = Pick<
  React.ComponentProps<"button">,
  "defaultValue" | "onChange" | "value"
>;

type TriggerCase = [
  name: string,
  trigger: (props: Inherited, asChild: boolean) => React.ReactElement,
];

/** The element a trigger renders: a button, or a wrapper that holds an input. */
const child = (asChild: boolean, label: string) =>
  asChild ? (
    <div role="button">
      <input aria-label="field" />
    </div>
  ) : (
    label
  );

const TRIGGERS: TriggerCase[] = [
  [
    "DialogTrigger",
    ({ defaultValue, onChange, value }, asChild) => (
      <Dialog>
        <DialogTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          value={value}
        >
          {child(asChild, "Open")}
        </DialogTrigger>
      </Dialog>
    ),
  ],
  [
    "SheetTrigger",
    ({ defaultValue, onChange, value }, asChild) => (
      <Sheet>
        <SheetTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          value={value}
        >
          {child(asChild, "Open")}
        </SheetTrigger>
      </Sheet>
    ),
  ],
  [
    "DrawerTrigger",
    ({ defaultValue, onChange, value }, asChild) => (
      <Drawer>
        <DrawerTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          value={value}
        >
          {child(asChild, "Open")}
        </DrawerTrigger>
      </Drawer>
    ),
  ],
  [
    "AlertDialogTrigger",
    ({ defaultValue, onChange, value }, asChild) => (
      <AlertDialog>
        <AlertDialogTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          value={value}
        >
          {child(asChild, "Open")}
        </AlertDialogTrigger>
      </AlertDialog>
    ),
  ],
  [
    "PopoverTrigger",
    ({ defaultValue, onChange, value }, asChild) => (
      <Popover>
        <PopoverTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          value={value}
        >
          {child(asChild, "Open")}
        </PopoverTrigger>
      </Popover>
    ),
  ],
  [
    "TooltipTrigger",
    ({ defaultValue, onChange, value }, asChild) => (
      <Tooltip>
        <TooltipTrigger
          asChild={asChild}
          defaultValue={defaultValue}
          onChange={onChange}
          value={value}
        >
          {child(asChild, "Open")}
        </TooltipTrigger>
      </Tooltip>
    ),
  ],
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(TRIGGERS)("%s inherited button props", (_, trigger) => {
  it("writes value on the button and takes defaultValue without a warning", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => null);
    render(trigger({ defaultValue: "d", value: "v" }, false));

    const button = screen.getByRole("button", { name: "Open" });
    expect(button).toHaveAttribute("value", "v");
    expect(button).not.toHaveAttribute("defaultvalue");
    expect(error).not.toHaveBeenCalled();
  });

  it("runs onChange for a change inside an asChild child", () => {
    const onChange = vi.fn<NonNullable<Inherited["onChange"]>>();
    render(trigger({ onChange }, true));

    fireEvent.change(screen.getByLabelText("field"), {
      target: { value: "x" },
    });

    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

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

    fireEvent.select(screen.getByLabelText("field"), {
      target: { selectionEnd: 0, selectionStart: 0 },
    });

    expect(onSelect).toHaveBeenCalled();
  });
});
