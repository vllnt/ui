import type * as React from "react";
import { describe, expectTypeOf, it } from "vitest";

import type { Checkbox } from "./components/atoms/checkbox/checkbox";
import type { Label } from "./components/atoms/label/label";
import type {
  RadioGroup,
  RadioGroupItem,
} from "./components/atoms/radio-group/radio-group";
import type { Slider } from "./components/atoms/slider/slider";
import type { Switch } from "./components/atoms/switch/switch";
import type { ElementValue } from "./lib/html-props";

type SwitchProps = React.ComponentProps<typeof Switch>;
type CheckboxProps = React.ComponentProps<typeof Checkbox>;
type GroupProps = React.ComponentProps<typeof RadioGroup>;
type ItemProps = React.ComponentProps<typeof RadioGroupItem>;
type SliderProps = React.ComponentProps<typeof Slider>;
type LabelProps = React.ComponentProps<typeof Label>;

describe("form controls keep the 0.3.0 prop types", () => {
  it("lets a part render its child with asChild", () => {
    expectTypeOf<SwitchProps["asChild"]>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<CheckboxProps["asChild"]>().toEqualTypeOf<
      boolean | undefined
    >();
    expectTypeOf<GroupProps["asChild"]>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<ItemProps["asChild"]>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SliderProps["asChild"]>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<LabelProps["asChild"]>().toEqualTypeOf<boolean | undefined>();
  });

  it("takes a value attribute as a string, a number or a list", () => {
    expectTypeOf<SwitchProps["value"]>().toEqualTypeOf<ElementValue>();
    expectTypeOf<CheckboxProps["value"]>().toEqualTypeOf<ElementValue>();
    expectTypeOf<number>().toExtend<NonNullable<SwitchProps["value"]>>();
    expectTypeOf<string[]>().toExtend<NonNullable<CheckboxProps["value"]>>();
    expectTypeOf<boolean>().not.toExtend<NonNullable<SwitchProps["value"]>>();
  });

  it("takes the element props ui-sdk leaves out", () => {
    expectTypeOf<SwitchProps>().toHaveProperty("defaultValue");
    expectTypeOf<SwitchProps>().toHaveProperty("onChange");
    expectTypeOf<CheckboxProps>().toHaveProperty("onSelect");
    expectTypeOf<GroupProps>().toHaveProperty("onChange");
    expectTypeOf<SliderProps>().toHaveProperty("onChange");
  });

  it("types the radio group's value as a string", () => {
    expectTypeOf<GroupProps["value"]>().toEqualTypeOf<string | undefined>();
    expectTypeOf<string>().toExtend<NonNullable<GroupProps["defaultValue"]>>();
    expectTypeOf<number>().not.toExtend<
      NonNullable<GroupProps["defaultValue"]>
    >();
    expectTypeOf<
      NonNullable<GroupProps["onValueChange"]>
    >().parameters.toEqualTypeOf<[string]>();
    expectTypeOf<GroupProps["orientation"]>().toEqualTypeOf<
      "horizontal" | "vertical" | undefined
    >();
  });

  it("types the slider's value as a list", () => {
    expectTypeOf<SliderProps["value"]>().toEqualTypeOf<number[] | undefined>();
    expectTypeOf<SliderProps["defaultValue"]>().toEqualTypeOf<
      number[] | undefined
    >();
    expectTypeOf<
      NonNullable<SliderProps["onValueChange"]>
    >().parameters.toEqualTypeOf<[number[]]>();
    expectTypeOf<
      NonNullable<SliderProps["onValueCommit"]>
    >().parameters.toEqualTypeOf<[number[]]>();
  });

  it("names the slider's Radix-only props", () => {
    expectTypeOf<SliderProps["inverted"]>().toEqualTypeOf<
      boolean | undefined
    >();
    expectTypeOf<SliderProps["preserveThumbOrder"]>().toEqualTypeOf<
      boolean | undefined
    >();
    expectTypeOf<SliderProps["thumbLabels"]>().toEqualTypeOf<
      string[] | undefined
    >();
  });

  it("takes a ref typed for the element Radix rendered", () => {
    expectTypeOf<React.Ref<HTMLButtonElement>>().toExtend<SwitchProps["ref"]>();
    expectTypeOf<React.Ref<HTMLSpanElement>>().toExtend<SliderProps["ref"]>();
    expectTypeOf<React.Ref<HTMLElement>>().toExtend<SliderProps["ref"]>();
  });
});
