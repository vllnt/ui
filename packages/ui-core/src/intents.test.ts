import { inputIntents } from "./index";
import { inputIntents as spatialIntents } from "./spatial";

describe("inputIntents from the root entry", () => {
  it("lists the four actions an input can ask a component to run", () => {
    expect([...inputIntents]).toEqual([
      "activate",
      "dismiss",
      "next",
      "previous",
    ]);
  });

  it("is the list that ./spatial exports, not a copy", () => {
    expect(inputIntents).toBe(spatialIntents);
  });
});
