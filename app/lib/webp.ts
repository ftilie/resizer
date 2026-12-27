/**
 * Writes a WebP file with Google's encoder in a worker, for browsers such as
 * Safari that can't do it themselves. It is only downloaded when it is needed.
 */
export function encodeWebp(pixels: ImageData, quality: number, signal: AbortSignal): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const worker = new Worker(new URL("./webp.worker.ts", import.meta.url), { type: "module" });
    const finish = () => {
      worker.terminate();
      signal.removeEventListener("abort", onAbort);
    };
    const onAbort = () => {
      finish();
      reject(signal.reason);
    };
    const fail = () => {
      finish();
      reject(new Error("The WebP file couldn't be created. Try again or pick another format."));
    };
    signal.addEventListener("abort", onAbort);
    worker.onerror = fail;
    worker.onmessage = ({ data }: MessageEvent<{ file: ArrayBuffer } | { error: string }>) => {
      if ("error" in data) return fail();
      finish();
      resolve(new Blob([data.file], { type: "image/webp" }));
    };
    worker.postMessage({ pixels, quality }, [pixels.data.buffer]);
  });
}
