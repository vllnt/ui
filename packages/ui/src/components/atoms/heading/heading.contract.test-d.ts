import type { componentContracts, ContractDrift } from "@vllnt/ui-core";
import type { HTMLAttributes } from "react";
import { describe, expectTypeOf, it } from "vitest";

import type { HeadingProps } from "./heading";

type Drift = ContractDrift<
  typeof componentContracts.components.heading,
  "web",
  HeadingProps,
  HTMLAttributes<HTMLHeadingElement> & { ref?: HeadingProps["ref"] }
>;

const noDrift: [Drift] extends [never] ? true : Drift = true;

describe("Heading matches its @vllnt/ui-core contract on web", () => {
  it("has the contract's props, types and values, and no others", () => {
    expectTypeOf(noDrift).toEqualTypeOf<true>();
  });
});
