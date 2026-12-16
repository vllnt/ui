import { describe, expect, it } from "vitest";

import { resolveLabels } from "./resolve-labels";

type Labels = {
  count?: (n: number) => string;
  region?: string;
  stop?: string;
};

const DEFAULTS = {
  count: (n: number) => `${n.toString()} items`,
  region: "Region",
  stop: "Stop",
} satisfies Required<Labels>;

describe("resolveLabels", () => {
  it("returns the defaults without labels", () => {
    expect(resolveLabels<Labels>(DEFAULTS)).toEqual(DEFAULTS);
  });

  it("applies set overrides and keeps the defaults for undefined ones", () => {
    const resolved = resolveLabels<Labels>(DEFAULTS, {
      count: undefined,
      region: "Canvas",
      stop: undefined,
    });
    expect(resolved.region).toBe("Canvas");
    expect(resolved.stop).toBe("Stop");
    expect(resolved.count(2)).toBe("2 items");
  });

  it("keeps an empty string override", () => {
    expect(resolveLabels<Labels>(DEFAULTS, { stop: "" }).stop).toBe("");
  });

  it("does not mutate the defaults", () => {
    resolveLabels<Labels>(DEFAULTS, { region: "Canvas" });
    expect(DEFAULTS.region).toBe("Region");
  });
});
