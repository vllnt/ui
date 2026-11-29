import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Calendar } from "./calendar";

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
const hasDay = (date: number) =>
  document.querySelector(
    `[data-value="2026-11-${String(date).padStart(2, "0")}"]:not([aria-hidden])`,
  ) !== null;
const isDisabled = (element: HTMLElement) =>
  element.getAttribute("aria-disabled") === "true";
const disabledDays = () =>
  Array.from({ length: 30 }, (_, index) => index + 1).filter(
    (date) => hasDay(date) && isDisabled(day(date)),
  );
const nextButton = () =>
  screen.getByRole("button", { name: "Go to the Next Month" });
const previousButton = () =>
  screen.getByRole("button", { name: "Go to the Previous Month" });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 26, 9));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Calendar disabled matchers", () => {
  it("disables the days before a date with { before }", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={{ before: nov(10) }}
        mode="single"
        onSelect={onSelect}
      />,
    );
    expect(isDisabled(day(9))).toBe(true);
    expect(isDisabled(day(10))).toBe(false);
    fireEvent.click(day(9));
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(day(10));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("disables the days after a date with { after }", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={{ after: nov(20) }}
        mode="single"
      />,
    );
    expect(isDisabled(day(21))).toBe(true);
    expect(isDisabled(day(20))).toBe(false);
  });

  it("disables a closed span of days with { from, to }", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={{ from: nov(10), to: nov(12) }}
        mode="single"
      />,
    );
    expect(disabledDays()).toEqual([10, 11, 12]);
  });

  it("disables the weekdays in { dayOfWeek }", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={{ dayOfWeek: [0, 6] }}
        mode="single"
      />,
    );
    expect(disabledDays()).toEqual([1, 7, 8, 14, 15, 21, 22, 28, 29]);
  });

  it("takes one weekday as a number", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={{ dayOfWeek: 1 }}
        mode="single"
      />,
    );
    expect(disabledDays()).toEqual([2, 9, 16, 23, 30]);
  });

  it("disables the days between two dates with { after, before }", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={{ after: nov(5), before: nov(10) }}
        mode="single"
      />,
    );
    expect(disabledDays()).toEqual([6, 7, 8, 9]);
  });

  it("disables the days outside two dates when { before } comes first", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={{ after: nov(26), before: nov(4) }}
        mode="single"
      />,
    );
    expect(disabledDays()).toEqual([1, 2, 3, 27, 28, 29, 30]);
  });

  it("takes a list that mixes every form", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={[
          nov(2),
          [nov(3), nov(4)],
          { before: nov(2) },
          { dayOfWeek: [5] },
          (date) => date.getDate() === 30,
          { from: nov(24), to: nov(25) },
        ]}
        mode="single"
      />,
    );
    expect(disabledDays()).toEqual([1, 2, 3, 4, 6, 13, 20, 24, 25, 27, 30]);
  });

  it("does not throw on a shape it does not know", () => {
    const unknownShape = JSON.parse('{"nonsense":1}');
    expect(() =>
      render(
        <Calendar
          defaultMonth={NOVEMBER}
          disabled={unknownShape}
          mode="single"
        />,
      ),
    ).not.toThrow();
    expect(disabledDays()).toEqual([]);
  });
});

describe("Calendar hidden days", () => {
  it("renders no day for a hidden date and cannot pick it", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        hidden={{ before: nov(10) }}
        mode="single"
      />,
    );
    expect(hasDay(9)).toBe(false);
    expect(hasDay(10)).toBe(true);
    expect(hasDay(30)).toBe(true);
  });

  it("hides the weekdays in { dayOfWeek } and keeps the grid's shape", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        hidden={{ dayOfWeek: [0, 6] }}
        mode="single"
      />,
    );
    expect(hasDay(14)).toBe(false);
    expect(hasDay(16)).toBe(true);
    expect(screen.getAllByRole("row")).toHaveLength(1 + 5);
  });

  it("moves the arrow keys over hidden days", async () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        hidden={{ dayOfWeek: [0, 6] }}
        mode="single"
      />,
    );
    day(13).focus();
    fireEvent.keyDown(day(13), { key: "ArrowRight" });
    await waitFor(() => {
      expect(document.activeElement).toBe(day(16));
    });
    fireEvent.keyDown(day(16), { key: "ArrowLeft" });
    await waitFor(() => {
      expect(document.activeElement).toBe(day(13));
    });
  });
});

describe("Calendar modifiers", () => {
  it("adds the class of each modifier to the days it matches", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        modifiers={{
          booked: [nov(12), nov(13)],
          weekend: { dayOfWeek: [0, 6] },
        }}
        modifiersClassNames={{ booked: "is-booked", weekend: "is-weekend" }}
      />,
    );
    expect(day(12)).toHaveClass("is-booked");
    expect(day(13)).toHaveClass("is-booked");
    expect(day(14)).not.toHaveClass("is-booked");
    expect(day(14)).toHaveClass("is-weekend");
    expect(day(16)).not.toHaveClass("is-weekend");
  });

  it("styles the days a modifier matches", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        modifiers={{ booked: nov(12) }}
        modifiersStyles={{ booked: { color: "rgb(255, 0, 0)" } }}
      />,
    );
    expect(day(12)).toHaveStyle({ color: "rgb(255, 0, 0)" });
    expect(day(13)).not.toHaveStyle({ color: "rgb(255, 0, 0)" });
  });

  it("takes the built-in modifier names", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={nov(3)}
        mode="range"
        modifiersClassNames={{
          disabled: "m-disabled",
          outside: "m-outside",
          range_end: "m-end",
          range_middle: "m-middle",
          range_start: "m-start",
          selected: "m-selected",
          today: "m-today",
        }}
        onSelect={vi.fn()}
        selected={{ from: nov(10), to: nov(12) }}
        weekStartsOn={1}
      />,
    );
    expect(day(10)).toHaveClass("m-start", "m-selected");
    expect(day(11)).toHaveClass("m-middle", "m-selected");
    expect(day(12)).toHaveClass("m-end", "m-selected");
    expect(day(26)).toHaveClass("m-today");
    expect(day(3)).toHaveClass("m-disabled");
    expect(
      document.querySelector('[data-value="2026-10-31"]:not([aria-hidden])'),
    ).toHaveClass("m-outside");
  });
});

describe("Calendar bounds", () => {
  it("stops at startMonth and endMonth", () => {
    render(
      <Calendar
        defaultMonth={new Date(2026, 9, 1)}
        endMonth={new Date(2026, 11, 31)}
        mode="single"
        startMonth={new Date(2026, 9, 1)}
      />,
    );
    expect(
      isDisabled(previousButton()) || previousButton().hasAttribute("disabled"),
    ).toBe(true);
    fireEvent.click(nextButton());
    fireEvent.click(nextButton());
    expect(screen.getByRole("grid", { name: "December 2026" })).toBeVisible();
    expect(
      isDisabled(nextButton()) || nextButton().hasAttribute("disabled"),
    ).toBe(true);
  });

  it("takes fromMonth and toMonth as the same bounds", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        fromMonth={NOVEMBER}
        mode="single"
        toMonth={new Date(2026, 10, 20)}
      />,
    );
    expect(
      isDisabled(previousButton()) || previousButton().hasAttribute("disabled"),
    ).toBe(true);
    expect(
      isDisabled(nextButton()) || nextButton().hasAttribute("disabled"),
    ).toBe(true);
    expect(isDisabled(day(30))).toBe(false);
  });

  it("takes fromYear and toYear as the first and last day of those years", () => {
    render(
      <Calendar
        defaultMonth={new Date(2026, 0, 1)}
        fromYear={2026}
        mode="single"
        toYear={2026}
      />,
    );
    expect(
      isDisabled(previousButton()) || previousButton().hasAttribute("disabled"),
    ).toBe(true);
    Array.from({ length: 11 }).forEach(() => {
      fireEvent.click(nextButton());
    });
    expect(screen.getByRole("grid", { name: "December 2026" })).toBeVisible();
    expect(
      isDisabled(nextButton()) || nextButton().hasAttribute("disabled"),
    ).toBe(true);
  });

  it("hides the days of the month before startMonth, as react-day-picker did", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        startMonth={NOVEMBER}
        weekStartsOn={1}
      />,
    );
    expect(
      document.querySelector('[data-value="2026-10-31"]:not([aria-hidden])'),
    ).toBeNull();
    expect(hasDay(1)).toBe(true);
  });

  it("shows the days of the month before when startMonth is that month", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        startMonth={new Date(2026, 9, 1)}
        weekStartsOn={1}
      />,
    );
    expect(
      document.querySelector('[data-value="2026-10-31"]:not([aria-hidden])'),
    ).not.toBeNull();
  });
});

describe("Calendar selection rules", () => {
  it("keeps the selected day when required", () => {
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
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(day(6));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("stops at max days in multiple mode", () => {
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
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(day(6));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0]?.[0]).toEqual([nov(5)]);
  });

  it("keeps min days in multiple mode", () => {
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

  it("keeps the last day of a required multiple selection", () => {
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

  it("limits a range to max nights", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        max={3}
        mode="range"
        onSelect={onSelect}
      />,
    );
    fireEvent.click(day(10));
    onSelect.mockClear();
    fireEvent.click(day(14));
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(day(13));
    expect(onSelect.mock.calls[0]?.[0]).toEqual({
      from: nov(10),
      to: nov(13),
    });
  });

  it("asks a range for min nights", () => {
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
    onSelect.mockClear();
    fireEvent.click(day(10));
    fireEvent.click(day(11));
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(day(12));
    expect(onSelect.mock.calls[0]?.[0]).toEqual({
      from: nov(10),
      to: nov(12),
    });
  });

  it("refuses a range over disabled days with excludeDisabled", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={nov(12)}
        excludeDisabled
        mode="range"
        onSelect={onSelect}
      />,
    );
    fireEvent.click(day(10));
    onSelect.mockClear();
    fireEvent.click(day(14));
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(day(11));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("allows a range over disabled days without excludeDisabled", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={nov(12)}
        mode="range"
        onSelect={onSelect}
      />,
    );
    fireEvent.click(day(10));
    fireEvent.click(day(14));
    expect(onSelect.mock.calls.at(-1)?.[0]).toEqual({
      from: nov(10),
      to: nov(14),
    });
  });

  it("does not clear an open range with Escape when required", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="range"
        onSelect={onSelect}
        required
      />,
    );
    fireEvent.click(day(10));
    onSelect.mockClear();
    fireEvent.keyDown(day(10), { key: "Escape" });
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("Calendar onSelect arguments", () => {
  it("reports the pressed date and its modifiers after the selection", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        modifiers={{ booked: nov(12) }}
        onSelect={onSelect}
      />,
    );
    fireEvent.click(day(12));
    const [selected, triggerDate, modifiers, event] =
      onSelect.mock.calls[0] ?? [];
    expect(selected).toEqual(nov(12));
    expect(triggerDate).toEqual(nov(12));
    expect(modifiers).toMatchObject({ booked: true, today: false });
    expect(event).toBeInstanceOf(Event);
  });

  it("reports the date that was cleared when a selected day is pressed", () => {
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

  it("reports the date that was added or removed in multiple mode", () => {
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

  it("reports the pressed date of each end of a range", () => {
    const onSelect = vi.fn();
    render(
      <Calendar defaultMonth={NOVEMBER} mode="range" onSelect={onSelect} />,
    );
    fireEvent.click(day(14));
    expect(onSelect.mock.calls.at(-1)?.[1]).toEqual(nov(14));
    fireEvent.click(day(10));
    expect(onSelect.mock.calls.at(-1)?.[0]).toEqual({
      from: nov(10),
      to: nov(14),
    });
    expect(onSelect.mock.calls.at(-1)?.[1]).toEqual(nov(10));
  });
});

describe("Calendar today and locale", () => {
  it("marks the day of the today prop", () => {
    render(<Calendar defaultMonth={NOVEMBER} mode="single" today={nov(3)} />);
    expect(day(3)).toHaveAttribute("aria-current", "date");
    expect(day(26)).not.toHaveAttribute("aria-current");
  });

  it("takes a date-fns style locale object", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        locale={{ code: "fr", options: { weekStartsOn: 1 } }}
      />,
    );
    expect(screen.getByRole("grid", { name: "novembre 2026" })).toBeVisible();
    expect(screen.getAllByRole("columnheader")[0]).toHaveTextContent("lu");
  });

  it("lets weekStartsOn win over the locale object", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        locale={{ code: "fr", options: { weekStartsOn: 1 } }}
        weekStartsOn={0}
      />,
    );
    expect(screen.getAllByRole("columnheader")[0]).toHaveTextContent("di");
  });
});
