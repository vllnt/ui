import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CalendarProps } from "./calendar";
import { LazyCalendar } from "./calendar-lazy";

const NOVEMBER = new Date(2026, 10, 1);

/**
 * What a calendar of November 2026 draws: whether a bar of Previous and Next
 * leads the months, its week rows, its columns and header cells, whether a
 * footer follows the months, and whether the caption has selects.
 */
const measure = (root: Element) => ({
  bar:
    root.firstElementChild?.firstElementChild?.firstElementChild?.tagName ===
    "NAV",
  columns: root.querySelector("tbody tr")?.children.length,
  footer: root.querySelector(".pt-2.text-sm") !== null,
  headers: root.querySelectorAll("thead th").length,
  rows: root.querySelectorAll("tbody tr").length,
  select: root.querySelector(".h-8") !== null,
  tables: root.querySelectorAll("table").length,
});

/** The measures of a calendar with one month and no `hideNavigation`, `navLayout` or `footer`. */
const PLAIN = { bar: true, footer: false, tables: 1 };

/** The first child of a root: the attribute that hides a placeholder from screen readers, and the padding the calendar shares with it. */
const rootOf = (root: Element) => ({
  hidden: root.firstElementChild?.getAttribute("aria-hidden"),
  padded: root.firstElementChild?.classList.contains("p-3"),
});

const SIZES: {
  name: string;
  props: CalendarProps;
  size: Omit<ReturnType<typeof measure>, keyof typeof PLAIN> &
    Partial<typeof PLAIN>;
}[] = [
  {
    name: "default",
    props: { mode: "single" },
    size: { columns: 7, headers: 7, rows: 5, select: false },
  },
  {
    name: "ISOWeek",
    props: { ISOWeek: true },
    size: { columns: 7, headers: 7, rows: 6, select: false },
  },
  {
    name: "weekStartsOn",
    props: { weekStartsOn: 1 },
    size: { columns: 7, headers: 7, rows: 6, select: false },
  },
  {
    name: "showWeekNumber",
    props: { showWeekNumber: true },
    size: { columns: 8, headers: 8, rows: 5, select: false },
  },
  {
    name: "ISOWeek with showWeekNumber",
    props: { ISOWeek: true, showWeekNumber: true },
    size: { columns: 8, headers: 8, rows: 6, select: false },
  },
  {
    name: "endMonth before defaultMonth",
    props: { endMonth: new Date(2026, 1, 1) },
    size: { columns: 7, headers: 7, rows: 4, select: false },
  },
  {
    name: "captionLayout",
    props: { captionLayout: "dropdown" },
    size: { columns: 7, headers: 7, rows: 5, select: true },
  },
  {
    name: "no month, endMonth before today, two months",
    props: {
      defaultMonth: undefined,
      endMonth: new Date(2020, 5, 1),
      numberOfMonths: 2,
    },
    size: { columns: 7, headers: 14, rows: 11, select: false, tables: 2 },
  },
  {
    name: "numberOfMonths past endMonth",
    props: {
      endMonth: new Date(2026, 10, 1),
      numberOfMonths: 3,
      startMonth: new Date(2026, 9, 1),
    },
    size: { columns: 7, headers: 14, rows: 10, select: false, tables: 2 },
  },
  {
    name: "selected after endMonth",
    props: {
      defaultMonth: undefined,
      endMonth: new Date(2026, 1, 1),
      mode: "single",
      selected: new Date(2027, 5, 1),
    },
    size: { columns: 7, headers: 7, rows: 4, select: false },
  },
  {
    name: "hideWeekdays",
    props: { hideWeekdays: true },
    size: { columns: 7, headers: 0, rows: 5, select: false },
  },
  {
    name: "footer",
    props: { footer: "Pick a day" },
    size: { columns: 7, footer: true, headers: 7, rows: 5, select: false },
  },
  {
    name: "navLayout after",
    props: { navLayout: "after" },
    size: { bar: false, columns: 7, headers: 7, rows: 5, select: false },
  },
  {
    name: "hideNavigation",
    props: { hideNavigation: true },
    size: { bar: false, columns: 7, headers: 7, rows: 5, select: false },
  },
];

const GRIDS = SIZES.reduce(
  (total, { size }) => total + (size.tables ?? PLAIN.tables),
  0,
);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 26, 9));
});

afterEach(() => {
  vi.useRealTimers();
});

// The first test renders the calendar before it has loaded. Later tests find
// it loaded already, so this one alone sees the placeholder.
describe("LazyCalendar", () => {
  it("holds the calendar's place with a hidden placeholder of the same size", async () => {
    render(
      <>
        {SIZES.map(({ name, props }) => (
          <div data-testid={name} key={name}>
            <LazyCalendar defaultMonth={NOVEMBER} {...props} />
          </div>
        ))}
      </>,
    );

    const roots = SIZES.map(({ name }) => screen.getByTestId(name));
    const before = roots.map((root) => measure(root));
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
    expect(roots.map((root) => rootOf(root))).toEqual(
      SIZES.map(() => ({ hidden: "true", padded: true })),
    );

    // The first import of the calendar module is slow on a busy machine.
    await waitFor(
      () => {
        expect(screen.getAllByRole("grid")).toHaveLength(GRIDS);
      },
      { timeout: 15_000 },
    );
    expect(roots.map((root) => rootOf(root).padded)).toEqual(
      SIZES.map(() => true),
    );
    expect(roots.map((root) => measure(root))).toEqual(before);
    expect(before).toEqual(SIZES.map(({ size }) => ({ ...PLAIN, ...size })));
  }, 30_000);

  it.each([
    { fixedWeeks: false, month: new Date(2026, 1, 1), rows: 4 },
    { fixedWeeks: false, month: new Date(2026, 4, 1), rows: 6 },
    { fixedWeeks: true, month: new Date(2026, 1, 1), rows: 6 },
  ])(
    "gives the placeholder the weeks the month needs ($month, fixedWeeks $fixedWeeks)",
    async ({ fixedWeeks, month, rows }) => {
      const { container, unmount } = render(
        <LazyCalendar defaultMonth={month} fixedWeeks={fixedWeeks} />,
      );
      expect(container.querySelectorAll("tbody tr")).toHaveLength(rows);
      await screen.findByRole("grid");
      expect(container.querySelectorAll("tbody tr")).toHaveLength(rows);
      unmount();
    },
  );

  it("gives the placeholder one month per requested month", async () => {
    const { container } = render(
      <LazyCalendar defaultMonth={NOVEMBER} numberOfMonths={2} />,
    );
    expect(container.querySelectorAll("table")).toHaveLength(2);
    await screen.findAllByRole("grid");
    expect(container.querySelectorAll("table")).toHaveLength(2);
  });

  it("takes a date-fns style locale object, for the placeholder and the calendar", async () => {
    const locale = { code: "fr", options: { weekStartsOn: 1 } };
    const { container } = render(
      <LazyCalendar defaultMonth={NOVEMBER} locale={locale} />,
    );
    expect(container.querySelectorAll("tbody tr")).toHaveLength(6);
    await screen.findByRole("grid");
    expect(container.querySelectorAll("tbody tr")).toHaveLength(6);
    expect(container.querySelector("thead th")).toHaveTextContent(/^lu/i);
  });

  it("passes its props to the calendar", async () => {
    render(<LazyCalendar className="custom-class" defaultMonth={NOVEMBER} />);
    const grid = await screen.findByRole("grid");
    expect(grid.closest("[data-slot=calendar]")).toHaveClass("custom-class");
  });
});
