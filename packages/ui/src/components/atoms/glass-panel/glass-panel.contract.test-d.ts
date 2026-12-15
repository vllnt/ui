import type { componentContracts, ContractDrift } from "@vllnt/ui-core";
import type { Attributes, HTMLAttributes } from "react";
import { describe, expectTypeOf, it } from "vitest";

import type { GlassPanelProps } from "./glass-panel";

type Drift = ContractDrift<
  (typeof componentContracts.components)["glass-panel"],
  "web",
  GlassPanelProps,
  HTMLAttributes<HTMLDivElement> & Attributes
>;

/** On drift, the type error names each mismatch, such as "material: type or values differ from the contract". */
const noDrift: [Drift] extends [never] ? true : Drift = true;

describe("GlassPanel matches its @vllnt/ui-core contract on web", () => {
  it("has the contract's props, types and values, and no others", () => {
    expectTypeOf(noDrift).toEqualTypeOf<true>();
  });
});
