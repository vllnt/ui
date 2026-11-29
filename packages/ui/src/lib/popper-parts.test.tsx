import * as React from "react";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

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

import type { PopperProps } from "./use-popper";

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
