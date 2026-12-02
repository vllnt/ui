import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { announce } from "@ui-sdk/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toast } from "./toast-api";
import { closeAs, closeKindOf } from "./toast-records";
import { Toaster } from "./toaster";

/**
 * What 0.3.0 did through sonner and 0.4.0 lost, restored on ui-sdk. Each test
 * names the sonner behaviour it pins.
 */

const noop = (): void => undefined;

const TOAST_SELECTOR = '[data-slot="toast"]';

/** The toast showing `text`. The live-region announcer repeats a title, so it skips matches outside a toast. */
function toastElement(text: string): HTMLElement {
  const match = screen
    .getAllByText(text)
    .find((candidate) => candidate.closest(TOAST_SELECTOR));
  const element = match?.closest<HTMLElement>(TOAST_SELECTOR);
  if (!element) {
    throw new Error(`No toast around "${text}"`);
  }
  return element;
}

/** Whether a toast shows `text`. The announcer repeats a title while the toast shows, so it skips matches outside a toast. */
function isShowing(text: string): boolean {
  return screen
    .queryAllByText(text)
    .some((candidate) => candidate.closest(TOAST_SELECTOR));
}

function regionOf(text: string) {
  const element = toastElement(text).closest<HTMLElement>(
    '[data-slot="toast-region"]',
  );
  if (!element) {
    throw new Error(`No region around "${text}"`);
  }
  return element;
}

async function showToast(
  text: string,
  options?: Parameters<typeof toast>[1],
  type: "error" | "loading" | "message" | "success" = "message",
) {
  act(() => {
    toast[type](text, options);
  });
  await waitFor(
    () => {
      toastElement(text);
    },
    { timeout: 5000 },
  );
}

function setPageVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

function wait(ms: number) {
  return new Promise<void>((done) => {
    setTimeout(done, ms);
  });
}

afterEach(() => {
  setPageVisibility("visible");
  document.documentElement.removeAttribute("dir");
  window.getSelection()?.removeAllRanges();
  act(() => {
    toast.dismiss();
  });
});

describe("toast history", () => {
  it("lists every toast shown, and the ones still showing", () => {
    toast("First", { id: "first" });
    toast.success("Second", { description: "More", id: "second" });
    toast.dismiss("first");
    const history = toast.getHistory();
    expect(history.map((item) => item.id)).toEqual(
      expect.arrayContaining(["first", "second"]),
    );
    expect(history.find((item) => item.id === "second")).toMatchObject({
      description: "More",
      title: "Second",
      type: "success",
    });
    expect(toast.getToasts().map((item) => item.id)).toEqual(["second"]);
  });

  it("keeps one entry for a toast that is updated by id", () => {
    toast.loading("Saving", { id: "save" });
    toast.success("Saved", { id: "save" });
    const entries = toast.getHistory().filter((item) => item.id === "save");
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ title: "Saved", type: "success" });
  });
});

describe("onDismiss and onAutoClose", () => {
  it("hand the whole toast to the callback, as sonner did", async () => {
    const onAutoClose = vi.fn();
    const onDismiss = vi.fn();
    render(<Toaster closeButton theme="light" />);
    await showToast(
      "Closable",
      { description: "Details", id: "closable", onDismiss },
      "success",
    );
    fireEvent.click(screen.getByRole("button", { name: "Close toast" }));
    await waitFor(() => {
      expect(onDismiss).toHaveBeenCalledWith(
        expect.objectContaining({
          description: "Details",
          id: "closable",
          title: "Closable",
          type: "success",
        }),
      );
    });
    await showToast("Brief", { duration: 30, id: "brief", onAutoClose });
    await waitFor(() => {
      expect(onAutoClose).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "brief",
          title: "Brief",
          type: "default",
        }),
      );
    });
  });

  it("stay silent when the code dismisses the toast, as sonner did", () => {
    const onAutoClose = vi.fn();
    const onDismiss = vi.fn();
    toast("Bye", { id: "bye", onAutoClose, onDismiss });
    toast.dismiss("bye");
    expect(onDismiss).not.toHaveBeenCalled();
    expect(onAutoClose).not.toHaveBeenCalled();
    expect(toast.getToasts()).toHaveLength(0);
  });
});

describe("toast.promise", () => {
  it("shows the error for a resolved Response that is not ok", async () => {
    render(<Toaster theme="light" />);
    const error = vi.fn((reason: unknown) => `Failed: ${String(reason)}`);
    toast.promise(Promise.resolve(new Response("nope", { status: 500 })), {
      error,
      loading: "Saving",
      success: "Saved",
    });
    expect(
      await screen.findByText("Failed: HTTP error! status: 500"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("shows a resolved React element as the toast", async () => {
    render(<Toaster theme="light" />);
    toast.promise(Promise.resolve(<b>Element result</b>), {
      loading: "Working",
      success: "Ignored",
    });
    expect(await screen.findByText("Element result")).toBeInTheDocument();
    expect(screen.queryByText("Ignored")).not.toBeInTheDocument();
    expect(screen.queryByText("Working")).not.toBeInTheDocument();
  });

  it("shows no toast while pending when there is no loading message", async () => {
    render(<Toaster theme="light" />);
    let resolve: (value: string) => void = noop;
    const pending = new Promise<string>((done) => {
      resolve = done;
    });
    toast.promise(pending, { success: (value) => `Done ${value}` });
    expect(toast.getToasts()).toHaveLength(0);
    resolve("now");
    expect(await screen.findByText("Done now")).toBeInTheDocument();
  });

  it("waits for result functions that return a promise", async () => {
    render(<Toaster theme="light" />);
    toast.promise(Promise.resolve("file"), {
      description: (value) => Promise.resolve(`Got ${String(value)}`),
      loading: "Saving",
      success: (value) => Promise.resolve(`Saved ${value}`),
    });
    expect(await screen.findByText("Saved file")).toBeInTheDocument();
    expect(await screen.findByText("Got file")).toBeInTheDocument();
  });
});

describe("toast options", () => {
  it("renders a React node given as action or cancel in place of the button", async () => {
    render(<Toaster theme="light" />);
    await showToast("Custom buttons", {
      action: <a href="#undo">My undo</a>,
      cancel: <span data-testid="my-cancel">My cancel</span>,
    });
    expect(screen.getByRole("link", { name: "My undo" })).toBeInTheDocument();
    expect(screen.getByTestId("my-cancel")).toBeInTheDocument();
  });

  it("styles the action and cancel buttons by toast, or by toastOptions", async () => {
    render(
      <Toaster
        theme="light"
        toastOptions={{ cancelButtonStyle: { color: "rgb(1, 2, 3)" } }}
      />,
    );
    await showToast("Styled", {
      action: { label: "Go", onClick: noop },
      actionButtonStyle: { color: "rgb(9, 8, 7)" },
      cancel: { label: "Stop", onClick: noop },
    });
    expect(screen.getByRole("button", { name: "Go" })).toHaveStyle({
      color: "rgb(9, 8, 7)",
    });
    expect(screen.getByRole("button", { name: "Stop" })).toHaveStyle({
      color: "rgb(1, 2, 3)",
    });
  });

  it("lets one toast turn richColors on or off against the Toaster", async () => {
    render(<Toaster richColors theme="light" />);
    await showToast("Rich", undefined, "success");
    await showToast("Plain", { richColors: false }, "success");
    expect(toastElement("Rich").className).toContain("--success-bg");
    expect(toastElement("Plain").className).not.toContain("--success-bg");
  });

  it("swaps the colors of an inverted toast, per toast or for the Toaster", async () => {
    const { rerender } = render(<Toaster theme="light" />);
    await showToast("Inverted", { invert: true });
    await showToast("Normal");
    expect(toastElement("Inverted")).toHaveAttribute("data-invert", "true");
    expect(toastElement("Inverted").className).toContain("--normal-bg:#000");
    expect(toastElement("Normal")).not.toHaveAttribute("data-invert");
    rerender(<Toaster invert theme="dark" />);
    await waitFor(() => {
      expect(toastElement("Normal")).toHaveAttribute("data-invert", "true");
    });
    expect(toastElement("Normal").className).toContain("--normal-bg:#fff");
  });

  it("drops the toast's own styling when it is unstyled", async () => {
    render(<Toaster theme="light" toastOptions={{ unstyled: true }} />);
    await showToast("Bare", {
      action: { label: "Go", onClick: noop },
      classNames: { actionButton: "mine-action", toast: "mine-toast" },
    });
    expect(toastElement("Bare").className).toContain("mine-toast");
    expect(toastElement("Bare").className).not.toContain("rounded-");
    expect(screen.getByRole("button", { name: "Go" })).toHaveClass(
      "mine-action",
    );
    expect(screen.getByRole("button", { name: "Go" }).className).not.toContain(
      "rounded-",
    );
  });

  it("shows a toast in its own position, next to the Toaster's", async () => {
    render(<Toaster theme="light" />);
    await showToast("Corner", { position: "top-left" });
    await showToast("Usual");
    expect(regionOf("Corner")).toHaveAttribute("data-side", "top");
    expect(regionOf("Corner")).toHaveAttribute("data-align", "start");
    expect(regionOf("Usual")).toHaveAttribute("data-side", "bottom");
    expect(regionOf("Usual")).toHaveAttribute("data-align", "end");
    expect(regionOf("Corner")).not.toBe(regionOf("Usual"));
  });

  it("shows a toast whose position is the Toaster's in the Toaster's own region", async () => {
    render(<Toaster position="top-center" theme="light" />);
    await showToast("Same", { position: "top-center" });
    await showToast("Unset");
    expect(regionOf("Same")).toBe(regionOf("Unset"));
  });

  it("dismisses a toast in another position by id, and all of them together", async () => {
    render(<Toaster theme="light" />);
    await showToast("Corner", { id: "corner", position: "top-right" });
    await showToast("Usual", { id: "usual" });
    act(() => {
      toast.dismiss("corner");
    });
    await waitFor(() => {
      expect(screen.queryByText("Corner")).not.toBeInTheDocument();
    });
    await showToast("Corner again", { position: "top-right" });
    act(() => {
      toast.dismiss();
    });
    await waitFor(() => {
      expect(screen.queryByText("Corner again")).not.toBeInTheDocument();
    });
    expect(screen.queryByText("Usual")).not.toBeInTheDocument();
  });
});

describe("Toaster props", () => {
  it("sets the gap between stacked toasts", async () => {
    render(<Toaster gap={8} theme="light" />);
    await showToast("Gapped");
    expect(regionOf("Gapped").style.getPropertyValue("--toaster-gap")).toBe(
      "8px",
    );
  });

  it("takes an offset per edge, and a separate offset for narrow screens", async () => {
    render(
      <Toaster
        mobileOffset={{ bottom: 12 }}
        offset={{ left: "2rem", top: 10 }}
        theme="light"
      />,
    );
    await showToast("Offset");
    const style = regionOf("Offset").style;
    expect(style.getPropertyValue("--toaster-offset-top")).toBe("10px");
    expect(style.getPropertyValue("--toaster-offset-left")).toBe("2rem");
    expect(style.getPropertyValue("--toaster-mobile-offset-bottom")).toBe(
      "12px",
    );
  });

  it("takes one mobileOffset for every edge", async () => {
    render(<Toaster mobileOffset={16} theme="light" />);
    await showToast("Offset");
    expect(
      regionOf("Offset").style.getPropertyValue("--toaster-mobile-offset"),
    ).toBe("16px");
  });

  it("sets the text direction of the toasts, not of the region", async () => {
    render(<Toaster dir="rtl" theme="light" />);
    await showToast("Right to left");
    expect(regionOf("Right to left")).not.toHaveAttribute("dir");
    expect(toastElement("Right to left")).not.toHaveAttribute("dir");
    expect(
      toastElement("Right to left").querySelector('[dir="rtl"]'),
    ).not.toBeNull();
  });

  it("moves focus to the toasts with the hotkey it is given", async () => {
    render(<Toaster hotkey={["altKey", "KeyY"]} theme="light" />);
    await showToast("Hotkey");
    expect(
      screen.getByRole("region", { name: "Notifications" }),
    ).toHaveAttribute("aria-keyshortcuts", "Alt+Y");
    fireEvent.keyDown(document.body, { altKey: true, code: "KeyY", key: "y" });
    await waitFor(() => {
      expect(toastElement("Hotkey")).toHaveFocus();
    });
  });

  it("shows loadingIcon on loading toasts", async () => {
    render(
      <Toaster loadingIcon={<span data-testid="spinner" />} theme="light" />,
    );
    await showToast("Busy", undefined, "loading");
    expect(screen.getByTestId("spinner")).toBeInTheDocument();
  });

  it("lets icons.loading win over loadingIcon", async () => {
    render(
      <Toaster
        icons={{ loading: <span data-testid="icons-spinner" /> }}
        loadingIcon={<span data-testid="spinner" />}
        theme="light"
      />,
    );
    await showToast("Busy", undefined, "loading");
    expect(screen.getByTestId("icons-spinner")).toBeInTheDocument();
    expect(screen.queryByTestId("spinner")).not.toBeInTheDocument();
  });

  it("keeps counting down while the page is hidden, as sonner did by default", async () => {
    const onAutoClose = vi.fn();
    render(<Toaster theme="light" />);
    await showToast("Hidden", { duration: 400, id: "hidden", onAutoClose });
    setPageVisibility("hidden");
    await waitFor(() => {
      expect(onAutoClose).toHaveBeenCalledTimes(1);
    });
  });

  it("pauses while the page is hidden with pauseWhenPageIsHidden", async () => {
    const onAutoClose = vi.fn();
    render(<Toaster pauseWhenPageIsHidden theme="light" />);
    await showToast("Paused", { duration: 400, id: "paused", onAutoClose });
    setPageVisibility("hidden");
    await act(async () => {
      await wait(700);
    });
    expect(onAutoClose).not.toHaveBeenCalled();
    expect(toastElement("Paused")).toBeInTheDocument();
  });
});

/**
 * A swipe along `path`, from `from` to `to`. Without a `pause` the swipe is
 * instant, and the speed rule counts that as fast. A `pause` in ms between
 * press and release makes the swipe slow, so distance alone decides.
 */
async function swipe(
  element: HTMLElement,
  {
    from,
    pause = 0,
    pointerType = "touch",
    to,
  }: {
    from: number;
    pause?: number;
    pointerType?: "mouse" | "touch";
    to: number;
  },
): Promise<void> {
  fireEvent.pointerDown(element, {
    button: 0,
    clientX: from,
    clientY: 0,
    isPrimary: true,
    pointerId: 1,
    pointerType,
  });
  if (pause > 0) {
    await act(async () => {
      await wait(pause);
    });
  }
  fireEvent.pointerMove(window, {
    clientX: to,
    clientY: 0,
    pointerId: 1,
    pointerType: "touch",
  });
  fireEvent.pointerUp(window, {
    clientX: to,
    clientY: 0,
    pointerId: 1,
    pointerType: "touch",
  });
}

describe("swipeDirections", () => {
  it("dismisses a toast swiped in a direction it lists, and reports onDismiss", async () => {
    const onDismiss = vi.fn();
    render(<Toaster swipeDirections={["left"]} theme="light" />);
    await showToast("Swipe me", { id: "swipe", onDismiss });
    await swipe(toastElement("Swipe me"), { from: 200, to: 100 });
    await waitFor(() => {
      expect(screen.queryByText("Swipe me")).not.toBeInTheDocument();
    });
    expect(onDismiss).toHaveBeenCalledWith(
      expect.objectContaining({ id: "swipe", title: "Swipe me" }),
    );
  });

  it("keeps a toast swiped in a direction it does not list", async () => {
    render(<Toaster swipeDirections={["left"]} theme="light" />);
    await showToast("Stay", { id: "stay" });
    await swipe(toastElement("Stay"), { from: 100, to: 200 });
    await act(async () => {
      await wait(100);
    });
    expect(screen.getByText("Stay")).toBeInTheDocument();
  });
});

describe("swipe distance", () => {
  it("dismisses a slow 30 px swipe and keeps a slow 15 px one, as sonner's 20 px threshold did", async () => {
    render(<Toaster swipeDirections={["left"]} theme="light" />);
    await showToast("Short", { id: "short" });
    await swipe(toastElement("Short"), { from: 100, pause: 300, to: 85 });
    expect(isShowing("Short")).toBe(true);
    await showToast("Long", { id: "long" });
    await swipe(toastElement("Long"), { from: 100, pause: 300, to: 70 });
    await waitFor(() => {
      expect(isShowing("Long")).toBe(false);
    });
    expect(isShowing("Short")).toBe(true);
  });

  it("swipes toward the edge and the side it sits at by default, with that threshold", async () => {
    render(<Toaster theme="light" />);
    await showToast("Default", { id: "default" });
    await swipe(toastElement("Default"), { from: 100, pause: 300, to: 70 });
    expect(isShowing("Default")).toBe(true);
    await swipe(toastElement("Default"), { from: 100, pause: 300, to: 130 });
    await waitFor(() => {
      expect(isShowing("Default")).toBe(false);
    });
  });

  it("swipes toward the other side in a right-to-left page, as ui-sdk's own swipe did", async () => {
    document.documentElement.setAttribute("dir", "rtl");
    render(<Toaster theme="light" />);
    await showToast("Mirrored", { id: "mirrored" });
    await swipe(toastElement("Mirrored"), { from: 100, pause: 300, to: 130 });
    expect(isShowing("Mirrored")).toBe(true);
    await swipe(toastElement("Mirrored"), { from: 100, pause: 300, to: 70 });
    await waitFor(() => {
      expect(isShowing("Mirrored")).toBe(false);
    });
  });
});

/**
 * jsdom has no layout, so it cannot say which text lies under a point. These
 * stand in for the browser calls that do, putting the point on `text`. The
 * range is a plain object, not a `Range`, as one from another frame is. With
 * `emptyPosition`, `caretPositionFromPoint` exists and finds nothing.
 */
function pressLandsOn(
  text: Text,
  { emptyPosition = false }: { emptyPosition?: boolean } = {},
): () => void {
  Object.defineProperty(document, "caretRangeFromPoint", {
    configurable: true,
    value: () => ({ startContainer: text }),
  });
  if (emptyPosition) {
    Object.defineProperty(document, "caretPositionFromPoint", {
      configurable: true,
      value: vi.fn(),
    });
  }
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    value: () => [new DOMRect(0, -10, 500, 20)],
  });
  return () => {
    Reflect.deleteProperty(document, "caretRangeFromPoint");
    Reflect.deleteProperty(document, "caretPositionFromPoint");
    Reflect.deleteProperty(Range.prototype, "getClientRects");
  };
}

describe("swipe on text", () => {
  it("keeps a toast when text is selected, as sonner did", async () => {
    render(<Toaster swipeDirections={["left"]} theme="light" />);
    await showToast("Selected", { description: "Copy this", id: "selected" });
    const range = document.createRange();
    range.selectNodeContents(screen.getByText("Copy this"));
    window.getSelection()?.addRange(range);
    await swipe(toastElement("Selected"), { from: 200, to: 100 });
    await act(async () => {
      await wait(100);
    });
    expect(isShowing("Selected")).toBe(true);
  });

  it.each([
    ["caretRangeFromPoint alone, as in Safari", false],
    ["caretPositionFromPoint with no answer, then caretRangeFromPoint", true],
  ])(
    "keeps a toast when a mouse presses on its text, so a drag can select it: %s",
    async (_name, emptyPosition) => {
      render(<Toaster swipeDirections={["left"]} theme="light" />);
      await showToast("Press the title", { id: "title" });
      const text = screen
        .getAllByText("Press the title")
        .find((candidate) => candidate.closest(TOAST_SELECTOR))?.firstChild;
      if (!(text instanceof Text)) {
        throw new TypeError("The title has no text node");
      }
      const restore = pressLandsOn(text, { emptyPosition });
      try {
        await swipe(toastElement("Press the title"), {
          from: 200,
          pointerType: "mouse",
          to: 100,
        });
        await act(async () => {
          await wait(100);
        });
        expect(isShowing("Press the title")).toBe(true);
      } finally {
        restore();
      }
    },
  );
});

describe("swipe pointers", () => {
  it("ignores the release of another finger", async () => {
    render(<Toaster swipeDirections={["left"]} theme="light" />);
    await showToast("Two fingers", { id: "fingers" });
    fireEvent.pointerDown(toastElement("Two fingers"), {
      button: 0,
      clientX: 200,
      clientY: 0,
      isPrimary: true,
      pointerId: 1,
      pointerType: "touch",
    });
    fireEvent.pointerUp(window, {
      clientX: 100,
      clientY: 0,
      pointerId: 2,
      pointerType: "touch",
    });
    await act(async () => {
      await wait(100);
    });
    expect(isShowing("Two fingers")).toBe(true);
    fireEvent.pointerUp(window, {
      clientX: 100,
      clientY: 0,
      pointerId: 1,
      pointerType: "touch",
    });
    await waitFor(() => {
      expect(isShowing("Two fingers")).toBe(false);
    });
  });
});

describe("cancel button", () => {
  it("runs cancel.onClick and closes the toast without onDismiss, as sonner did", async () => {
    const onClick = vi.fn();
    const onDismiss = vi.fn();
    render(<Toaster theme="light" />);
    await showToast("Deleted", {
      cancel: { label: "Undo", onClick },
      id: "deleted",
      onDismiss,
    });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => {
      expect(screen.queryByText("Deleted")).not.toBeInTheDocument();
    });
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("leaves the toast open, and a later close by a person still reports onDismiss, when cancel.onClick throws", async () => {
    const onDismiss = vi.fn();
    render(<Toaster theme="light" />);
    await showToast("Throws", {
      cancel: {
        label: "Undo",
        onClick: () => {
          throw new Error("cancel failed");
        },
      },
      id: "throws",
      onDismiss,
    });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await act(async () => {
      await wait(100);
    });
    expect(isShowing("Throws")).toBe(true);
    fireEvent.keyDown(toastElement("Throws"), { key: "Escape" });
    await waitFor(() => {
      expect(isShowing("Throws")).toBe(false);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("does nothing on a toast that is not dismissible, as sonner did", async () => {
    const onClick = vi.fn();
    render(<Toaster theme="light" />);
    await showToast("Pinned", {
      cancel: { label: "Undo", onClick },
      dismissible: false,
      id: "pinned",
    });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await act(async () => {
      await wait(100);
    });
    expect(onClick).not.toHaveBeenCalled();
    expect(isShowing("Pinned")).toBe(true);
  });
});

describe("close button", () => {
  it("closes a toast and reports onDismiss", async () => {
    const onDismiss = vi.fn();
    render(<Toaster closeButton theme="light" />);
    await showToast("Closable", { id: "closable", onDismiss });
    fireEvent.click(screen.getByRole("button", { name: "Close toast" }));
    await waitFor(() => {
      expect(isShowing("Closable")).toBe(false);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("does nothing on a toast that is not dismissible, as sonner did", async () => {
    const onDismiss = vi.fn();
    render(<Toaster closeButton theme="light" />);
    await showToast("Uploading", {
      dismissible: false,
      id: "uploading",
      onDismiss,
    });
    fireEvent.click(screen.getByRole("button", { name: "Close toast" }));
    await act(async () => {
      await wait(100);
    });
    expect(isShowing("Uploading")).toBe(true);
    expect(onDismiss).not.toHaveBeenCalled();
  });
});

describe("close kinds", () => {
  it("keeps no close kind for a toast that is gone", () => {
    closeAs("gone", "user");
    expect(closeKindOf("gone", "imperative")).toBe("none");
  });
});

describe("hotkey", () => {
  it.each([
    ["Slash", "/"],
    ["Backquote", "`"],
    ["Period", "."],
  ])("matches the %s key by the character it types", async (code, key) => {
    render(<Toaster hotkey={["altKey", code]} theme="light" />);
    await showToast("Punctuation");
    fireEvent.keyDown(document.body, { altKey: true, code, key });
    await waitFor(() => {
      expect(toastElement("Punctuation")).toHaveFocus();
    });
  });

  it("moves focus to a toast that has a position of its own", async () => {
    render(<Toaster hotkey={["altKey", "KeyY"]} theme="light" />);
    await showToast("Elsewhere", { position: "top-left" });
    fireEvent.keyDown(document.body, { altKey: true, code: "KeyY", key: "y" });
    await waitFor(() => {
      expect(toastElement("Elsewhere")).toHaveFocus();
    });
  });
});

describe("toast.promise description", () => {
  it("calls a function description with the error when the promise fails, as sonner did", async () => {
    render(<Toaster theme="light" />);
    toast.promise(Promise.reject(new Error("boom")), {
      description: (reason) =>
        reason instanceof Error ? `Why: ${reason.message}` : "Unknown",
      error: "Failed",
      loading: "Saving",
    });
    expect(await screen.findByText("Failed")).toBeInTheDocument();
    expect(await screen.findByText("Why: boom")).toBeInTheDocument();
  });
});

describe("window focus", () => {
  it("pauses the countdown while the window is out of focus, which sonner did not do", async () => {
    const onAutoClose = vi.fn();
    render(<Toaster theme="light" />);
    await showToast("Blurred", { duration: 400, id: "blurred", onAutoClose });
    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    await act(async () => {
      await wait(700);
    });
    expect(onAutoClose).not.toHaveBeenCalled();
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    await waitFor(() => {
      expect(onAutoClose).toHaveBeenCalledTimes(1);
    });
  });
});

/** What the live regions ui-sdk keeps on the page say now. */
const announced = (): string =>
  [...document.querySelectorAll("[data-ui-sdk-announcer]")]
    .map((region) => region.textContent)
    .join("");

describe("announcer", () => {
  it("announces a toast once, and says nothing after it is dismissed", async () => {
    render(<Toaster theme="light" />);
    await showToast("Saved", { id: "saved" });
    await waitFor(
      () => {
        expect(announced()).toBe("Saved");
      },
      { timeout: 5000 },
    );

    act(() => {
      toast.dismiss("saved");
    });

    expect(announced()).toBe("");
  });

  it("says nothing after a toast times out", async () => {
    render(<Toaster theme="light" />);
    await showToast("Gone soon", { duration: 1500, id: "soon" });
    await waitFor(
      () => {
        expect(announced()).toBe("Gone soon");
      },
      { timeout: 5000 },
    );

    await waitFor(
      () => {
        expect(announced()).toBe("");
      },
      { timeout: 5000 },
    );
  });
});

/**
 * Collects each text the live regions hold, for a text written and cleared
 * again before a check could see it.
 */
function recordAnnouncements(): { spoken: string[]; stop: () => void } {
  const spoken: string[] = [];
  const observer = new MutationObserver(() => {
    const text = announced().trim();
    if (text && !spoken.includes(text)) {
      spoken.push(text);
    }
  });
  observer.observe(document.body, {
    characterData: true,
    childList: true,
    subtree: true,
  });
  return {
    spoken,
    stop: () => {
      observer.disconnect();
    },
  };
}

async function elapse(milliseconds: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

describe("announcer timing", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("announces a toast that stays", async () => {
    vi.useFakeTimers();
    render(<Toaster theme="light" />);
    const { spoken, stop } = recordAnnouncements();

    act(() => {
      toast.loading("Saving", { id: "stays" });
    });
    await elapse(1000);
    stop();

    expect(spoken).toEqual(["Saving"]);
  });

  it.each([
    [20, []],
    [90, []],
    [150, []],
    [190, []],
    [210, ["Saving"]],
  ])(
    "announces a toast dismissed %i ms after it showed as %j, and clears it",
    async (delay, expected) => {
      vi.useFakeTimers();
      render(<Toaster theme="light" />);
      const { spoken, stop } = recordAnnouncements();

      act(() => {
        toast.loading("Saving", { id: `save-${delay}` });
      });
      await elapse(delay);
      act(() => {
        toast.dismiss(`save-${delay}`);
      });
      await elapse(1000);
      stop();

      expect(spoken).toEqual(expected);
      expect(announced()).toBe("");
    },
  );

  it("leaves the text of the other priority alone", async () => {
    vi.useFakeTimers();
    render(<Toaster theme="light" />);
    announce("Heads up", { priority: "assertive" });
    await elapse(150);

    act(() => {
      toast("Polite", { id: "polite-one", priority: "polite" });
    });
    await elapse(300);
    act(() => {
      toast.dismiss("polite-one");
    });
    await elapse(300);

    expect(
      document.querySelector('[data-ui-sdk-announcer][aria-live="assertive"]')
        ?.textContent,
    ).toBe("Heads up");
  });
});
