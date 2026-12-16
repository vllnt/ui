import type { componentContracts, ContractDrift } from "@vllnt/ui-core";
import type { Attributes, HTMLAttributes } from "react";
import { describe, expectTypeOf, it } from "vitest";

import type { GlassCardProps } from "./glass-card";

type Drift = ContractDrift<
  (typeof componentContracts.components)["glass-card"],
  "web",
  GlassCardProps,
  HTMLAttributes<HTMLDivElement> & Attributes
>;

/** On drift, the type error names each mismatch, such as "material: type or values differ from the contract". */
const noDrift: [Drift] extends [never] ? true : Drift = true;

describe("GlassCard matches its @vllnt/ui-core contract on web", () => {
  it("has the contract's props, types and values, and no others", () => {
    expectTypeOf(noDrift).toEqualTypeOf<true>();
  });
});
