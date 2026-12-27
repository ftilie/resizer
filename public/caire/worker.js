// Runs caire (Go, compiled to WebAssembly) off the main thread.
// Rebuild caire.wasm and wasm_exec.js with `npm run build:wasm`.
importScripts("wasm_exec.js");

const loading = fetch("caire.wasm").then(async (response) => {
  if (!response.ok) throw new Error(`caire.wasm returned ${response.status}`);
  return WebAssembly.compile(await response.arrayBuffer());
});

self.onmessage = async ({ data }) => {
  try {
    // caire keeps face detection state in globals, so each job gets its own instance.
    const go = new Go();
    const instance = await WebAssembly.instantiate(await loading, go.importObject);
    go.run(instance);

    const { pixels, srcWidth, srcHeight, width, height, options } = data;
    const started = performance.now();
    const result = self.caireCarve(
      new Uint8Array(pixels.buffer), srcWidth, srcHeight, width, height, options,
      (done, total) => self.postMessage({ type: "progress", value: done / total }),
    );
    if (result.error) throw new Error(result.error);
    self.postMessage({ type: "done", ...result, elapsed: performance.now() - started }, [result.pixels.buffer]);
  } catch (error) {
    self.postMessage({ type: "error", message: error.message });
  }
};
