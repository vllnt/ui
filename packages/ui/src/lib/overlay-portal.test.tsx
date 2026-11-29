import * as React from "react";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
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
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "../components/atoms/hover-card/hover-card";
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
 * jsdom has no top layer and ui-sdk then moves every popup to `document.body`
 * by itself, which hides the bug these tests are about. Stand in for the two
 * methods so ui-sdk takes the in-place path a real browser takes.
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

type Container = React.ComponentProps<typeof Dialog>["container"];

const DIALOGS: [
  name: string,
  open: (container?: Container) => React.ReactElement,
][] = [
  [
    "Dialog",
    (container) => (
      <Dialog container={container} defaultOpen>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
        </DialogContent>
      </Dialog>
    ),
  ],
  [
    "AlertDialog",
    (container) => (
      <AlertDialog container={container} defaultOpen>
        <AlertDialogContent>
          <AlertDialogTitle>Title</AlertDialogTitle>
          <AlertDialogDescription>Body</AlertDialogDescription>
        </AlertDialogContent>
      </AlertDialog>
    ),
  ],
  [
    "Sheet",
    (container) => (
      <Sheet container={container} defaultOpen>
        <SheetContent>
          <SheetTitle>Title</SheetTitle>
          <SheetDescription>Body</SheetDescription>
        </SheetContent>
      </Sheet>
    ),
  ],
  [
    "Drawer",
    (container) => (
      <Drawer container={container} defaultOpen>
        <DrawerContent>
          <DrawerTitle>Title</DrawerTitle>
          <DrawerDescription>Body</DrawerDescription>
        </DrawerContent>
      </Drawer>
    ),
  ],
];

describe("overlays render into document.body by default", () => {
  it.each(DIALOGS)(
    "%s does not nest inside the form it is written in",
    async (_name, open) => {
      render(<form data-testid="outer">{open()}</form>);

      const body = await screen.findByText("Body");
      const outer = screen.getByTestId("outer");

      expect(outer).not.toContainElement(body);
      expect(body.closest("[popover]")?.parentElement).toBe(document.body);
    },
  );

  it.each(DIALOGS)(
    "%s renders into document.body with container={null}, as Radix's portal did",
    async (_name, open) => {
      render(<form data-testid="outer">{open(null)}</form>);

      const body = await screen.findByText("Body");

      expect(screen.getByTestId("outer")).not.toContainElement(body);
      expect(body.closest("[popover]")?.parentElement).toBe(document.body);
    },
  );

  it.each(DIALOGS)(
    "%s moves from document.body into a container that was null on the first render",
    async (_name, open) => {
      const host = document.createElement("div");
      document.body.append(host);
      const view = render(<form>{open(null)}</form>);
      const body = await screen.findByText("Body");
      expect(body.closest("[popover]")?.parentElement).toBe(document.body);

      view.rerender(<form>{open(host)}</form>);

      await waitFor(() => {
        expect(host).toContainElement(screen.getByText("Body"));
      });
      host.remove();
    },
  );

  it.each(DIALOGS)(
    "%s renders into the element given as container",
    async (_name, open) => {
      const host = document.createElement("div");
      document.body.append(host);

      render(<form>{open(host)}</form>);

      expect(host).toContainElement(await screen.findByText("Body"));
      host.remove();
    },
  );

  it("accepts a DocumentFragment as container: a shadow root", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const shadow = host.attachShadow({ mode: "open" });

    render(
      <Dialog container={shadow} defaultOpen>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
        </DialogContent>
      </Dialog>,
    );

    await waitFor(() => {
      expect(shadow.textContent).toContain("Body");
    });
    host.remove();
  });
});

describe("DialogPortal container", () => {
  it("moves the overlay and the panel into the element", async () => {
    const host = document.createElement("div");
    document.body.append(host);

    render(
      <form data-testid="outer">
        <Dialog defaultOpen>
          <DialogPortal container={host}>
            <DialogContent>
              <DialogTitle>Title</DialogTitle>
              <DialogDescription>Body</DialogDescription>
            </DialogContent>
          </DialogPortal>
        </Dialog>
      </form>,
    );

    await waitFor(() => {
      expect(host).toContainElement(screen.getByText("Body"));
    });
    expect(host.querySelectorAll("[popover]").length).toBeGreaterThan(1);
    host.remove();
  });
});

type Nested = {
  find: () => Promise<HTMLElement>;
  name: string;
  popup: React.ReactElement;
};

/**
 * One popup per kind that can sit in a dialog panel, each open and holding the
 * text "Nested body" in its content. `Combobox` has no row: it renders in a
 * `Popover`, which has one, and jsdom closes its popup as it opens (a real
 * Chromium run covers it).
 */
const NESTED: Nested[] = [
  {
    find: () => screen.findByRole("option", { name: "Nested body" }),
    name: "Select",
    popup: (
      <Select open>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Nested body</SelectItem>
        </SelectContent>
      </Select>
    ),
  },
  {
    find: () => screen.findByRole("menuitem", { name: "Nested body" }),
    name: "DropdownMenu",
    popup: (
      <DropdownMenu open>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Nested body</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  },
  {
    find: () => screen.findByText("Nested body"),
    name: "Popover",
    popup: (
      <Popover open>
        <PopoverTrigger>Open</PopoverTrigger>
        <PopoverContent>Nested body</PopoverContent>
      </Popover>
    ),
  },
  {
    find: () => screen.findByRole("tooltip"),
    name: "Tooltip",
    popup: (
      <TooltipProvider>
        <Tooltip open>
          <TooltipTrigger>Hint</TooltipTrigger>
          <TooltipContent>Nested body</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    ),
  },
  {
    find: () => screen.findByText("Nested body"),
    name: "HoverCard",
    popup: (
      <HoverCard open>
        <HoverCardTrigger>Card</HoverCardTrigger>
        <HoverCardContent>Nested body</HoverCardContent>
      </HoverCard>
    ),
  },
];

function dialogWith(popup: React.ReactElement, container?: Container) {
  return (
    <Dialog container={container} defaultOpen>
      <DialogContent>
        <DialogTitle>Title</DialogTitle>
        <DialogDescription>Body</DialogDescription>
        {popup}
      </DialogContent>
    </Dialog>
  );
}

describe("a popup inside a dialog panel", () => {
  it.each(NESTED)(
    "$name renders into the dialog's container, document.body by default, not in place",
    async ({ find, popup }) => {
      render(dialogWith(popup));

      const nested = await find();

      expect(
        screen.getByRole("dialog", { name: "Title" }),
      ).not.toContainElement(nested);
      expect(nested.closest("[popover]")?.parentElement).toBe(document.body);
    },
  );

  it.each(NESTED)(
    "$name renders into the element given as the dialog's container",
    async ({ find, popup }) => {
      const host = document.createElement("div");
      document.body.append(host);
      render(dialogWith(popup, host));

      const nested = await find();

      expect(nested.closest("[popover]")?.parentElement).toBe(host);
      host.remove();
    },
  );
});

/** Whether the page's scroller has `overflow: hidden`, as a modal sets it. */
function scrollLocked(): boolean {
  return [document.documentElement, document.body].some(
    (scroller) => scroller.style.getPropertyValue("overflow") === "hidden",
  );
}

/** What a modal changes on the page: the scroll lock, the inert page and the scrollbar variable. */
function pageState(page: HTMLElement) {
  return {
    inert: page.inert,
    scrollbarWidth:
      document.documentElement.style.getPropertyValue("--scrollbar-width"),
    scrollLocked: scrollLocked(),
  };
}

const MODAL = (
  <>
    <main>Page</main>
    <Dialog defaultOpen>
      <DialogContent>
        <DialogTitle>Title</DialogTitle>
        <DialogDescription>Body</DialogDescription>
      </DialogContent>
    </Dialog>
  </>
);

describe("the page behind a modal", () => {
  it("is locked, inert and has no change left once the modal unmounts while open", async () => {
    const view = render(MODAL);
    await waitFor(() => {
      expect(pageState(view.container)).toMatchObject({
        inert: true,
        scrollLocked: true,
      });
    });

    view.unmount();

    expect(pageState(view.container)).toEqual({
      inert: false,
      scrollbarWidth: "",
      scrollLocked: false,
    });
  });

  it("gets the same release when the modal closes with Escape", async () => {
    const view = render(MODAL);
    await waitFor(() => {
      expect(pageState(view.container).scrollLocked).toBe(true);
    });

    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Escape",
    });

    await waitFor(() => {
      expect(pageState(view.container)).toEqual({
        inert: false,
        scrollbarWidth: "",
        scrollLocked: false,
      });
    });
  });
});

describe("nested dialogs", () => {
  it("closes only the top dialog on Escape, then its parent", async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Parent</DialogTitle>
          <DialogDescription>Parent body</DialogDescription>
          <Dialog>
            <DialogTrigger>Open child</DialogTrigger>
            <DialogContent>
              <DialogTitle>Child</DialogTitle>
              <DialogDescription>Child body</DialogDescription>
            </DialogContent>
          </Dialog>
        </DialogContent>
      </Dialog>,
    );

    fireEvent.click(await screen.findByText("Open child"));
    await screen.findByText("Child body");

    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Escape",
    });
    await waitFor(() => {
      expect(screen.queryByText("Child body")).not.toBeInTheDocument();
    });
    expect(screen.getByText("Parent body")).toBeInTheDocument();

    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Escape",
    });
    await waitFor(() => {
      expect(screen.queryByText("Parent body")).not.toBeInTheDocument();
    });
  });
});
