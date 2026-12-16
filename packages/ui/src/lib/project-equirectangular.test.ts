import { describe, expect, it } from "vitest";

import { projectEquirectangular } from "./project-equirectangular";

describe("projectEquirectangular", () => {
  it("puts longitude 0 and latitude 0 in the middle", () => {
    expect(projectEquirectangular([0, 0], 1000, 500)).toEqual({
      x: 500,
      y: 250,
    });
  });

  it("puts the north-west corner at the top left", () => {
    expect(projectEquirectangular([-180, 90], 1000, 500)).toEqual({
      x: 0,
      y: 0,
    });
  });

  it("puts the south-east corner at the bottom right", () => {
    expect(projectEquirectangular([180, -90], 1000, 500)).toEqual({
      x: 1000,
      y: 500,
    });
  });

  it("puts east to the right of west and north above south", () => {
    const paris = projectEquirectangular([2.35, 48.85], 1000, 500);
    const tokyo = projectEquirectangular([139.69, 35.69], 1000, 500);
    expect(tokyo.x).toBeGreaterThan(paris.x);
    expect(tokyo.y).toBeGreaterThan(paris.y);
    expect(paris.x).toBeCloseTo(506.5, 1);
    expect(paris.y).toBeCloseTo(114.3, 1);
  });

  it("scales to the width and height it is given", () => {
    expect(projectEquirectangular([90, 45], 720, 360)).toEqual({
      x: 540,
      y: 90,
    });
  });
});
