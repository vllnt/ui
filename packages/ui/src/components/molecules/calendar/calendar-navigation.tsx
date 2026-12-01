"use client";

import { CalendarNext, CalendarPrevious } from "@ui-sdk/react/calendar";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "../../../lib/utils";
import { buttonVariants } from "../../atoms/button/button";

import type { MonthDisplay } from "./calendar-display";
import { calendarLayout } from "./calendar-layout";

type Placement = "after" | "left" | "right";

const stepClassName = (placement: Placement) =>
  cn(
    buttonVariants({ variant: "outline" }),
    "size-7 bg-transparent p-0 opacity-50 hover:opacity-100 aria-disabled:pointer-events-none",
    placement !== "after" && "absolute",
    placement === "left" && "left-1",
    placement === "right" && "right-1",
  );

type StepProperties = {
  /** Keep the button off, whatever the months allow. */
  off: boolean;
  placement: Placement;
};

/** `aria-disabled` when forced, and left to the calendar otherwise. */
const forced = (off: boolean) => (off ? { "aria-disabled": true } : {});

function PreviousStep({ off, placement }: StepProperties) {
  return (
    <CalendarPrevious
      aria-label="Go to the Previous Month"
      className={stepClassName(placement)}
      {...forced(off)}
    >
      <ChevronLeft className="size-4" />
    </CalendarPrevious>
  );
}

function NextStep({ off, placement }: StepProperties) {
  return (
    <CalendarNext
      aria-label="Go to the Next Month"
      className={stepClassName(placement)}
      {...forced(off)}
    >
      <ChevronRight className="size-4" />
    </CalendarNext>
  );
}

/** Previous and Next in a bar above the months, which is where they go without a `navLayout`. */
export function NavigationBar({ off }: { off: boolean }) {
  return (
    <nav aria-label="Navigation bar" className={calendarLayout.nav}>
      <PreviousStep off={off} placement="left" />
      <NextStep off={off} placement="right" />
    </nav>
  );
}

type CaptionNavigationProperties = {
  display: Pick<
    MonthDisplay,
    "disableNavigation" | "hideNavigation" | "navLayout"
  >;
  first: boolean;
  last: boolean;
  /** Before the caption or after it. */
  side: "after" | "before";
};

/**
 * The buttons a month's caption row holds for a `navLayout`: with "around",
 * Previous before the first month's caption and Next after the last's; with
 * "after", both after the last's.
 */
export function CaptionNavigation({
  display,
  first,
  last,
  side,
}: CaptionNavigationProperties) {
  const { disableNavigation: off, hideNavigation, navLayout } = display;
  if (hideNavigation) {
    return null;
  }
  if (navLayout === "around") {
    if (side === "before") {
      return first ? <PreviousStep off={off} placement="left" /> : null;
    }
    return last ? <NextStep off={off} placement="right" /> : null;
  }
  if (navLayout === "after" && side === "after" && last) {
    return (
      <nav aria-label="Navigation bar" className={calendarLayout.navAfter}>
        <PreviousStep off={off} placement="after" />
        <NextStep off={off} placement="after" />
      </nav>
    );
  }
  return null;
}
