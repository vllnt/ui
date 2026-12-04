import {
  type ButtonSize,
  type ButtonVariant,
  componentContracts,
  type ContractDrift,
} from "@vllnt/ui-core";
import type { PressableProps } from "react-native";

import type { ButtonProps } from "./button";

type Drift = ContractDrift<
  typeof componentContracts.components.button,
  "native",
  ButtonProps,
  Omit<PressableProps, "children"> & { readonly ref?: unknown }
>;

type IsEqual<TLeft, TRight> = [TLeft] extends [TRight]
  ? [TRight] extends [TLeft]
    ? true
    : false
  : false;

/**
 * Checked by `typecheck`: on drift, the type error names each mismatch, such
 * as "size: type or values differ from the contract".
 */
const noDrift: [Drift] extends [never] ? true : Drift = true;

/**
 * `ButtonVariant` and `ButtonSize` come from the contract, so the props above
 * follow a contract change on their own. These pins fail `typecheck` on any
 * change to those values until a native review updates the styles and the pins.
 */
type Pinned<TActual, TPinned, TMessage extends string> =
  IsEqual<TActual, TPinned> extends true ? true : TMessage;

const variantsPinned: Pinned<
  ButtonVariant,
  "default" | "destructive" | "ghost" | "link" | "outline" | "secondary",
  "ButtonVariant changed in the contract: review native button-styles.ts, then this pin"
> = true;
const sizesPinned: Pinned<
  ButtonSize,
  "default" | "icon" | "lg" | "sm",
  "ButtonSize changed in the contract: review native button-styles.ts, then this pin"
> = true;

describe("Button matches its @vllnt/ui-core contract on native", () => {
  it("is a native platform of the contract, with no prop drift", () => {
    expect([noDrift, variantsPinned, sizesPinned]).toEqual([true, true, true]);
    expect(componentContracts.components.button.platforms).toHaveProperty(
      "native",
    );
  });
});
