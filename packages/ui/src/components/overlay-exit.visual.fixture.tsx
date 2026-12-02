import { type ReactNode, useState } from "react";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "./atoms/context-menu/context-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "./atoms/dialog/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./atoms/dropdown-menu/dropdown-menu";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "./atoms/hover-card/hover-card";
import { KeyboardShortcutsHelp } from "./atoms/keyboard-shortcuts-help/keyboard-shortcuts-help";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "./atoms/navigation-menu/navigation-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "./atoms/popover/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./atoms/select/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "./atoms/sheet/sheet";
import { TableOfContentsPanel } from "./atoms/table-of-contents-panel/table-of-contents-panel";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./atoms/tooltip/tooltip";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "./molecules/alert-dialog/alert-dialog";

export type ExitKind =
  | "alert-dialog"
  | "context-menu"
  | "dialog"
  | "dialog-controlled"
  | "dropdown-menu"
  | "hover-card"
  | "keyboard-shortcuts-help"
  | "navigation-menu"
  | "popover"
  | "select"
  | "sheet"
  | "table-of-contents-panel"
  | "tooltip";

type OpenState = {
  onOpenChange: (open: boolean) => void;
  open: boolean;
};

function ignore(): void {
  return;
}

/**
 * A button labelled "Open" next to an overlay whose `open` state the page
 * holds, as the page of a palette or a form does.
 */
function OpenedByPage({
  children,
}: {
  children: (state: OpenState) => ReactNode;
}): ReactNode {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => {
          setOpen(true);
        }}
        type="button"
      >
        Open
      </button>
      {children({ onOpenChange: setOpen, open })}
    </>
  );
}

/**
 * Each overlay, closed, with the trigger that opens it labelled "Open". The
 * kinds that name no `open` keep their state inside the component, as a
 * trigger and its content do.
 */
const OVERLAYS: Record<ExitKind, () => ReactNode> = {
  "alert-dialog": () => (
    <AlertDialog>
      <AlertDialogTrigger>Open</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>Title</AlertDialogTitle>
        <AlertDialogDescription>Body</AlertDialogDescription>
      </AlertDialogContent>
    </AlertDialog>
  ),
  "context-menu": () => (
    <ContextMenu>
      <ContextMenuTrigger>Open</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem>One</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  ),
  dialog: () => (
    <Dialog>
      <DialogTrigger>Open</DialogTrigger>
      <DialogContent>
        <DialogTitle>Title</DialogTitle>
        <DialogDescription>Body</DialogDescription>
      </DialogContent>
    </Dialog>
  ),
  "dialog-controlled": () => (
    <OpenedByPage>
      {(state) => (
        <Dialog {...state}>
          <DialogContent>
            <DialogTitle>Title</DialogTitle>
            <DialogDescription>Body</DialogDescription>
          </DialogContent>
        </Dialog>
      )}
    </OpenedByPage>
  ),
  "dropdown-menu": () => (
    <DropdownMenu>
      <DropdownMenuTrigger>Open</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>One</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  "hover-card": () => (
    <HoverCard openDelay={0}>
      <HoverCardTrigger href="#card">Open</HoverCardTrigger>
      <HoverCardContent>Body</HoverCardContent>
    </HoverCard>
  ),
  "keyboard-shortcuts-help": () => (
    <OpenedByPage>
      {(state) => (
        <KeyboardShortcutsHelp
          {...state}
          shortcuts={[{ description: "Search", keys: ["Ctrl", "K"] }]}
        />
      )}
    </OpenedByPage>
  ),
  "navigation-menu": () => (
    <NavigationMenu>
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuTrigger>Open</NavigationMenuTrigger>
          <NavigationMenuContent>
            <NavigationMenuLink href="#one">One</NavigationMenuLink>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  ),
  popover: () => (
    <Popover>
      <PopoverTrigger>Open</PopoverTrigger>
      <PopoverContent>Body</PopoverContent>
    </Popover>
  ),
  select: () => (
    <Select>
      <SelectTrigger aria-label="Open">
        <SelectValue placeholder="Open" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="one">One</SelectItem>
      </SelectContent>
    </Select>
  ),
  sheet: () => (
    <Sheet>
      <SheetTrigger>Open</SheetTrigger>
      <SheetContent>
        <SheetTitle>Title</SheetTitle>
        <SheetDescription>Body</SheetDescription>
      </SheetContent>
    </Sheet>
  ),
  "table-of-contents-panel": () => (
    <OpenedByPage>
      {(state) => (
        <TableOfContentsPanel
          {...state}
          completedSections={new Set<string>()}
          completionCount={0}
          currentSectionIndex={0}
          onSelectSection={ignore}
          sections={[{ id: "one", title: "One" }]}
          totalSections={1}
        />
      )}
    </OpenedByPage>
  ),
  tooltip: () => (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger>Open</TooltipTrigger>
        <TooltipContent>Body</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  ),
};

/**
 * One overlay of the kind, closed, with the library's own classes and no CSS
 * of the test's own, and a button fixed in the page's top-left corner where a
 * modal's veil would cover it. `clicks` counts the clicks that reached the
 * button. Playwright CT passes props as plain data, so this file builds the
 * page.
 */
export function ExitPreview({ kind }: { kind: ExitKind }): ReactNode {
  const [clicks, setClicks] = useState(0);

  return (
    <div>
      <button
        data-testid="behind"
        onClick={() => {
          setClicks((count) => count + 1);
        }}
        style={{ left: 0, position: "fixed", top: 0 }}
        type="button"
      >
        Behind
      </button>
      <div style={{ left: 320, position: "fixed", top: 240 }}>
        {OVERLAYS[kind]()}
      </div>
      <output data-testid="clicks">{clicks}</output>
    </div>
  );
}
