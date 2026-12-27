import pica from "pica";
import { blurPixels } from "./blur";
import { containSize, type Size } from "./geometry";
import { encodeWebp } from "./webp";

export type OutputFormat = "image/jpeg" | "image/png" | "image/webp";

export interface OutputOptions {
  format: OutputFormat;
  /** 1 to 100. PNG ignores it. */
  quality: number;
  /** Shown behind transparent pixels in formats without transparency. */
  background: string;
}

export const FORMATS: Record<OutputFormat, { label: string; extension: string }> = {
  "image/jpeg": { label: "JPG", extension: "jpg" },
  "image/png": { label: "PNG", extension: "png" },
  "image/webp": { label: "WebP", extension: "webp" },
};

function createCanvas({ width, height }: Size) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This image is too large for your browser. Try a smaller size.");
  context.imageSmoothingQuality = "high";
  return { canvas, context };
}

/** Decodes a file, applying its EXIF rotation. */
export async function decodeImage(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Your browser can't open this image. Try a JPG, PNG or WebP file.");
  }
}

let resizer: ReturnType<typeof pica> | null = null;

/** Restores the crispness that averaging pixels takes away, without halos. */
const SHARPEN = { unsharpAmount: 60, unsharpRadius: 0.6, unsharpThreshold: 1 };

/** Scales with a Lanczos filter, which stays crisper than canvas scaling. */
export async function scaleImage(source: ImageBitmap, target: Size): Promise<HTMLCanvasElement> {
  const { canvas, context } = createCanvas(target);
  if (source.width === target.width && source.height === target.height) {
    context.drawImage(source, 0, 0);
    return canvas;
  }
  resizer ??= pica();
  const isSmaller = target.width < source.width;
  return resizer.resize(source, canvas, { filter: "lanczos3", ...(isSmaller && SHARPEN) });
}

function placeCentered(image: HTMLCanvasElement, target: Size, background?: string): HTMLCanvasElement {
  const { canvas, context } = createCanvas(target);
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, target.width, target.height);
  }
  context.drawImage(
    image,
    Math.round((target.width - image.width) / 2),
    Math.round((target.height - image.height) / 2),
  );
  return canvas;
}

/** Fills the frame and cuts off what does not fit. */
export async function cropToFrame(source: ImageBitmap, target: Size): Promise<HTMLCanvasElement> {
  const scale = Math.max(target.width / source.width, target.height / source.height);
  // Whole pixels only: a crop that starts between two pixels blurs them together.
  const width = Math.max(1, Math.min(source.width, Math.round(target.width / scale)));
  const height = Math.max(1, Math.min(source.height, Math.round(target.height / scale)));
  const left = Math.floor((source.width - width) / 2);
  const top = Math.floor((source.height - height) / 2);
  const region = await createImageBitmap(source, left, top, width, height);
  try {
    return await scaleImage(region, target);
  } finally {
    region.close();
  }
}

/** Shows the whole image and fills the rest with a color. */
export async function padToFrame(source: ImageBitmap, target: Size, background: string): Promise<HTMLCanvasElement> {
  return placeCentered(await scaleImage(source, containSize(source, target)), target, background);
}

/** The blur hides detail, so the backdrop is made at this size and scaled up. */
const BACKDROP_SIDE = 320;

/**
 * Shows the whole image over a zoomed-in, blurred copy of itself.
 * Strength runs from 1 to 100.
 */
export async function padWithBlur(
  source: ImageBitmap,
  target: Size,
  strength: number,
  background: string,
): Promise<HTMLCanvasElement> {
  const scale = Math.min(1, BACKDROP_SIDE / Math.max(target.width, target.height));
  const small = {
    width: Math.max(1, Math.round(target.width * scale)),
    height: Math.max(1, Math.round(target.height * scale)),
  };
  // The blur needs opaque pixels, so transparent images get the background color.
  const pixels = readPixels(placeCentered(await cropToFrame(source, small), small, background));
  const radius = Math.max(1, Math.round((strength / 1000) * Math.max(small.width, small.height)));
  blurPixels(pixels.data, small.width, small.height, radius);

  const { canvas, context } = createCanvas(target);
  context.drawImage(canvasFromPixels(pixels), 0, 0, target.width, target.height);
  const image = await scaleImage(source, containSize(source, target));
  context.drawImage(image, Math.round((target.width - image.width) / 2), Math.round((target.height - image.height) / 2));
  return canvas;
}

export function readPixels(canvas: HTMLCanvasElement): ImageData {
  return canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
}

export function canvasFromPixels(pixels: ImageData): HTMLCanvasElement {
  const { canvas, context } = createCanvas(pixels);
  context.putImageData(pixels, 0, 0);
  return canvas;
}

export async function encodeImage(image: HTMLCanvasElement, options: OutputOptions, signal: AbortSignal): Promise<Blob> {
  const { format, quality, background } = options;
  // JPG has no transparency, and browsers would fill it with black.
  const canvas = format === "image/jpeg" ? placeCentered(image, image, background) : image;
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format, quality / 100));
  if (!blob) throw new Error("Your browser couldn't create the file. Try a smaller size.");
  // Browsers fall back to PNG without an error when they can't write a format.
  if (blob.type !== format && format === "image/webp") return encodeWebp(readPixels(canvas), quality, signal);
  if (blob.type !== format) throw new Error(`Your browser can't save ${FORMATS[format].label} files. Pick another format.`);
  return blob;
}

export function outputName(original: string, size: Size, format: OutputFormat): string {
  const base = original.replace(/\.[^.]+$/, "") || "image";
  return `${base}-${size.width}x${size.height}.${FORMATS[format].extension}`;
}

/** Phones offer "Save Image" in the share sheet, which downloads can't do. */
export function canShareFiles(): boolean {
  return (
    matchMedia("(pointer: coarse)").matches &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [new File([""], "image.png", { type: "image/png" })] })
  );
}

/** Resolves to false when the user closes the share sheet. */
export async function shareFile(blob: Blob, name: string): Promise<boolean> {
  try {
    await navigator.share({ files: [new File([blob], name, { type: blob.type })] });
  } catch (error) {
    if ((error as Error).name === "AbortError") return false;
    saveFile(blob, name);
  }
  return true;
}

export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Safari still reads the URL after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
