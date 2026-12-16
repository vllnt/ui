import type { componentContracts, ContractDrift } from "@vllnt/ui-core";
import type { ButtonHTMLAttributes } from "react";
import { describe, expectTypeOf, it } from "vitest";

import type { ButtonProps } from "./button";

type Drift = ContractDrift<
  typeof componentContracts.components.button,
  "web",
  ButtonProps,
  ButtonHTMLAttributes<HTMLButtonElement>
>;

/** On drift, the type error names each mismatch, such as "size: type or values differ from the contract". */
const noDrift: [Drift] extends [never] ? true : Drift = true;

describe("Button matches its @vllnt/ui-core contract on web", () => {
  it("has the contract's props, types and values, and no others", () => {
    expectTypeOf(noDrift).toEqualTypeOf<true>();
  });
});
