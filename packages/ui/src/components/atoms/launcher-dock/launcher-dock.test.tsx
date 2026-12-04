import { createRef } from "react";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LauncherDock as BarrelLauncherDock } from "../../index";

import { LauncherDock, type LauncherDockProps } from "./launcher-dock";

const noop = (): void => undefined;

function renderDock(props: Partial<LauncherDockProps> = {}) {
  const view = render(
    <LauncherDock label="Search…" onOpen={noop} {...props} />,
  );
  const dock = view.container.querySelector<HTMLElement>(
    '[data-slot="launcher-dock"]',
  );
  if (!dock) throw new Error("dock not rendered");
  return { dock, view };
}

function scrollTo(y: number): void {
  act(() => {
    Object.defineProperty(window, "scrollY", { configurable: true, value: y });
    window.dispatchEvent(new Event("scroll"));
  });
}

function setUserAgent(value: string): void {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(value);
}

afterEach(() => {
  Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
  vi.restoreAllMocks();
});

describe("LauncherDock", () => {
  it("is exported from the barrel", () => {
    expect(BarrelLauncherDock).toBe(LauncherDock);
  });

  it("renders a button named by the label, and a spacer", () => {
    const { view } = renderDock();
    expect(screen.getByRole("button", { name: "Search…" })).toHaveAttribute(
      "type",
      "button",
    );
    const spacer = view.container.querySelector(
      '[data-slot="launcher-dock-spacer"]',
    );
    expect(spacer).toHaveAttribute("aria-hidden", "true");
  });

  it("calls onOpen when the button is pressed", () => {
    const onOpen = vi.fn();
    renderDock({ onOpen });
    fireEvent.click(screen.getByRole("button", { name: "Search…" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("renders no shortcut hint on the server", () => {
    const html = renderToString(
      <LauncherDock label="Search…" onOpen={noop} shortcut="mod+k" />,
    );
    expect(html).not.toContain("launcher-dock-shortcut");
    expect(html).not.toContain("aria-keyshortcuts");
  });

  it("shows ⌘K on Apple platforms after mount", () => {
    setUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)");
    renderDock({ shortcut: "mod+k" });
    const button = screen.getByRole("button", { name: "Search…" });
    expect(button).toHaveAttribute("aria-keyshortcuts", "Meta+K");
    const hint = button.querySelector('[data-slot="launcher-dock-shortcut"]');
    expect(hint).toHaveTextContent("⌘K");
    expect(hint).toHaveAttribute("aria-hidden", "true");
  });

  it("shows Ctrl K elsewhere", () => {
    setUserAgent("Mozilla/5.0 (X11; Linux x86_64)");
    renderDock({ shortcut: "mod+k" });
    const button = screen.getByRole("button", { name: "Search…" });
    expect(button).toHaveAttribute("aria-keyshortcuts", "Control+K");
    expect(
      button.querySelector('[data-slot="launcher-dock-shortcut"]'),
    ).toHaveTextContent("Ctrl K");
  });

  it("renders no hint without shortcut", () => {
    renderDock();
    expect(screen.getByRole("button", { name: "Search…" })).not.toHaveAttribute(
      "aria-keyshortcuts",
    );
  });

  it("hides on scroll down and shows on scroll up", () => {
    const { dock } = renderDock();
    expect(dock).not.toHaveAttribute("inert");
    scrollTo(200);
    expect(dock).toHaveAttribute("data-hidden");
    expect(dock).toHaveAttribute("inert");
    scrollTo(150);
    expect(dock).not.toHaveAttribute("data-hidden");
    expect(dock).not.toHaveAttribute("inert");
  });

  it("ignores scroll moves under the threshold", () => {
    const { dock } = renderDock();
    scrollTo(4);
    expect(dock).not.toHaveAttribute("data-hidden");
  });

  it("stays shown on scroll with hideOnScroll={false}", () => {
    const { dock } = renderDock({ hideOnScroll: false });
    scrollTo(400);
    expect(dock).not.toHaveAttribute("data-hidden");
  });

  it("stays shown on scroll while focus is inside the dock", () => {
    const { dock } = renderDock();
    screen.getByRole("button", { name: "Search…" }).focus();
    scrollTo(300);
    expect(dock).not.toHaveAttribute("data-hidden");
  });

  it("removes its scroll listener on unmount", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    const { view } = renderDock();
    view.unmount();
    expect(remove).toHaveBeenCalledWith("scroll", expect.any(Function));
  });

  it("hides while a text field has focus", () => {
    const view = render(
      <>
        <input aria-label="Name" />
        <input aria-label="Agree" type="checkbox" />
        <LauncherDock label="Search…" onOpen={noop} />
      </>,
    );
    const dock = view.container.querySelector('[data-slot="launcher-dock"]');
    act(() => {
      screen.getByRole("textbox", { name: "Name" }).focus();
    });
    expect(dock).toHaveAttribute("data-hidden");
    expect(dock).toHaveAttribute("inert");
    act(() => {
      screen.getByRole("checkbox", { name: "Agree" }).focus();
    });
    expect(dock).not.toHaveAttribute("data-hidden");
  });

  it("hides while a contenteditable has focus and shows on blur", () => {
    const view = render(
      <>
        <div
          aria-label="Note"
          contentEditable
          role="textbox"
          suppressContentEditableWarning
          tabIndex={0}
        >
          Note
        </div>
        <LauncherDock label="Search…" onOpen={noop} />
      </>,
    );
    const dock = view.container.querySelector('[data-slot="launcher-dock"]');
    const editor = screen.getByRole("textbox", { name: "Note" });
    act(() => {
      editor.focus();
    });
    expect(dock).toHaveAttribute("data-hidden");
    act(() => {
      editor.blur();
    });
    expect(dock).not.toHaveAttribute("data-hidden");
  });

  it("stays shown while editing with hideWhileEditing={false}", () => {
    const view = render(
      <>
        <textarea aria-label="Body" />
        <LauncherDock hideWhileEditing={false} label="Search…" onOpen={noop} />
      </>,
    );
    act(() => {
      screen.getByRole("textbox", { name: "Body" }).focus();
    });
    expect(
      view.container.querySelector('[data-slot="launcher-dock"]'),
    ).not.toHaveAttribute("data-hidden");
  });

  it.each(["all", "below-desktop"] as const)(
    "marks the dock and the spacer with placement=%s",
    (placement) => {
      const { view } = renderDock({ placement });
      const marked = ["launcher-dock", "launcher-dock-spacer"].map((slot) =>
        view.container
          .querySelector(`[data-slot="${slot}"]`)
          ?.getAttribute("data-placement"),
      );
      expect(marked).toEqual([placement, placement]);
    },
  );

  it("defaults placement to all", () => {
    const { dock } = renderDock();
    expect(dock).toHaveAttribute("data-placement", "all");
  });

  it("renders leading and trailing around the button", () => {
    renderDock({
      leading: <button type="button">Menu</button>,
      trailing: <button type="button">Account</button>,
    });
    const names = screen
      .getAllByRole("button")
      .map((button) => button.textContent);
    expect(names).toEqual(["Menu", "Search…", "Account"]);
  });

  it("is flat by default and glass on request", () => {
    const { dock, view } = renderDock();
    const bar = dock.firstElementChild;
    expect(bar).toHaveAttribute("data-material", "solid");
    expect(bar).not.toHaveAttribute("data-glass");
    view.rerender(
      <LauncherDock label="Search…" material="glass" onOpen={noop} />,
    );
    expect(dock.firstElementChild).toHaveAttribute("data-glass", "on");
  });

  it("forwards ref and props to the dock", () => {
    const ref = createRef<HTMLDivElement>();
    const { dock } = renderDock({ id: "launcher", ref });
    expect(ref.current).toBe(dock);
    expect(dock).toHaveAttribute("id", "launcher");
  });
});
