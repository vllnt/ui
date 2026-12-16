import { fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Calendar } from "./calendar";
import type { DateRange } from "./calendar-matchers";

const NOVEMBER = new Date(2026, 10, 1);
const nov = (date: number) => new Date(2026, 10, date);

/** A day of the month the test shows, by its number. */
const day = (date: number) => {
  const isoDate = `2026-11-${String(date).padStart(2, "0")}`;
  const cell = document.querySelector<HTMLElement>(
    `[data-value="${isoDate}"]:not([aria-hidden])`,
  );
  if (!cell) {
    throw new Error(`No day ${isoDate} shows.`);
  }
  return cell;
};

/** The numbers of the days with `aria-selected` set. */
const selectedDays = () =>
  Array.from({ length: 30 }, (_, index) => index + 1).filter(
    (date) => day(date).getAttribute("aria-selected") === "true",
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 26, 9));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Calendar single selection", () => {
  it("reports the selected day again when required", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        onSelect={onSelect}
        required
        selected={nov(5)}
      />,
    );
    fireEvent.click(day(5));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0]?.[0]).toEqual(nov(5));
    expect(onSelect.mock.calls[0]?.[1]).toEqual(nov(5));
  });

  it("reports an empty selection when the selected day is pressed", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        onSelect={onSelect}
        selected={nov(5)}
      />,
    );
    fireEvent.click(day(5));
    expect(onSelect.mock.calls[0]?.[0]).toBeUndefined();
    expect(onSelect.mock.calls[0]?.[1]).toEqual(nov(5));
  });
});

describe("Calendar multiple selection", () => {
  it("starts over with the pressed day once max days are selected", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        max={2}
        mode="multiple"
        onSelect={onSelect}
        selected={[nov(5), nov(6)]}
      />,
    );
    fireEvent.click(day(7));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0]?.[0]).toEqual([nov(7)]);
    expect(onSelect.mock.calls[0]?.[1]).toEqual(nov(7));
  });

  it("removes a day below max days as usual", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        max={2}
        mode="multiple"
        onSelect={onSelect}
        selected={[nov(5), nov(6)]}
      />,
    );
    fireEvent.click(day(6));
    expect(onSelect.mock.calls[0]?.[0]).toEqual([nov(5)]);
  });

  it("reports an empty list when the last day is removed", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="multiple"
        onSelect={onSelect}
        selected={[nov(5)]}
      />,
    );
    fireEvent.click(day(5));
    expect(onSelect.mock.calls[0]?.[0]).toEqual([]);
  });

  it("reports nothing when a press would go below min days", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        min={1}
        mode="multiple"
        onSelect={onSelect}
        selected={[nov(5)]}
      />,
    );
    fireEvent.click(day(5));
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(day(6));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("reports nothing when the last day of a required selection is pressed", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="multiple"
        onSelect={onSelect}
        required
        selected={[nov(5)]}
      />,
    );
    fireEvent.click(day(5));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("reports the pressed day that was added or removed", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="multiple"
        onSelect={onSelect}
        selected={[nov(5)]}
      />,
    );
    fireEvent.click(day(8));
    expect(onSelect.mock.calls[0]?.[1]).toEqual(nov(8));
    fireEvent.click(day(5));
    expect(onSelect.mock.calls[1]?.[1]).toEqual(nov(5));
  });
});

describe("Calendar range selection", () => {
  it("reports both ends on the first press when min is unset", () => {
    const onSelect = vi.fn();
    render(
      <Calendar defaultMonth={NOVEMBER} mode="range" onSelect={onSelect} />,
    );
    fireEvent.click(day(10));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0]?.[0]).toEqual({
      from: nov(10),
      to: nov(10),
    });
    expect(onSelect.mock.calls[0]?.[1]).toEqual(nov(10));
  });

  it("reports only the start on the first press when min asks for nights", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        min={2}
        mode="range"
        onSelect={onSelect}
      />,
    );
    fireEvent.click(day(10));
    const [range] = onSelect.mock.calls[0] ?? [];
    expect(range).toStrictEqual({ from: nov(10), to: undefined });
  });

  it.each([
    ["inside the range", 12, { from: nov(10), to: nov(12) }],
    ["just after the start", 11, { from: nov(10), to: nov(11) }],
    ["before the start", 8, { from: nov(8), to: nov(14) }],
    ["after the end", 16, { from: nov(10), to: nov(16) }],
    ["on the start", 10, { from: nov(10), to: nov(10) }],
    ["on the end", 14, { from: nov(14), to: nov(14) }],
  ])("moves an edge when a day %s is pressed", (_place, pressed, expected) => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        onSelect={onSelect}
        selected={{ from: nov(10), to: nov(14) }}
      />,
    );
    fireEvent.click(day(pressed));
    expect(onSelect.mock.calls[0]?.[0]).toEqual(expected);
    expect(onSelect.mock.calls[0]?.[1]).toEqual(nov(pressed));
  });

  it.each([
    ["before the start", 8, { from: nov(8), to: nov(10) }],
    ["after the start", 12, { from: nov(10), to: nov(12) }],
    ["on the start", 10, { from: nov(10), to: nov(10) }],
  ])("closes an open range with a day %s", (_place, pressed, expected) => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        onSelect={onSelect}
        selected={{ from: nov(10) }}
      />,
    );
    fireEvent.click(day(pressed));
    expect(onSelect.mock.calls[0]?.[0]).toEqual(expected);
  });

  it("clears the range when its only day is pressed", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        onSelect={onSelect}
        selected={{ from: nov(10), to: nov(10) }}
      />,
    );
    fireEvent.click(day(10));
    expect(onSelect.mock.calls[0]?.[0]).toBeUndefined();
  });

  it("keeps the range when required and its only day is pressed", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        onSelect={onSelect}
        required
        selected={{ from: nov(10), to: nov(10) }}
      />,
    );
    fireEvent.click(day(10));
    expect(onSelect.mock.calls[0]?.[0]).toEqual({
      from: nov(10),
      to: nov(10),
    });
  });

  it("starts over with the pressed day when a range goes past max nights", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        max={3}
        mode="range"
        onSelect={onSelect}
        selected={{ from: nov(10) }}
      />,
    );
    fireEvent.click(day(14));
    const [range, pressed] = onSelect.mock.calls[0] ?? [];
    expect(range).toStrictEqual({ from: nov(14), to: undefined });
    expect(pressed).toEqual(nov(14));
    fireEvent.click(day(13));
    expect(onSelect.mock.calls[1]?.[0]).toEqual({
      from: nov(10),
      to: nov(13),
    });
  });

  it("starts over with the pressed day when a range is shorter than min nights", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        min={2}
        mode="range"
        onSelect={onSelect}
        selected={{ from: nov(10) }}
      />,
    );
    fireEvent.click(day(11));
    const [range] = onSelect.mock.calls[0] ?? [];
    expect(range).toStrictEqual({ from: nov(11), to: undefined });
    fireEvent.click(day(12));
    expect(onSelect.mock.calls[1]?.[0]).toEqual({
      from: nov(10),
      to: nov(12),
    });
  });

  it("starts over with the pressed day when a range holds a disabled day and excludeDisabled is set", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={nov(12)}
        excludeDisabled
        mode="range"
        onSelect={onSelect}
        selected={{ from: nov(10) }}
      />,
    );
    fireEvent.click(day(14));
    const [range] = onSelect.mock.calls[0] ?? [];
    expect(range).toStrictEqual({ from: nov(14), to: undefined });
    fireEvent.click(day(11));
    expect(onSelect.mock.calls[1]?.[0]).toEqual({
      from: nov(10),
      to: nov(11),
    });
  });

  it("keeps a range over a disabled day without excludeDisabled", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={nov(12)}
        mode="range"
        onSelect={onSelect}
        selected={{ from: nov(10) }}
      />,
    );
    fireEvent.click(day(14));
    expect(onSelect.mock.calls[0]?.[0]).toEqual({
      from: nov(10),
      to: nov(14),
    });
  });

  it("shows the day of an open range as selected, and as neither start, middle nor end", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        modifiersClassNames={{
          range_end: "is-end",
          range_middle: "is-middle",
          range_start: "is-start",
        }}
        selected={{ from: nov(10) }}
      />,
    );
    expect(selectedDays()).toEqual([10]);
    expect(day(10).className).not.toContain("is-start");
    expect(day(10).className).not.toContain("is-middle");
    expect(day(10).className).not.toContain("is-end");
  });

  it.each([
    {
      expected: { 10: "", 11: "", 12: "" },
      name: "an open range",
      selected: { from: nov(10) },
    },
    {
      expected: { 10: "c-start", 11: "c-middle", 12: "c-end" },
      name: "a complete range",
      selected: { from: nov(10), to: nov(12) },
    },
  ])(
    "puts the range_start, range_middle and range_end class names of classNames on the days of $name as the range modifiers do",
    ({ expected, selected }) => {
      render(
        <Calendar
          classNames={{
            range_end: "c-end",
            range_middle: "c-middle",
            range_start: "c-start",
          }}
          defaultMonth={NOVEMBER}
          mode="range"
          selected={selected}
        />,
      );
      const marks = Object.fromEntries(
        [10, 11, 12].map((number) => [
          number,
          day(number)
            .className.split(" ")
            .filter((name) => name.startsWith("c-"))
            .join(" "),
        ]),
      );
      expect(marks).toEqual(expected);
    },
  );

  it("marks the start, middle and end of a complete range", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        modifiersClassNames={{
          range_end: "is-end",
          range_middle: "is-middle",
          range_start: "is-start",
        }}
        selected={{ from: nov(10), to: nov(12) }}
      />,
    );
    expect(day(10).className).toContain("is-start");
    expect(day(11).className).toContain("is-middle");
    expect(day(12).className).toContain("is-end");
  });

  it("starts a new range from any pressed day when resetOnSelect is set and the range is complete", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        onSelect={onSelect}
        resetOnSelect
        selected={{ from: nov(10), to: nov(14) }}
      />,
    );
    fireEvent.click(day(12));
    fireEvent.click(day(20));
    fireEvent.click(day(5));
    expect(onSelect.mock.calls[0]?.[0]).toStrictEqual({
      from: nov(12),
      to: undefined,
    });
    expect(onSelect.mock.calls[1]?.[0]).toStrictEqual({
      from: nov(20),
      to: undefined,
    });
    expect(onSelect.mock.calls[2]?.[0]).toStrictEqual({
      from: nov(5),
      to: undefined,
    });
  });

  it("moves an edge of a complete range when resetOnSelect is off", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        onSelect={onSelect}
        resetOnSelect={false}
        selected={{ from: nov(10), to: nov(14) }}
      />,
    );
    fireEvent.click(day(20));
    expect(onSelect.mock.calls[0]?.[0]).toEqual({
      from: nov(10),
      to: nov(20),
    });
  });

  it("starts a range with its first day only when resetOnSelect is set, and closes an open one", () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        onSelect={onSelect}
        resetOnSelect
      />,
    );
    fireEvent.click(day(10));
    expect(onSelect.mock.calls[0]?.[0]).toStrictEqual({
      from: nov(10),
      to: undefined,
    });
    rerender(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        onSelect={onSelect}
        resetOnSelect
        selected={{ from: nov(10) }}
      />,
    );
    fireEvent.click(day(14));
    expect(onSelect.mock.calls[1]?.[0]).toEqual({
      from: nov(10),
      to: nov(14),
    });
  });

  it("clears a one-day range on its day with resetOnSelect, unless required", () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        onSelect={onSelect}
        resetOnSelect
        selected={{ from: nov(10), to: nov(10) }}
      />,
    );
    fireEvent.click(day(10));
    expect(onSelect.mock.calls[0]?.[0]).toBeUndefined();
    rerender(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        onSelect={onSelect}
        required
        resetOnSelect
        selected={{ from: nov(10), to: nov(10) }}
      />,
    );
    fireEvent.click(day(10));
    expect(onSelect.mock.calls[1]?.[0]).toStrictEqual({
      from: nov(10),
      to: undefined,
    });
  });

  it("skips min and max when resetOnSelect starts a range", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        min={2}
        mode="range"
        onSelect={onSelect}
        resetOnSelect
        selected={{ from: nov(10), to: nov(12) }}
      />,
    );
    fireEvent.click(day(20));
    expect(onSelect.mock.calls[0]?.[0]).toStrictEqual({
      from: nov(20),
      to: undefined,
    });
  });

  it("does not put resetOnSelect on the page", () => {
    const { container } = render(
      <Calendar defaultMonth={NOVEMBER} mode="range" resetOnSelect />,
    );
    expect(container.innerHTML.toLowerCase()).not.toContain("resetonselect");
  });

  it("starts a range from a controlled range with only an end when required", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        onSelect={onSelect}
        required
        selected={{ from: undefined, to: nov(14) }}
      />,
    );
    fireEvent.click(day(10));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0]?.[0]).toEqual({
      from: nov(10),
      to: nov(10),
    });
  });

  it("marks the day of an open range data-range-start and data-range-end, though no range modifier is set", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        selected={{ from: nov(10) }}
      />,
    );
    expect(day(10)).toHaveAttribute("data-range-start");
    expect(day(10)).toHaveAttribute("data-range-end");
    expect(day(10)).toHaveAttribute("aria-selected", "true");
    expect(day(11)).not.toHaveAttribute("data-range-start");
    expect(day(11)).not.toHaveAttribute("data-range-end");
  });

  it("accepts an open range typed with an explicit undefined end", () => {
    const open: DateRange = { from: nov(10), to: undefined };
    render(<Calendar defaultMonth={NOVEMBER} mode="range" selected={open} />);
    expect(selectedDays()).toEqual([10]);
  });

  it("does not clear a range with Escape", () => {
    const onSelect = vi.fn();
    render(
      <Calendar defaultMonth={NOVEMBER} mode="range" onSelect={onSelect} />,
    );
    fireEvent.click(day(10));
    onSelect.mockClear();
    fireEvent.keyDown(day(10), { key: "Escape" });
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("Calendar onSelect modifiers", () => {
  it("describes the pressed day as it was before the press", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        modifiers={{ booked: nov(12) }}
        onSelect={onSelect}
        selected={nov(5)}
      />,
    );
    fireEvent.click(day(12));
    const [selected, triggerDate, modifiers, event] =
      onSelect.mock.calls[0] ?? [];
    expect(selected).toEqual(nov(12));
    expect(triggerDate).toEqual(nov(12));
    expect(modifiers).toMatchObject({
      booked: true,
      selected: false,
      today: false,
    });
    expect(event).toBeInstanceOf(Event);
    fireEvent.click(day(5));
    expect(onSelect.mock.calls[1]?.[2]).toMatchObject({ selected: true });
  });

  it("describes a pressed range day as it was before the press", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        onSelect={onSelect}
        selected={{ from: nov(10), to: nov(14) }}
      />,
    );
    fireEvent.click(day(12));
    expect(onSelect.mock.calls[0]?.[2]).toMatchObject({
      range_end: false,
      range_middle: true,
      range_start: false,
      selected: true,
    });
    fireEvent.click(day(10));
    expect(onSelect.mock.calls[1]?.[2]).toMatchObject({
      range_middle: false,
      range_start: true,
    });
    fireEvent.click(day(16));
    expect(onSelect.mock.calls[2]?.[2]).toMatchObject({
      range_middle: false,
      selected: false,
    });
  });

  it("describes the day of an open range as selected, and as neither start, middle nor end", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        onSelect={onSelect}
        selected={{ from: nov(10) }}
      />,
    );
    fireEvent.click(day(10));
    expect(onSelect.mock.calls[0]?.[2]).toMatchObject({
      range_end: false,
      range_middle: false,
      range_start: false,
      selected: true,
    });
  });

  it.each([
    ["Pacific/Kiritimati", 27, 26],
    ["Pacific/Pago_Pago", 26, 27],
  ])(
    "reads today in the %s time zone",
    (timeZone, todayNumber, otherNumber) => {
      vi.setSystemTime(new Date("2026-11-26T23:30:00Z"));
      const onSelect = vi.fn();
      render(
        <Calendar
          defaultMonth={NOVEMBER}
          mode="single"
          onSelect={onSelect}
          timeZone={timeZone}
        />,
      );
      expect(day(todayNumber).getAttribute("aria-current")).toBe("date");
      expect(day(otherNumber).hasAttribute("aria-current")).toBe(false);
      fireEvent.click(day(todayNumber));
      fireEvent.click(day(otherNumber));
      expect(onSelect.mock.calls[0]?.[2]).toMatchObject({ today: true });
      expect(onSelect.mock.calls[1]?.[2]).toMatchObject({ today: false });
    },
  );

  it("takes the today prop over the time zone", () => {
    vi.setSystemTime(new Date("2026-11-26T23:30:00Z"));
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        onSelect={onSelect}
        timeZone="Pacific/Kiritimati"
        today={nov(3)}
      />,
    );
    fireEvent.click(day(3));
    fireEvent.click(day(27));
    expect(onSelect.mock.calls[0]?.[2]).toMatchObject({ today: true });
    expect(onSelect.mock.calls[1]?.[2]).toMatchObject({ today: false });
  });

  it("describes a pressed multiple day as it was before the press", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="multiple"
        onSelect={onSelect}
        selected={[nov(5)]}
      />,
    );
    fireEvent.click(day(8));
    expect(onSelect.mock.calls[0]?.[2]).toMatchObject({ selected: false });
    fireEvent.click(day(5));
    expect(onSelect.mock.calls[1]?.[2]).toMatchObject({ selected: true });
  });
});

describe("Calendar without onSelect", () => {
  it("keeps its own single selection", () => {
    const { rerender } = render(
      <Calendar defaultMonth={NOVEMBER} mode="single" selected={nov(5)} />,
    );
    expect(selectedDays()).toEqual([5]);
    fireEvent.click(day(8));
    expect(selectedDays()).toEqual([8]);
    fireEvent.click(day(8));
    expect(selectedDays()).toEqual([]);
    fireEvent.click(day(9));
    rerender(
      <Calendar defaultMonth={NOVEMBER} mode="single" selected={nov(20)} />,
    );
    expect(selectedDays()).toEqual([9]);
  });

  it("keeps its own multiple selection", () => {
    render(<Calendar defaultMonth={NOVEMBER} mode="multiple" />);
    fireEvent.click(day(6));
    fireEvent.click(day(7));
    expect(selectedDays()).toEqual([6, 7]);
    fireEvent.click(day(6));
    expect(selectedDays()).toEqual([7]);
  });

  it("keeps its own range", () => {
    render(<Calendar defaultMonth={NOVEMBER} mode="range" />);
    fireEvent.click(day(10));
    expect(selectedDays()).toEqual([10]);
    fireEvent.click(day(14));
    expect(selectedDays()).toEqual([10, 11, 12, 13, 14]);
    fireEvent.click(day(12));
    expect(selectedDays()).toEqual([10, 11, 12]);
  });

  it("follows the parent when it gives onSelect", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        onSelect={vi.fn()}
        selected={nov(5)}
      />,
    );
    fireEvent.click(day(8));
    expect(selectedDays()).toEqual([5]);
  });
});
