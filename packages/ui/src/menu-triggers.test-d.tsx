import type * as React from "react";
import { describe, expectTypeOf, it } from "vitest";

import type { DropdownMenuTrigger } from "./components/atoms/dropdown-menu/dropdown-menu";
import type { MenubarTrigger } from "./components/atoms/menubar/menubar";
import type { NavigationMenuTrigger } from "./components/atoms/navigation-menu/navigation-menu";

type ButtonProps = React.ComponentPropsWithoutRef<"button">;
type DropdownTriggerProps = React.ComponentProps<typeof DropdownMenuTrigger>;
type MenubarTriggerProps = React.ComponentProps<typeof MenubarTrigger>;
type NavigationTriggerProps = React.ComponentProps<
  typeof NavigationMenuTrigger
>;

describe("menu triggers keep the button props Radix inherited", () => {
  it("types NavigationMenuTrigger's value like a button's", () => {
    expectTypeOf<NavigationTriggerProps["value"]>().toEqualTypeOf<
      ButtonProps["value"]
    >();
  });

  it("types DropdownMenuTrigger like a button", () => {
    expectTypeOf<DropdownTriggerProps["value"]>().toEqualTypeOf<
      ButtonProps["value"]
    >();
    expectTypeOf<DropdownTriggerProps["defaultValue"]>().toEqualTypeOf<
      ButtonProps["defaultValue"]
    >();
    expectTypeOf<DropdownTriggerProps["onChange"]>().toEqualTypeOf<
      ButtonProps["onChange"]
    >();
    expectTypeOf<DropdownTriggerProps["onSelect"]>().toEqualTypeOf<
      ButtonProps["onSelect"]
    >();
  });

  it("types MenubarTrigger like a button", () => {
    expectTypeOf<MenubarTriggerProps["value"]>().toEqualTypeOf<
      ButtonProps["value"]
    >();
    expectTypeOf<MenubarTriggerProps["defaultValue"]>().toEqualTypeOf<
      ButtonProps["defaultValue"]
    >();
    expectTypeOf<MenubarTriggerProps["onChange"]>().toEqualTypeOf<
      ButtonProps["onChange"]
    >();
    expectTypeOf<MenubarTriggerProps["onSelect"]>().toEqualTypeOf<
      ButtonProps["onSelect"]
    >();
  });
});
