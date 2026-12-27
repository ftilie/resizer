export interface Size {
  width: number;
  height: number;
}

export type AspectId = "original" | "1:1" | "4:5" | "3:4" | "2:3" | "9:16" | "5:4" | "4:3" | "3:2" | "16:9" | "custom";

export const ASPECT_IDS: readonly AspectId[] = [
  "original", "1:1", "4:5", "3:4", "2:3", "9:16", "5:4", "4:3", "3:2", "16:9", "custom",
];

/** iPadOS reports itself as a Mac, but no Mac has a touchscreen. */
const isIOS =
  typeof navigator !== "undefined" &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

/** Browsers silently return blank canvases beyond limits like these. */
export const MAX_SIDE = 8192;
export const MAX_PIXELS = isIOS ? 16_777_216 : 40_000_000;

/** Width divided by height, or null when both sides are free. */
export function aspectRatio(id: AspectId, source: Size): number | null {
  if (id === "custom") return null;
  if (id === "original") return source.width / source.height;
  const [w, h] = id.split(":").map(Number);
  return w / h;
}

const atLeastOne = (n: number) => Math.max(1, Math.round(n));

/** The largest size with this ratio that needs no upscaling. */
export function largestWithin(source: Size, ratio: number): Size {
  const limit = clampToLimits(source);
  return limit.width / limit.height > ratio
    ? { width: atLeastOne(limit.height * ratio), height: limit.height }
    : { width: limit.width, height: atLeastOne(limit.width / ratio) };
}

/** Shrinks a size, keeping its shape, until a canvas can hold it. */
export function clampToLimits({ width, height }: Size): Size {
  const scale = Math.min(1, MAX_SIDE / width, MAX_SIDE / height, Math.sqrt(MAX_PIXELS / (width * height)));
  return scale === 1
    ? { width, height }
    : { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
}

/** Applies an edit to one side, moving the other when the ratio is locked. */
export function withSide(size: Size, side: keyof Size, value: number, ratio: number | null): Size {
  if (ratio === null) return { ...size, [side]: value };
  return side === "width"
    ? { width: value, height: atLeastOne(value / ratio) }
    : { width: atLeastOne(value * ratio), height: value };
}

export function sizeError({ width, height }: Size): string | null {
  if (![width, height].every((n) => Number.isInteger(n) && n >= 1)) return "Enter whole numbers of at least 1.";
  if (width > MAX_SIDE || height > MAX_SIDE) return `Each side can be at most ${MAX_SIDE} px.`;
  if (width * height > MAX_PIXELS) return `The image can be at most ${Math.floor(MAX_PIXELS / 1e6)} megapixels.`;
  return null;
}

/** The smallest version of source that fills target; one side matches it. */
export function coverSize(source: Size, target: Size): Size {
  const scale = Math.max(target.width / source.width, target.height / source.height);
  return {
    width: Math.max(target.width, Math.round(source.width * scale)),
    height: Math.max(target.height, Math.round(source.height * scale)),
  };
}

/** The largest version of source that fits inside target. */
export function containSize(source: Size, target: Size): Size {
  const scale = Math.min(target.width / source.width, target.height / source.height);
  return {
    width: Math.min(target.width, atLeastOne(source.width * scale)),
    height: Math.min(target.height, atLeastOne(source.height * scale)),
  };
}

/** Whether content-aware resizing takes away seams or inserts new ones. */
export type CarveMethod = "remove" | "add";

/** The user's choice, or else adding space when a side has to grow. */
export function carveMethod(chosen: CarveMethod | null, source: Size, target: Size): CarveMethod {
  return chosen ?? (target.width > source.width || target.height > source.height ? "add" : "remove");
}

/** Beyond this growth, there is more invented space than image. */
const MAX_GROWTH = 2;

export interface CarvePlan {
  /** Size the source is scaled to before seams are removed or added. */
  scaled: Size;
  /** Size after carving. */
  target: Size;
  /** Pixels visited; carving time is proportional to it. */
  cost: number;
  isDraft: boolean;
}

/** About two seconds of carving on a laptop. Used until the real speed is known. */
export const DRAFT_COST = 15_000_000;

function plan(source: Size, target: Size, method: CarveMethod, isDraft: boolean): CarvePlan {
  const scaled = method === "add" ? containSize(source, target) : coverSize(source, target);
  const seams = Math.abs(scaled.width - target.width) + Math.abs(scaled.height - target.height);
  const meanArea = (scaled.width * scaled.height + target.width * target.height) / 2;
  return { scaled, target, cost: meanArea * seams, isDraft };
}

export function planFull(source: Size, target: Size, method: CarveMethod): CarvePlan {
  return plan(source, target, method, false);
}

export function carveError({ scaled, target }: CarvePlan): string | null {
  if (sizeError(scaled)) {
    return "This shape is too far from the original to remove space. Try adding space, or another size or fit.";
  }
  if (target.width > scaled.width * MAX_GROWTH || target.height > scaled.height * MAX_GROWTH) {
    return "This shape needs more new space than the image has. Try removing space, or another size or fit.";
  }
  return null;
}

/** The full plan if it fits the budget, otherwise a smaller one that does. */
export function planDraft(source: Size, target: Size, method: CarveMethod, budget = DRAFT_COST): CarvePlan {
  const full = planFull(source, target, method);
  if (full.cost <= budget) return full;
  // Cost is area times seams, so it grows with the cube of the scale.
  const scale = Math.cbrt(budget / full.cost);
  return plan(
    source,
    { width: atLeastOne(target.width * scale), height: atLeastOne(target.height * scale) },
    method,
    true,
  );
}
