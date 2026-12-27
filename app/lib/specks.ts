/** A small spot on a calm background, such as a star. */
export interface Speck {
  x: number;
  y: number;
  radius: number;
}

/** How much lighter or darker than its surroundings a speck is, from 0 to 255. */
const MIN_CONTRAST = 18;
/** The largest speck, as a share of the longest side. */
const MAX_SIZE = 1 / 60;
/** How much of the area around a speck may be detailed. More than this is a texture. */
const MAX_CLUTTER = 0.12;
const MAX_SPECKS = 6000;
/** How far a speck affects its surroundings, in times its radius. */
export const SPECK_REACH = 4;

/** Larger images are searched at a lower resolution, to save memory. */
const MAX_PIXELS = 4_000_000;

/**
 * Finds small spots that would visibly turn into dashes when stretched. Calls
 * pause between steps, so that the page can respond.
 */
export async function findSpecks(image: ImageData, pause: () => Promise<void>): Promise<Speck[]> {
  const scale = Math.ceil(Math.sqrt((image.width * image.height) / MAX_PIXELS));
  const width = Math.max(1, Math.floor(image.width / scale));
  const height = Math.max(1, Math.floor(image.height / scale));
  const maxSize = Math.max(4, Math.round(Math.max(width, height) * MAX_SIZE));
  // Wide enough that a bright speck hardly changes the average around it.
  const surroundings = maxSize * 2;
  const light = lightness(image, width, height, scale);
  await pause();

  const around = sums(light, width, height);
  const isDetail = new Uint8Array(light.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const average = around(x - surroundings, y - surroundings, x + surroundings, y + surroundings);
      if (Math.abs(light[i] - average) > MIN_CONTRAST) isDetail[i] = 1;
    }
  }

  await pause();

  const found: Speck[] = [];
  const isLarge = new Uint8Array(isDetail.length);
  const pixels: number[] = [];
  const stack: number[] = [];
  for (let start = 0; start < isDetail.length; start++) {
    if (isDetail[start] !== 1) continue;
    let [left, right, top, bottom] = [width, 0, height, 0];
    isDetail[start] = 2;
    stack.push(start);
    pixels.length = 0;
    while (stack.length > 0) {
      const i = stack.pop()!;
      pixels.push(i);
      const x = i % width;
      const y = (i - x) / width;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      for (let v = Math.max(0, y - 1); v <= Math.min(height - 1, y + 1); v++) {
        for (let u = Math.max(0, x - 1); u <= Math.min(width - 1, x + 1); u++) {
          if (isDetail[v * width + u] !== 1) continue;
          isDetail[v * width + u] = 2;
          stack.push(v * width + u);
        }
      }
    }
    const size = Math.max(right - left, bottom - top) + 1;
    if (size > maxSize) for (const i of pixels) isLarge[i] = 1;
    else found.push({ x: (left + right) / 2, y: (top + bottom) / 2, radius: size / 2 + 1 });
  }

  await pause();

  // Keeping a speck in shape stretches what is around it a bit more. That only
  // goes unnoticed where there is nothing else to see.
  const clutter = sums(isDetail.map((detail) => Math.min(detail, 1)), width, height);
  const large = sums(isLarge, width, height);
  const specks = found.filter(({ x, y, radius }) => {
    const reach = Math.max(maxSize, radius * SPECK_REACH);
    const box = [x - reach, y - reach, x + reach, y + reach].map(Math.round) as [number, number, number, number];
    return large(...box) === 0 && clutter(...box) < MAX_CLUTTER;
  });
  // The largest ones are the easiest to notice.
  if (specks.length > MAX_SPECKS) specks.sort((a, b) => b.radius - a.radius).length = MAX_SPECKS;
  const center = (scale - 1) / 2;
  return specks.map(({ x, y, radius }) => ({ x: x * scale + center, y: y * scale + center, radius: radius * scale }));
}

/** The lightness of each block of scale x scale pixels. */
function lightness({ data, width: rowLength }: ImageData, width: number, height: number, scale: number): Float32Array {
  const out = new Float32Array(width * height);
  for (let y = 0; y < height * scale; y++) {
    const row = Math.floor(y / scale) * width;
    for (let x = 0; x < width * scale; x++) {
      const i = (y * rowLength + x) * 4;
      out[row + Math.floor(x / scale)] += (data[i] + 2 * data[i + 1] + data[i + 2]) / (4 * scale * scale);
    }
  }
  return out;
}

/** Returns a function that gives the average of values in a box, however large. */
function sums(values: ArrayLike<number>, width: number, height: number) {
  const row = width + 1;
  const total = new Float64Array(row * (height + 1));
  for (let y = 0; y < height; y++) {
    let line = 0;
    for (let x = 0; x < width; x++) {
      line += values[y * width + x];
      total[(y + 1) * row + x + 1] = total[y * row + x + 1] + line;
    }
  }
  return (left: number, top: number, right: number, bottom: number) => {
    const x0 = Math.max(0, left);
    const y0 = Math.max(0, top);
    const x1 = Math.min(width, right + 1);
    const y1 = Math.min(height, bottom + 1);
    const sum = total[y1 * row + x1] - total[y0 * row + x1] - total[y1 * row + x0] + total[y0 * row + x0];
    return sum / ((x1 - x0) * (y1 - y0));
  };
}
