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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "../components/atoms/sheet/sheet";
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
    "%s renders in place with container={null}",
    async (_name, open) => {
      render(<form data-testid="outer">{open(null)}</form>);

      expect(screen.getByTestId("outer")).toContainElement(
        await screen.findByText("Body"),
      );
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

/** Whether the page's scroller has `overflow: hidden`, as a modal sets it. */
function scrollLocked(): boolean {
  return [document.documentElement, document.body].some(
    (scroller) => scroller.style.getPropertyValue("overflow") === "hidden",
  );
}

describe("a modal that unmounts while open", () => {
  it("lifts the scroll lock and the inert page", async () => {
    const view = render(
      <>
        <main>Page</main>
        <Dialog defaultOpen>
          <DialogContent>
            <DialogTitle>Title</DialogTitle>
            <DialogDescription>Body</DialogDescription>
          </DialogContent>
        </Dialog>
      </>,
    );
    await waitFor(() => {
      expect(scrollLocked()).toBe(true);
    });
    expect(view.container).toHaveProperty("inert", true);

    view.unmount();

    expect(scrollLocked()).toBe(false);
    expect(view.container).not.toHaveProperty("inert", true);
    expect(
      document.documentElement.style.getPropertyValue("--scrollbar-width"),
    ).toBe("");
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
