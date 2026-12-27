import type { Size } from "./geometry";
import { findSpecks, SPECK_REACH, type Speck } from "./specks";

/**
 * Where each pixel of a carved image came from. Carving moves pixels along one
 * axis only. A line runs along that axis: a row when the width changes, a column
 * when the height changes.
 */
export interface SeamMap {
  /** Source position of each pixel, line by line. Added pixels lie between their neighbors. */
  from: Float32Array;
  /** Pixels per line after carving. */
  length: number;
  /** Pixels per line before carving. */
  sourceLength: number;
  /** Whether the background was stretched or squeezed evenly, without any seams. */
  isEven?: boolean;
}

/** How long the page may be blocked at a time. */
const SLICE_TIME = 12;

const pause = () => new Promise((resolve) => setTimeout(resolve));

/**
 * Repeats on a large image what caire did to a small copy of it. Pixels are
 * moved, not scaled, so everything outside the seams stays as sharp as it was.
 */
export async function applySeams(source: ImageData, target: Size, seams: SeamMap, signal: AbortSignal): Promise<ImageData> {
  const isRows = source.height === target.height;
  const out = new ImageData(target.width, target.height);
  const sourceLength = isRows ? source.width : source.height;
  const targetLength = isRows ? target.width : target.height;
  const lines = seams.from.length / seams.length;
  const scale = (sourceLength - targetLength) / (seams.sourceLength - seams.length);
  const shifts = seams.isEven
    ? seams.from.map((from, i) => (from - (i % seams.length)) * scale)
    : seamShifts(seams, scale, lines);

  // The nearest two entries of the map along the line, for each output pixel.
  const along = neighbors(targetLength, seams.length);
  const across = neighbors(isRows ? target.height : target.width, lines);
  const step = isRows ? 4 : source.width * 4;

  const sourceAt = (position: number, line: number) => {
    const a = along.first[position];
    const b = along.second[position];
    const t = along.weight[position];
    const top = across.first[line] * seams.length;
    const bottom = across.second[line] * seams.length;
    const near = shifts[top + a] + (shifts[top + b] - shifts[top + a]) * t;
    const far = shifts[bottom + a] + (shifts[bottom + b] - shifts[bottom + a]) * t;
    return position + near + (far - near) * across.weight[line];
  };

  const rest = async () => {
    await pause();
    signal.throwIfAborted();
  };

  // Changing the shape of a speck shows, so only what is around it is changed.
  const specks = seams.isEven ? placeSpecks(await findSpecks(source, rest), isRows, targetLength, sourceAt) : [];
  const pull = new Float32Array(target.width);
  const weight = new Float32Array(target.width);
  let nextSpeck = 0;
  let active: PlacedSpeck[] = [];

  let sliceStart = performance.now();
  for (let y = 0; y < target.height; y++) {
    if (performance.now() - sliceStart > SLICE_TIME) {
      await rest();
      sliceStart = performance.now();
    }

    while (nextSpeck < specks.length && specks[nextSpeck].y - specks[nextSpeck].reach <= y) active.push(specks[nextSpeck++]);
    active = active.filter((speck) => speck.y + speck.reach >= y);
    if (active.length > 0) {
      pull.fill(0);
      weight.fill(0);
      for (const speck of active) {
        const end = Math.min(target.width - 1, Math.floor(speck.x + speck.reach));
        for (let x = Math.max(0, Math.ceil(speck.x - speck.reach)); x <= end; x++) {
          const strength = fade(Math.hypot(x - speck.x, y - speck.y), speck);
          if (strength === 0) continue;
          // Around its center, a speck is copied without stretching it.
          const unstretched = speck.from + (isRows ? x - speck.x : y - speck.y);
          pull[x] += strength * (unstretched - sourceAt(isRows ? x : y, isRows ? y : x));
          weight[x] += strength;
        }
      }
    }

    for (let x = 0; x < target.width; x++) {
      let from = sourceAt(isRows ? x : y, isRows ? y : x);
      if (active.length > 0 && weight[x] > 0) from += pull[x] / Math.max(1, weight[x]);
      const lineStart = isRows ? y * source.width * 4 : x * 4;
      sample(source.data, lineStart, step, sourceLength, from, out.data, (y * target.width + x) * 4);
    }
  }
  return out;
}

interface PlacedSpeck extends Speck {
  /** Position of the center on its line in the source. */
  from: number;
  /** Distance at which it stops having an effect. */
  reach: number;
}

/** Finds where specks end up, sorted by the first row they affect. */
function placeSpecks(
  specks: Speck[], isRows: boolean, length: number, sourceAt: (position: number, line: number) => number,
): PlacedSpeck[] {
  return specks
    .map(({ x, y, radius }) => {
      const from = isRows ? x : y;
      const line = isRows ? y : x;
      let low = 0;
      let high = length - 1;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (sourceAt(middle, Math.round(line)) < from) low = middle + 1;
        else high = middle;
      }
      const reach = radius * SPECK_REACH;
      return { x: isRows ? low : x, y: isRows ? y : low, radius, from: sourceAt(low, Math.round(line)), reach };
    })
    .sort((a, b) => a.y - a.reach - (b.y - b.reach));
}

/** 1 on the speck, falling smoothly to 0 around it. */
function fade(distance: number, { radius, reach }: PlacedSpeck): number {
  const t = Math.min(1, Math.max(0, (reach - distance) / (reach - radius)));
  return t * t * (3 - 2 * t);
}

/** How far each entry of the map moved, in pixels of the large image. */
function seamShifts(seams: SeamMap, scale: number, lines: number): Float32Array {
  const shifts = scaleShifts(seams, scale);
  return scale === 1 ? shifts : smooth(shifts, seams.length, lines);
}

/** The same, in steps of whole pixels. */
function scaleShifts({ from, length }: SeamMap, scale: number): Float32Array {
  const shifts = new Float32Array(from.length);
  for (let i = 0; i < from.length; i++) {
    const shift = from[i] - (i % length);
    const below = Math.floor(shift);
    // Whole pixels keep the areas between seams untouched.
    const start = Math.round(below * scale);
    shifts[i] = start + (Math.round((below + 1) * scale) - start) * (shift - below);
  }
  return shifts;
}

/**
 * Averages each shift with its neighbors. A seam in the small copy is several
 * pixels wide in the large image, and this hides its jagged edges.
 */
function smooth(shifts: Float32Array, length: number, lines: number): Float32Array {
  const across = new Float32Array(shifts.length);
  for (let line = 0; line < lines; line++) {
    const row = line * length;
    const before = Math.max(0, line - 1) * length;
    const after = Math.min(lines - 1, line + 1) * length;
    for (let i = 0; i < length; i++) {
      across[row + i] = (shifts[before + i] + 2 * shifts[row + i] + shifts[after + i]) / 4;
    }
  }
  const out = new Float32Array(shifts.length);
  for (let row = 0; row < shifts.length; row += length) {
    for (let i = 0; i < length; i++) {
      const before = across[row + Math.max(0, i - 1)];
      const after = across[row + Math.min(length - 1, i + 1)];
      out[row + i] = (before + 2 * across[row + i] + after) / 4;
    }
  }
  return out;
}

/** For each of count positions, the two closest entries of a smaller grid. */
function neighbors(count: number, entries: number) {
  const first = new Int32Array(count);
  const second = new Int32Array(count);
  const weight = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const at = Math.min(entries - 1, Math.max(0, ((i + 0.5) * entries) / count - 0.5));
    first[i] = Math.floor(at);
    second[i] = Math.min(entries - 1, first[i] + 1);
    weight[i] = at - first[i];
  }
  return { first, second, weight };
}

/** Reads the color at a position on a line, using a cubic filter between pixels. */
function sample(
  pixels: Uint8ClampedArray, lineStart: number, step: number, length: number, position: number,
  out: Uint8ClampedArray, to: number,
) {
  const last = length - 1;
  const at = Math.min(last, Math.max(0, position));
  const base = Math.floor(at);
  const t = at - base;
  const p1 = lineStart + base * step;
  if (t < 0.001) {
    for (let c = 0; c < 4; c++) out[to + c] = pixels[p1 + c];
    return;
  }
  const p0 = lineStart + Math.max(0, base - 1) * step;
  const p2 = lineStart + Math.min(last, base + 1) * step;
  const p3 = lineStart + Math.min(last, base + 2) * step;
  // Weighting by opacity keeps the hidden color of transparent pixels out.
  const w0 = 0.5 * t * (t * (2 - t) - 1) * pixels[p0 + 3];
  const w1 = 0.5 * (t * t * (3 * t - 5) + 2) * pixels[p1 + 3];
  const w2 = 0.5 * t * (t * (4 - 3 * t) + 1) * pixels[p2 + 3];
  const w3 = 0.5 * t * t * (t - 1) * pixels[p3 + 3];
  const alpha = w0 + w1 + w2 + w3;
  if (alpha <= 0) return;
  for (let c = 0; c < 3; c++) {
    out[to + c] = (w0 * pixels[p0 + c] + w1 * pixels[p1 + c] + w2 * pixels[p2 + c] + w3 * pixels[p3 + c]) / alpha;
  }
  out[to + 3] = alpha;
}
