import { createRef, type ReactElement, useState } from "react";

import { act, fireEvent, render, screen } from "@testing-library/react";
import {
  createManualIntentProvider,
  type InputIntent,
  MAX_ITEMS_PER_RING,
  polarAngles,
} from "@vllnt/ui-core/spatial";
import { afterEach, describe, expect, it, vi } from "vitest";

import { IntentScope } from "../../../lib/intent-scope";

import {
  RadialMenu,
  RadialMenuItem,
  type RadialMenuItemProps,
  type RadialMenuProps,
} from "./radial-menu";

const ITEMS: readonly RadialMenuItemProps[] = [
  { label: "Copy", value: "copy" },
  { label: "Paste", value: "paste" },
  { disabled: true, label: "Archive", value: "archive" },
  { label: "Cut", value: "cut" },
];

type MenuOptions = Omit<Partial<RadialMenuProps>, "onSelect"> & {
  readonly items?: readonly RadialMenuItemProps[];
  readonly onSelect?: (value: string) => void;
};

function menu({
  items = ITEMS,
  onSelect,
  ...props
}: MenuOptions = {}): ReactElement {
  return (
    <RadialMenu defaultOpen label="Quick actions" {...props}>
      {items.map((item) => (
        <RadialMenuItem key={item.value} onSelect={onSelect} {...item} />
      ))}
    </RadialMenu>
  );
}

const item = (name: string): HTMLElement =>
  screen.getByRole("menuitem", { name });

const focused = (): null | string =>
  document.activeElement instanceof HTMLElement
    ? document.activeElement.textContent
    : null;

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

describe("RadialMenu structure", () => {
  it("is a menu named by its label, with one menuitem per item", () => {
    render(menu());
    expect(screen.getByRole("menu", { name: "Quick actions" })).toBeVisible();
    expect(screen.getAllByRole("menuitem")).toHaveLength(4);
  });

  it("names each item by the label a person sees", () => {
    render(menu());
    ITEMS.forEach(({ label }) => {
      expect(item(label)).toHaveTextContent(label);
      expect(screen.getByText(label)).toBeVisible();
    });
  });

  it("hides an icon from assistive technology and keeps the name", () => {
    render(
      <RadialMenu defaultOpen label="Quick actions">
        <RadialMenuItem
          icon={<svg data-testid="glyph" />}
          label="Copy"
          value="copy"
        />
      </RadialMenu>,
    );
    expect(screen.getByTestId("glyph").parentElement).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(item("Copy")).toBeInTheDocument();
  });

  it("renders nothing while it is closed", () => {
    render(menu({ defaultOpen: false }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("forwards the ref, className, style and attributes to the menu", () => {
    const reference = createRef<HTMLDivElement>();
    render(
      menu({
        className: "custom",
        "data-testid": "root",
        ref: reference,
        style: { opacity: 0.5 },
      }),
    );
    const root = screen.getByTestId("root");
    expect(reference.current).toBe(root);
    expect(root).toHaveClass("custom");
    expect(root).toHaveStyle({ opacity: "0.5" });
  });

  it("forwards attributes and a class to an item, and marks a danger item", () => {
    render(
      <RadialMenu defaultOpen label="Quick actions">
        <RadialMenuItem
          className="mine"
          data-testid="delete"
          label="Delete"
          tone="danger"
          value="delete"
        />
      </RadialMenu>,
    );
    const button = screen.getByTestId("delete");
    expect(button).toHaveClass("mine");
    expect(button).toHaveAttribute("data-tone", "danger");
    expect(button).toHaveAttribute("type", "button");
  });

  it("disables an item so assistive technology reads it as unavailable", () => {
    render(menu());
    expect(item("Archive")).toBeDisabled();
  });

  it("draws only the first eight items and warns once in development", () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue();
    const many = Array.from({ length: 10 }, (_, index) => ({
      label: `Item ${index}`,
      value: `v${index}`,
    }));
    render(menu({ items: many, label: "Too many" }));
    expect(screen.getAllByRole("menuitem")).toHaveLength(MAX_ITEMS_PER_RING);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('[RadialMenu] "Too many" has 10 items'),
    );
  });

  it("draws only items placed directly inside, and warns", () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue();
    render(
      <RadialMenu defaultOpen label="Wrapped">
        <RadialMenuItem label="Direct" value="direct" />
        <p>stray</p>
      </RadialMenu>,
    );
    expect(screen.getAllByRole("menuitem")).toHaveLength(1);
    expect(screen.queryByText("stray")).not.toBeInTheDocument();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        '[RadialMenu] "Wrapped" has 1 child that is not a RadialMenuItem',
      ),
    );
  });

  it("keeps two items with the same value apart", () => {
    render(
      <RadialMenu defaultOpen label="Twins">
        <RadialMenuItem label="One" value="same" />
        <RadialMenuItem label="Two" value="same" />
      </RadialMenu>,
    );
    expect(screen.getAllByRole("menuitem")).toHaveLength(2);
  });
});

describe("RadialMenu layout", () => {
  it("places each item at the angle the core gives", () => {
    render(menu({ startAngle: 30 }));
    const angles = screen
      .getAllByRole("menuitem")
      .map((button) => button.style.getPropertyValue("--a"));
    expect(angles).toEqual(
      polarAngles({ count: 4, startAngle: 30 }).map((angle) => `${angle}deg`),
    );
  });

  it("starts at the top and goes clockwise by default", () => {
    render(menu());
    expect(item("Copy").style.getPropertyValue("--a")).toBe("0deg");
    expect(item("Paste").style.getPropertyValue("--a")).toBe("90deg");
  });

  it.each([
    [8, 360, "22.5"],
    [4, 360, "45"],
    [4, 180, "22.5"],
    [3, 90, "15"],
  ])(
    "sets a radius from the half step: %d items over %d degrees",
    (count, sweep, half) => {
      const items = Array.from({ length: count }, (_, index) => ({
        label: `Item ${index}`,
        value: `v${index}`,
      }));
      render(menu({ items, sweep }));
      const radius = screen.getByRole("menu").style.getPropertyValue("--r");
      expect(radius).toContain(`sin(${half}deg)`);
      expect(radius).toContain("var(--target-min");
    },
  );

  it("keeps the radius at zero for a single item", () => {
    render(menu({ items: [{ label: "Only", value: "only" }] }));
    expect(screen.getByRole("menu").style.getPropertyValue("--r")).toBe("0px");
  });

  it.each([
    [30, "11.25"],
    [720, "45"],
  ])("limits a sweep of %d to the 90 to 360 range", (sweep, half) => {
    render(menu({ sweep }));
    expect(screen.getByRole("menu").style.getPropertyValue("--r")).toContain(
      `sin(${half}deg)`,
    );
  });

  it("centres on the parent without anchors", () => {
    render(menu());
    const root = screen.getByRole("menu");
    expect(root).toHaveClass("absolute", "left-1/2", "top-1/2");
    expect(root).not.toHaveClass("fixed");
  });

  it("centres on the viewport point when both anchors are set", () => {
    render(menu({ anchorX: 120, anchorY: 80 }));
    const root = screen.getByRole("menu");
    expect(root).toHaveClass("fixed");
    expect(root).toHaveStyle({ left: "120px", top: "80px" });
  });

  it("ignores a single anchor", () => {
    render(menu({ anchorX: 120 }));
    expect(screen.getByRole("menu")).not.toHaveClass("fixed");
  });

  it("sizes each item from the input mode, never under 24 px", () => {
    render(menu());
    expect(item("Copy").className).toContain("var(--target-min,1.5rem)");
  });

  it("keeps a label from taking presses meant for a neighbour", () => {
    render(menu());
    expect(screen.getByText("Copy")).toHaveClass("pointer-events-none");
  });
});

describe("RadialMenu keyboard", () => {
  it("focuses the first enabled item when it opens", () => {
    render(menu());
    expect(item("Copy")).toHaveFocus();
  });

  it("keeps one tab stop that follows focus", () => {
    render(menu());
    expect(
      screen.getAllByRole("menuitem").map((button) => button.tabIndex),
    ).toEqual([0, -1, -1, -1]);
    press("ArrowRight");
    expect(
      screen.getAllByRole("menuitem").map((button) => button.tabIndex),
    ).toEqual([-1, 0, -1, -1]);
  });

  it.each([
    ["ArrowRight", "Paste"],
    ["ArrowDown", "Paste"],
    ["ArrowLeft", "Cut"],
    ["ArrowUp", "Cut"],
    ["End", "Cut"],
  ])("moves focus on %s", (key, name) => {
    render(menu());
    press(key);
    expect(focused()).toBe(name);
  });

  it("moves to Home from the last item", () => {
    render(menu());
    press("End");
    press("Home");
    expect(focused()).toBe("Copy");
  });

  it("skips a disabled item and wraps around", () => {
    render(menu());
    press("ArrowRight");
    press("ArrowRight");
    expect(focused()).toBe("Cut");
    press("ArrowRight");
    expect(focused()).toBe("Copy");
  });

  it("runs the focused item on Enter and on Space", () => {
    const onSelect = vi.fn();
    render(menu({ onSelect, open: true }));
    press("ArrowRight");
    press("Enter");
    expect(onSelect).toHaveBeenLastCalledWith("paste");
    press(" ");
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it("leaves a key another handler took", () => {
    render(
      menu({
        onKeyDown: (event) => {
          event.preventDefault();
        },
      }),
    );
    press("ArrowRight");
    expect(focused()).toBe("Copy");
  });

  it("closes on Tab and keeps focus out of a trap", () => {
    const onOpenChange = vi.fn();
    render(menu({ onOpenChange }));
    const proceed = fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Tab",
    });
    expect(proceed).toBe(false);
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  });
});

describe("RadialMenu open state", () => {
  it("closes on Escape and reports it once", () => {
    const onOpenChange = vi.fn();
    render(menu({ onOpenChange }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("listens for Escape only while open", () => {
    const onOpenChange = vi.fn();
    render(menu({ defaultOpen: false, onOpenChange }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("asks to close but stays open while controlled", () => {
    const onOpenChange = vi.fn();
    render(menu({ onOpenChange, open: true }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("follows the open prop", () => {
    const view = render(menu({ open: false }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    view.rerender(menu({ open: true }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("closes on a press outside and not on a press inside", () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <p>outside</p>
        {menu({ onOpenChange })}
      </>,
    );
    fireEvent.pointerDown(item("Copy"));
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByText("outside"));
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("runs the item, then closes", () => {
    const calls: string[] = [];
    render(
      menu({
        onOpenChange: (open) => calls.push(`open:${String(open)}`),
        onSelect: (value) => calls.push(`select:${value}`),
      }),
    );
    fireEvent.click(item("Paste"));
    expect(calls).toEqual(["select:paste", "open:false"]);
  });

  it("calls the item's own click handler first and lets it stop the run", () => {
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

  it("returns focus to what had it before the menu opened", () => {
    function Harness(): ReactElement {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button
            onClick={() => {
              setOpen(true);
            }}
            type="button"
          >
            Trigger
          </button>
          {menu({ onOpenChange: setOpen, open })}
        </>
      );
    }
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Trigger" });
    trigger.focus();
    fireEvent.click(trigger);
    expect(item("Copy")).toHaveFocus();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});

type Scene = {
  readonly onIntent: ReturnType<
    typeof vi.fn<(intent: InputIntent, result: string) => void>
  >;
  readonly onSelect: ReturnType<typeof vi.fn<(value: string) => void>>;
  readonly send: (
    intent: Omit<InputIntent, "source"> & { source?: InputIntent["source"] },
  ) => void;
};

function scene(options: MenuOptions = {}): Scene {
  const provider = createManualIntentProvider();
  const providers = [provider];
  const onIntent = vi.fn<(intent: InputIntent, result: string) => void>();
  const onSelect = vi.fn<(value: string) => void>();
  render(
    <IntentScope onIntent={onIntent} providers={providers}>
      {menu({ onSelect, ...options })}
    </IntentScope>,
  );
  return {
    onIntent,
    onSelect,
    send: ({ source = "voice", ...rest }) => {
      act(() => {
        provider.send({ source, ...rest });
      });
    },
  };
}

describe("RadialMenu intents", () => {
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
    act(() => {
      document.body.focus();
    });
    send({ intent: "next" });
    expect(focused()).toBe("Paste");
  });

  it("runs the focused item on activate", () => {
    const { onSelect, send } = scene();
    send({ intent: "next" });
    send({ intent: "activate" });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("paste");
  });

  it("runs the item a label names, from any source", () => {
    const { onIntent, onSelect, send } = scene();
    send({ intent: "activate", source: "agent", target: "Cut" });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("cut");
    expect(onIntent).toHaveBeenLastCalledWith(
      { intent: "activate", source: "agent", target: "Cut" },
      "handled",
    );
  });

  it("matches a label the way a reader sees it", () => {
    const { onSelect, send } = scene();
    send({ intent: "activate", target: " C​u‍t. " });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("cut");
  });

  it("focuses the item it runs, so a screen reader says it", () => {
    const { send } = scene({ open: true });
    send({ intent: "activate", target: "Cut" });
    expect(focused()).toBe("Cut");
  });

  it("closes on dismiss, as Escape does", () => {
    const onOpenChange = vi.fn();
    const { send } = scene({ onOpenChange });
    send({ intent: "dismiss" });
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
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

  it("ignores every intent while closed", () => {
    const { onIntent, send } = scene({ defaultOpen: false });
    send({ intent: "next" });
    expect(onIntent).toHaveBeenLastCalledWith(
      { intent: "next", source: "voice" },
      "ignored",
    );
  });

  describe("when no item can run", () => {
    const blocked: readonly RadialMenuItemProps[] = [
      { disabled: true, label: "Archive", value: "archive" },
    ];

    it.each(["activate", "next", "previous"] as const)(
      "reports %s as ignored, so the scope can say nothing is there",
      (intent) => {
        const { onIntent, onSelect, send } = scene({ items: blocked });
        send({ intent });
        expect(onSelect).not.toHaveBeenCalled();
        expect(onIntent).toHaveBeenLastCalledWith(
          { intent, source: "voice" },
          "ignored",
        );
      },
    );

    it("still closes on dismiss", () => {
      const onOpenChange = vi.fn();
      const { onIntent, send } = scene({ items: blocked, onOpenChange });
      send({ intent: "dismiss" });
      expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
      expect(onIntent).toHaveBeenLastCalledWith(
        { intent: "dismiss", source: "voice" },
        "handled",
      );
    });
  });

  it("stops hearing intents once it closes", () => {
    const { onIntent, send } = scene();
    send({ intent: "dismiss" });
    send({ intent: "next" });
    expect(onIntent).toHaveBeenLastCalledWith(
      { intent: "next", source: "voice" },
      "ignored",
    );
  });
});

describe("RadialMenu danger items", () => {
  const DANGER: readonly RadialMenuItemProps[] = [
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

  it("runs the focused danger item on a second activate with no label", () => {
    vi.useFakeTimers();
    const { onSelect, send } = scene({ items: DANGER });
    send({ intent: "activate", target: "Delete" });
    send({ intent: "activate" });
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

  it("does not count an activate on another item", () => {
    vi.useFakeTimers();
    const { onSelect, send } = scene({ items: DANGER });
    send({ intent: "activate", target: "Delete" });
    send({ intent: "activate", target: "Archive" });
    expect(onSelect).not.toHaveBeenCalled();
    expect(item("Delete")).not.toHaveAttribute("data-pending");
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

  it("asks nothing of a key press while an intent is waiting", () => {
    vi.useFakeTimers();
    const { onSelect, send } = scene({ items: DANGER });
    send({ intent: "activate", target: "Delete" });
    fireEvent.click(item("Delete"));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("delete");
  });
});

const iconBox = (): HTMLElement => {
  const box = screen.getByTestId("trash").parentElement;
  if (box === null) throw new Error("The icon has no wrapper.");
  return box;
};

describe("RadialMenu look", () => {
  const WITH_ICONS: readonly RadialMenuItemProps[] = [
    {
      icon: <svg data-testid="trash" />,
      label: "Delete",
      tone: "danger",
      value: "delete",
    },
    { label: "Copy", value: "copy" },
  ];

  it("drops the red icon while a danger item waits, so it is not red on its red fill", () => {
    vi.useFakeTimers();
    const { send } = scene({ items: WITH_ICONS });
    expect(iconBox()).toHaveClass("text-destructive");
    send({ intent: "activate", target: "Delete" });
    expect(item("Delete")).toHaveAttribute("data-pending");
    expect(iconBox()).not.toHaveClass("text-destructive");
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(item("Delete")).not.toHaveAttribute("data-pending");
    expect(iconBox()).toHaveClass("text-destructive");
  });

  it("shows a waiting item in the system highlight colours, with a dashed outline, when forced colours are on", () => {
    render(menu({ items: WITH_ICONS }));
    expect(item("Delete")).toHaveClass(
      "forced-colors:data-[pending]:bg-[color:Highlight]",
      "forced-colors:data-[pending]:text-[color:HighlightText]",
      "forced-colors:data-[pending]:outline-dashed",
      "forced-colors:data-[pending]:outline-2",
      "forced-colors:data-[pending]:outline-offset-2",
      "forced-colors:data-[pending]:outline-[color:Highlight]",
    );
  });

  it("stops the open animation when the reader asks for less motion", () => {
    render(menu());
    expect(screen.getByRole("menu")).toHaveClass("motion-reduce:animate-none");
  });
});
