"use client";

import { useEffect, useMemo, useState } from "react";
import { sizeError } from "./geometry";
import { cropToFrame, encodeImage, padToFrame, padWithBlur, type OutputOptions } from "./imageProcessor";
import type { ResizeSettings, SourceImage } from "./settings";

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

/** Keeps a preview of the resized image up to date with the settings. */
export function useResizer(source: SourceImage, settings: ResizeSettings, output: OutputOptions) {
  const request = useMemo(() => ({ source, settings }), [source, settings]);
  const [result, setResult] = useState<Result | null>(null);
  const [encoded, setEncoded] = useState<Encoded | null>(null);
  const [failure, setFailure] = useState<{ cause: object; message: string } | null>(null);

  const isValid = sizeError(settings.size) === null;

  useEffect(() => {
    if (!isValid) return;
    const timer = setTimeout(() => {
      try {
        const { size, fit, backdrop, blur, background } = settings;
        let image: HTMLCanvasElement;
        if (fit === "crop") image = cropToFrame(source.bitmap, size);
        else if (backdrop === "blur") image = padWithBlur(source.bitmap, size, blur, background);
        else image = padToFrame(source.bitmap, size, background);
        setResult({ request, image });
      } catch (error) {
        setFailure({ cause: request, message: messageOf(error) });
      }
    }, RENDER_DELAY);

    return () => clearTimeout(timer);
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

  const error = failure && (failure.cause === request || failure.cause === output) ? failure.message : null;
  const isCurrent = result?.request === request;
  const isEncoded = isCurrent && encoded?.result === result && encoded.output === output;

  return {
    previewUrl: encoded?.url ?? null,
    /** The finished file, once it matches the current settings. */
    file: isEncoded ? encoded.blob : null,
    isUpdating: isValid && !error && !isEncoded,
    error,
  };
}
