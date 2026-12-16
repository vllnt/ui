import { describe, expect, it } from "vitest";

import { textPartialKeys, toolPartialKeys } from "./agent";

describe("streamed props", () => {
  it("publishes the progressively available data keys", () => {
    expect(toolPartialKeys).toStrictEqual(["output"]);
    expect(textPartialKeys).toStrictEqual(["text"]);
  });
});
