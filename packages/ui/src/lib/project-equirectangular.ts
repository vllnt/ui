/**
 * Places a longitude and latitude on a flat map that uses the equirectangular
 * projection: the world is a rectangle, with longitude -180 to 180 across and
 * latitude 90 to -90 down.
 *
 * @param position - the place as `[longitude, latitude]` in degrees.
 * @param width - the width of the map, in the unit you draw in.
 * @param height - the height of the map, in the same unit.
 * @returns the `x` and `y` of the place, from the top left of the map.
 * @example
 * projectEquirectangular([0, 0], 1000, 500); // { x: 500, y: 250 }
 */
export function projectEquirectangular(
  position: readonly [number, number],
  width: number,
  height: number,
): { x: number; y: number } {
  const [lng, lat] = position;
  return {
    x: ((lng + 180) / 360) * width,
    y: ((90 - lat) / 180) * height,
  };
}
