import { beforeAll, describe, expect, it } from "vitest";
import { applySeams, type SeamMap } from "./warp";

const { signal } = new AbortController();

beforeAll(() => {
  // Node has no ImageData.
  globalThis.ImageData ??= class {
    data: Uint8ClampedArray;
    constructor(public width: number, public height: number) {
      this.data = new Uint8ClampedArray(width * height * 4);
    }
  } as unknown as typeof ImageData;
});

/** An image where every pixel has its own color. */
function numbered(width: number, height: number) {
  const image = new ImageData(width, height);
  for (let i = 0; i < width * height; i++) image.data.set([i % width, Math.floor(i / width), (i * 37) % 256, 255], i * 4);
  return image;
}

const pixel = (image: ImageData, x: number, y: number) =>
  [...image.data.slice((y * image.width + x) * 4, (y * image.width + x + 1) * 4)];

function map(lines: number, line: number[], sourceLength: number): SeamMap {
  return { from: Float32Array.from(Array(lines).fill(line).flat()), length: line.length, sourceLength };
}

describe("applySeams", () => {
  it("copies the kept pixels exactly at the same size", async () => {
    const source = numbered(6, 3);
    const out = await applySeams(source, { width: 4, height: 3 }, map(3, [0, 1, 4, 5], 6), signal);
    for (let y = 0; y < 3; y++) [0, 1, 4, 5].forEach((from, x) => expect(pixel(out, x, y)).toEqual(pixel(source, from, y)));
  });

  it("works on columns too", async () => {
    const source = numbered(3, 6);
    const out = await applySeams(source, { width: 3, height: 4 }, map(3, [0, 1, 4, 5], 6), signal);
    for (let x = 0; x < 3; x++) [0, 1, 4, 5].forEach((from, y) => expect(pixel(out, x, y)).toEqual(pixel(source, x, from)));
  });

  it("leaves a large image untouched away from the seams", async () => {
    const source = numbered(200, 40);
    // Removes the middle two of 20 columns, each 10 pixels wide in the source.
    const kept = [...Array(20).keys()].filter((i) => i !== 9 && i !== 10);
    const out = await applySeams(source, { width: 180, height: 40 }, map(4, kept, 20), signal);
    for (const x of [0, 30, 60]) expect(pixel(out, x, 20)).toEqual(pixel(source, x, 20));
    for (const x of [120, 150, 179]) expect(pixel(out, x, 20)).toEqual(pixel(source, x + 20, 20));
  });

  it("adds pixels between their neighbors", async () => {
    const out = await applySeams(numbered(4, 2), { width: 5, height: 2 }, map(2, [0, 1, 1.5, 2, 3], 4), signal);
    expect([0, 1, 3, 4].map((x) => pixel(out, x, 0)[0])).toEqual([0, 1, 2, 3]);
    expect(pixel(out, 2, 0)[3]).toBe(255);
  });

  it.each(["width", "height"] as const)("keeps a star round when the %s is stretched", async (side) => {
    const source = new ImageData(400, 400);
    for (let i = 0; i < 400 * 400; i++) {
      const isStar = Math.hypot((i % 400) - 200, Math.floor(i / 400) - 200) < 2.5;
      source.data.set(isStar ? [255, 255, 255, 255] : [20, 30, 80, 255], i * 4);
    }
    const doubled = Array.from({ length: 800 }, (_, i) => Math.min(399, Math.max(0, (i + 0.5) / 2 - 0.5)));
    const out = await applySeams(source, { width: 400, height: 400, [side]: 800 }, { ...map(400, doubled, 400), isEven: true }, signal);

    const columns = new Set<number>();
    const rows = new Set<number>();
    for (let y = 0; y < out.height; y++) {
      for (let x = 0; x < out.width; x++) {
        if (pixel(out, x, y)[0] < 140) continue;
        columns.add(x);
        rows.add(y);
      }
    }
    expect(columns.size).toBeGreaterThan(3);
    expect(Math.abs(columns.size - rows.size)).toBeLessThanOrEqual(1);
  });
});
