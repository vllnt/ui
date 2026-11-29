import type * as React from "react";

import type { DayModifiers } from "./calendar-modifiers";

/** A part of the calendar that takes a class name or a style, named as react-day-picker named it. */
type PartName =
  | "button_next"
  | "button_previous"
  | "caption_label"
  | "chevron"
  | "day"
  | "day_button"
  | "dropdown"
  | "dropdown_root"
  | "dropdowns"
  | "footer"
  | "month"
  | "month_caption"
  | "month_grid"
  | "months"
  | "months_dropdown"
  | "nav"
  | "root"
  | "week"
  | "week_number"
  | "week_number_header"
  | "weekday"
  | "weekdays"
  | "weeks"
  | "years_dropdown";

/** A state of a day that takes a class name or a style. */
type StateName =
  | "disabled"
  | "focused"
  | "hidden"
  | "outside"
  | "range_end"
  | "range_middle"
  | "range_start"
  | "selected"
  | "today";

/**
 * The class name of each part of the calendar and of each state of a day, as
 * in 0.3.0. A class name for a part replaces the one the part has; `root`
 * adds to the root's. `dropdown_root` and `focused` do nothing: no element
 * stands for the first, and a day does not know it has focus.
 */
export type CalendarClassNames = Partial<Record<PartName | StateName, string>>;

/** The style of each part of the calendar and of each state of a day. `dropdown_root` and `focused` do nothing. */
export type CalendarStyles = Partial<
  Record<PartName | StateName, React.CSSProperties>
>;

/**
 * The names the calendar gives to its parts, in place of its own. Each
 * function gets what react-day-picker gave it, without the options and date
 * library that came last.
 */
export type CalendarLabels = {
  /** The name of a day when the calendar picks days. */
  labelDayButton?: (date: Date, modifiers: DayModifiers) => string;
  /** The name of each month's grid. */
  labelGrid?: (month: Date) => string;
  /** The name of a day when the calendar picks nothing. */
  labelGridcell?: (date: Date, modifiers: DayModifiers) => string;
  /** The name of the month select. */
  labelMonthDropdown?: () => string;
  /** The name of the bar that holds Previous and Next. */
  labelNav?: () => string;
  /** The name of Next. It gets the first month Next turns to, or nothing when there is none. */
  labelNext?: (month?: Date) => string;
  /** The name of Previous. It gets the first month Previous turns to, or nothing when there is none. */
  labelPrevious?: (month?: Date) => string;
  /** The name of a weekday's column. */
  labelWeekday?: (date: Date) => string;
  /** The name of a week's number. */
  labelWeekNumber?: (weekNumber: number) => string;
  /** The name of the week number column. */
  labelWeekNumberHeader?: () => string;
  /** The name of the year select. */
  labelYearDropdown?: () => string;
};

/** The text the calendar shows, in place of its own. */
export type CalendarFormatters = {
  /** The month and year over each month. */
  formatCaption?: (month: Date) => string;
  /** The number of a day. */
  formatDay?: (date: Date) => string;
  /** A month in the month select. */
  formatMonthDropdown?: (month: Date) => string;
  /** The name of a weekday over its column. */
  formatWeekdayName?: (weekday: Date) => string;
  /** The number of a week. */
  formatWeekNumber?: (weekNumber: number) => string;
  /** The header over the week numbers. */
  formatWeekNumberHeader?: () => string;
  /** A year in the year select. */
  formatYearDropdown?: (year: Date) => string;
};

type DayInfo = {
  /** The day. */
  day: { date: Date };
  /** What the day is: `selected`, `today`, `outside` and the rest, plus your own. */
  modifiers: DayModifiers;
};

/** What a custom `Chevron` gets. */
export type CalendarChevronProps = {
  className?: string;
  disabled?: boolean;
  orientation?: "down" | "left" | "right" | "up";
  size?: number;
};

/** What a custom `Day` gets: the props of the day's cell, and the day. Render a `td` with them. */
export type CalendarDayCellProps = DayInfo & React.ComponentProps<"td">;

/** What a custom `DayButton` gets: the look of the day inside its cell, and the day. The cell takes the press and the keys. */
export type CalendarDayButtonProps = DayInfo & React.ComponentProps<"button">;

/** What a custom `WeekNumber` gets: the props of its cell, and the week. Render a `th` with them. */
export type CalendarWeekNumberProps = React.ComponentProps<"th"> & {
  week: { days: { date: Date }[]; weekNumber: number };
};

/** The parts of the calendar that you can draw yourself. */
export type CalendarComponents = {
  /** The arrow in Previous and Next. */
  Chevron?: React.ComponentType<CalendarChevronProps>;
  /** A day's cell. */
  Day?: React.ComponentType<CalendarDayCellProps>;
  /** The look of a day inside its cell. */
  DayButton?: React.ComponentType<CalendarDayButtonProps>;
  /** The footer. */
  Footer?: React.ComponentType<React.ComponentProps<"div">>;
  /** A week number's cell. */
  WeekNumber?: React.ComponentType<CalendarWeekNumberProps>;
};

type DayEventHandler<TEvent> = (
  date: Date,
  modifiers: DayModifiers,
  event: TEvent,
) => void;

/** Handlers that hear what happens to a day, with the day and its modifiers. They hear it on the day's cell. */
export type CalendarDayEventProps = {
  onDayBlur?: DayEventHandler<React.FocusEvent>;
  onDayClick?: DayEventHandler<React.MouseEvent>;
  onDayFocus?: DayEventHandler<React.FocusEvent>;
  onDayKeyDown?: DayEventHandler<React.KeyboardEvent>;
  onDayKeyPress?: DayEventHandler<React.KeyboardEvent>;
  onDayKeyUp?: DayEventHandler<React.KeyboardEvent>;
  onDayMouseEnter?: DayEventHandler<React.MouseEvent>;
  onDayMouseLeave?: DayEventHandler<React.MouseEvent>;
  onDayPointerEnter?: DayEventHandler<React.PointerEvent>;
  onDayPointerLeave?: DayEventHandler<React.PointerEvent>;
  onDayTouchCancel?: DayEventHandler<React.TouchEvent>;
  onDayTouchEnd?: DayEventHandler<React.TouchEvent>;
  onDayTouchMove?: DayEventHandler<React.TouchEvent>;
  onDayTouchStart?: DayEventHandler<React.TouchEvent>;
};

/**
 * Props that react-day-picker took and this calendar accepts without effect:
 * it has no date library to swap, no animation, no broadcast calendar and no
 * other digits. A press after a complete range starts a new range, which is
 * what `resetOnSelect` asked for.
 */
export type IgnoredCalendarProps = {
  animate?: boolean;
  broadcastCalendar?: boolean;
  dateLib?: object;
  noonSafe?: boolean;
  numerals?: string;
  resetOnSelect?: boolean;
  useAdditionalDayOfYearTokens?: boolean;
  useAdditionalWeekYearTokens?: boolean;
};

/** The props that say how a calendar looks and reads, and what hears its days. */
export type CalendarLookProps = CalendarDayEventProps &
  IgnoredCalendarProps & {
    /** The class name of each part and of each state of a day. */
    classNames?: CalendarClassNames;
    /** The parts you draw yourself. */
    components?: CalendarComponents;
    /** The text the calendar shows, in place of its own. */
    formatters?: CalendarFormatters;
    /** The names the calendar gives its parts, in place of its own. */
    labels?: CalendarLabels;
    /** The style of each part and of each state of a day. */
    styles?: CalendarStyles;
  };

/** The look props of a calendar, read once and handed to each part. */
export type CalendarLook = {
  classNames: CalendarClassNames;
  components: CalendarComponents;
  events: CalendarDayEventProps;
  formatters: CalendarFormatters;
  labels: CalendarLabels;
  styles: CalendarStyles;
};

/** Reads the look props of a calendar. */
export function calendarLook(props: CalendarLookProps): CalendarLook {
  return {
    classNames: props.classNames ?? {},
    components: props.components ?? {},
    events: props,
    formatters: props.formatters ?? {},
    labels: props.labels ?? {},
    styles: props.styles ?? {},
  };
}

/** The class name and style of a part: your class name in place of `fallback`, and your style. */
export function partProps(
  look: CalendarLook,
  part: PartName,
  fallback?: string,
): { className?: string; style?: React.CSSProperties } {
  return {
    className: look.classNames[part] ?? fallback,
    style: look.styles[part],
  };
}

function withoutOptions<TProps extends CalendarLookProps>({
  classNames,
  components,
  formatters,
  labels,
  styles,
  ...rest
}: TProps) {
  return rest;
}

function withoutEvents<TProps extends CalendarDayEventProps>({
  onDayBlur,
  onDayClick,
  onDayFocus,
  onDayKeyDown,
  onDayKeyPress,
  onDayKeyUp,
  onDayMouseEnter,
  onDayMouseLeave,
  onDayPointerEnter,
  onDayPointerLeave,
  onDayTouchCancel,
  onDayTouchEnd,
  onDayTouchMove,
  onDayTouchStart,
  ...rest
}: TProps) {
  return rest;
}

function withoutIgnored<TProps extends IgnoredCalendarProps>({
  animate,
  broadcastCalendar,
  dateLib,
  noonSafe,
  numerals,
  resetOnSelect,
  useAdditionalDayOfYearTokens,
  useAdditionalWeekYearTokens,
  ...rest
}: TProps) {
  return rest;
}

/** The props that are not about the look, left for the calendar's root element. */
export function withoutLook<TProps extends CalendarLookProps>(props: TProps) {
  return withoutIgnored(withoutEvents(withoutOptions(props)));
}
