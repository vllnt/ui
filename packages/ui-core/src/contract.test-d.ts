import { expectTypeOf, it } from "vitest";

import type {
  ComponentContract,
  ContractDrift,
  ContractPlatformValue,
  ContractPropertyValue,
  ContractPropsFor,
} from "./index";

const button = {
  description: "Triggers an action.",
  name: "Button",
  platforms: {
    native: {},
    web: {
      inherits: "button element attributes",
      props: {
        asChild: { description: "Render the child.", type: "boolean" },
        size: {
          default: "lg",
          description: "Size.",
          type: "enum",
          values: ["lg", "xl"],
        },
      },
    },
  },
  props: {
    disabled: { description: "Off.", type: "boolean" },
    label: { description: "Text.", required: true, type: "text" },
    size: {
      default: "md",
      description: "Size.",
      type: "enum",
      values: ["md", "lg"],
    },
  },
} as const satisfies ComponentContract;

type Button = typeof button;

it("keeps the literal types of a contract written as const", () => {
  expectTypeOf(button).toExtend<ComponentContract>();
  expectTypeOf(button.props.size.values).toEqualTypeOf<readonly ["md", "lg"]>();
});

it("gives a platform the shared props plus its own", () => {
  expectTypeOf<keyof ContractPropsFor<Button, "native">>().toEqualTypeOf<
    "disabled" | "label" | "size"
  >();
  expectTypeOf<keyof ContractPropsFor<Button, "web">>().toEqualTypeOf<
    "asChild" | "disabled" | "label" | "size"
  >();
});

it("lets a platform restate a shared prop", () => {
  expectTypeOf<
    ContractPropsFor<Button, "native">["size"]["values"]
  >().toEqualTypeOf<readonly ["md", "lg"]>();
  expectTypeOf<
    ContractPropsFor<Button, "web">["size"]["values"]
  >().toEqualTypeOf<readonly ["lg", "xl"]>();
});

it("maps each prop type to its TypeScript value", () => {
  expectTypeOf<
    ContractPropertyValue<{ description: ""; type: "boolean" }>
  >().toEqualTypeOf<boolean>();
  expectTypeOf<
    ContractPropertyValue<{ description: ""; type: "number" }>
  >().toEqualTypeOf<number>();
  expectTypeOf<
    ContractPropertyValue<{ description: ""; type: "string" }>
  >().toEqualTypeOf<string>();
  expectTypeOf<
    ContractPropertyValue<{ description: ""; type: "text" }>
  >().toEqualTypeOf<number | string>();
  expectTypeOf<
    ContractPropertyValue<{
      description: "";
      type: "enum";
      values: readonly ["a", 1];
    }>
  >().toEqualTypeOf<1 | "a">();
});

it("leaves the renderer-specific prop types unknown", () => {
  expectTypeOf<
    ContractPropertyValue<{ description: ""; type: "node" }>
  >().toEqualTypeOf<unknown>();
  expectTypeOf<
    ContractPropertyValue<{ description: ""; type: "style" }>
  >().toEqualTypeOf<unknown>();
});

it("counts a shared value the platform forgot to restate", () => {
  expectTypeOf<ContractPlatformValue<Button, "native", "size">>().toEqualTypeOf<
    "lg" | "md"
  >();
  expectTypeOf<ContractPlatformValue<Button, "web", "size">>().toEqualTypeOf<
    "lg" | "md" | "xl"
  >();
});

type Props = {
  asChild?: boolean;
  disabled?: boolean;
  label: number | string;
  size?: "lg" | "md" | "xl";
};

it("reports no drift when the props match the contract", () => {
  expectTypeOf<ContractDrift<Button, "web", Props>>().toEqualTypeOf<never>();
  expectTypeOf<
    ContractDrift<
      Button,
      "native",
      Omit<Props, "asChild" | "size"> & { size?: "lg" | "md" }
    >
  >().toEqualTypeOf<never>();
});

it("names a prop the component leaves out", () => {
  expectTypeOf<
    ContractDrift<Button, "web", Omit<Props, "size">>
  >().toEqualTypeOf<"size: missing from the component">();
});

it("names a prop whose required flag differs", () => {
  expectTypeOf<
    ContractDrift<Button, "web", Omit<Props, "label"> & { label?: string }>
  >().toEqualTypeOf<"label: required differs from the contract">();
  expectTypeOf<
    ContractDrift<Button, "web", Omit<Props, "size"> & { size: "md" }>
  >().toEqualTypeOf<"size: required differs from the contract">();
});

it("names a prop whose type or values differ", () => {
  expectTypeOf<
    ContractDrift<Button, "web", Omit<Props, "size"> & { size?: "md" }>
  >().toEqualTypeOf<"size: type or values differ from the contract">();
  expectTypeOf<
    ContractDrift<Button, "web", Omit<Props, "size"> & { size?: "2xl" | "md" }>
  >().toEqualTypeOf<"size: type or values differ from the contract">();
  expectTypeOf<
    ContractDrift<Button, "web", Omit<Props, "disabled"> & { disabled?: 1 }>
  >().toEqualTypeOf<"disabled: type or values differ from the contract">();
});

it("names a prop that is not in the contract, unless the host forwards it", () => {
  expectTypeOf<
    ContractDrift<Button, "web", Props & { extra?: string }>
  >().toEqualTypeOf<"extra: not in the contract">();
  expectTypeOf<
    ContractDrift<
      Button,
      "web",
      Props & { className?: string },
      { className?: string }
    >
  >().toEqualTypeOf<never>();
});

it("lists every drift at once", () => {
  expectTypeOf<
    ContractDrift<
      Button,
      "web",
      Omit<Props, "disabled" | "size"> & { extra?: string; size?: "md" }
    >
  >().toEqualTypeOf<
    | "disabled: missing from the component"
    | "extra: not in the contract"
    | "size: type or values differ from the contract"
  >();
});
