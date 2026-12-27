"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { carveImage } from "./caireIntegration";
import { carveError, carveMethod, DRAFT_COST, planDraft, planFull, sizeError, type CarvePlan } from "./geometry";
import { canvasFromPixels, cropToFrame, encodeImage, padToFrame, padWithBlur, readPixels, scaleImage, type OutputOptions } from "./imageProcessor";
import type { ResizeSettings, SourceImage } from "./settings";

/** How long a draft should take, once the speed of this device is known. */
const DRAFT_TIME = 2000;
const MIN_DRAFT_COST = DRAFT_COST / 4;
const MAX_DRAFT_COST = DRAFT_COST * 3;

/** Carving speed measured on this device, in cost per millisecond. */
let carveSpeed: number | null = null;

const draftBudget = () =>
  carveSpeed === null ? DRAFT_COST : Math.min(MAX_DRAFT_COST, Math.max(MIN_DRAFT_COST, carveSpeed * DRAFT_TIME));

const RENDER_DELAY = 250;
const ENCODE_DELAY = 150;
/** Large images take longer per pixel than the draft they are estimated from. */
const ESTIMATE_MARGIN = 1.25;

interface Request {
  source: SourceImage;
  settings: ResizeSettings;
}

interface Result {
  request: Request;
  image: HTMLCanvasElement;
  /** True when image is a smaller preview of a slow content-aware resize. */
  isDraft: boolean;
  /** Milliseconds a full-size render should take, measured from the draft. */
  fullEstimate: number;
}

interface Encoded {
  result: Result;
  output: OutputOptions;
  blob: Blob;
  url: string;
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong.");

async function carve({ source, settings }: Request, plan: CarvePlan, signal: AbortSignal, onProgress: (value: number) => void) {
  const scaled = scaleImage(source.bitmap, plan.scaled);
  if (plan.cost === 0) return { image: scaled, elapsed: 0 };
  const { pixels, elapsed } = await carveImage(readPixels(scaled), plan.target, settings.carve, { signal, onProgress });
  // Very short runs mostly measure startup.
  if (elapsed > 200) carveSpeed = plan.cost / elapsed;
  return { image: canvasFromPixels(pixels), elapsed };
}

/** Keeps a preview of the resized image up to date with the settings. */
export function useResizer(source: SourceImage, settings: ResizeSettings, output: OutputOptions) {
  const request = useMemo(() => ({ source, settings }), [source, settings]);
  const [result, setResult] = useState<Result | null>(null);
  const [encoded, setEncoded] = useState<Encoded | null>(null);
  const [failure, setFailure] = useState<{ cause: object; message: string } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [isRenderingFull, setIsRenderingFull] = useState(false);
  const running = useRef<AbortController | null>(null);

  const isValid = sizeError(settings.size) === null;

  useEffect(() => {
    if (!isValid) return;
    const controller = new AbortController();
    const { signal } = controller;
    running.current = controller;

    const timer = setTimeout(async () => {
      try {
        const { size, fit, backdrop, blur, background } = settings;
        let next: Result;
        if (fit === "carve") {
          const method = carveMethod(settings.carveMethod, source.bitmap, size);
          const full = planFull(source.bitmap, size, method);
          const problem = carveError(full);
          if (problem) throw new Error(problem);
          const draft = planDraft(source.bitmap, size, method, draftBudget());
          const { image, elapsed } = await carve(request, draft, signal, setProgress);
          const fullEstimate = draft.isDraft ? (elapsed / draft.cost) * full.cost * ESTIMATE_MARGIN : 0;
          next = { request, image, isDraft: draft.isDraft, fullEstimate };
        } else {
          let image: HTMLCanvasElement;
          if (fit === "crop") image = cropToFrame(source.bitmap, size);
          else if (backdrop === "blur") image = padWithBlur(source.bitmap, size, blur, background);
          else image = padToFrame(source.bitmap, size, background);
          next = { request, image, isDraft: false, fullEstimate: 0 };
        }
        if (!signal.aborted) setResult(next);
      } catch (error) {
        if (!signal.aborted) setFailure({ cause: request, message: messageOf(error) });
      } finally {
        if (!signal.aborted) setProgress(null);
      }
    }, RENDER_DELAY);

    return () => {
      clearTimeout(timer);
      // A full render replaces the controller, so stop whichever is current.
      running.current?.abort();
      controller.abort();
      setProgress(null);
      setIsRenderingFull(false);
    };
  }, [request, source, settings, isValid]);

  useEffect(() => {
    if (!result) return;
    let isStale = false;
    const timer = setTimeout(async () => {
      try {
        const blob = await encodeImage(result.image, output);
        if (!isStale) setEncoded({ result, output, blob, url: URL.createObjectURL(blob) });
      } catch (error) {
        if (!isStale) setFailure({ cause: output, message: messageOf(error) });
      }
    }, ENCODE_DELAY);
    return () => {
      isStale = true;
      clearTimeout(timer);
    };
  }, [result, output]);

  useEffect(() => {
    if (!encoded) return;
    return () => URL.revokeObjectURL(encoded.url);
  }, [encoded]);

  /** Carves at full size. Resolves to the file, or null if cancelled or failed. */
  const renderFull = useCallback(async (): Promise<Blob | null> => {
    running.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    running.current = controller;
    setFailure(null);
    setProgress(0);
    setIsRenderingFull(true);
    try {
      const method = carveMethod(settings.carveMethod, source.bitmap, settings.size);
      const { image } = await carve(request, planFull(source.bitmap, settings.size, method), signal, setProgress);
      if (signal.aborted) return null;
      setResult({ request, image, isDraft: false, fullEstimate: 0 });
      return await encodeImage(image, output);
    } catch (error) {
      if (!signal.aborted) setFailure({ cause: request, message: messageOf(error) });
      return null;
    } finally {
      if (running.current === controller) {
        setProgress(null);
        setIsRenderingFull(false);
      }
    }
  }, [request, source, settings.size, settings.carveMethod, output]);

  const cancelFull = useCallback(() => running.current?.abort(), []);

  const error = failure && (failure.cause === request || failure.cause === output) ? failure.message : null;
  const isCurrent = result?.request === request;
  const isEncoded = isCurrent && encoded?.result === result && encoded.output === output;

  return {
    previewUrl: encoded?.url ?? null,
    /** The finished file, once it matches the current settings. */
    file: isEncoded && !result.isDraft ? encoded.blob : null,
    isDraft: isCurrent && result.isDraft,
    fullEstimate: isCurrent ? result.fullEstimate : 0,
    isUpdating: isValid && !error && !isEncoded,
    isRenderingFull,
    progress,
    error,
    renderFull,
    cancelFull,
  };
}
