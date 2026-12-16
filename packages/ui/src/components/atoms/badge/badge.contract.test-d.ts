import type { componentContracts, ContractDrift } from "@vllnt/ui-core";
import type { HTMLAttributes } from "react";
import { describe, expectTypeOf, it } from "vitest";

import type { BadgeProps } from "./badge";

type Drift = ContractDrift<
  typeof componentContracts.components.badge,
  "web",
  BadgeProps,
  HTMLAttributes<HTMLSpanElement>
>;

/** On drift, the type error names each mismatch, such as "tone: type or values differ from the contract". */
const noDrift: [Drift] extends [never] ? true : Drift = true;

describe("Badge matches its @vllnt/ui-core contract on web", () => {
  it("has the contract's props, types and values, and no others", () => {
    expectTypeOf(noDrift).toEqualTypeOf<true>();
  });
});
