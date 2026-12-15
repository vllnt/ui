import { expectTypeOf, it } from "vitest";

import type { componentContracts, Material } from "./index";

it("is the glass or solid material", () => {
  expectTypeOf<Material>().toEqualTypeOf<"glass" | "solid">();
});

it("follows the material prop of the glass surface contracts", () => {
  type Values<TId extends "glass-card" | "glass-panel"> =
    (typeof componentContracts.components)[TId]["props"]["material"]["values"][number];

  expectTypeOf<Values<"glass-card">>().toEqualTypeOf<Material>();
  expectTypeOf<Values<"glass-panel">>().toEqualTypeOf<Material>();
});
