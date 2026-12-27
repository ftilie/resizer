import { describe, expect, it } from "vitest";
import {
  CARVE_BUDGET, carveError, carveMethod, MAX_PIXELS, MAX_SIDE, aspectRatio, clampToLimits, containSize, coverSize,
  largestWithin, planCarve, sizeError, withSide,
  type CarveStep,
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

describe("carve plans", () => {
  const seams = ({ scaled, target }: CarveStep) =>
    [target.width - scaled.width, target.height - scaled.height];

  it("finds seams on a small copy when carving is slow", () => {
    const plan = planCarve(photo, { width: 1080, height: 1080 }, "remove");
    expect(plan.scaled).toEqual({ width: 1440, height: 1080 });
    expect(plan.small.scaled.width).toBeLessThan(600);
    expect(plan.cost).toBeLessThan(CARVE_BUDGET * 1.1);
  });
  it("carves at full size when that is fast", () => {
    const { small, scaled, target } = planCarve(photo, { width: 200, height: 200 }, "remove");
    expect(small).toEqual({ scaled, target });
    expect(planCarve(photo, { width: 2000, height: 1500 }, "remove").cost).toBe(0);
  });
  it("always changes the same single side, in the same direction", () => {
    for (const method of ["remove", "add"] as const) {
      for (let w = 1; w < 4500; w += 173) {
        for (let h = 1; h < 4500; h += 211) {
          const plan = planCarve(photo, { width: w, height: h }, method);
          expect(seams(plan.small).map(Math.sign)).toEqual(seams(plan).map(Math.sign));
          expect(Math.min(...Object.values(plan.small.target))).toBeGreaterThan(0);
        }
      }
    }
  });
  it("adds space by default only when a side has to grow", () => {
    expect(carveMethod(null, photo, { width: 5000, height: 3000 })).toBe("add");
    expect(carveMethod(null, photo, { width: 3000, height: 3000 })).toBe("remove");
    expect(carveMethod("remove", photo, { width: 5000, height: 3000 })).toBe("remove");
  });
  it("keeps the source size when only one side grows", () => {
    const plan = planCarve(photo, { width: 5000, height: 3000 }, "add");
    expect(plan.scaled).toEqual(photo);
    expect(plan.cost).toBeGreaterThan(0);
  });
  it("rejects shapes that carving can't reach", () => {
    expect(carveError(planCarve(photo, { width: 5000, height: 3000 }, "add"))).toBeNull();
    expect(carveError(planCarve(photo, { width: 6000, height: 1000 }, "add"))).not.toBeNull();
    expect(carveError(planCarve(photo, { width: 100, height: 8000 }, "remove"))).not.toBeNull();
  });
});
