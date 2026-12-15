import { describe, expect, it } from "vitest";

import manifest from "../package.json";

describe("@vllnt/ui-3d manifest", () => {
  it("has no runtime dependencies, so a consumer installs nothing it did not choose", () => {
    const fields = [
      "bundleDependencies",
      "bundledDependencies",
      "dependencies",
      "optionalDependencies",
    ];
    expect(fields.filter((field) => field in manifest)).toEqual([]);
  });

  it("asks for the three.js minor it was tested on, because three.js breaks between minors", () => {
    expect(manifest.peerDependencies.three).toBe(">=0.187.0 <0.188.0");
    expect(manifest.devDependencies.three).toBe("0.187.0");
  });

  it("asks for the ui-core 0.1 line, so a 0.2 that moves ./scene or ./spatial does not install beside it", () => {
    expect(manifest.peerDependencies["@vllnt/ui-core"]).toBe(">=0.1.0 <0.2.0");
  });

  it("publishes the xr entry from dist and keeps src for development", () => {
    expect(manifest.exports["./xr"].import).toBe("./src/xr.ts");
    expect(manifest.publishConfig.exports["./xr"].import).toBe("./dist/xr.js");
  });
});
