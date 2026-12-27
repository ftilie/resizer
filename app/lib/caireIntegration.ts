import type { Size } from "./geometry";
import type { SeamMap } from "./warp";

export interface CarveOptions {
  /** Blurs the edge map, so that seams avoid the area around details. */
  blurRadius: number;
  /** Edges weaker than this count as background. */
  sobelThreshold: number;
  /** Keeps people, animals and objects in shape, cropping what can't be removed around them. */
  protectSubjects: boolean;
}

export const DEFAULT_CARVE_OPTIONS: CarveOptions = { blurRadius: 4, sobelThreshold: 2, protectSubjects: true };

type WorkerMessage =
  | { type: "progress"; value: number }
  | { type: "done"; map: Float32Array; length: number; elapsed: number }
  | { type: "error"; message: string };

let idleWorker: Worker | null = null;

/**
 * Finds the seams to remove or add until pixels is target-sized, using caire in
 * a worker. Only one side may change.
 * Aborting stops the work at once.
 */
export function findSeams(
  pixels: ImageData,
  target: Size,
  options: CarveOptions,
  { signal, onProgress }: { signal: AbortSignal; onProgress: (value: number) => void },
): Promise<{ seams: SeamMap; elapsed: number }> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const sourceLength = pixels.height === target.height ? pixels.width : pixels.height;
    const worker = idleWorker ?? new Worker("/caire/worker.js");
    idleWorker = null;

    const finish = (reusable: boolean) => {
      signal.removeEventListener("abort", onAbort);
      if (reusable && !idleWorker) idleWorker = worker;
      else worker.terminate();
    };
    // A running carve can't receive messages, so the worker has to go.
    const onAbort = () => {
      finish(false);
      reject(signal.reason);
    };
    signal.addEventListener("abort", onAbort);

    worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
      if (data.type === "progress") return onProgress(data.value);
      finish(data.type === "done");
      if (data.type === "done") {
        resolve({ seams: { from: data.map, length: data.length, sourceLength, isEven: options.protectSubjects }, elapsed: data.elapsed });
      } else {
        reject(new Error(readableError(data.message)));
      }
    };
    worker.onerror = () => {
      finish(false);
      reject(new Error("Content-aware resizing couldn't start. Reload the page and try again."));
    };

    worker.postMessage(
      { pixels: pixels.data, srcWidth: pixels.width, srcHeight: pixels.height, ...target, options },
      [pixels.data.buffer],
    );
  });
}

function readableError(message: string): string {
  return message.includes("no space around")
    ? "There isn't enough empty space around the person to extend. Try removing space, or another size or fit."
    : `Content-aware resizing failed: ${message}`;
}
