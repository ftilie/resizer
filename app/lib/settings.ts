import { clampToLimits, type AspectId, type Size } from "./geometry";

export type FitMode = "crop" | "pad";
export type Backdrop = "blur" | "color";

export interface ResizeSettings {
  aspect: AspectId;
  size: Size;
  fit: FitMode;
  /** What fills the space around the image when padding. */
  backdrop: Backdrop;
  /** Backdrop blur, 1 to 100. */
  blur: number;
  /** Hex color for padding, also used behind transparency in JPG files. */
  background: string;
}

export interface SourceImage {
  name: string;
  bitmap: ImageBitmap;
  url: string;
}

export function initialSettings(source: Size): ResizeSettings {
  return {
    aspect: "original",
    size: clampToLimits(source),
    fit: "crop",
    backdrop: "blur",
    blur: 40,
    background: "#ffffff",
  };
}
