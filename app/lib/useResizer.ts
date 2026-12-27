"use client";

import { useEffect, useMemo, useState } from "react";
import { findSeams } from "./caireIntegration";
import { CARVE_BUDGET, carveError, carveMethod, planCarve, sizeError } from "./geometry";
import { canvasFromPixels, cropToFrame, encodeImage, padToFrame, padWithBlur, readPixels, scaleImage, type OutputOptions } from "./imageProcessor";
import type { ResizeSettings, SourceImage } from "./settings";
import { applySeams } from "./warp";

/** How long finding seams should take, once the speed of this device is known. */
const CARVE_TIME = 2000;

/** Carving speed measured on this device, in cost per millisecond. */
let carveSpeed: number | null = null;

const carveBudget = () =>
  carveSpeed === null
    ? CARVE_BUDGET
    : Math.min(CARVE_BUDGET * 3, Math.max(CARVE_BUDGET / 4, carveSpeed * CARVE_TIME));

const RENDER_DELAY = 250;
const ENCODE_DELAY = 150;

interface Request {
  source: SourceImage;
  settings: ResizeSettings;
}

interface Result {
  request: Request;
  image: HTMLCanvasElement;
}

interface Encoded {
  result: Result;
  output: OutputOptions;
  blob: Blob;
  url: string;
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong.");

async function carve({ source, settings }: Request, signal: AbortSignal, onProgress: (value: number) => void) {
  const { bitmap } = source;
  const { size } = settings;
  const plan = planCarve(bitmap, size, carveMethod(settings.carveMethod, bitmap, size), carveBudget());
  const problem = carveError(plan);
  if (problem) throw new Error(problem);
  if (plan.cost === 0) return scaleImage(bitmap, size);

  // caire is slow, so it picks the seams on a small copy.
  const small = readPixels(await scaleImage(bitmap, plan.small.scaled));
  const { seams, elapsed } = await findSeams(small, plan.small.target, settings.carve, { signal, onProgress });
  // Very short runs mostly measure startup, and protecting subjects uses no seams.
  if (elapsed > 200 && !seams.isEven) carveSpeed = plan.cost / elapsed;
  const full = readPixels(await scaleImage(bitmap, plan.scaled));
  return canvasFromPixels(await applySeams(full, size, seams, signal));
}

function render(request: Request, signal: AbortSignal, onProgress: (value: number) => void) {
  const { source, settings } = request;
  const { size, fit, backdrop, blur, background } = settings;
  if (fit === "carve") return carve(request, signal, onProgress);
  if (fit === "crop") return cropToFrame(source.bitmap, size);
  if (backdrop === "blur") return padWithBlur(source.bitmap, size, blur, background);
  return padToFrame(source.bitmap, size, background);
}

/** Keeps a preview of the resized image up to date with the settings. */
export function useResizer(source: SourceImage, settings: ResizeSettings, output: OutputOptions) {
  const request = useMemo(() => ({ source, settings }), [source, settings]);
  const [result, setResult] = useState<Result | null>(null);
  const [encoded, setEncoded] = useState<Encoded | null>(null);
  const [failure, setFailure] = useState<{ cause: object; message: string } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);

  const isValid = sizeError(settings.size) === null;

  useEffect(() => {
    if (!isValid) return;
    const controller = new AbortController();
    const { signal } = controller;

    const timer = setTimeout(async () => {
      try {
        const image = await render(request, signal, setProgress);
        if (!signal.aborted) setResult({ request, image });
      } catch (error) {
        if (!signal.aborted) setFailure({ cause: request, message: messageOf(error) });
      } finally {
        if (!signal.aborted) setProgress(null);
      }
    }, RENDER_DELAY);

    return () => {
      clearTimeout(timer);
      controller.abort();
      setProgress(null);
    };
  }, [request, isValid]);

  useEffect(() => {
    if (!result) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const blob = await encodeImage(result.image, output, signal);
        if (!signal.aborted) setEncoded({ result, output, blob, url: URL.createObjectURL(blob) });
      } catch (error) {
        if (!signal.aborted) setFailure({ cause: output, message: messageOf(error) });
      }
    }, ENCODE_DELAY);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [result, output]);

  useEffect(() => {
    if (!encoded) return;
    return () => URL.revokeObjectURL(encoded.url);
  }, [encoded]);

  const error = failure && (failure.cause === request || failure.cause === output) ? failure.message : null;
  const isCurrent = result?.request === request;
  const isEncoded = isCurrent && encoded?.result === result && encoded.output === output;

  return {
    previewUrl: encoded?.url ?? null,
    /** The finished file, once it matches the current settings. */
    file: isEncoded ? encoded.blob : null,
    isUpdating: isValid && !error && !isEncoded,
    progress,
    error,
  };
}
