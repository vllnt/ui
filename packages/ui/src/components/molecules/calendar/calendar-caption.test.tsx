import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Calendar, type CalendarProps } from "./calendar";

const NOVEMBER = new Date(2026, 10, 1);

const nextButton = () =>
  screen.getByRole("button", { name: "Go to the Next Month" });
const previousButton = () =>
  screen.getByRole("button", { name: "Go to the Previous Month" });
const grids = () => screen.getAllByRole("grid");
const gridNames = () =>
  grids().map((grid) => grid.getAttribute("aria-label") ?? grid.textContent);

/** Picks an option of a select by the text it shows. */
function choose(select: HTMLElement, label: string) {
  const option = within(select).getByRole<HTMLOptionElement>("option", {
    name: label,
  });
  fireEvent.change(select, { target: { value: option.value } });
}

const optionLabels = (select: HTMLElement) =>
  within(select)
    .getAllByRole("option")
    .map((option) => option.textContent);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 26, 9));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Calendar captionLayout", () => {
  it('shows a month and a year select with "dropdown"', () => {
    render(<Calendar captionLayout="dropdown" defaultMonth={NOVEMBER} />);
    const month = screen.getByRole("combobox", { name: "Choose the Month" });
    const year = screen.getByRole("combobox", { name: "Choose the Year" });
    expect(month).toHaveDisplayValue("November");
    expect(year).toHaveDisplayValue("2026");
  });

  it("turns the month when you pick one", () => {
    render(<Calendar captionLayout="dropdown" defaultMonth={NOVEMBER} />);
    choose(screen.getByRole("combobox", { name: "Choose the Month" }), "March");
    expect(
      screen.getByRole("grid", { name: "March 2026" }),
    ).toBeInTheDocument();
  });

  it("turns the year when you pick one", () => {
    render(<Calendar captionLayout="dropdown" defaultMonth={NOVEMBER} />);
    choose(screen.getByRole("combobox", { name: "Choose the Year" }), "2024");
    expect(
      screen.getByRole("grid", { name: "November 2024" }),
    ).toBeInTheDocument();
  });

  it("offers the years between startMonth and endMonth", () => {
    render(
      <Calendar
        captionLayout="dropdown"
        defaultMonth={NOVEMBER}
        endMonth={new Date(2028, 5, 1)}
        startMonth={new Date(2024, 0, 1)}
      />,
    );
    const year = screen.getByRole("combobox", { name: "Choose the Year" });
    expect(optionLabels(year)).toEqual([
      "2024",
      "2025",
      "2026",
      "2027",
      "2028",
    ]);
  });

  it("offers the years from 100 back to the end of this one when nothing bounds them", () => {
    render(<Calendar captionLayout="dropdown" defaultMonth={NOVEMBER} />);
    const labels = optionLabels(
      screen.getByRole("combobox", { name: "Choose the Year" }),
    );
    expect(labels).toHaveLength(101);
    expect(labels.at(0)).toBe("1926");
    expect(labels.at(-1)).toBe("2026");
  });

  it("lists the years the other way round with reverseYears", () => {
    render(
      <Calendar
        captionLayout="dropdown"
        defaultMonth={NOVEMBER}
        endMonth={new Date(2028, 5, 1)}
        reverseYears
        startMonth={new Date(2024, 0, 1)}
      />,
    );
    const year = screen.getByRole("combobox", { name: "Choose the Year" });
    expect(optionLabels(year)).toEqual([
      "2028",
      "2027",
      "2026",
      "2025",
      "2024",
    ]);
  });

  it('shows only a month select, and the year as text, with "dropdown-months"', () => {
    render(
      <Calendar captionLayout="dropdown-months" defaultMonth={NOVEMBER} />,
    );
    expect(
      screen.getByRole("combobox", { name: "Choose the Month" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Choose the Year" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("2026")).toBeInTheDocument();
  });

  it('shows only a year select, and the month as text, with "dropdown-years"', () => {
    render(<Calendar captionLayout="dropdown-years" defaultMonth={NOVEMBER} />);
    expect(
      screen.getByRole("combobox", { name: "Choose the Year" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Choose the Month" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("November")).toBeInTheDocument();
  });

  it.each([
    ["defaultMonth", { defaultMonth: new Date(2027, 5, 1) }],
    ["month", { month: new Date(2027, 5, 1) }],
  ] as const)(
    "starts on the last month when %s is after the end bound",
    (_name, props) => {
      render(<Calendar captionLayout="dropdown" {...props} />);
      expect(
        screen.getByRole("grid", { name: "December 2026" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("combobox", { name: "Choose the Year" }),
      ).toHaveDisplayValue("2026");
    },
  );

  it("starts on the first month when defaultMonth is before startMonth", () => {
    render(
      <Calendar
        defaultMonth={new Date(2020, 0, 1)}
        startMonth={new Date(2024, 2, 1)}
      />,
    );
    expect(
      screen.getByRole("grid", { name: "March 2024" }),
    ).toBeInTheDocument();
  });

  it("starts early enough to show every month when the end bound is near", () => {
    render(
      <Calendar
        defaultMonth={new Date(2026, 11, 1)}
        endMonth={new Date(2026, 11, 1)}
        numberOfMonths={2}
      />,
    );
    expect(gridNames()).toEqual(["November 2026", "December 2026"]);
  });

  it("keeps a month inside the bounds as it is", () => {
    render(
      <Calendar
        defaultMonth={new Date(2026, 5, 20)}
        endMonth={new Date(2026, 11, 1)}
        startMonth={new Date(2024, 2, 1)}
      />,
    );
    expect(gridNames()).toEqual(["June 2026"]);
  });

  it("opens early enough to show every month when today is after the end bound", () => {
    render(<Calendar endMonth={new Date(2020, 5, 1)} numberOfMonths={2} />);
    expect(gridNames()).toEqual(["May 2020", "June 2020"]);
  });

  it("opens on the first month when today is before the start bound", () => {
    render(<Calendar numberOfMonths={2} startMonth={new Date(2028, 0, 1)} />);
    expect(gridNames()).toEqual(["January 2028", "February 2028"]);
  });

  it("opens on the month of toDate when today is after it and no month bounds it", () => {
    render(<Calendar toDate={new Date(2020, 5, 10)} />);
    expect(gridNames()).toEqual(["June 2020"]);
  });

  it.each([
    {
      name: "single",
      props: { mode: "single", selected: new Date(2027, 5, 1) },
    },
    {
      name: "multiple",
      props: { mode: "multiple", selected: [new Date(2027, 5, 1)] },
    },
    {
      name: "range",
      props: {
        mode: "range",
        selected: { from: new Date(2027, 5, 1), to: new Date(2027, 5, 3) },
      },
    },
  ] satisfies { name: string; props: CalendarProps }[])(
    "opens on the last month, not an empty one, when a $name selection is after the end bound",
    ({ props }) => {
      render(<Calendar endMonth={new Date(2026, 11, 1)} {...props} />);
      expect(gridNames()).toEqual(["December 2026"]);
    },
  );

  it("opens on the month of the selection when it is inside the bounds", () => {
    render(
      <Calendar
        endMonth={new Date(2026, 11, 1)}
        mode="single"
        selected={new Date(2026, 5, 9)}
      />,
    );
    expect(gridNames()).toEqual(["June 2026"]);
  });

  it("ignores an invalid defaultMonth and opens on the selection", () => {
    render(
      <Calendar
        defaultMonth={new Date("nope")}
        mode="single"
        selected={new Date(2026, 5, 9)}
      />,
    );
    expect(gridNames()).toEqual(["June 2026"]);
  });

  it("disables both selects with disableNavigation", () => {
    render(
      <Calendar
        captionLayout="dropdown"
        defaultMonth={NOVEMBER}
        disableNavigation
      />,
    );
    expect(
      screen.getByRole("combobox", { name: "Choose the Month" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("combobox", { name: "Choose the Year" }),
    ).toBeDisabled();
  });

  it("gives only the first of the months its selects, and the others a text label", () => {
    render(
      <Calendar
        captionLayout="dropdown"
        defaultMonth={NOVEMBER}
        numberOfMonths={2}
      />,
    );
    expect(screen.getAllByRole("combobox")).toHaveLength(2);
    expect(
      screen.getByText("December 2026", { selector: '[role="status"]' }),
    ).toBeInTheDocument();
  });

  it('shows no select with "label", the default', () => {
    render(<Calendar captionLayout="label" defaultMonth={NOVEMBER} />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(
      screen.getByRole("grid", { name: "November 2026" }),
    ).toBeInTheDocument();
  });
});

describe("Calendar week numbers", () => {
  it("adds a week number to each row with showWeekNumber", () => {
    render(<Calendar defaultMonth={NOVEMBER} showWeekNumber />);
    expect(
      screen.getByRole("columnheader", { name: "Week Number" }),
    ).toBeInTheDocument();
    const rows = screen.getAllByRole("rowheader");
    expect(rows.map((row) => row.textContent)).toEqual([
      "45",
      "46",
      "47",
      "48",
      "49",
    ]);
    expect(rows[0]).toHaveAccessibleName("Week 45");
  });

  it("numbers the weeks the ISO way, from Monday, with ISOWeek", () => {
    render(<Calendar defaultMonth={NOVEMBER} ISOWeek showWeekNumber />);
    expect(
      screen.getAllByRole("rowheader").map((row) => row.textContent),
    ).toEqual(["44", "45", "46", "47", "48", "49"]);
    expect(screen.getAllByRole("columnheader")[1]).toHaveTextContent(/^Mo/);
  });

  it("starts week 1 on the week that holds the 4th of January with firstWeekContainsDate 4", () => {
    render(
      <Calendar
        defaultMonth={new Date(2027, 0, 1)}
        firstWeekContainsDate={4}
        showWeekNumber
        weekStartsOn={1}
      />,
    );
    expect(
      screen.getAllByRole("rowheader").map((row) => row.textContent),
    ).toEqual(["53", "01", "02", "03", "04"]);
  });

  it("names a padded week without the pad, and reports it as a number", () => {
    const onWeekNumberClick =
      vi.fn<NonNullable<CalendarProps["onWeekNumberClick"]>>();
    render(
      <Calendar
        defaultMonth={new Date(2027, 0, 1)}
        firstWeekContainsDate={4}
        onWeekNumberClick={onWeekNumberClick}
        showWeekNumber
        weekStartsOn={1}
      />,
    );
    const button = screen.getByRole("button", { name: "Week 1" });
    expect(button).toHaveTextContent("01");
    fireEvent.click(button);
    expect(onWeekNumberClick.mock.calls[0]?.[0]).toBe(1);
  });

  it("reads firstWeekContainsDate from a locale object", () => {
    render(
      <Calendar
        defaultMonth={new Date(2027, 0, 1)}
        locale={{
          code: "fr",
          options: { firstWeekContainsDate: 4, weekStartsOn: 1 },
        }}
        showWeekNumber
      />,
    );
    expect(
      screen.getAllByRole("rowheader").map((row) => row.textContent),
    ).toEqual(["53", "01", "02", "03", "04"]);
  });

  it("tells onWeekNumberClick the week, its days and the event", () => {
    const onWeekNumberClick =
      vi.fn<NonNullable<CalendarProps["onWeekNumberClick"]>>();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        onWeekNumberClick={onWeekNumberClick}
        showWeekNumber
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Week 46" }));
    expect(onWeekNumberClick).toHaveBeenCalledTimes(1);
    const call = onWeekNumberClick.mock.calls[0];
    expect(call?.[0]).toBe(46);
    expect(call?.[1]).toEqual(
      [8, 9, 10, 11, 12, 13, 14].map((day) => new Date(2026, 10, day)),
    );
    expect(call?.[2].type).toBe("click");
  });

  it("is no Tab stop, and the button holds the name that the cell does not repeat", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        onWeekNumberClick={vi.fn()}
        showWeekNumber
      />,
    );
    const button = screen.getByRole("button", { name: "Week 46" });
    expect(button).toHaveAttribute("tabindex", "-1");
    expect(button.closest("th")).not.toHaveAttribute("aria-label");
  });

  it("shows no week number by default", () => {
    render(<Calendar defaultMonth={NOVEMBER} />);
    expect(screen.queryByRole("rowheader")).not.toBeInTheDocument();
  });
});

describe("Calendar weekdays and footer", () => {
  it("hides the weekday names with hideWeekdays", () => {
    render(<Calendar defaultMonth={NOVEMBER} hideWeekdays />);
    expect(screen.queryByRole("columnheader")).not.toBeInTheDocument();
    expect(screen.getByRole("grid")).toBeInTheDocument();
  });

  it("shows a footer below the months", () => {
    render(<Calendar defaultMonth={NOVEMBER} footer="Pick a day" />);
    expect(screen.getByText("Pick a day")).toHaveAttribute("role", "status");
  });
});

describe("Calendar navigation", () => {
  it("shows no Previous and Next with hideNavigation", () => {
    render(<Calendar defaultMonth={NOVEMBER} hideNavigation />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("keeps the month with disableNavigation", () => {
    const onMonthChange = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disableNavigation
        onMonthChange={onMonthChange}
      />,
    );
    expect(nextButton()).toHaveAttribute("aria-disabled", "true");
    expect(previousButton()).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(nextButton());
    expect(onMonthChange).not.toHaveBeenCalled();
    expect(
      screen.getByRole("grid", { name: "November 2026" }),
    ).toBeInTheDocument();
  });

  it("keeps focus in the month with disableNavigation", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        disableNavigation
        mode="single"
        showOutsideDays={false}
      />,
    );
    const last = document.querySelector<HTMLElement>(
      '[data-value="2026-11-30"]',
    );
    last?.focus();
    fireEvent.keyDown(last ?? document.body, { key: "ArrowDown" });
    expect(
      screen.getByRole("grid", { name: "November 2026" }),
    ).toBeInTheDocument();
    expect(document.activeElement).toBe(last);
  });

  it("moves a page of months with pagedNavigation", () => {
    render(
      <Calendar defaultMonth={NOVEMBER} numberOfMonths={2} pagedNavigation />,
    );
    expect(gridNames()).toEqual(["November 2026", "December 2026"]);
    fireEvent.click(nextButton());
    expect(gridNames()).toEqual(["January 2027", "February 2027"]);
  });

  it("moves one month at a time without pagedNavigation", () => {
    render(<Calendar defaultMonth={NOVEMBER} numberOfMonths={2} />);
    fireEvent.click(nextButton());
    expect(gridNames()).toEqual(["December 2026", "January 2027"]);
  });

  it("shows no month past endMonth when a page of months turns to the end bound", () => {
    render(
      <Calendar
        defaultMonth={new Date(2026, 9, 1)}
        endMonth={new Date(2026, 11, 1)}
        numberOfMonths={2}
        pagedNavigation
      />,
    );
    expect(gridNames()).toEqual(["October 2026", "November 2026"]);
    fireEvent.click(nextButton());
    expect(gridNames()).toEqual(["December 2026"]);
    expect(nextButton()).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(previousButton());
    expect(gridNames()).toEqual(["October 2026", "November 2026"]);
  });

  it.each([
    { name: "the bar above the months", props: {} },
    { name: 'navLayout "around"', props: { navLayout: "around" } },
    { name: 'navLayout "after"', props: { navLayout: "after" } },
    {
      name: 'navLayout "around" and reverseMonths',
      props: { navLayout: "around", reverseMonths: true },
    },
    {
      name: 'navLayout "after" and reverseMonths',
      props: { navLayout: "after", reverseMonths: true },
    },
  ] satisfies { name: string; props: CalendarProps }[])(
    "keeps Previous and Next on the month it still shows at the end bound, with $name",
    ({ props }) => {
      render(
        <Calendar
          defaultMonth={new Date(2026, 9, 1)}
          endMonth={new Date(2026, 11, 1)}
          numberOfMonths={2}
          pagedNavigation
          {...props}
        />,
      );
      fireEvent.click(nextButton());
      expect(gridNames()).toEqual(["December 2026"]);
      expect(nextButton()).toHaveAttribute("aria-disabled", "true");
      expect(previousButton()).not.toHaveAttribute("aria-disabled", "true");
    },
  );

  it("lists the months the other way round with reverseMonths", () => {
    render(
      <Calendar defaultMonth={NOVEMBER} numberOfMonths={2} reverseMonths />,
    );
    expect(gridNames()).toEqual(["December 2026", "November 2026"]);
  });

  it("tells onNextClick and onPrevClick the month they turn to", () => {
    const onNextClick = vi.fn();
    const onPreviousClick = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        onNextClick={onNextClick}
        onPrevClick={onPreviousClick}
      />,
    );
    fireEvent.click(nextButton());
    expect(onNextClick).toHaveBeenCalledWith(new Date(2026, 11, 1));
    fireEvent.click(previousButton());
    fireEvent.click(previousButton());
    expect(onPreviousClick).toHaveBeenNthCalledWith(1, new Date(2026, 10, 1));
    expect(onPreviousClick).toHaveBeenNthCalledWith(2, new Date(2026, 9, 1));
  });

  it("tells onMonthChange before onNextClick and onPrevClick, as react-day-picker does", () => {
    const calls: string[] = [];
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        onMonthChange={() => calls.push("month")}
        onNextClick={() => calls.push("next")}
        onPrevClick={() => calls.push("previous")}
      />,
    );
    fireEvent.click(nextButton());
    fireEvent.click(previousButton());
    expect(calls).toEqual(["month", "next", "month", "previous"]);
  });

  it("keeps the keys off the outside days it shows with disableNavigation", () => {
    render(
      <Calendar defaultMonth={NOVEMBER} disableNavigation mode="single" />,
    );
    const last = document.querySelector<HTMLElement>(
      '[data-value="2026-11-30"]',
    );
    last?.focus();
    fireEvent.keyDown(last ?? document.body, { key: "ArrowRight" });
    expect(document.activeElement).toBe(last);
    expect(
      screen.getByRole("grid", { name: "November 2026" }),
    ).toBeInTheDocument();
    fireEvent.keyDown(last ?? document.body, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(
      document.querySelector('[data-value="2026-11-29"]'),
    );
  });

  it("tells onNextClick the first month of the next page with pagedNavigation", () => {
    const onNextClick = vi.fn();
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        numberOfMonths={2}
        onNextClick={onNextClick}
        pagedNavigation
      />,
    );
    fireEvent.click(nextButton());
    expect(onNextClick).toHaveBeenCalledWith(new Date(2027, 0, 1));
  });
});

describe("Calendar navLayout", () => {
  it('puts Previous before the month and Next after it with "around"', () => {
    render(<Calendar defaultMonth={NOVEMBER} navLayout="around" />);
    const order = [
      ...document.querySelectorAll(
        '[aria-label="Go to the Previous Month"], [role="status"], [aria-label="Go to the Next Month"]',
      ),
    ].map((element) => element.getAttribute("aria-label") ?? "caption");
    expect(order).toEqual([
      "Go to the Previous Month",
      "caption",
      "Go to the Next Month",
    ]);
  });

  it('puts both after the month with "after"', () => {
    render(<Calendar defaultMonth={NOVEMBER} navLayout="after" />);
    const order = [
      ...document.querySelectorAll(
        '[aria-label="Go to the Previous Month"], [role="status"], [aria-label="Go to the Next Month"]',
      ),
    ].map((element) => element.getAttribute("aria-label") ?? "caption");
    expect(order).toEqual([
      "caption",
      "Go to the Previous Month",
      "Go to the Next Month",
    ]);
  });
});
