import { act, fireEvent, render, screen } from "@testing-library/react";
import { rovingTarget } from "@vllnt/ui-core/list";
import { describe, expect, it } from "vitest";

import { moveRovingFocus, type RovingFocusOptions } from "./roving-focus";

function Toolbar() {
  return (
    <div
      onKeyDown={(event) => {
        moveRovingFocus(event, "button");
      }}
      role="toolbar"
      tabIndex={-1}
    >
      <button type="button">One</button>
      <button aria-disabled="true" type="button">
        Two
      </button>
      <button type="button">Three</button>
    </div>
  );
}

describe("moveRovingFocus", () => {
  it("skips aria-disabled items", () => {
    render(<Toolbar />);
    const one = screen.getByRole("button", { name: "One" });
    act(() => {
      one.focus();
    });
    fireEvent.keyDown(one, { key: "ArrowRight" });
    expect(screen.getByRole("button", { name: "Three" })).toHaveFocus();
  });

  it("lets focus leave an aria-disabled item that currently holds it", () => {
    render(<Toolbar />);
    const two = screen.getByRole("button", { name: "Two" });
    act(() => {
      two.focus();
    });
    fireEvent.keyDown(two, { key: "ArrowRight" });
    expect(screen.getByRole("button", { name: "Three" })).toHaveFocus();
    act(() => {
      two.focus();
    });
    fireEvent.keyDown(two, { key: "ArrowLeft" });
    expect(screen.getByRole("button", { name: "One" })).toHaveFocus();
  });
});

type GroupProps = {
  enabled: readonly boolean[];
  onResult?: (result?: HTMLElement) => void;
  options: RovingFocusOptions;
};

function Group({ enabled, onResult, options }: GroupProps) {
  return (
    <div
      onKeyDown={(event) => {
        const moved = moveRovingFocus(event, "button", options);
        onResult?.(moved);
      }}
      role="toolbar"
      tabIndex={-1}
    >
      {enabled.map((isEnabled, index) => (
        <button
          aria-disabled={isEnabled ? undefined : "true"}
          key={`item-${String(index)}`}
          type="button"
        >
          {`Item ${String(index)}`}
        </button>
      ))}
    </div>
  );
}

describe("moveRovingFocus Home and End", () => {
  it.each([
    { from: "Item 0", key: "Home", to: "Item 1" },
    { from: "Item 0", key: "End", to: "Item 2" },
    { from: "Item 3", key: "Home", to: "Item 1" },
    { from: "Item 3", key: "End", to: "Item 2" },
    { from: "Item 1", key: "Home", to: "Item 1" },
    { from: "Item 2", key: "End", to: "Item 2" },
  ])(
    "$key from $from goes to $to when items 0 and 3 are disabled",
    ({ from, key, to }) => {
      render(<Group enabled={[false, true, true, false]} options={{}} />);
      const start = screen.getByRole("button", { name: from });
      act(() => {
        start.focus();
      });
      fireEvent.keyDown(start, { key });
      expect(screen.getByRole("button", { name: to })).toHaveFocus();
    },
  );

  it("stays on the focused item when no item is enabled", () => {
    render(<Group enabled={[false, false]} options={{}} />);
    const last = screen.getByRole("button", { name: "Item 1" });
    act(() => {
      last.focus();
    });
    fireEvent.keyDown(last, { key: "Home" });
    expect(last).toHaveFocus();
  });
});

describe("moveRovingFocus at an edge", () => {
  it("stops the default action when a key applies but focus stays", () => {
    render(<Group enabled={[true, true]} options={{ loop: false }} />);
    const last = screen.getByRole("button", { name: "Item 1" });
    act(() => {
      last.focus();
    });
    expect(fireEvent.keyDown(last, { key: "ArrowRight" })).toBe(false);
    expect(last).toHaveFocus();
  });

  it("leaves the default action alone for a key that does not apply", () => {
    render(<Group enabled={[true, true]} options={{ loop: false }} />);
    const last = screen.getByRole("button", { name: "Item 1" });
    act(() => {
      last.focus();
    });
    expect(fireEvent.keyDown(last, { key: "a" })).toBe(true);
  });
});

const keys = [
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "End",
  "Home",
  "PageDown",
  "PageUp",
  "a",
];

const cases = [
  [true, true, true],
  [true, false, true],
  [false, true, true, false],
  [false, false],
].flatMap((enabled) =>
  (["both", "horizontal", "vertical"] as const).flatMap((orientation) =>
    [true, false].flatMap((loop) =>
      [true, false].map((paged) => ({ enabled, loop, orientation, paged })),
    ),
  ),
);

describe("moveRovingFocus and @vllnt/ui-core/list", () => {
  it.each(cases)(
    "agree on every key for $enabled, $orientation, loop $loop, paged $paged",
    ({ enabled, loop, orientation, paged }) => {
      const pageOptions = paged ? { pageStep: 2 } : {};
      const results: (HTMLElement | undefined)[] = [];
      render(
        <Group
          enabled={enabled}
          onResult={(result) => {
            results.push(result);
          }}
          options={{ loop, orientation, ...pageOptions }}
        />,
      );
      const items = screen.getAllByRole("button");
      const mismatches = items.flatMap((item, current) =>
        keys.flatMap((key) => {
          results.splice(0);
          act(() => {
            item.focus();
          });
          fireEvent.keyDown(item, { key });
          const moved = results.at(-1);
          const web = moved === undefined ? undefined : items.indexOf(moved);
          const core = rovingTarget({
            current,
            enabled,
            key,
            loop,
            orientation,
            ...pageOptions,
          });
          return web === core
            ? []
            : [
                `${key} on ${String(current)}: web ${String(web)}, core ${String(core)}`,
              ];
        }),
      );
      expect(mismatches).toEqual([]);
    },
  );
});
