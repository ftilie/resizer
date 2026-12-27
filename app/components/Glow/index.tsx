"use client";

import { useEffect, useRef } from "react";
import { blurPixels } from "../../lib/blur";

/** The glow is this small and gets stretched, which smooths it further. */
const IMAGE = { width: 48, height: 32 };
const RADIUS = 7;
/** Three blur passes reach this far, so the light fades out before the edge. */
const MARGIN = RADIUS * 3 + 3;
const WIDTH = IMAGE.width + MARGIN * 2;
const HEIGHT = IMAGE.height + MARGIN * 2;

/** Dark images are brightened up to this much, or their glow would not show. */
const MAX_GAIN = 4;

interface GlowProps {
  /** Source of the image that should seem to shine. A small version is enough. */
  src: string;
  className?: string;
}

/**
 * Light around a box, made from the colors of an image. Place it behind the
 * image. It is drawn instead of using a CSS blur, because Safari cuts large
 * blurs off while they fade in.
 */
export function Glow({ src, className = "opacity-50" }: GlowProps) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let isStale = false;
    const image = new Image();
    image.onload = () => {
      const context = canvas.current?.getContext("2d", { willReadFrequently: true });
      if (isStale || !context) return;
      context.clearRect(0, 0, WIDTH, HEIGHT);
      context.drawImage(image, MARGIN, MARGIN, IMAGE.width, IMAGE.height);
      const pixels = context.getImageData(0, 0, WIDTH, HEIGHT);
      const { data } = pixels;
      blurPixels(data, WIDTH, HEIGHT, RADIUS);
      // The blur also mixed in the empty margin, which darkened the colors.
      const color = (i: number, c: number) => (data[i + c] * 255) / (data[i + 3] || 1);
      let brightest = 1;
      for (let i = 0; i < data.length; i += 4) {
        // Nearly transparent pixels are too imprecise to measure.
        if (data[i + 3] > 64) brightest = Math.max(brightest, color(i, 0), color(i, 1), color(i, 2));
      }
      const gain = Math.min(MAX_GAIN, 255 / brightest);
      for (let i = 0; i < data.length; i += 4) {
        for (let c = 0; c < 3; c++) data[i + c] = color(i, c) * gain;
      }
      context.putImageData(pixels, 0, 0);
    };
    image.src = src;
    return () => {
      isStale = true;
    };
  }, [src]);

  return (
    <canvas
      ref={canvas}
      width={WIDTH}
      height={HEIGHT}
      aria-hidden="true"
      // Sized so that the image part of the canvas covers the parent.
      style={{ width: `${(WIDTH / IMAGE.width) * 100}%`, height: `${(HEIGHT / IMAGE.height) * 100}%` }}
      className={`pointer-events-none absolute top-1/2 left-1/2 max-w-none -translate-1/2 ${className}`}
    />
  );
}
