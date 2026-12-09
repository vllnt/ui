import * as React from "react";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "../components/atoms/context-menu/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "../components/atoms/dropdown-menu/dropdown-menu";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "../components/atoms/hover-card/hover-card";
import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarTrigger,
} from "../components/atoms/menubar/menubar";
import {
  Popover,
  PopoverAnchor,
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "../components/atoms/tooltip/tooltip";

import { type PopperProps, usePopper } from "./use-popper";

/** A 1000 x 800 viewport; every popup is 80 x 40. */
const VIEWPORT = { height: 800, width: 1000 };
const POPUP = { height: 40, width: 80 };

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get: () => POPUP.width,
  });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get: () => POPUP.height,
  });
  Object.defineProperty(document.documentElement, "clientWidth", {
    configurable: true,
    value: VIEWPORT.width,
  });
  Object.defineProperty(document.documentElement, "clientHeight", {
    configurable: true,
    value: VIEWPORT.height,
  });
});

afterAll(() => {
  Reflect.deleteProperty(HTMLElement.prototype, "offsetHeight");
  Reflect.deleteProperty(HTMLElement.prototype, "offsetWidth");
  Reflect.deleteProperty(document.documentElement, "clientHeight");
  Reflect.deleteProperty(document.documentElement, "clientWidth");
});

type Rect = { height: number; width: number; x: number; y: number };

/** Makes `element` report `rect`, as a laid-out trigger would. */
function place(element: Element, rect: Rect): void {
  element.getBoundingClientRect = () =>
    DOMRect.fromRect({
      height: rect.height,
      width: rect.width,
      x: rect.x,
      y: rect.y,
    });
}

function resize(): void {
  fireEvent(window, new Event("resize"));
}

/** The popup the part rendered. Every content part carries `data-material`. */
function popup(): HTMLElement {
  const found = document.querySelector<HTMLElement>("[data-material]");
  if (!found) {
    throw new Error("no popup is open");
  }
  return found;
}

/** Whether the popper took the placement over: it writes its styles as important. */
const placedByPopper = (element: HTMLElement): boolean =>
  element.style.getPropertyPriority("left") === "important";

type Part = {
  mount: (props: PopperProps) => React.ReactElement;
  name: string;
  trigger: () => HTMLElement;
};

const PARTS: Part[] = [
  {
    mount: (props) => (
      <Popover open>
        <PopoverTrigger>Trigger</PopoverTrigger>
        <PopoverContent aria-label="Panel" side="bottom" {...props}>
          Body
        </PopoverContent>
      </Popover>
    ),
    name: "PopoverContent",
    trigger: () => screen.getByText("Trigger"),
  },
  {
    mount: (props) => (
      <Tooltip open>
        <TooltipTrigger>Trigger</TooltipTrigger>
        <TooltipContent side="bottom" {...props}>
          Body
        </TooltipContent>
      </Tooltip>
    ),
    name: "TooltipContent",
    trigger: () => screen.getByText("Trigger"),
  },
  {
    mount: (props) => (
      <HoverCard open>
        <HoverCardTrigger href="#card">Trigger</HoverCardTrigger>
        <HoverCardContent side="bottom" {...props}>
          Body
        </HoverCardContent>
      </HoverCard>
    ),
    name: "HoverCardContent",
    trigger: () => screen.getByText("Trigger"),
  },
  {
    mount: (props) => (
      <DropdownMenu open>
        <DropdownMenuTrigger>Trigger</DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" {...props}>
          <DropdownMenuItem>Body</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
    name: "DropdownMenuContent",
    trigger: () => screen.getByText("Trigger"),
  },
  {
    mount: (props) => (
      <Menubar aria-label="Bar" value="file">
        <MenubarMenu value="file">
          <MenubarTrigger>Trigger</MenubarTrigger>
          <MenubarContent side="bottom" {...props}>
            <MenubarItem>Body</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>
    ),
    name: "MenubarContent",
    trigger: () => screen.getByText("Trigger"),
  },
  {
    mount: (props) => (
      <Select open>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent side="bottom" {...props}>
          <SelectItem value="a">Body</SelectItem>
        </SelectContent>
      </Select>
    ),
    name: "SelectContent",
    trigger: () => screen.getByRole("combobox"),
  },
];

/** Renders the part open, with its trigger at `rect`, and lets the popper place it. */
function open(part: Part, props: PopperProps, rect: Rect): HTMLElement {
  render(part.mount(props));
  place(part.trigger(), rect);
  resize();
  return popup();
}

const MIDDLE: Rect = { height: 20, width: 50, x: 400, y: 300 };

describe.each(PARTS)("$name popper props", (part) => {
  it("leaves the placement to ui-sdk until a popper prop asks for more", () => {
    expect(placedByPopper(open(part, {}, MIDDLE))).toBe(false);
  });

  it("avoidCollisions={false} keeps the wanted side even where it does not fit", async () => {
    const content = open(
      part,
      { avoidCollisions: false },
      { ...MIDDLE, y: 770 },
    );

    await waitFor(() => {
      expect(placedByPopper(content)).toBe(true);
    });
    expect(content).toHaveAttribute("data-side", "bottom");
    expect(Number.parseFloat(content.style.top)).toBeGreaterThanOrEqual(790);
  });

  it("flips to the other side when avoidCollisions is on and a popper prop engages it", async () => {
    const content = open(
      part,
      { collisionPadding: { left: 1 } },
      { ...MIDDLE, y: 770 },
    );

    await waitFor(() => {
      expect(content).toHaveAttribute("data-side", "top");
    });
  });

  it("keeps each side of an object collisionPadding apart", async () => {
    const content = open(
      part,
      { collisionPadding: { left: 40 } },
      { ...MIDDLE, x: 0 },
    );

    await waitFor(() => {
      expect(placedByPopper(content)).toBe(true);
    });
    expect(Number.parseFloat(content.style.left)).toBe(40);
  });

  it("stays inside a collisionBoundary element", async () => {
    const boundary = document.createElement("div");
    document.body.append(boundary);
    place(boundary, { height: 300, width: 300, x: 200, y: 200 });

    const content = open(
      part,
      { collisionBoundary: boundary },
      { height: 20, width: 50, x: 210, y: 220 },
    );

    await waitFor(() => {
      expect(placedByPopper(content)).toBe(true);
    });
    expect(Number.parseFloat(content.style.left)).toBeGreaterThanOrEqual(200);
    boundary.remove();
  });

  it("hides the popup while its trigger is out of view, with hideWhenDetached", async () => {
    const trigger = (): HTMLElement => part.trigger();
    const content = open(part, { hideWhenDetached: true }, MIDDLE);

    await waitFor(() => {
      expect(placedByPopper(content)).toBe(true);
    });
    expect(content.style.visibility).toBe("");

    place(trigger(), { ...MIDDLE, y: -100 });
    resize();
    await waitFor(() => {
      expect(content.style.visibility).toBe("hidden");
    });
    expect(content.style.pointerEvents).toBe("none");

    place(trigger(), MIDDLE);
    resize();
    await waitFor(() => {
      expect(content.style.visibility).toBe("");
    });
  });

  it("follows a trigger that moves without any event only with updatePositionStrategy=always", async () => {
    const content = open(part, { updatePositionStrategy: "always" }, MIDDLE);
    await waitFor(() => {
      expect(placedByPopper(content)).toBe(true);
    });
    const before = Number.parseFloat(content.style.left);

    place(part.trigger(), { ...MIDDLE, x: MIDDLE.x + 100 });

    await waitFor(() => {
      expect(Number.parseFloat(content.style.left)).toBe(before + 100);
    });
  });

  it("does not follow a moved trigger on its own by default", async () => {
    const content = open(part, { avoidCollisions: false }, MIDDLE);
    await waitFor(() => {
      expect(placedByPopper(content)).toBe(true);
    });
    const before = content.style.left;

    place(part.trigger(), { ...MIDDLE, x: MIDDLE.x + 100 });
    await new Promise((done) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(done);
      });
    });

    expect(content.style.left).toBe(before);
  });
});

describe("ContextMenuContent popper props", () => {
  function openAt(x: number, y: number, props: PopperProps): HTMLElement {
    render(
      <ContextMenu>
        <ContextMenuTrigger>Trigger</ContextMenuTrigger>
        <ContextMenuContent side="bottom" {...props}>
          <ContextMenuItem>Body</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByText("Trigger"), {
      clientX: x,
      clientY: y,
    });
    resize();
    return popup();
  }

  it("is placed at the click point, and flips there only when avoidCollisions allows", async () => {
    const stays = openAt(100, 790, { avoidCollisions: false });

    await waitFor(() => {
      expect(placedByPopper(stays)).toBe(true);
    });
    expect(stays).toHaveAttribute("data-side", "bottom");
    expect(Number.parseFloat(stays.style.top)).toBeGreaterThanOrEqual(790);
  });

  it("keeps the object padding of the side it is given, and sticky=always lets the menu leave a zero-width point", async () => {
    const content = openAt(0, 300, {
      collisionPadding: { left: 40 },
      sticky: "always",
    });

    await waitFor(() => {
      expect(placedByPopper(content)).toBe(true);
    });
    expect(Number.parseFloat(content.style.left)).toBe(40);
  });
});

describe("PopoverAnchor virtualRef", () => {
  it("places the content against whatever the ref measures", async () => {
    const virtual = {
      current: {
        getBoundingClientRect: () => ({
          height: 10,
          width: 10,
          x: 500,
          y: 200,
        }),
      },
    };
    render(
      <Popover open>
        <PopoverAnchor virtualRef={virtual} />
        <PopoverTrigger>Trigger</PopoverTrigger>
        <PopoverContent
          align="start"
          aria-label="Panel"
          avoidCollisions={false}
          side="bottom"
        >
          Body
        </PopoverContent>
      </Popover>,
    );
    place(screen.getByText("Trigger"), { ...MIDDLE, x: 0, y: 0 });
    resize();

    await waitFor(() => {
      expect(Number.parseFloat(popup().style.left)).toBe(500);
    });
    expect(Number.parseFloat(popup().style.top)).toBe(214);
  });
});

/** A popover held open, with the trigger it hangs from. */
function popover(
  props: PopperProps & { ref?: React.Ref<HTMLDivElement> } = {},
): React.ReactElement {
  return (
    <Popover open>
      <PopoverTrigger>Trigger</PopoverTrigger>
      <PopoverContent aria-label="Panel" side="bottom" {...props}>
        Body
      </PopoverContent>
    </Popover>
  );
}

/** Two animation frames: long enough for a loop that runs once per frame to act. */
const frames = (): Promise<void> =>
  new Promise((done) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        done();
      });
    });
  });

const leftOf = (): number => Number.parseFloat(popup().style.left);

/** A panel that clips and scrolls what it holds, like `overflow: auto`. */
function scroller(rect: Rect): HTMLElement {
  const element = document.createElement("div");
  element.style.overflow = "auto";
  document.body.append(element);
  place(element, rect);
  Object.defineProperty(element, "clientHeight", { value: rect.height });
  Object.defineProperty(element, "clientWidth", { value: rect.width });
  return element;
}

const PANEL: Rect = { height: 200, width: 300, x: 0, y: 100 };
const INSIDE_PANEL: Rect = { height: 20, width: 50, x: 50, y: 150 };

describe("hideWhenDetached and the clipping ancestors of the trigger", () => {
  it.each([
    {
      hides: true,
      name: "a trigger that scrolled out of its overflow parent",
      panelPosition: "",
      triggerPosition: "static",
    },
    {
      hides: false,
      name: "a fixed trigger, which its parent does not clip",
      panelPosition: "",
      triggerPosition: "fixed",
    },
    {
      hides: false,
      name: "an absolute trigger in a parent that is not positioned",
      panelPosition: "",
      triggerPosition: "absolute",
    },
    {
      hides: true,
      name: "an absolute trigger in a positioned parent",
      panelPosition: "relative",
      triggerPosition: "absolute",
    },
  ])("$name", async ({ hides, panelPosition, triggerPosition }) => {
    const panel = scroller(PANEL);
    panel.style.position = panelPosition;
    render(popover({ hideWhenDetached: true }), { container: panel });
    const trigger = screen.getByText("Trigger");
    trigger.style.position = triggerPosition;
    place(trigger, INSIDE_PANEL);
    resize();
    await waitFor(() => {
      expect(placedByPopper(popup())).toBe(true);
    });
    expect(popup().style.visibility).toBe("");

    place(trigger, { ...INSIDE_PANEL, y: 400 });
    resize();

    await waitFor(() => {
      expect(Number.parseFloat(popup().style.top)).toBe(424);
    });
    expect(popup().style.visibility).toBe(hides ? "hidden" : "");
    panel.remove();
  });

  it("shows the popup again once the trigger scrolls back into its parent", async () => {
    const panel = scroller(PANEL);
    render(popover({ hideWhenDetached: true }), { container: panel });
    const trigger = screen.getByText("Trigger");
    place(trigger, { ...INSIDE_PANEL, y: 400 });
    resize();
    await waitFor(() => {
      expect(popup().style.visibility).toBe("hidden");
    });

    place(trigger, INSIDE_PANEL);
    fireEvent.scroll(panel);

    await waitFor(() => {
      expect(popup().style.visibility).toBe("");
    });
    panel.remove();
  });
});

/** Simulate Blink serializing a fractional write to six significant digits. */
function normalizePosition(element: HTMLDivElement | null): void {
  if (!element) return;
  const { style } = element;
  const set = style.setProperty.bind(style);
  vi.spyOn(style, "setProperty").mockImplementation((name, value, priority) => {
    const serialized =
      name === "left" && value === "24.203125px" ? "24.2031px" : value;
    set(name, serialized, priority);
  });
}

describe("fractional position ownership", () => {
  it.each(["position change", "engine shutdown"])(
    "restores the SDK coordinate after %s when CSSOM normalizes the write",
    (release) => {
      const position = { x: 24.203125, y: 100 };

      function Panel({ subpixel }: { subpixel: boolean }) {
        const { ref } = usePopper(
          {
            align: "start",
            anchor: position,
            side: "bottom",
            sideOffset: 0,
            subpixel,
          },
          0,
          normalizePosition,
        );
        return (
          <div data-side="bottom" ref={ref} style={{ left: "24px" }}>
            Popup
          </div>
        );
      }

      const view = render(<Panel subpixel />);
      const element = screen.getByText("Popup");
      expect(element.style.getPropertyValue("left")).toBe("24.2031px");
      expect(placedByPopper(element)).toBe(true);
      resize();

      if (release === "position change") {
        position.x = 24;
        resize();
      } else {
        view.rerender(<Panel subpixel={false} />);
      }

      expect(element.style.getPropertyValue("left")).toBe("24px");
      expect(placedByPopper(element)).toBe(false);
    },
  );
});

describe("the ref a content part hands to the popper", () => {
  /** A popover whose ref is a new function on every render, as an inline ref is. */
  function Panel({
    onRef,
    tick,
  }: {
    onRef: (node: HTMLElement | null) => void;
    tick: number;
  }): React.ReactElement {
    return (
      <div data-tick={tick}>
        {popover({
          hideWhenDetached: true,
          ref: (node) => {
            onRef(node);
          },
        })}
      </div>
    );
  }

  it("builds the engine once when the caller passes a new inline ref on every render", () => {
    const observe = vi.spyOn(MutationObserver.prototype, "observe");
    /** The engine watches the attributes it writes; each build starts one watch. */
    const enginesBuilt = (): number =>
      observe.mock.calls.filter(([, options]) =>
        options?.attributeFilter?.includes("data-side"),
      ).length;
    const seen: (HTMLElement | null)[] = [];
    const view = render(
      <Panel
        onRef={(node) => {
          seen.push(node);
        }}
        tick={0}
      />,
    );
    expect(enginesBuilt()).toBe(1);

    view.rerender(
      <Panel
        onRef={(node) => {
          seen.push(node);
        }}
        tick={1}
      />,
    );
    view.rerender(
      <Panel
        onRef={(node) => {
          seen.push(node);
        }}
        tick={2}
      />,
    );

    expect(enginesBuilt()).toBe(1);
    observe.mockRestore();
  });

  it("keeps a hidden popup's state when the caller passes a new inline ref on every render", async () => {
    const received: (HTMLElement | null)[] = [];
    const onRef = (node: HTMLElement | null): void => {
      received.push(node);
    };
    const view = render(<Panel onRef={onRef} tick={0} />);
    const trigger = screen.getByText("Trigger");
    place(trigger, { ...MIDDLE, y: -100 });
    resize();
    await waitFor(() => {
      expect(popup().style.visibility).toBe("hidden");
    });

    place(trigger, MIDDLE);
    view.rerender(<Panel onRef={onRef} tick={1} />);

    await waitFor(() => {
      expect(popup().style.visibility).toBe("");
    });
  });

  it("hands the popup to the ref of the latest render, and null to the one before", () => {
    const received: (HTMLElement | null)[] = [];
    const onRef = (node: HTMLElement | null): void => {
      received.push(node);
    };
    const view = render(<Panel onRef={onRef} tick={0} />);
    const element = popup();
    received.length = 0;

    view.rerender(<Panel onRef={onRef} tick={1} />);

    expect(received).toEqual([null, element]);
  });
});

describe("handing the popup back to ui-sdk", () => {
  it("shows the popup and gives up the placement once the popper props return to their defaults", async () => {
    const view = render(popover({ hideWhenDetached: true }));
    place(screen.getByText("Trigger"), { ...MIDDLE, y: -100 });
    resize();
    await waitFor(() => {
      expect(popup().style.visibility).toBe("hidden");
    });

    view.rerender(popover());

    await waitFor(() => {
      expect(popup().style.visibility).toBe("");
    });
    expect(popup().style.pointerEvents).toBe("");
    expect(placedByPopper(popup())).toBe(false);
  });

  it("leaves what ui-sdk wrote to the popup before the popper took over in its place", async () => {
    const view = render(popover({ avoidCollisions: false }));
    place(screen.getByText("Trigger"), MIDDLE);
    popup().style.setProperty("--available-width", "123px");
    resize();
    await waitFor(() => {
      expect(placedByPopper(popup())).toBe(true);
    });
    expect(popup().style.getPropertyValue("--available-width")).not.toBe(
      "123px",
    );

    view.rerender(popover());

    await waitFor(() => {
      expect(placedByPopper(popup())).toBe(false);
    });
    expect(popup().style.getPropertyValue("--available-width")).toBe("123px");
  });
});

describe("following the anchor", () => {
  it("places the popup again when a parent of the trigger scrolls", async () => {
    const panel = scroller(PANEL);
    render(popover({ avoidCollisions: false }), { container: panel });
    const trigger = screen.getByText("Trigger");
    place(trigger, INSIDE_PANEL);
    resize();
    await waitFor(() => {
      expect(placedByPopper(popup())).toBe(true);
    });
    const before = Number.parseFloat(popup().style.top);

    place(trigger, { ...INSIDE_PANEL, y: INSIDE_PANEL.y + 30 });
    fireEvent.scroll(panel);

    await waitFor(() => {
      expect(Number.parseFloat(popup().style.top)).toBe(before + 30);
    });
    panel.remove();
  });

  it("does not place the popup again for a scroll inside the popup itself", async () => {
    render(popover({ avoidCollisions: false }));
    const trigger = screen.getByText("Trigger");
    place(trigger, MIDDLE);
    resize();
    await waitFor(() => {
      expect(placedByPopper(popup())).toBe(true);
    });
    const before = Number.parseFloat(popup().style.top);

    place(trigger, { ...MIDDLE, y: MIDDLE.y + 30 });
    fireEvent.scroll(popup());
    await frames();
    expect(Number.parseFloat(popup().style.top)).toBe(before);

    fireEvent.scroll(document);
    await waitFor(() => {
      expect(Number.parseFloat(popup().style.top)).toBe(before + 30);
    });
  });

  it("starts following every frame when updatePositionStrategy becomes always, and stops when it goes back", async () => {
    const view = render(popover({ avoidCollisions: false }));
    const trigger = screen.getByText("Trigger");
    place(trigger, MIDDLE);
    resize();
    await waitFor(() => {
      expect(placedByPopper(popup())).toBe(true);
    });
    const before = leftOf();

    view.rerender(
      popover({ avoidCollisions: false, updatePositionStrategy: "always" }),
    );
    place(trigger, { ...MIDDLE, x: MIDDLE.x + 100 });
    await waitFor(() => {
      expect(leftOf()).toBe(before + 100);
    });

    view.rerender(popover({ avoidCollisions: false }));
    place(trigger, { ...MIDDLE, x: MIDDLE.x + 200 });
    await frames();
    expect(leftOf()).toBe(before + 100);
  });
});

describe("SelectContent with position item-aligned", () => {
  it("is not placed by the popper for a per-side collisionPadding", async () => {
    render(
      <Select open>
        <SelectTrigger>
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent collisionPadding={{ top: 8 }} position="item-aligned">
          <SelectItem value="a">Body</SelectItem>
        </SelectContent>
      </Select>,
    );
    place(screen.getByRole("combobox"), MIDDLE);
    resize();
    await frames();

    expect(placedByPopper(popup())).toBe(false);
  });
});

describe("a submenu's default side", () => {
  function openSub(direction: "ltr" | "rtl"): HTMLElement {
    render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Trigger</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuSub defaultOpen>
            <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
            <DropdownMenuSubContent
              avoidCollisions={false}
              style={{ direction }}
            >
              <DropdownMenuItem>Nested</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    place(screen.getByText("More"), MIDDLE);
    resize();
    const sub = screen
      .getByText("Nested")
      .closest<HTMLElement>("[data-material]");
    if (!sub) {
      throw new Error("the submenu is not open");
    }
    return sub;
  }

  it("is the right side, as ui-sdk opens it", async () => {
    const sub = openSub("ltr");

    await waitFor(() => {
      expect(placedByPopper(sub)).toBe(true);
    });
    expect(sub).toHaveAttribute("data-side", "right");
  });

  it("is the left side when the reading direction is right to left", async () => {
    const sub = openSub("rtl");

    await waitFor(() => {
      expect(placedByPopper(sub)).toBe(true);
    });
    expect(sub).toHaveAttribute("data-side", "left");
  });
});

describe("the default side of a menubar's menus", () => {
  function openBar(orientation: "horizontal" | "vertical"): HTMLElement {
    render(
      <Menubar aria-label="Bar" orientation={orientation} value="file">
        <MenubarMenu value="file">
          <MenubarTrigger>Trigger</MenubarTrigger>
          <MenubarContent avoidCollisions={false}>
            <MenubarItem>Body</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );
    place(screen.getByText("Trigger"), MIDDLE);
    resize();
    return popup();
  }

  it("is below the trigger in a horizontal bar", async () => {
    const content = openBar("horizontal");

    await waitFor(() => {
      expect(placedByPopper(content)).toBe(true);
    });
    expect(content).toHaveAttribute("data-side", "bottom");
  });

  it("is beside the trigger in a vertical bar, as ui-sdk opens it", async () => {
    const content = openBar("vertical");

    await waitFor(() => {
      expect(placedByPopper(content)).toBe(true);
    });
    expect(content).toHaveAttribute("data-side", "right");
  });
});
