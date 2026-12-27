import encode from "@jsquash/webp/encode";

// The DOM types describe a page, so spell out the worker's version.
const scope = self as unknown as {
  onmessage: (event: MessageEvent<{ pixels: ImageData; quality: number }>) => void;
  postMessage: (message: { file: ArrayBuffer } | { error: string }, transfer?: Transferable[]) => void;
};

scope.onmessage = async ({ data }) => {
  try {
    const file = await encode(data.pixels, { quality: data.quality });
    scope.postMessage({ file }, [file]);
  } catch (error) {
    scope.postMessage({ error: String(error) });
  }
};
