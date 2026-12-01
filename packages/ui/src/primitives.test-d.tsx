import type * as React from "react";
import { describe, expectTypeOf, it } from "vitest";

import type { AspectRatio } from "./components/atoms/aspect-ratio/aspect-ratio";
import type {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "./components/atoms/avatar/avatar";
import type { NavigationMenu } from "./components/atoms/navigation-menu/navigation-menu";
import type {
  ScrollArea,
  ScrollBar,
} from "./components/atoms/scroll-area/scroll-area";
import type {
  SegmentedControl,
  SegmentedControlItem,
} from "./components/atoms/segmented-control/segmented-control";
import type { Separator } from "./components/atoms/separator/separator";
import type { Toggle } from "./components/atoms/toggle/toggle";
import type {
  ToggleGroup,
  ToggleGroupItem,
} from "./components/molecules/toggle-group/toggle-group";

type AsChild = boolean | undefined;
type ButtonType = "button" | "reset" | "submit" | undefined;

type ToggleProps = React.ComponentProps<typeof Toggle>;
type ToggleGroupProps = React.ComponentProps<typeof ToggleGroup>;
type ToggleGroupItemProps = React.ComponentProps<typeof ToggleGroupItem>;
type SegmentedControlProps = React.ComponentProps<typeof SegmentedControl>;
type SegmentedControlItemProps = React.ComponentProps<
  typeof SegmentedControlItem
>;
type NavigationMenuProps = React.ComponentProps<typeof NavigationMenu>;

describe("primitives keep the 0.3.0 prop types", () => {
  it("lets a part render its child with asChild", () => {
    expectTypeOf<
      React.ComponentProps<typeof ScrollArea>["asChild"]
    >().toEqualTypeOf<AsChild>();
    expectTypeOf<
      React.ComponentProps<typeof ScrollBar>["asChild"]
    >().toEqualTypeOf<AsChild>();
    expectTypeOf<
      React.ComponentProps<typeof Separator>["asChild"]
    >().toEqualTypeOf<AsChild>();
    expectTypeOf<
      React.ComponentProps<typeof AspectRatio>["asChild"]
    >().toEqualTypeOf<AsChild>();
    expectTypeOf<
      React.ComponentProps<typeof Avatar>["asChild"]
    >().toEqualTypeOf<AsChild>();
    expectTypeOf<
      React.ComponentProps<typeof AvatarImage>["asChild"]
    >().toEqualTypeOf<AsChild>();
    expectTypeOf<
      React.ComponentProps<typeof AvatarFallback>["asChild"]
    >().toEqualTypeOf<AsChild>();
    expectTypeOf<ToggleProps["asChild"]>().toEqualTypeOf<AsChild>();
    expectTypeOf<ToggleGroupProps["asChild"]>().toEqualTypeOf<AsChild>();
    expectTypeOf<SegmentedControlProps["asChild"]>().toEqualTypeOf<AsChild>();
    expectTypeOf<NavigationMenuProps["asChild"]>().toEqualTypeOf<AsChild>();
  });

  it("types a toggle's type and value like a button's", () => {
    expectTypeOf<ToggleProps["type"]>().toEqualTypeOf<ButtonType>();
    expectTypeOf<ToggleGroupItemProps["type"]>().toEqualTypeOf<ButtonType>();
    expectTypeOf<string>().toExtend<NonNullable<ToggleProps["value"]>>();
    expectTypeOf<string>().toExtend<
      NonNullable<ToggleGroupItemProps["value"]>
    >();
  });

  it("takes the element props ui-sdk leaves out", () => {
    expectTypeOf<ToggleProps>().toHaveProperty("onChange");
    expectTypeOf<ToggleProps>().toHaveProperty("defaultValue");
    expectTypeOf<ToggleGroupItemProps>().toHaveProperty("onChange");
    expectTypeOf<SegmentedControlProps>().toHaveProperty("onChange");
    expectTypeOf<SegmentedControlItemProps>().toHaveProperty("onSelect");
    expectTypeOf<NavigationMenuProps>().toHaveProperty("onChange");
  });

  it("lets a navigation menu pick how a panel opens", () => {
    expectTypeOf<NavigationMenuProps["activationMode"]>().toEqualTypeOf<
      "automatic" | "manual" | undefined
    >();
  });

  it("names the segmented control's Radix-only prop", () => {
    expectTypeOf<SegmentedControlProps["rovingFocus"]>().toEqualTypeOf<
      boolean | undefined
    >();
  });
});
