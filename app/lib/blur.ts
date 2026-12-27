/** Averages each pixel with its neighbors along one axis, repeating the edges. */
function blurAxis(source: Uint8ClampedArray, target: Uint8ClampedArray, length: number, lines: number, step: number, lineStep: number, radius: number) {
  const span = radius * 2 + 1;
  for (let line = 0; line < lines; line++) {
    for (let channel = 0; channel < 4; channel++) {
      const start = line * lineStep + channel;
      const at = (i: number) => source[start + Math.min(length - 1, Math.max(0, i)) * step];
      let sum = 0;
      for (let i = -radius; i <= radius; i++) sum += at(i);
      for (let i = 0; i < length; i++) {
        target[start + i * step] = sum / span;
        sum += at(i + radius + 1) - at(i - radius);
      }
    }
  }
}

/**
 * Blurs opaque RGBA pixels in place. Three box blurs come close to a Gaussian.
 * Used because Safari doesn't support blur filters on a canvas.
 */
export function blurPixels(pixels: Uint8ClampedArray, width: number, height: number, radius: number) {
  const buffer = new Uint8ClampedArray(pixels.length);
  for (let pass = 0; pass < 3; pass++) {
    blurAxis(pixels, buffer, width, height, 4, width * 4, radius);
    blurAxis(buffer, pixels, height, width, width * 4, 4, radius);
  }
}
