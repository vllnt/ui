"use client";

import {
  CalendarNext,
  CalendarPrevious,
  type CalendarStepState,
} from "@ui-sdk/react/calendar";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type * as React from "react";

import { FOCUS_RING } from "../../../lib/focus-ring";
import { cn } from "../../../lib/utils";
import { buttonVariants } from "../../atoms/button/button";

import { fromISODate } from "./calendar-dates";
import type { MonthDisplay } from "./calendar-display";
import { calendarLayout } from "./calendar-layout";
import { type CalendarLook, partProps } from "./calendar-look";

type Placement = "after" | "left" | "right";

type Direction = "next" | "previous";

const stepClassName = (placement: Placement) =>
  cn(
    buttonVariants({ variant: "outline" }),
    "size-7 bg-transparent p-0 opacity-50 hover:opacity-100 aria-disabled:pointer-events-none",
    placement !== "after" && "absolute",
    placement === "left" && "left-1",
    placement === "right" && "right-1",
  );

type DisplayProperties = {
  display: Pick<
    MonthDisplay,
    "disableNavigation" | "hideNavigation" | "look" | "navLayout"
  >;
};

type StepProperties = DisplayProperties & {
  direction: Direction;
  placement: Placement;
};

/** `aria-disabled` when forced, and left to the calendar otherwise. */
const forced = (off: boolean) => (off ? { "aria-disabled": true } : {});

/** The first month a step turns to, which the calendar's state holds: a month, or a page of months with `pagedNavigation`. */
const targetMonth = ({ month }: CalendarStepState) =>
  fromISODate(`${month}-01`);

/** The arrow of a step: the `Chevron` you draw, or the calendar's. */
function StepChevron({
  direction,
  disabled,
  look,
}: {
  direction: Direction;
  disabled: boolean;
  look: CalendarLook;
}) {
  const Chevron = look.components.Chevron;
  const orientation = direction === "next" ? "right" : "left";
  if (Chevron) {
    return (
      <Chevron
        className={look.classNames.chevron}
        disabled={disabled}
        orientation={orientation}
      />
    );
  }
  const Icon = direction === "next" ? ChevronRight : ChevronLeft;

  return <Icon className={cn("size-4", look.classNames.chevron)} />;
}

/** Previous or Next, named as you named it, else "Go to the Previous Month" or "Go to the Next Month". */
function Step({ direction, display, placement }: StepProperties) {
  const { disableNavigation: off, look } = display;
  const Control = direction === "next" ? CalendarNext : CalendarPrevious;
  const label =
    direction === "next" ? look.labels.labelNext : look.labels.labelPrevious;
  const part = direction === "next" ? "button_next" : "button_previous";
  const own = partProps(look, part, stepClassName(placement));

  return (
    <Control
      aria-label={`Go to the ${direction === "next" ? "Next" : "Previous"} Month`}
      className={cn(own.className, FOCUS_RING)}
      render={(props, state) => (
        <button
          {...props}
          aria-label={
            label
              ? label(state.disabled && !off ? undefined : targetMonth(state))
              : props["aria-label"]
          }
          type="button"
        >
          <StepChevron
            direction={direction}
            disabled={state.disabled}
            look={look}
          />
        </button>
      )}
      style={own.style}
      {...forced(off)}
    />
  );
}

/** The bar that holds Previous and Next, named as you named it. */
function Bar({
  children,
  className,
  look,
}: {
  children: React.ReactNode;
  className: string;
  look: CalendarLook;
}) {
  return (
    <nav
      aria-label={look.labels.labelNav?.() ?? "Navigation bar"}
      {...partProps(look, "nav", className)}
    >
      {children}
    </nav>
  );
}

/** Previous and Next in a bar above the months, which is where they go without a `navLayout`. */
export function NavigationBar({ display }: DisplayProperties) {
  return (
    <Bar className={calendarLayout.nav} look={display.look}>
      <Step direction="previous" display={display} placement="left" />
      <Step direction="next" display={display} placement="right" />
    </Bar>
  );
}

type CaptionNavigationProperties = DisplayProperties & {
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
  const { hideNavigation, look, navLayout } = display;
  if (hideNavigation) {
    return null;
  }
  if (navLayout === "around") {
    if (side === "before") {
      return first ? (
        <Step direction="previous" display={display} placement="left" />
      ) : null;
    }
    return last ? (
      <Step direction="next" display={display} placement="right" />
    ) : null;
  }
  if (navLayout === "after" && side === "after" && last) {
    return (
      <Bar className={calendarLayout.navAfter} look={look}>
        <Step direction="previous" display={display} placement="after" />
        <Step direction="next" display={display} placement="after" />
      </Bar>
    );
  }
  return null;
}
