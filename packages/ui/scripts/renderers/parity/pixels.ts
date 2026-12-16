import { check, contrastRatio, type measure } from "./expectations.ts";

async function decode(data: string) {
  const bytes = await (await fetch("data:image/png;base64," + data)).blob();
  return createImageBitmap(bytes, { colorSpaceConversion: "none" });
}

export async function sampleDotContrast(
  png: string,
  dots: Array<{ id: string; box: ReturnType<typeof measure>["box"] }>,
) {
  const bitmap = await decode(png);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  try {
    check(context, "dot-contrast", "Could not decode the screenshot.");
    context.drawImage(bitmap, 0, 0);
    return dots.map(({ id, box: { x, y, width, height } }) => {
      const centerX = Math.floor(x + width / 2);
      const centerY = Math.floor(y + height / 2);
      // Sample inside the dot's curved edge and in the Badge padding to its left.
      const painted = context.getImageData(centerX - 1, centerY - 1, 2, 2).data;
      const surface = context.getImageData(Math.floor(x) - 2, centerY, 1, 1).data;
      check(surface[3] === 255, "dot-contrast", `${id} is missing a painted backdrop`);
      const ratios = [0, 4, 8, 12].map((index) => {
        check(painted[index + 3] === 255, "dot-contrast", `${id} has an unpainted center pixel`);
        return contrastRatio(painted.subarray(index, index + 3), surface);
      });
      return { id, ratio: Math.min(...ratios) };
    });
  } finally {
    bitmap.close();
  }
}

/** Compare decoded RGBA channels with zero tolerance, even if the PNG encodings differ. */
export async function comparePixels(first: string, second: string) {
  const [a, b] = await Promise.all([decode(first), decode(second)]);
  const width = Math.max(a.width, b.width);
  const height = Math.max(a.height, b.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Could not decode screenshots.");
  const rgba = (image: ImageBitmap) => {
    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, width, height).data;
  };
  const left = rgba(a);
  const right = rgba(b);
  const diff = context.createImageData(width, height);
  let count = 0;
  let firstDifference: { x: number; y: number } | undefined;
  for (let index = 0; index < left.length; index += 4) {
    const pixel = index / 4;
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    const cropped = (x >= a.width || y >= a.height) !== (x >= b.width || y >= b.height);
    if (cropped || left[index] !== right[index] || left[index + 1] !== right[index + 1] ||
        left[index + 2] !== right[index + 2] || left[index + 3] !== right[index + 3]) {
      firstDifference ??= { x, y };
      diff.data[index] = 255;
      diff.data[index + 2] = 255;
      diff.data[index + 3] = 255;
      count++;
    }
  }
  a.close();
  b.close();
  context.putImageData(diff, 0, 0);
  return { count, firstDifference, png: count ? (canvas.toDataURL().split(",")[1] ?? "") : "" };
}
