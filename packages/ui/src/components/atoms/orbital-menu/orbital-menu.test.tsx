import { createRef, type ReactElement, type Ref } from "react";

import { act, fireEvent, render, screen } from "@testing-library/react";
import {
  createManualIntentProvider,
  type InputIntent,
  MAX_ITEMS_PER_RING,
  polarAngles,
  polarRadius,
} from "@vllnt/ui-core/spatial";
import { afterEach, describe, expect, it, type Mock, vi } from "vitest";

import { FOCUS_RING } from "../../../lib/focus-ring";
import { IntentScope } from "../../../lib/intent-scope";
import { Dialog, DialogContent, DialogTitle } from "../dialog/dialog";

import {
  OrbitalMenu,
  OrbitalMenuItem,
  type OrbitalMenuItemProps,
  type OrbitalMenuProps,
} from "./orbital-menu";

const ITEMS: readonly OrbitalMenuItemProps[] = [
  { label: "Copy", value: "copy" },
  { label: "Paste", value: "paste" },
  { disabled: true, label: "Archive", value: "archive" },
  { label: "Cut", value: "cut" },
];

const many = (count: number): readonly OrbitalMenuItemProps[] =>
  Array.from({ length: count }, (_, index) => ({
    label: `Tool ${index + 1}`,
    value: `tool-${index + 1}`,
  }));

type Spec = OrbitalMenuItemProps & { readonly "data-testid"?: string };

type MenuOptions = Omit<Partial<OrbitalMenuProps>, "onSelect"> & {
  readonly "data-testid"?: string;
  readonly items?: readonly Spec[];
  readonly onSelect?: (value: string) => void;
  readonly ref?: Ref<HTMLDivElement>;
};

function menu({
  items = ITEMS,
  onSelect,
  ...props
}: MenuOptions = {}): ReactElement {
  return (
    <OrbitalMenu label="Canvas tools" {...props}>
      {items.map((item) => (
        <OrbitalMenuItem key={item.value} onSelect={onSelect} {...item} />
      ))}
    </OrbitalMenu>
  );
}

const item = (name: string): HTMLElement =>
  screen.getByRole("button", { name });

const focused = (): null | string =>
  document.activeElement instanceof HTMLElement
    ? document.activeElement.textContent
    : null;

/** The rem of label band each ring past the first adds. */
const BAND = 3;

/** The radius of an item: its steps (units of `--x`) and the bands of label room it adds. */
function reach(name: string): { bands: number; steps: number } {
  const radius = item(name).style.getPropertyValue("--r");
  const match = /^calc\(var\(--x\) \* ([\d.]+)(?: \+ ([\d.]+)rem)?\)$/.exec(
    radius,
  );
  if (match?.[1] === undefined) {
    throw new Error(`"${name}" has a radius this test cannot read: ${radius}`);
  }
  return { bands: Number(match[2] ?? 0) / BAND, steps: Number(match[1]) };
}

/** The `--r` multiplier of an item: its radius in units of `--x`. */
const multiplier = (name: string): number => reach(name).steps;

const angle = (name: string): number =>
  Number.parseFloat(item(name).style.getPropertyValue("--a"));

/** Presses a key on the focused element, then does what a browser does for Enter and Space on a button. */
function press(key: string): void {
  const target = document.activeElement ?? document.body;
  const proceed = fireEvent.keyDown(target, { key });
  if (proceed && (key === "Enter" || key === " ")) {
    fireEvent.click(target);
  }
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("OrbitalMenu structure", () => {
  it("is a toolbar named by its label, with one button per item", () => {
    render(menu());
    expect(
      screen.getByRole("toolbar", { name: "Canvas tools" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(ITEMS.length);
  });

  it("is on screen without being opened", () => {
    render(menu());
    expect(item("Copy")).toBeVisible();
  });

  it("names each item by the label a person sees", () => {
    render(menu());
    ITEMS.forEach(({ label }) => {
      expect(item(label)).toHaveTextContent(label);
    });
  });

  it("gives every item the shared focus ring", () => {
    render(menu({ items: many(10) }));
    const ring = FOCUS_RING.split(" ");
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(10);
    buttons.forEach((button) => {
      expect([...button.classList]).toEqual(expect.arrayContaining(ring));
    });
  });

  it("shows the hub label as text", () => {
    render(menu({ hubLabel: "Tools" }));
    expect(screen.getByText("Tools")).toBeVisible();
  });

  it("draws an empty hub without a hub label", () => {
    render(menu());
    expect(
      screen.getByRole("toolbar").querySelector("[data-hub]"),
    ).toBeEmptyDOMElement();
  });

  it("hides an icon from assistive technology and keeps the name", () => {
    render(
      menu({
        items: [
          { icon: <svg data-testid="glyph" />, label: "Copy", value: "copy" },
        ],
      }),
    );
    expect(screen.getByTestId("glyph").parentElement).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(item("Copy")).toBeInTheDocument();
  });

  it.each([
    ["true", true],
    ["false", false],
  ])("exposes pressed=%s as aria-pressed", (expected, pressed) => {
    render(menu({ items: [{ label: "Grid", pressed, value: "grid" }] }));
    expect(item("Grid")).toHaveAttribute("aria-pressed", expected);
  });

  it("leaves aria-pressed off an item that is not a toggle", () => {
    render(menu());
    expect(item("Copy")).not.toHaveAttribute("aria-pressed");
  });

  it("forwards the ref, className, style and attributes to the toolbar", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      menu({
        className: "extra",
        "data-testid": "bar",
        ref,
        style: { opacity: 0.5 },
      }),
    );
    const bar = screen.getByTestId("bar");
    expect(ref.current).toBe(bar);
    expect(bar).toHaveClass("extra");
    expect(bar).toHaveStyle({ opacity: "0.5" });
    expect(bar).toHaveAttribute("role", "toolbar");
  });

  it("forwards attributes and a class to an item, and marks a danger item", () => {
    render(
      menu({
        items: [
          {
            className: "mine",
            "data-testid": "delete",
            label: "Delete",
            tone: "danger",
            value: "delete",
          },
        ],
      }),
    );
    expect(screen.getByTestId("delete")).toHaveClass("mine");
    expect(screen.getByTestId("delete")).toHaveAttribute("data-tone", "danger");
  });

  it("disables an item so assistive technology reads it as unavailable", () => {
    render(menu());
    expect(item("Archive")).toBeDisabled();
  });

  it("draws every item, with a new ring for each eight, and warns about nothing", () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue();
    render(menu({ items: many(20) }));
    expect(screen.getAllByRole("button")).toHaveLength(20);
    expect(warn).not.toHaveBeenCalled();
  });

  it("draws only items placed directly inside, and warns once", () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue();
    render(
      <OrbitalMenu label="Wrapped tools">
        <OrbitalMenuItem label="Copy" value="copy" />
        <>
          <OrbitalMenuItem label="Hidden" value="hidden" />
          <OrbitalMenuItem label="Also hidden" value="also-hidden" />
        </>
      </OrbitalMenu>,
    );
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain("[OrbitalMenu]");
  });

  it("keeps two items with the same value apart", () => {
    render(
      menu({
        items: [
          { label: "One", value: "same" },
          { label: "Two", value: "same" },
        ],
      }),
    );
    expect(screen.getAllByRole("button")).toHaveLength(2);
  });
});

describe("OrbitalMenu layout", () => {
  it("places each item of a ring at the angle the core gives", () => {
    render(menu({ items: many(5) }));
    const expected = polarAngles({ count: 5 });
    expected.forEach((degrees, index) => {
      expect(angle(`Tool ${index + 1}`)).toBeCloseTo(degrees, 6);
    });
  });

  it("starts the first ring at startAngle", () => {
    render(menu({ items: many(MAX_ITEMS_PER_RING + 2), startAngle: 45 }));
    expect(angle("Tool 1")).toBeCloseTo(45, 6);
  });

  it("turns the second ring half a slot on from the first, from startAngle", () => {
    render(menu({ items: many(MAX_ITEMS_PER_RING + 8), startAngle: 45 }));
    expect(angle(`Tool ${MAX_ITEMS_PER_RING + 1}`)).toBeCloseTo(45 + 22.5, 6);
    expect(angle(`Tool ${MAX_ITEMS_PER_RING + 2}`)).toBeCloseTo(45 + 67.5, 6);
  });

  it("puts a third ring back on the angles of the first", () => {
    render(menu({ items: many(MAX_ITEMS_PER_RING * 2 + 1) }));
    expect(angle(`Tool ${MAX_ITEMS_PER_RING * 2 + 1}`)).toBeCloseTo(0, 6);
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8])(
    "puts the %i items of a second ring between the rays of the first, never on one",
    (count) => {
      render(menu({ items: many(MAX_ITEMS_PER_RING + count) }));
      const slots = Array.from({ length: count }, (_, index) =>
        angle(`Tool ${MAX_ITEMS_PER_RING + index + 1}`),
      );
      slots.forEach((degrees) => {
        expect((degrees - 22.5) % 45).toBeCloseTo(0, 6);
      });
      expect(new Set(slots).size).toBe(count);
    },
  );

  it("keeps a single item one step from the hub", () => {
    render(menu({ items: many(1) }));
    expect(multiplier("Tool 1")).toBe(1);
  });

  it.each([2, 3, 5])(
    "keeps %i items one step from the hub, not closer",
    (count) => {
      render(menu({ items: many(count) }));
      expect(multiplier("Tool 1")).toBe(1);
    },
  );

  it.each([6, 7, 8])(
    "puts %i items at the radius polarRadius gives for the ring",
    (count) => {
      render(menu({ items: many(count) }));
      expect(multiplier("Tool 1")).toBeCloseTo(
        polarRadius({ count, targetMin: 1 }),
        3,
      );
    },
  );

  it("keeps every item of a ring at one radius", () => {
    render(menu({ items: many(MAX_ITEMS_PER_RING) }));
    const radii = many(MAX_ITEMS_PER_RING).map(({ label }) =>
      multiplier(label),
    );
    expect(new Set(radii).size).toBe(1);
  });

  it("puts each ring one step and a band of 2rem beyond the one inside it", () => {
    render(menu({ items: many(MAX_ITEMS_PER_RING * 2 + 1) }));
    const first = reach("Tool 1");
    const second = reach(`Tool ${MAX_ITEMS_PER_RING + 1}`);
    const third = reach(`Tool ${MAX_ITEMS_PER_RING * 2 + 1}`);
    expect(first.bands).toBe(0);
    expect(second.bands).toBe(1);
    expect(third.bands).toBe(2);
    expect(second.steps).toBeGreaterThanOrEqual(first.steps + 1 - 1e-6);
    expect(third.steps).toBeGreaterThanOrEqual(second.steps + 1 - 1e-6);
  });

  it("sizes the toolbar to hold the outer ring and its bands", () => {
    render(menu({ items: many(MAX_ITEMS_PER_RING + 1) }));
    const outer = reach(`Tool ${MAX_ITEMS_PER_RING + 1}`);
    const { height, width } = screen.getByRole("toolbar").style;
    const expected = `calc(var(--x) * ${2 * outer.steps + 1} + ${2 * outer.bands * BAND}rem)`;
    expect(height).toBe(expected);
    expect(width).toBe(expected);
  });

  it("sets the step from the input mode, never under 24 px", () => {
    render(menu());
    expect(screen.getByRole("toolbar").style.getPropertyValue("--x")).toBe(
      "calc(var(--target-min, 1.5rem) + 8px)",
    );
  });
});

describe("OrbitalMenu keyboard", () => {
  it("keeps one tab stop, on the first enabled item", () => {
    render(menu());
    const stops = screen
      .getAllByRole("button")
      .filter((button) => button.getAttribute("tabindex") === "0");
    expect(stops).toEqual([item("Copy")]);
  });

  it("does not take focus on its own", () => {
    render(menu());
    expect(document.body).toHaveFocus();
  });

  it("moves the tab stop with focus", () => {
    render(menu());
    act(() => {
      item("Paste").focus();
    });
    expect(item("Paste")).toHaveAttribute("tabindex", "0");
    expect(item("Copy")).toHaveAttribute("tabindex", "-1");
  });

  it.each([
    ["ArrowRight", "Paste"],
    ["ArrowDown", "Paste"],
    ["ArrowLeft", "Tool 3"],
    ["ArrowUp", "Tool 3"],
    ["End", "Tool 3"],
  ])("moves on %s", (key, expected) => {
    render(
      menu({
        items: [
          { label: "Copy", value: "copy" },
          { label: "Paste", value: "paste" },
          { label: "Tool 3", value: "tool-3" },
        ],
      }),
    );
    act(() => {
      item("Copy").focus();
    });
    press(key);
    expect(focused()).toBe(expected);
  });

  it("moves to Home from the last item", () => {
    render(menu());
    act(() => {
      item("Cut").focus();
    });
    press("Home");
    expect(focused()).toBe("Copy");
  });

  it("skips a disabled item and wraps around", () => {
    render(menu());
    act(() => {
      item("Paste").focus();
    });
    press("ArrowRight");
    expect(focused()).toBe("Cut");
    press("ArrowRight");
    expect(focused()).toBe("Copy");
  });

  it("goes on into the second ring", () => {
    render(menu({ items: many(MAX_ITEMS_PER_RING + 1) }));
    act(() => {
      item(`Tool ${MAX_ITEMS_PER_RING}`).focus();
    });
    press("ArrowRight");
    expect(focused()).toBe(`Tool ${MAX_ITEMS_PER_RING + 1}`);
  });

  it("runs the focused item on Enter and on Space, and stays on screen", () => {
    const onSelect = vi.fn();
    render(menu({ onSelect }));
    act(() => {
      item("Copy").focus();
    });
    press("Enter");
    press(" ");
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(onSelect).toHaveBeenCalledWith("copy");
    expect(screen.getByRole("toolbar")).toBeInTheDocument();
  });

  it("does not trap Tab", () => {
    render(menu());
    act(() => {
      item("Copy").focus();
    });
    expect(fireEvent.keyDown(item("Copy"), { key: "Tab" })).toBe(true);
  });

  it("leaves a key another handler took", () => {
    const onKeyDown = vi.fn((event: { preventDefault: () => void }) => {
      event.preventDefault();
    });
    render(menu({ onKeyDown }));
    act(() => {
      item("Copy").focus();
    });
    press("ArrowRight");
    expect(onKeyDown).toHaveBeenCalled();
    expect(focused()).toBe("Copy");
  });

  it("calls onDismiss once on Escape", () => {
    const onDismiss = vi.fn();
    render(menu({ onDismiss }));
    act(() => {
      item("Copy").focus();
    });
    press("Escape");
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(screen.getByRole("toolbar")).toBeInTheDocument();
  });

  it("does nothing on Escape without onDismiss", () => {
    render(menu());
    act(() => {
      item("Copy").focus();
    });
    expect(() => {
      press("Escape");
    }).not.toThrow();
  });

  it("takes Escape for itself when it dismisses, so nothing around it hears it", () => {
    const around = vi.fn();
    render(
      <div onKeyDown={around} role="presentation">
        {menu({ onDismiss: vi.fn() })}
      </div>,
    );
    act(() => {
      item("Copy").focus();
    });
    expect(fireEvent.keyDown(item("Copy"), { key: "Escape" })).toBe(false);
    expect(around).not.toHaveBeenCalled();
  });

  it("lets Escape reach what is around it when the app gave no onDismiss", () => {
    const around = vi.fn();
    render(
      <div onKeyDown={around} role="presentation">
        {menu()}
      </div>,
    );
    act(() => {
      item("Copy").focus();
    });
    expect(fireEvent.keyDown(item("Copy"), { key: "Escape" })).toBe(true);
    expect(around).toHaveBeenCalledOnce();
  });

  it("keeps a dialog around it open on Escape when it dismisses", () => {
    const onDismiss = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <Dialog defaultOpen onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Tools</DialogTitle>
          {menu({ onDismiss })}
        </DialogContent>
      </Dialog>,
    );
    act(() => {
      item("Copy").focus();
    });
    fireEvent.keyDown(item("Copy"), { key: "Escape" });
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("lets a dialog around it close on Escape when the app gave no onDismiss", () => {
    const onOpenChange = vi.fn();
    render(
      <Dialog defaultOpen onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Tools</DialogTitle>
          {menu()}
        </DialogContent>
      </Dialog>,
    );
    act(() => {
      item("Copy").focus();
    });
    fireEvent.keyDown(item("Copy"), { key: "Escape" });
    expect(onOpenChange.mock.calls[0]?.[0]).toBe(false);
  });

  it("calls an item's own click handler first and lets it stop the run", () => {
    const onSelect = vi.fn();
    render(
      menu({
        items: [
          {
            label: "Copy",
            onClick: (event) => {
              event.preventDefault();
            },
            value: "copy",
          },
        ],
        onSelect,
      }),
    );
    fireEvent.click(item("Copy"));
    expect(onSelect).not.toHaveBeenCalled();
  });
});

type Scene = {
  readonly onDismiss: Mock<() => void>;
  readonly onIntent: Mock<(intent: InputIntent, result: string) => void>;
  readonly onSelect: Mock<(value: string) => void>;
  readonly send: (
    intent: Omit<InputIntent, "source"> & { source?: InputIntent["source"] },
  ) => void;
};

function scene(options: MenuOptions = {}): Scene {
  const provider = createManualIntentProvider();
  const providers = [provider];
  const onIntent = vi.fn<(intent: InputIntent, result: string) => void>();
  const onSelect = vi.fn<(value: string) => void>();
  const onDismiss = vi.fn<() => void>();
  render(
    <IntentScope onIntent={onIntent} providers={providers}>
      {menu({ onDismiss, onSelect, ...options })}
    </IntentScope>,
  );
  return {
    onDismiss,
    onIntent,
    onSelect,
    send: ({ source = "voice", ...rest }) => {
      act(() => {
        provider.send({ source, ...rest });
      });
    },
  };
}

describe("OrbitalMenu intents", () => {
  it("moves focus on next and previous, as the arrows do", () => {
    const { send } = scene();
    send({ intent: "next" });
    expect(focused()).toBe("Paste");
    send({ intent: "next" });
    expect(focused()).toBe("Cut");
    send({ intent: "previous" });
    expect(focused()).toBe("Paste");
  });

  it("moves from the item that holds the tab stop when focus is elsewhere", () => {
    const { send } = scene();
    send({ intent: "next" });
    expect(focused()).toBe("Paste");
  });

  it("runs the focused item on activate and stays on screen", () => {
    const { onSelect, send } = scene();
    send({ intent: "next" });
    send({ intent: "activate" });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("paste");
    expect(screen.getByRole("toolbar")).toBeInTheDocument();
  });

  it("runs the item a label names, in any ring, from any source", () => {
    const { onIntent, onSelect, send } = scene({ items: many(10) });
    send({ intent: "activate", source: "agent", target: "Tool 10" });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("tool-10");
    expect(onIntent).toHaveBeenLastCalledWith(
      { intent: "activate", source: "agent", target: "Tool 10" },
      "handled",
    );
  });

  it("matches a label the way a reader sees it", () => {
    const { onSelect, send } = scene();
    send({ intent: "activate", target: " C​u‍t. " });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("cut");
  });

  it("focuses the item it runs, so a screen reader says it", () => {
    const { send } = scene();
    send({ intent: "activate", target: "Cut" });
    expect(focused()).toBe("Cut");
  });

  it("asks the app to dismiss on dismiss, as Escape does", () => {
    const { onDismiss, send } = scene();
    send({ intent: "dismiss" });
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith();
    expect(screen.getByRole("toolbar")).toBeInTheDocument();
  });

  it("ignores dismiss when the app gave no onDismiss", () => {
    const { onIntent, send } = scene({ onDismiss: undefined });
    send({ intent: "dismiss" });
    expect(onIntent).toHaveBeenLastCalledWith(
      { intent: "dismiss", source: "voice" },
      "ignored",
    );
  });

  it.each([
    ["a disabled item", "Archive"],
    ["a label no item has", "Share"],
  ])("ignores %s", (_name, target) => {
    const { onIntent, onSelect, send } = scene();
    send({ intent: "activate", target });
    expect(onSelect).not.toHaveBeenCalled();
    expect(onIntent).toHaveBeenLastCalledWith(
      { intent: "activate", source: "voice", target },
      "ignored",
    );
  });

  it("stops hearing intents once it unmounts", () => {
    const provider = createManualIntentProvider();
    const providers = [provider];
    const onIntent = vi.fn();
    const onSelect = vi.fn();
    const view = render(
      <IntentScope onIntent={onIntent} providers={providers}>
        {menu({ onSelect })}
      </IntentScope>,
    );
    view.unmount();
    act(() => {
      provider.send({ intent: "activate", source: "voice" });
    });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("has no listener of its own without a scope", () => {
    const onSelect = vi.fn();
    render(menu({ onSelect }));
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("OrbitalMenu danger items (A5)", () => {
  const DANGER: readonly OrbitalMenuItemProps[] = [
    { label: "Copy", value: "copy" },
    { label: "Delete", tone: "danger", value: "delete" },
    { label: "Archive", tone: "danger", value: "archive" },
  ];

  it("runs a danger item at once on a tap or a key", () => {
    const onSelect = vi.fn();
    render(menu({ items: DANGER, onSelect }));
    fireEvent.click(item("Delete"));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("delete");
  });

  it("focuses and announces on the first activate, and runs nothing", () => {
    vi.useFakeTimers();
    const { onSelect, send } = scene({ items: DANGER });
    send({ intent: "activate", target: "Delete" });
    expect(onSelect).not.toHaveBeenCalled();
    expect(item("Delete")).toHaveFocus();
    expect(item("Delete")).toHaveAttribute("data-pending");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Delete. Activate again to confirm.",
    );
  });

  it("runs on a second activate within five seconds", () => {
    vi.useFakeTimers();
    const { onSelect, send } = scene({ items: DANGER });
    send({ intent: "activate", target: "Delete" });
    act(() => {
      vi.advanceTimersByTime(4900);
    });
    send({ intent: "activate", target: "Delete" });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("delete");
  });

  it("asks again after five seconds", () => {
    vi.useFakeTimers();
    const { onSelect, send } = scene({ items: DANGER });
    send({ intent: "activate", target: "Delete" });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(item("Delete")).not.toHaveAttribute("data-pending");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    send({ intent: "activate", target: "Delete" });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("does not count an activate on another item", () => {
    vi.useFakeTimers();
    const { onSelect, send } = scene({ items: DANGER });
    send({ intent: "activate", target: "Delete" });
    send({ intent: "activate", target: "Archive" });
    expect(onSelect).not.toHaveBeenCalled();
    expect(item("Archive")).toHaveAttribute("data-pending");
  });

  it.each(["next", "previous"] as const)("starts over after a %s", (intent) => {
    vi.useFakeTimers();
    const { onSelect, send } = scene({ items: DANGER });
    send({ intent: "activate", target: "Delete" });
    send({ intent });
    send({ intent: "activate", target: "Delete" });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("never asks twice for a plain item", () => {
    const { onSelect, send } = scene({ items: DANGER });
    send({ intent: "activate", target: "Copy" });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("copy");
  });

  it("describes only the waiting item, keeps its name, and stops when the window ends", () => {
    vi.useFakeTimers();
    const { send } = scene({ items: DANGER });
    expect(item("Delete")).not.toHaveAccessibleDescription();
    send({ intent: "activate", target: "Delete" });
    expect(item("Delete")).toHaveAccessibleName("Delete");
    expect(item("Delete")).toHaveAccessibleDescription(
      "Activate again to confirm.",
    );
    expect(item("Archive")).not.toHaveAccessibleDescription();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(item("Delete")).not.toHaveAccessibleDescription();
  });

  it("adds the hint to a description the caller set, only while the item waits", () => {
    vi.useFakeTimers();
    render(
      <p hidden id="delete-note">
        Removes the file
      </p>,
    );
    const { send } = scene({
      items: [
        {
          "aria-describedby": "delete-note",
          label: "Delete",
          tone: "danger",
          value: "delete",
        },
      ],
    });
    expect(item("Delete")).toHaveAccessibleDescription("Removes the file");
    send({ intent: "activate", target: "Delete" });
    expect(item("Delete")).toHaveAccessibleDescription(
      "Removes the file Activate again to confirm.",
    );
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(item("Delete")).toHaveAccessibleDescription("Removes the file");
  });
});

describe("OrbitalMenu colours", () => {
  it("shows a waiting item in the system highlight colours, with a dashed outline, when forced colours are on", () => {
    render(menu({ items: [{ label: "Delete", tone: "danger", value: "d" }] }));
    expect(item("Delete")).toHaveClass(
      "forced-colors:data-[pending]:bg-[color:Highlight]",
      "forced-colors:data-[pending]:text-[color:HighlightText]",
      "forced-colors:data-[pending]:outline-dashed",
      "forced-colors:data-[pending]:outline-2",
      "forced-colors:data-[pending]:outline-offset-2",
      "forced-colors:data-[pending]:outline-[color:Highlight]",
    );
  });

  it("fills a pressed item with the primary colours, also while the pointer is on it, and with the system highlight when forced colours are on", () => {
    render(menu({ items: [{ label: "Pen", pressed: true, value: "pen" }] }));
    expect(item("Pen")).toHaveClass(
      "aria-pressed:bg-primary",
      "aria-pressed:text-primary-foreground",
      "aria-pressed:hover:bg-primary",
      "aria-pressed:hover:text-primary-foreground",
      "forced-colors:aria-pressed:bg-[color:Highlight]",
      "forced-colors:aria-pressed:text-[color:HighlightText]",
    );
  });
});
