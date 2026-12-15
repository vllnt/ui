import { describe, expect, it } from "vitest";

import { componentContracts, validateComponentContracts } from "./index";

const glassSurfaces = ["glass-card", "glass-panel"] as const;

describe.each(glassSurfaces)("the %s contract", (id) => {
  const contract = componentContracts.components[id];

  it("names the component and says what it is for", () => {
    expect(contract.name).toBe(
      id === "glass-card" ? "GlassCard" : "GlassPanel",
    );
    expect(contract.description).toMatch(/glass/i);
  });

  it("takes the material prop, glass by default, glass or solid", () => {
    expect(contract.props.material).toMatchObject({
      default: "glass",
      type: "enum",
      values: ["glass", "solid"],
    });
  });

  it("lists web only, until a native renderer exists", () => {
    expect(Object.keys(contract.platforms)).toEqual(["web"]);
  });
});

it("keeps every contract, the glass ones included, valid", () => {
  expect(validateComponentContracts(componentContracts)).toEqual([]);
});
