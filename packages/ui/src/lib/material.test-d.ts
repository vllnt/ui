import type { Material as CoreMaterial } from "@vllnt/ui-core";
import { describe, expectTypeOf, it } from "vitest";

import type { Material } from "./material";

/**
 * The published web declarations cannot import `@vllnt/ui-core` (a
 * devDependency), so web keeps its own `Material`. This test is the lock.
 */
describe("web Material", () => {
  it("is the @vllnt/ui-core Material", () => {
    expectTypeOf<Material>().toEqualTypeOf<CoreMaterial>();
  });
});
