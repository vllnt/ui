/** Compare decoded RGBA channels with zero tolerance, even if the PNG encodings differ. */
export async function comparePixels(first: string, second: string) {
  async function decode(data: string) {
    const bytes = await (await fetch("data:image/png;base64," + data)).blob();
    return createImageBitmap(bytes, { colorSpaceConversion: "none" });
  }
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
