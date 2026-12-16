"use client";

import * as React from "react";

import { MenuTrigger as MenuTriggerPart } from "@ui-sdk/react/menu";

import { named } from "../../../lib/named";
import type { AsChildProps, NarrowPartProps } from "../../../lib/ui-sdk";
import {
  asChildProps,
  openState,
  withDataAttributes,
} from "../../../lib/ui-sdk";
import type {
  FocusModelProps,
  InheritedButtonProps,
  MenuContentProps,
} from "../../../lib/ui-sdk-menu";
import { createMenuParts } from "../../../lib/ui-sdk-menu";

const {
  CheckboxItem: DropdownMenuCheckboxItem,
  Group: DropdownMenuGroup,
  Item: DropdownMenuItem,
  Label: DropdownMenuLabel,
  Popup,
  Portal: DropdownMenuPortal,
  RadioGroup: DropdownMenuRadioGroup,
  RadioItem: DropdownMenuRadioItem,
  Root: DropdownMenu,
  Separator: DropdownMenuSeparator,
  Shortcut: DropdownMenuShortcut,
  Sub: DropdownMenuSub,
  SubTrigger: DropdownMenuSubTrigger,
} = createMenuParts("DropdownMenu", {
  check: (
    <span aria-hidden="true" className="text-xs">
      ✓
    </span>
  ),
  checkable:
    "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  chevron: (
    <span aria-hidden="true" className="ml-auto text-xs">
      ›
    </span>
  ),
  item: "relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  label: "px-2 py-1.5 text-sm font-semibold",
  labelledByTrigger: true,
  popup:
    "vllnt-glass-floating vllnt-glass-dense z-50 bg-transparent min-w-[8rem] overflow-hidden rounded-md border p-1 text-popover-foreground vllnt-radix-dropdown-menu data-[state=open]:animate-in data-[closed]:animate-out data-[closed]:fade-out-0 data-[state=open]:fade-in-0 data-[closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
  radio: (
    <span aria-hidden="true" className="text-xs">
      ○
    </span>
  ),
  shortcut: "ml-auto text-xs tracking-widest opacity-60",
  subTrigger:
    "flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent data-[highlighted]:bg-accent data-[state=open]:bg-accent",
});

type TriggerProps = AsChildProps &
  InheritedButtonProps &
  NarrowPartProps<React.ComponentProps<typeof MenuTriggerPart>> & {
    ref?: React.Ref<HTMLButtonElement>;
  };

const DropdownMenuTrigger = /* @__PURE__ */ named(
  "DropdownMenuTrigger",
  ({ asChild, children, ...props }: TriggerProps) => {
    const slot = asChildProps({ asChild, children });

    return (
      <MenuTriggerPart
        render={withDataAttributes("button", openState, slot.render)}
        {...props}
      >
        {slot.children}
      </MenuTriggerPart>
    );
  },
);

const DropdownMenuContent = /* @__PURE__ */ named(
  "DropdownMenuContent",
  ({
    align = "center",
    sideOffset = 4,
    ...props
  }: FocusModelProps & MenuContentProps) => (
    <Popup align={align} sideOffset={sideOffset} {...props} />
  ),
);

const DropdownMenuSubContent = /* @__PURE__ */ named(
  "DropdownMenuSubContent",
  ({ sideOffset = 0, ...props }: MenuContentProps) => (
    <Popup sideOffset={sideOffset} {...props} />
  ),
);

export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
};
