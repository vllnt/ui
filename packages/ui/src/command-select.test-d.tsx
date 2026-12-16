import type * as React from "react";
import { describe, expectTypeOf, it } from "vitest";

import type { Dialog } from "./components/atoms/dialog/dialog";
import type { Select, SelectTrigger } from "./components/atoms/select/select";
import type {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "./components/molecules/command/command";

type ButtonProps = React.ComponentPropsWithoutRef<"button">;
type DivProps = React.ComponentPropsWithoutRef<"div">;
type InputProps = React.ComponentPropsWithoutRef<"input">;

type SelectProps = React.ComponentProps<typeof Select>;
type TriggerProps = React.ComponentProps<typeof SelectTrigger>;
type CommandProps = React.ComponentProps<typeof Command>;
type CommandInputProps = React.ComponentProps<typeof CommandInput>;
type CommandItemProps = React.ComponentProps<typeof CommandItem>;
type CommandGroupProps = React.ComponentProps<typeof CommandGroup>;

describe("Select keeps the props Radix took", () => {
  it("types SelectTrigger like a button", () => {
    expectTypeOf<TriggerProps["value"]>().toEqualTypeOf<ButtonProps["value"]>();
    expectTypeOf<TriggerProps["defaultValue"]>().toEqualTypeOf<
      ButtonProps["defaultValue"]
    >();
    expectTypeOf<TriggerProps["onChange"]>().toEqualTypeOf<
      ButtonProps["onChange"]
    >();
    expectTypeOf<TriggerProps["onSelect"]>().toEqualTypeOf<
      ButtonProps["onSelect"]
    >();
  });

  it("takes the direction of the list", () => {
    expectTypeOf<SelectProps["dir"]>().toEqualTypeOf<
      "ltr" | "rtl" | undefined
    >();
  });
});

describe("Command keeps the props cmdk took", () => {
  it("types the search and the highlight on the root", () => {
    expectTypeOf<CommandProps["filter"]>().toEqualTypeOf<
      | ((value: string, search: string, keywords?: string[]) => number)
      | undefined
    >();
    expectTypeOf<CommandProps["shouldFilter"]>().toEqualTypeOf<
      boolean | undefined
    >();
    expectTypeOf<CommandProps["onValueChange"]>().toEqualTypeOf<
      ((value: string) => void) | undefined
    >();
    expectTypeOf<CommandProps["vimBindings"]>().toEqualTypeOf<
      boolean | undefined
    >();
  });

  it("types the field like an input, with defaultValue accepted", () => {
    expectTypeOf<CommandInputProps["defaultValue"]>().toEqualTypeOf<
      InputProps["defaultValue"]
    >();
    expectTypeOf<CommandInputProps["onValueChange"]>().toEqualTypeOf<
      ((search: string) => void) | undefined
    >();
  });

  it("types an item with cmdk's props and the div's own", () => {
    expectTypeOf<CommandItemProps["onSelect"]>().toEqualTypeOf<
      ((value: string) => void) | undefined
    >();
    expectTypeOf<CommandItemProps["keywords"]>().toEqualTypeOf<
      string[] | undefined
    >();
    expectTypeOf<CommandItemProps["forceMount"]>().toEqualTypeOf<
      boolean | undefined
    >();
    expectTypeOf<CommandItemProps["onChange"]>().toEqualTypeOf<
      DivProps["onChange"]
    >();
    expectTypeOf<CommandItemProps["defaultValue"]>().toEqualTypeOf<
      DivProps["defaultValue"]
    >();
  });

  it("types a group with its heading, value and forceMount", () => {
    expectTypeOf<CommandGroupProps["forceMount"]>().toEqualTypeOf<
      boolean | undefined
    >();
    expectTypeOf<
      CommandGroupProps["heading"]
    >().toEqualTypeOf<React.ReactNode>();
    expectTypeOf<CommandGroupProps["value"]>().toEqualTypeOf<
      string | undefined
    >();
  });
});

type DialogProps = React.ComponentProps<typeof Dialog>;
type CommandDialogProps = React.ComponentProps<typeof CommandDialog>;

describe("CommandDialog placement props", () => {
  it("keeps the presentation type of Dialog", () => {
    expectTypeOf<CommandDialogProps["presentation"]>().toEqualTypeOf<
      DialogProps["presentation"]
    >();
  });

  it("takes fullScreenBelow and top while it presents as a dialog", () => {
    expectTypeOf<{
      children: null;
      fullScreenBelow: 768;
      top: "upper-third";
    }>().toExtend<CommandDialogProps>();
    expectTypeOf<{
      children: null;
      fullScreenBelow: 1024;
      presentation: "dialog";
    }>().toExtend<CommandDialogProps>();
  });

  it("takes only the three widths", () => {
    expectTypeOf<{
      children: null;
      fullScreenBelow: 900;
    }>().not.toExtend<CommandDialogProps>();
  });

  it("refuses fullScreenBelow and top with a sheet or auto presentation", () => {
    expectTypeOf<{
      children: null;
      fullScreenBelow: 768;
      presentation: "sheet";
    }>().not.toExtend<CommandDialogProps>();
    expectTypeOf<{
      children: null;
      presentation: "auto";
      top: "upper-third";
    }>().not.toExtend<CommandDialogProps>();
    expectTypeOf<{
      children: null;
      presentation: "sheet";
    }>().toExtend<CommandDialogProps>();
  });
});
