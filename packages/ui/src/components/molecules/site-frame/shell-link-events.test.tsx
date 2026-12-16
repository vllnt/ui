import { StrictMode } from "react";

import { fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ShellLinkSlot } from "../../../lib/shell-link";

import type { ShellLinkClick } from "./shell-link-events";
import { ShellLinkEvents } from "./shell-link-events";

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

function addLink(slot?: string): HTMLAnchorElement {
  const link = document.createElement("a");
  link.href = "#target";
  if (slot !== undefined) link.dataset.shellSlot = slot;
  const label = document.createElement("span");
  label.textContent = "Docs";
  link.append(label);
  document.body.append(link);
  return link;
}

type ListenerSpy = { mock: { calls: readonly (readonly unknown[])[] } };

function clickListeners(spy: ListenerSpy): unknown[] {
  return spy.mock.calls
    .filter((call) => call[0] === "click")
    .map((call) => call[1]);
}

describe("ShellLinkEvents", () => {
  it("renders nothing", () => {
    const { container } = render(<ShellLinkEvents onLinkClick={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it.each<ShellLinkSlot>(["bar", "cta", "footer", "menu", "switcher"])(
    "reports a click on a %s link with the event, the link and the slot",
    (slot) => {
      const calls: ShellLinkClick[] = [];
      render(<ShellLinkEvents onLinkClick={(click) => calls.push(click)} />);
      const link = addLink(slot);
      fireEvent.click(link);
      expect(calls).toHaveLength(1);
      expect(calls[0]?.link).toBe(link);
      expect(calls[0]?.slot).toBe(slot);
      expect(calls[0]?.event).toBeInstanceOf(MouseEvent);
      expect(calls[0]?.event.target).toBe(link);
    },
  );

  it("reports a click on a child of the link as a click on the link", () => {
    const calls: ShellLinkClick[] = [];
    render(<ShellLinkEvents onLinkClick={(click) => calls.push(click)} />);
    const link = addLink("menu");
    const label = link.querySelector("span");
    if (!label) throw new Error("no label");
    fireEvent.click(label);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.link).toBe(link);
    expect(calls[0]?.slot).toBe("menu");
    expect(calls[0]?.event.target).toBe(label);
  });

  it("ignores a click outside a link, on a plain link and on an unknown slot", () => {
    const calls: ShellLinkClick[] = [];
    render(<ShellLinkEvents onLinkClick={(click) => calls.push(click)} />);
    const button = document.createElement("button");
    document.body.append(button);
    fireEvent.click(button);
    fireEvent.click(document.body);
    fireEvent.click(addLink());
    fireEvent.click(addLink("sidebar"));
    fireEvent.click(addLink(""));
    expect(calls).toHaveLength(0);
  });

  it("removes its listener on unmount", () => {
    const add = vi.spyOn(document, "addEventListener");
    const remove = vi.spyOn(document, "removeEventListener");
    const calls: ShellLinkClick[] = [];
    const { unmount } = render(
      <ShellLinkEvents onLinkClick={(click) => calls.push(click)} />,
    );
    const added = clickListeners(add);
    expect(added).toHaveLength(1);
    unmount();
    expect(clickListeners(remove)).toEqual(added);
    fireEvent.click(addLink("bar"));
    expect(calls).toHaveLength(0);
  });

  it("calls a new handler without adding a second listener", () => {
    const add = vi.spyOn(document, "addEventListener");
    const remove = vi.spyOn(document, "removeEventListener");
    const first: ShellLinkClick[] = [];
    const second: ShellLinkClick[] = [];
    const { rerender } = render(
      <ShellLinkEvents onLinkClick={(click) => first.push(click)} />,
    );
    rerender(<ShellLinkEvents onLinkClick={(click) => second.push(click)} />);
    fireEvent.click(addLink("footer"));
    expect(first).toHaveLength(0);
    expect(second).toHaveLength(1);
    expect(clickListeners(add)).toHaveLength(1);
    expect(clickListeners(remove)).toHaveLength(0);
  });

  it("reports one call per click in StrictMode", () => {
    const calls: ShellLinkClick[] = [];
    render(
      <StrictMode>
        <ShellLinkEvents onLinkClick={(click) => calls.push(click)} />
      </StrictMode>,
    );
    fireEvent.click(addLink("cta"));
    expect(calls).toHaveLength(1);
  });
});
