/**
 * The classes that decide how big a Calendar is. `Calendar` and
 * `CalendarFallback` both build on them, so the placeholder shown while the
 * calendar loads is the same size as the calendar.
 */
export const calendarLayout = {
  caption: "flex justify-center pt-1 relative items-center",
  captionLabel: "text-sm font-medium",
  cell: "size-9",
  dropdown:
    "h-8 cursor-pointer rounded-md border border-input bg-background px-1 text-sm font-medium ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
  dropdowns: "flex items-center gap-1 text-sm font-medium",
  footer: "pt-2 text-sm",
  month: "space-y-4",
  months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
  nav: "space-x-1 flex items-center",
  navAfter: "absolute right-1 flex items-center gap-1",
  root: "p-3",
  table: "w-full border-collapse space-y-1",
  week: "flex w-full mt-2",
  weekday: "text-muted-foreground rounded-md w-9 font-normal text-[0.8rem]",
  // On the `thead`, whose `tr` the calendar renders.
  weekdays: "[&>tr]:flex",
  weekNumber:
    "flex size-9 items-center justify-center text-[0.8rem] font-normal text-muted-foreground",
  weekNumberHeader: "w-9",
} as const;

/**
 * Whether a bar of Previous and Next leads the months. It does not with
 * `hideNavigation`, nor when a `navLayout` puts the buttons in the captions.
 */
export const hasNavigationBar = ({
  hideNavigation,
  navLayout,
}: {
  hideNavigation?: boolean;
  navLayout?: string;
}) => hideNavigation !== true && navLayout === undefined;
