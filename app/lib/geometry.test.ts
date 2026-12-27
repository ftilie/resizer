import { describe, expect, it } from "vitest";
import {
  MAX_PIXELS, MAX_SIDE, aspectRatio, clampToLimits, containSize, coverSize, largestWithin, sizeError, withSide,
} from "./geometry";

const photo = { width: 4000, height: 3000 };

describe("aspect ratios", () => {
  it("resolves presets, the original and custom", () => {
    expect(aspectRatio("16:9", photo)).toBeCloseTo(16 / 9);
    expect(aspectRatio("original", photo)).toBeCloseTo(4 / 3);
    expect(aspectRatio("custom", photo)).toBeNull();
  });
  it("picks the largest size inside the source", () => {
    expect(largestWithin(photo, 1)).toEqual({ width: 3000, height: 3000 });
    expect(largestWithin(photo, 16 / 9)).toEqual({ width: 4000, height: 2250 });
  });
  it("moves the other side only when locked", () => {
    expect(withSide(photo, "width", 800, 4 / 3)).toEqual({ width: 800, height: 600 });
    expect(withSide(photo, "height", 600, 4 / 3)).toEqual({ width: 800, height: 600 });
    expect(withSide(photo, "width", 800, null)).toEqual({ width: 800, height: 3000 });
  });
});

describe("limits", () => {
  it("rejects sizes a canvas cannot hold", () => {
    expect(sizeError(photo)).toBeNull();
    for (const bad of [0, 1.5, NaN, MAX_SIDE + 1]) expect(sizeError({ width: bad, height: 10 })).not.toBeNull();
    expect(sizeError({ width: 8000, height: 8000 })).not.toBeNull();
  });
  it("clamps huge sources to a valid size", () => {
    const size = clampToLimits({ width: 12000, height: 9000 });
    expect(sizeError(size)).toBeNull();
    expect(size.width * size.height).toBeGreaterThan(MAX_PIXELS * 0.99);
    expect(size.width / size.height).toBeCloseTo(4 / 3, 2);
  });
});

describe("fitting", () => {
  it("covers and contains", () => {
    const target = { width: 1080, height: 1080 };
    expect(coverSize(photo, target)).toEqual({ width: 1440, height: 1080 });
    expect(containSize(photo, target)).toEqual({ width: 1080, height: 810 });
  });
  it("always covers the target exactly on one side", () => {
    for (let w = 1; w < 400; w += 7) {
      for (let h = 1; h < 400; h += 11) {
        const size = coverSize({ width: 1237, height: 811 }, { width: w, height: h });
        expect(size.width).toBeGreaterThanOrEqual(w);
        expect(size.height).toBeGreaterThanOrEqual(h);
        expect(size.width === w || size.height === h).toBe(true);
      }
    }
  });
});
