import { expect, it } from "vitest";
import { blurPixels } from "./blur";

const image = (width: number, height: number, value: (x: number, y: number) => number) =>
  Uint8ClampedArray.from({ length: width * height * 4 }, (_, i) =>
    i % 4 === 3 ? 255 : value((i >> 2) % width, Math.floor((i >> 2) / width)),
  );

it("leaves a flat image unchanged, edges included", () => {
  const pixels = image(9, 5, () => 90);
  blurPixels(pixels, 9, 5, 3);
  expect(pixels).toEqual(image(9, 5, () => 90));
});

it("spreads a bright spot evenly in both directions", () => {
  const pixels = image(21, 21, (x, y) => (x === 10 && y === 10 ? 255 : 0));
  blurPixels(pixels, 21, 21, 1);
  const at = (x: number, y: number) => pixels[(y * 21 + x) * 4];
  expect(at(10, 10)).toBeLessThan(60);
  expect(at(11, 10)).toBeGreaterThan(0);
  expect(at(11, 10)).toBe(at(9, 10));
  expect(at(10, 11)).toBe(at(10, 9));
  expect(at(0, 0)).toBe(0);
});

it("handles a radius larger than the image", () => {
  const pixels = image(3, 2, (x) => x * 100);
  blurPixels(pixels, 3, 2, 10);
  expect(pixels.every((value, i) => (i % 4 === 3 ? value === 255 : value > 50 && value < 150))).toBe(true);
});
