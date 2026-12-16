import type * as React from "react";
import { describe, expectTypeOf, it } from "vitest";

import type { Calendar } from "./calendar";
import type { DateRange } from "./calendar-matchers";

type CalendarProps = React.ComponentProps<typeof Calendar>;

describe("Calendar onSelect hears an empty selection only when it can be empty", () => {
  it("takes a handler of a day when a single selection is required", () => {
    expectTypeOf<{
      mode: "single";
      onSelect: (selected: Date) => void;
      required: true;
    }>().toExtend<CalendarProps>();
    expectTypeOf<{
      mode: "single";
      onSelect: (selected: Date) => void;
    }>().not.toExtend<CalendarProps>();
    expectTypeOf<{
      mode: "single";
      onSelect: (selected?: Date) => void;
    }>().toExtend<CalendarProps>();
  });

  it("takes a handler of days when a multiple selection is required", () => {
    expectTypeOf<{
      mode: "multiple";
      onSelect: (selected: Date[]) => void;
      required: true;
    }>().toExtend<CalendarProps>();
    expectTypeOf<{
      mode: "multiple";
      onSelect: (selected: Date[]) => void;
    }>().not.toExtend<CalendarProps>();
    expectTypeOf<{
      mode: "multiple";
      onSelect: (selected?: Date[]) => void;
    }>().toExtend<CalendarProps>();
  });

  it("takes a handler of a range when a range selection is required", () => {
    expectTypeOf<{
      mode: "range";
      onSelect: (selected: DateRange) => void;
      required: true;
    }>().toExtend<CalendarProps>();
    expectTypeOf<{
      mode: "range";
      onSelect: (selected: DateRange) => void;
    }>().not.toExtend<CalendarProps>();
    expectTypeOf<{
      mode: "range";
      onSelect: (selected?: DateRange) => void;
    }>().toExtend<CalendarProps>();
  });

  it("takes resetOnSelect as a boolean", () => {
    expectTypeOf<{
      mode: "range";
      resetOnSelect: boolean;
    }>().toExtend<CalendarProps>();
    expectTypeOf<{
      mode: "range";
      resetOnSelect: "yes";
    }>().not.toExtend<CalendarProps>();
  });
});
