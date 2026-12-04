import { componentContracts, type ContractDrift } from "@vllnt/ui-core";
import type { PressableProps } from "react-native";

import type { ButtonProps } from "./button";

type Drift = ContractDrift<
  typeof componentContracts.components.button,
  "native",
  ButtonProps,
  Omit<PressableProps, "children"> & { readonly ref?: unknown }
>;

/**
 * Checked by `typecheck`: on drift, the type error names each mismatch, such
 * as "size: type or values differ from the contract".
 */
const noDrift: [Drift] extends [never] ? true : Drift = true;

describe("Button matches its @vllnt/ui-core contract on native", () => {
  it("is a native platform of the contract, with no prop drift", () => {
    expect(noDrift).toBe(true);
    expect(componentContracts.components.button.platforms).toHaveProperty(
      "native",
    );
  });
});
