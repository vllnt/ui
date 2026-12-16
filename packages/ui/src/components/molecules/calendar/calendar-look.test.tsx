import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Calendar, type CalendarProps } from "./calendar";
import type { CalendarClassNames } from "./calendar-look";

const NOVEMBER = new Date(2026, 10, 1);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 26, 9));
});

afterEach(() => {
  vi.useRealTimers();
});

function cellOf(container: HTMLElement, iso: string): HTMLElement {
  const cell = container.querySelector<HTMLElement>(`td[data-value="${iso}"]`);
  if (!cell) {
    throw new Error(`No day cell for ${iso}`);
  }
  return cell;
}

function partOf(container: HTMLElement, part: string): HTMLElement {
  const found = container.querySelector<HTMLElement>(`.x-${part}`);
  if (!found) {
    throw new Error(`Nothing has the class x-${part}`);
  }
  return found;
}

/** The parts a month caption with a label draws, each with its tag. */
const LABEL_PARTS = [
  ["root", "div"],
  ["months", "div"],
  ["month", "div"],
  ["nav", "nav"],
  ["button_previous", "button"],
  ["button_next", "button"],
  ["month_caption", "div"],
  ["caption_label", "span"],
  ["month_grid", "table"],
  ["weekdays", "thead"],
  ["weekday", "th"],
  ["weeks", "tbody"],
  ["week", "tr"],
  ["week_number_header", "th"],
  ["week_number", "th"],
  ["day", "td"],
  ["day_button", "span"],
  ["footer", "div"],
  ["chevron", "svg"],
] as const;

const labelClassNames: CalendarClassNames = {
  button_next: "x-button_next",
  button_previous: "x-button_previous",
  caption_label: "x-caption_label",
  chevron: "x-chevron",
  day: "x-day",
  day_button: "x-day_button",
  footer: "x-footer",
  month: "x-month",
  month_caption: "x-month_caption",
  month_grid: "x-month_grid",
  months: "x-months",
  nav: "x-nav",
  root: "x-root",
  week: "x-week",
  week_number: "x-week_number",
  week_number_header: "x-week_number_header",
  weekday: "x-weekday",
  weekdays: "x-weekdays",
  weeks: "x-weeks",
};

describe("Calendar classNames", () => {
  it.each(LABEL_PARTS)("puts classNames.%s on its element", (part, tag) => {
    const { container } = render(
      <Calendar
        classNames={labelClassNames}
        defaultMonth={NOVEMBER}
        footer="Footer"
        mode="single"
        showWeekNumber
      />,
    );
    expect(partOf(container, part).localName).toBe(tag);
  });

  it("puts classNames.dropdowns, dropdown, months_dropdown and years_dropdown on the selects", () => {
    const { container } = render(
      <Calendar
        captionLayout="dropdown"
        classNames={{
          dropdown: "x-dropdown",
          dropdowns: "x-dropdowns",
          months_dropdown: "x-months_dropdown",
          years_dropdown: "x-years_dropdown",
        }}
        defaultMonth={NOVEMBER}
      />,
    );
    expect(partOf(container, "dropdowns").localName).toBe("span");
    expect(container.querySelectorAll("select.x-dropdown")).toHaveLength(2);
    const month = screen.getByRole("combobox", { name: "Choose the Month" });
    const year = screen.getByRole("combobox", { name: "Choose the Year" });
    expect(month).toHaveClass("x-months_dropdown");
    expect(month).not.toHaveClass("x-years_dropdown");
    expect(year).toHaveClass("x-years_dropdown");
  });

  it("replaces the class a part has, as it did in 0.3.0", () => {
    const { container } = render(
      <Calendar
        classNames={{ month_grid: "x-month_grid" }}
        defaultMonth={NOVEMBER}
      />,
    );
    const table = partOf(container, "month_grid");
    expect(table.className).toBe("x-month_grid");
  });

  it("adds classNames.root to p-3 and className", () => {
    const { container } = render(
      <Calendar
        className="mine"
        classNames={{ root: "x-root" }}
        defaultMonth={NOVEMBER}
      />,
    );
    expect(container.firstElementChild).toHaveClass("p-3", "mine", "x-root");
  });

  it("puts a class on each state of a day, and takes the default of that state away", () => {
    const { container } = render(
      <Calendar
        classNames={{
          disabled: "x-disabled",
          hidden: "x-hidden",
          outside: "x-outside",
          range_end: "x-range_end",
          range_middle: "x-range_middle",
          range_start: "x-range_start",
          selected: "x-selected",
          today: "x-today",
        }}
        defaultMonth={NOVEMBER}
        disabled={new Date(2026, 10, 20)}
        hidden={new Date(2026, 10, 25)}
        mode="range"
        selected={{ from: new Date(2026, 10, 10), to: new Date(2026, 10, 12) }}
      />,
    );
    expect(cellOf(container, "2026-11-10")).toHaveClass(
      "x-selected",
      "x-range_start",
    );
    expect(cellOf(container, "2026-11-11")).toHaveClass(
      "x-selected",
      "x-range_middle",
    );
    expect(cellOf(container, "2026-11-12")).toHaveClass(
      "x-selected",
      "x-range_end",
    );
    expect(cellOf(container, "2026-11-20")).toHaveClass("x-disabled");
    expect(cellOf(container, "2026-12-01")).toHaveClass("x-outside");
    expect(container.querySelector("td.x-hidden")).toBeEmptyDOMElement();
    const today = cellOf(container, "2026-11-26");
    expect(today).toHaveClass("x-today");
    expect(today.className).not.toContain("bg-accent");
  });

  it("keeps the focus ring working when classNames.day_button replaces the look", () => {
    const { container } = render(
      <Calendar
        classNames={{ day_button: "x-day_button" }}
        defaultMonth={NOVEMBER}
        mode="single"
      />,
    );
    expect(partOf(container, "day_button")).toHaveClass(
      "x-day_button",
      "group-focus-visible:ring-2",
    );
  });

  it("does not put the look props on the root element", () => {
    const { container } = render(
      <Calendar
        classNames={{ day: "x-day" }}
        components={{}}
        defaultMonth={NOVEMBER}
        formatters={{}}
        labels={{}}
        styles={{ day: { color: "red" } }}
      />,
    );
    const names = container.firstElementChild?.getAttributeNames() ?? [];
    expect(names).not.toContain("classnames");
    expect(names).not.toContain("styles");
    expect(names).not.toContain("components");
  });
});

describe("Calendar styles", () => {
  it("puts styles.<part> on its element", () => {
    const { container } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        footer="Footer"
        styles={{
          footer: { color: "rgb(1, 2, 3)" },
          month: { color: "rgb(4, 5, 6)" },
          root: { color: "rgb(7, 8, 9)" },
          weekday: { color: "rgb(10, 11, 12)" },
        }}
      />,
    );
    expect(container.firstElementChild).toHaveStyle({ color: "rgb(7, 8, 9)" });
    expect(screen.getByText("Footer")).toHaveStyle({ color: "rgb(1, 2, 3)" });
    expect(container.querySelector("thead th")).toHaveStyle({
      color: "rgb(10, 11, 12)",
    });
    expect(screen.getByRole("grid").parentElement).toHaveStyle({
      color: "rgb(4, 5, 6)",
    });
  });

  it("keeps the style of the root that you pass, with styles.root under it", () => {
    const { container } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        style={{ color: "rgb(1, 1, 1)" }}
        styles={{ root: { color: "rgb(2, 2, 2)", margin: "3px" } }}
      />,
    );
    expect(container.firstElementChild).toHaveStyle({
      color: "rgb(1, 1, 1)",
      margin: "3px",
    });
  });

  it("styles a day by its state, with modifiersStyles after", () => {
    const { container } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        modifiers={{ mine: new Date(2026, 10, 10) }}
        modifiersStyles={{ mine: { color: "rgb(9, 9, 9)" } }}
        selected={new Date(2026, 10, 10)}
        styles={{
          day: { opacity: "0.5" },
          selected: { color: "rgb(1, 1, 1)", margin: "2px" },
          today: { margin: "4px" },
        }}
      />,
    );
    expect(cellOf(container, "2026-11-10")).toHaveStyle({
      color: "rgb(9, 9, 9)",
      margin: "2px",
      opacity: "0.5",
    });
    expect(cellOf(container, "2026-11-26")).toHaveStyle({ margin: "4px" });
  });
});

describe("Calendar labels", () => {
  it("names Previous and Next from the month they go to", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        labels={{
          labelNext: (month) => `Open ${month?.getMonth()}`,
          labelPrevious: (month) => `Back to ${month?.getMonth()}`,
        }}
      />,
    );
    expect(screen.getByRole("button", { name: "Open 11" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Back to 9" })).toBeVisible();
  });

  it("names Previous and Next from the first month of the page with pagedNavigation", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        labels={{
          labelNext: (month) => `Open ${month?.getMonth()}`,
          labelPrevious: (month) => `Back to ${month?.getMonth()}`,
        }}
        numberOfMonths={2}
        pagedNavigation
      />,
    );
    expect(screen.getByRole("button", { name: "Open 0" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Back to 8" })).toBeVisible();
  });

  it("gives labelNext no month when there is no month after", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        endMonth={NOVEMBER}
        labels={{
          labelNext: (month) => (month ? "Open" : "No month after"),
        }}
      />,
    );
    expect(
      screen.getByRole("button", { name: "No month after" }),
    ).toBeVisible();
  });

  it("names the navigation, the selects and the grid", () => {
    render(
      <Calendar
        captionLayout="dropdown"
        defaultMonth={NOVEMBER}
        labels={{
          labelGrid: (month) => `Grid ${month.getMonth() + 1}`,
          labelMonthDropdown: () => "Month please",
          labelNav: () => "Move around",
          labelYearDropdown: () => "Year please",
        }}
        showWeekNumber
      />,
    );
    expect(
      screen.getByRole("navigation", { name: "Move around" }),
    ).toBeVisible();
    expect(
      screen.getByRole("combobox", { name: "Month please" }),
    ).toBeVisible();
    expect(screen.getByRole("combobox", { name: "Year please" })).toBeVisible();
    expect(screen.getByRole("grid", { name: "Grid 11" })).toBeVisible();
  });

  it("names the weekdays and the week numbers", () => {
    const { container } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        labels={{
          labelWeekday: (date) => `wd${date.getDay()}`,
          labelWeekNumber: (number) => `W${number}`,
          labelWeekNumberHeader: () => "Wk",
        }}
        showWeekNumber
      />,
    );
    const names = [...container.querySelectorAll("thead th")].map((header) =>
      header.getAttribute("aria-label"),
    );
    expect(names).toEqual([
      "Wk",
      ...[0, 1, 2, 3, 4, 5, 6].map((d) => `wd${d}`),
    ]);
    expect(screen.getByRole("rowheader", { name: "W45" })).toBeVisible();
  });

  it("names a day with labelDayButton when the calendar picks, and with labelGridcell when it does not", () => {
    const first = render(
      <Calendar
        defaultMonth={NOVEMBER}
        labels={{
          labelDayButton: (date, modifiers) =>
            `pick ${date.getDate()}${modifiers.selected ? " selected" : ""}`,
        }}
        mode="single"
        selected={new Date(2026, 10, 10)}
      />,
    );
    expect(cellOf(first.container, "2026-11-10")).toHaveAttribute(
      "aria-label",
      "pick 10 selected",
    );
    expect(cellOf(first.container, "2026-11-11")).toHaveAttribute(
      "aria-label",
      "pick 11",
    );
    first.unmount();
    const second = render(
      <Calendar
        defaultMonth={NOVEMBER}
        labels={{ labelGridcell: (date) => `cell ${date.getDate()}` }}
      />,
    );
    expect(cellOf(second.container, "2026-11-10")).toHaveAttribute(
      "aria-label",
      "cell 10",
    );
  });
});

describe("Calendar formatters", () => {
  it("writes the caption with formatCaption", () => {
    render(
      <Calendar
        defaultMonth={NOVEMBER}
        formatters={{ formatCaption: (month) => `Caption ${month.getMonth()}` }}
      />,
    );
    expect(screen.getByText("Caption 10")).toBeVisible();
  });

  it("writes the days, weekdays and week numbers", () => {
    const { container } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        formatters={{
          formatDay: (date) => `d${date.getDate()}`,
          formatWeekdayName: (date) => `w${date.getDay()}`,
          formatWeekNumber: (number) => `#${number}`,
          formatWeekNumberHeader: () => "No.",
        }}
        mode="single"
        showWeekNumber
      />,
    );
    expect(
      within(cellOf(container, "2026-11-10")).getByText("d10"),
    ).toBeVisible();
    const headers = [...container.querySelectorAll("thead th")].map(
      (header) => header.textContent,
    );
    expect(headers).toEqual(["No.", "w0", "w1", "w2", "w3", "w4", "w5", "w6"]);
    expect(
      screen.getByRole("rowheader", { name: "Week 45" }),
    ).toHaveTextContent("#45");
  });

  it("writes the options of the month and year selects", () => {
    render(
      <Calendar
        captionLayout="dropdown"
        defaultMonth={NOVEMBER}
        endMonth={new Date(2027, 11, 1)}
        formatters={{
          formatMonthDropdown: (month) => `M${month.getMonth() + 1}`,
          formatYearDropdown: (year) => `Y${year.getFullYear()}`,
        }}
        startMonth={new Date(2025, 0, 1)}
      />,
    );
    const month = screen.getByRole("combobox", { name: "Choose the Month" });
    const year = screen.getByRole("combobox", { name: "Choose the Year" });
    expect(
      within(month)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual([
      "M1",
      "M2",
      "M3",
      "M4",
      "M5",
      "M6",
      "M7",
      "M8",
      "M9",
      "M10",
      "M11",
      "M12",
    ]);
    expect(
      within(year)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Y2025", "Y2026", "Y2027"]);
    expect(month).toHaveDisplayValue("M11");
  });
});

/** Each handler of a day, with the event that calls it. */
const DAY_EVENTS = [
  ["onDayBlur", "blur"],
  ["onDayClick", "click"],
  ["onDayFocus", "focus"],
  ["onDayKeyDown", "keyDown"],
  ["onDayKeyPress", "keyPress"],
  ["onDayKeyUp", "keyUp"],
  ["onDayMouseEnter", "mouseEnter"],
  ["onDayMouseLeave", "mouseLeave"],
  ["onDayPointerEnter", "pointerEnter"],
  ["onDayPointerLeave", "pointerLeave"],
  ["onDayTouchCancel", "touchCancel"],
  ["onDayTouchEnd", "touchEnd"],
  ["onDayTouchMove", "touchMove"],
  ["onDayTouchStart", "touchStart"],
] as const;

describe("Calendar onDay handlers", () => {
  it.each(DAY_EVENTS)(
    "calls %s with the day, its modifiers and the event",
    (name, eventName) => {
      const handler = vi.fn();
      const props: CalendarProps = { [name]: handler };
      const { container } = render(
        <Calendar defaultMonth={NOVEMBER} mode="single" {...props} />,
      );
      const cell = cellOf(container, "2026-11-26");
      if (eventName === "keyPress") {
        fireEvent.keyPress(cell, { charCode: 97, key: "a" });
      } else {
        fireEvent[eventName](cell);
      }
      expect(handler).toHaveBeenCalledTimes(1);
      const [date, modifiers, event] = handler.mock.calls[0] ?? [];
      expect(date).toEqual(new Date(2026, 10, 26));
      expect(modifiers).toMatchObject({
        outside: false,
        selected: false,
        today: true,
      });
      expect(event).toHaveProperty("target", cell);
    },
  );

  it("tells onDayClick about an outside day", () => {
    const onDayClick = vi.fn();
    const { container } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        onDayClick={onDayClick}
      />,
    );
    fireEvent.click(cellOf(container, "2026-12-01"));
    expect(onDayClick.mock.calls[0]?.[1]).toMatchObject({ outside: true });
  });

  it("still picks the day when onDayClick runs", () => {
    const onDayClick = vi.fn();
    const onSelect = vi.fn();
    const { container } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        onDayClick={onDayClick}
        onSelect={onSelect}
      />,
    );
    fireEvent.click(cellOf(container, "2026-11-10"));
    expect(onDayClick).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0]?.[0]).toEqual(new Date(2026, 10, 10));
  });

  it("does not call onDayClick or pick a disabled day", () => {
    const onDayClick = vi.fn();
    const onSelect = vi.fn();
    const { container } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={new Date(2026, 10, 12)}
        mode="single"
        onDayClick={onDayClick}
        onSelect={onSelect}
      />,
    );
    fireEvent.click(cellOf(container, "2026-11-12"));
    expect(onDayClick).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(cellOf(container, "2026-11-13"));
    expect(onDayClick).toHaveBeenCalledTimes(1);
  });

  it("still calls the other handlers on a disabled day, as react-day-picker does", () => {
    const onDayFocus = vi.fn();
    const onDayMouseEnter = vi.fn();
    const { container } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        disabled={new Date(2026, 10, 12)}
        mode="single"
        onDayFocus={onDayFocus}
        onDayMouseEnter={onDayMouseEnter}
      />,
    );
    const cell = cellOf(container, "2026-11-12");
    fireEvent.focus(cell);
    fireEvent.mouseEnter(cell);
    expect(onDayFocus).toHaveBeenCalledTimes(1);
    expect(onDayMouseEnter).toHaveBeenCalledTimes(1);
  });

  it("calls onSelect before onDayClick", () => {
    const calls: string[] = [];
    const { container } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        onDayClick={() => calls.push("onDayClick")}
        onSelect={() => calls.push("onSelect")}
      />,
    );
    fireEvent.click(cellOf(container, "2026-11-10"));
    expect(calls).toEqual(["onSelect", "onDayClick"]);
  });

  it("makes the days interactive when only onDayClick is given, as react-day-picker does", () => {
    const onDayClick = vi.fn();
    const { container } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        labels={{
          labelDayButton: (date) => `pick ${date.getDate()}`,
          labelGridcell: (date) => `cell ${date.getDate()}`,
        }}
        onDayClick={onDayClick}
      />,
    );
    const cell = cellOf(container, "2026-11-10");
    expect(cell).toHaveAttribute("aria-label", "pick 10");
    expect(cell.querySelector("span")).not.toBeNull();
    fireEvent.click(cell);
    expect(onDayClick).toHaveBeenCalledTimes(1);
  });

  it("keeps the days plain with neither mode nor onDayClick", () => {
    const { container } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        labels={{
          labelDayButton: (date) => `pick ${date.getDate()}`,
          labelGridcell: (date) => `cell ${date.getDate()}`,
        }}
      />,
    );
    const cell = cellOf(container, "2026-11-10");
    expect(cell).toHaveAttribute("aria-label", "cell 10");
    expect(cell.querySelector("span")).toBeNull();
  });

  it("still moves focus with the arrow keys when onDayKeyDown runs", () => {
    const onDayKeyDown = vi.fn();
    const { container } = render(
      <Calendar
        defaultMonth={NOVEMBER}
        mode="single"
        onDayKeyDown={onDayKeyDown}
      />,
    );
    const cell = cellOf(container, "2026-11-26");
    cell.focus();
    fireEvent.keyDown(cell, { key: "ArrowRight" });
    expect(onDayKeyDown).toHaveBeenCalledTimes(1);
    expect(cellOf(container, "2026-11-27")).toHaveFocus();
  });
});

describe("Calendar components", () => {
  it("draws the Chevron you give for Previous and Next", () => {
    render(
      <Calendar
        components={{
          Chevron: ({ orientation }) => (
            <i data-testid={`chevron-${orientation}`} />
          ),
        }}
        defaultMonth={NOVEMBER}
      />,
    );
    expect(screen.getByTestId("chevron-left")).toBeInTheDocument();
    expect(screen.getByTestId("chevron-right")).toBeInTheDocument();
  });

  it("draws the Footer you give, with the footer inside", () => {
    render(
      <Calendar
        components={{
          Footer: (props) => <p {...props} data-custom="footer" />,
        }}
        defaultMonth={NOVEMBER}
        footer="Footer text"
      />,
    );
    const footer = screen.getByText("Footer text");
    expect(footer.localName).toBe("p");
    expect(footer).toHaveAttribute("data-custom", "footer");
    expect(footer).toHaveAttribute("role", "status");
  });

  it("draws the WeekNumber you give, with its week", () => {
    render(
      <Calendar
        components={{
          WeekNumber: ({ week, ...props }) => (
            <th {...props} data-days={week.days.length}>
              wk{week.weekNumber}
            </th>
          ),
        }}
        defaultMonth={NOVEMBER}
        showWeekNumber
      />,
    );
    const header = screen.getByRole("rowheader", { name: "Week 45" });
    expect(header).toHaveTextContent("wk45");
    expect(header).toHaveAttribute("data-days", "7");
  });

  it("draws the Day you give, which still picks", () => {
    const onSelect = vi.fn();
    const { container } = render(
      <Calendar
        components={{
          Day: ({ children, day, modifiers, ...props }) => (
            <td
              {...props}
              data-custom-day={day.date.getDate()}
              data-today={String(modifiers.today)}
            >
              {children}
            </td>
          ),
        }}
        defaultMonth={NOVEMBER}
        mode="single"
        onSelect={onSelect}
      />,
    );
    const cell = cellOf(container, "2026-11-26");
    expect(cell).toHaveAttribute("data-custom-day", "26");
    expect(cell).toHaveAttribute("data-today", "true");
    fireEvent.click(cell);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("draws the DayButton you give inside the day, off the tab order", () => {
    const { container } = render(
      <Calendar
        components={{
          DayButton: ({ day, modifiers, ...props }) => (
            <button
              {...props}
              data-custom-button={day.date.getDate()}
              data-selected={String(modifiers.selected)}
              type="button"
            />
          ),
        }}
        defaultMonth={NOVEMBER}
        mode="single"
        selected={new Date(2026, 10, 10)}
      />,
    );
    const button = within(cellOf(container, "2026-11-10")).getByRole("button", {
      hidden: true,
    });
    expect(button).toHaveAttribute("data-custom-button", "10");
    expect(button).toHaveAttribute("data-selected", "true");
    expect(button).toHaveAttribute("tabindex", "-1");
    expect(button).toHaveTextContent("10");
  });
});

describe("Calendar props that react-day-picker took and this calendar cannot use", () => {
  it("accepts them without putting them on the page or warning", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {
      // Keeps the output clean; the test reads the calls.
    });
    const { container } = render(
      <Calendar
        animate
        broadcastCalendar
        dateLib={{}}
        defaultMonth={NOVEMBER}
        noonSafe
        numerals="latn"
        useAdditionalDayOfYearTokens
        useAdditionalWeekYearTokens
      />,
    );
    const names = container.firstElementChild?.getAttributeNames() ?? [];
    expect(names).toEqual(expect.not.arrayContaining(["animate", "numerals"]));
    expect(error).not.toHaveBeenCalled();
    expect(screen.getByRole("grid", { name: "November 2026" })).toBeVisible();
    error.mockRestore();
  });
});
