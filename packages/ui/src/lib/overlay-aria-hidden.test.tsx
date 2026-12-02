import * as React from "react";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "../components/atoms/dialog/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "../components/atoms/drawer/drawer";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../components/atoms/popover/popover";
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
import { CopyButton } from "../components/molecules/copy-button/copy-button";

/**
 * A browser with the Popover API renders a popup in place, in the top layer.
 * jsdom has none, and ui-sdk then takes another path. Stand in for the two
 * methods so ui-sdk takes the path a real browser takes.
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

afterEach(() => {
  vi.restoreAllMocks();
});

type Overlay = (props: {
  children?: React.ReactNode;
  open: boolean;
  reference?: React.Ref<HTMLDivElement>;
}) => React.ReactElement;

/** The four modals. Each holds an `Inside` button and what the test puts in. */
const OVERLAYS: [name: string, overlay: Overlay][] = [
  [
    "Dialog",
    ({ children, open, reference }) => (
      <Dialog open={open}>
        <DialogContent ref={reference}>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
          <button type="button">Inside</button>
          {children}
        </DialogContent>
      </Dialog>
    ),
  ],
  [
    "AlertDialog",
    ({ children, open, reference }) => (
      <AlertDialog open={open}>
        <AlertDialogContent ref={reference}>
          <AlertDialogTitle>Title</AlertDialogTitle>
          <AlertDialogDescription>Body</AlertDialogDescription>
          <button type="button">Inside</button>
          {children}
        </AlertDialogContent>
      </AlertDialog>
    ),
  ],
  [
    "Sheet",
    ({ children, open, reference }) => (
      <Sheet open={open}>
        <SheetContent ref={reference}>
          <SheetTitle>Title</SheetTitle>
          <SheetDescription>Body</SheetDescription>
          <button type="button">Inside</button>
          {children}
        </SheetContent>
      </Sheet>
    ),
  ],
  [
    "Drawer",
    ({ children, open, reference }) => (
      <Drawer open={open}>
        <DrawerContent ref={reference}>
          <DrawerTitle>Title</DrawerTitle>
          <DrawerDescription>Body</DrawerDescription>
          <button type="button">Inside</button>
          {children}
        </DrawerContent>
      </Drawer>
    ),
  ],
];

/** The page behind the modal: a button, and a live region that must stay readable. */
function Page({
  children,
  open,
  overlay,
}: {
  children?: React.ReactNode;
  open: boolean;
  overlay?: Overlay;
}) {
  return (
    <>
      <main>
        <button type="button">Outside</button>
      </main>
      <div role="status">Saved</div>
      {overlay ? overlay({ children, open }) : null}
    </>
  );
}

const outside = () => screen.queryByRole("button", { name: "Outside" });

/** A new ref callback on each call, as an inline `ref` is on each render. */
const collect =
  (into: (HTMLDivElement | null)[]) => (node: HTMLDivElement | null) => {
    into.push(node);
  };

describe("the page behind a modal", () => {
  describe.each(OVERLAYS)("%s", (_name, overlay) => {
    it("is hidden from role queries while it is open and back once it closed", async () => {
      const view = render(<Page open overlay={overlay} />);

      await waitFor(() => {
        expect(outside()).toBeNull();
      });
      expect(screen.getByRole("button", { name: "Inside" })).toBeVisible();
      expect(document.querySelector("main")).toHaveAttribute(
        "aria-hidden",
        "true",
      );

      view.rerender(<Page open={false} overlay={overlay} />);

      await waitFor(() => {
        expect(outside()).not.toBeNull();
      });
      expect(document.querySelector("main")).not.toHaveAttribute("aria-hidden");
    });

    it("is back once the modal unmounts while open", async () => {
      const view = render(<Page open overlay={overlay} />);
      await waitFor(() => {
        expect(outside()).toBeNull();
      });

      view.rerender(<Page open />);

      expect(outside()).not.toBeNull();
      expect(document.querySelector("main")).not.toHaveAttribute("aria-hidden");
    });

    it("keeps a live region readable and the modal itself reachable", async () => {
      render(<Page open overlay={overlay} />);
      await waitFor(() => {
        expect(outside()).toBeNull();
      });

      expect(screen.getByRole("status")).toHaveTextContent("Saved");
      expect(
        screen.getByRole("button", { name: "Inside" }).closest("[aria-hidden]"),
      ).toBeNull();
    });

    it("keeps what sits beside a live region inside the panel reachable", async () => {
      render(
        <Page open overlay={overlay}>
          <span aria-live="polite" role="status" />
          <button type="button">Beside</button>
        </Page>,
      );
      await waitFor(() => {
        expect(outside()).toBeNull();
      });

      expect(screen.getByRole("button", { name: "Beside" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Inside" })).toBeVisible();
      expect(
        screen.getByText("Body", { ignore: "[aria-hidden]" }),
      ).toBeInTheDocument();
    });

    it("keeps a copy button reachable beside the live region it renders", async () => {
      render(
        <Page open overlay={overlay}>
          <CopyButton value="KEY" variant="button" />
        </Page>,
      );
      await waitFor(() => {
        expect(outside()).toBeNull();
      });

      expect(screen.getByRole("button", { name: "Copy" })).toBeVisible();
    });

    it("keeps a popover that opens from inside reachable", async () => {
      render(
        <Page open overlay={overlay}>
          <Popover>
            <PopoverTrigger>More</PopoverTrigger>
            <PopoverContent>
              <button type="button">Nested</button>
            </PopoverContent>
          </Popover>
        </Page>,
      );
      await waitFor(() => {
        expect(outside()).toBeNull();
      });

      fireEvent.click(screen.getByRole("button", { name: "More" }));

      expect(
        await screen.findByRole("button", { name: "Nested" }),
      ).toBeVisible();
      expect(outside()).toBeNull();
    });

    it("keeps a popover reachable that was open when the modal opened", async () => {
      render(
        <Page open overlay={overlay}>
          <Popover open>
            <PopoverTrigger>More</PopoverTrigger>
            <PopoverContent>
              <button type="button">Nested</button>
            </PopoverContent>
          </Popover>
        </Page>,
      );
      await waitFor(() => {
        expect(outside()).toBeNull();
      });

      expect(
        await screen.findByRole("button", { name: "Nested" }),
      ).toBeVisible();
    });

    it("leaves an aria-hidden the page set itself as it was", async () => {
      const view = render(
        <>
          <Page open={false} overlay={overlay} />
          <aside aria-hidden="true" data-testid="own">
            Own
          </aside>
        </>,
      );

      view.rerender(
        <>
          <Page open overlay={overlay} />
          <aside aria-hidden="true" data-testid="own">
            Own
          </aside>
        </>,
      );
      await waitFor(() => {
        expect(outside()).toBeNull();
      });
      view.rerender(
        <>
          <Page open={false} overlay={overlay} />
          <aside aria-hidden="true" data-testid="own">
            Own
          </aside>
        </>,
      );

      await waitFor(() => {
        expect(outside()).not.toBeNull();
      });
      expect(screen.getByTestId("own")).toHaveAttribute("aria-hidden", "true");
    });

    it("hides the page once, whatever a ref that changes on each render makes React do", async () => {
      const seen: (HTMLDivElement | null)[] = [];
      const ui = () => (
        <Page
          open
          overlay={(props) => overlay({ ...props, reference: collect(seen) })}
        />
      );
      const view = render(ui());
      await waitFor(() => {
        expect(outside()).toBeNull();
      });
      const late = document.createElement("div");
      document.body.append(late);

      view.rerender(ui());
      view.rerender(ui());

      expect(late).not.toHaveAttribute("aria-hidden");
      expect(outside()).toBeNull();
      expect(seen.at(-1)).toBe(document.querySelector('[aria-modal="true"]'));
      late.remove();
    });
  });

  it("stays hidden until the last of two open modals closes", async () => {
    const [, first] = OVERLAYS[0] ?? [];
    const [, second] = OVERLAYS[2] ?? [];
    const both = (firstOpen: boolean, secondOpen: boolean) => (
      <>
        <Page open={false} />
        {first?.({ open: firstOpen })}
        {second?.({ open: secondOpen })}
      </>
    );
    const view = render(both(true, true));
    await waitFor(() => {
      expect(outside()).toBeNull();
    });

    view.rerender(both(false, true));
    await waitFor(() => {
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
    });
    expect(outside()).toBeNull();

    view.rerender(both(false, false));
    await waitFor(() => {
      expect(outside()).not.toBeNull();
    });
  });

  it("is not hidden by a panel that stays mounted while closed", () => {
    render(
      <>
        <Page open={false} />
        <Dialog open={false}>
          <DialogContent forceMount>
            <DialogTitle>Title</DialogTitle>
            <DialogDescription>Body</DialogDescription>
          </DialogContent>
        </Dialog>
      </>,
    );

    expect(outside()).not.toBeNull();
    expect(document.querySelector("main")).not.toHaveAttribute("aria-hidden");
  });

  it("is not hidden by a modal that is not modal", async () => {
    render(
      <>
        <Page open={false} />
        <Dialog modal={false} open>
          <DialogContent>
            <DialogTitle>Title</DialogTitle>
            <DialogDescription>Body</DialogDescription>
          </DialogContent>
        </Dialog>
      </>,
    );
    await screen.findByRole("dialog");

    expect(outside()).not.toBeNull();
  });
});
