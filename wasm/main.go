//go:build js && wasm

package main

import (
	"fmt"
	"image"
	"syscall/js"
)

// main registers caireCarve and keeps the instance alive for the worker.
func main() {
	js.Global().Set("caireCarve", js.FuncOf(carveJS))
	select {}
}

// carveJS is caireCarve(pixels, srcW, srcH, width, height, options, onProgress).
// It returns {pixels, width, height} or {error}.
func carveJS(_ js.Value, args []js.Value) (result any) {
	// A panic would end the Go program and leave the page waiting forever.
	defer func() {
		if r := recover(); r != nil {
			result = map[string]any{"error": fmt.Sprint(r)}
		}
	}()

	img := image.NewNRGBA(image.Rect(0, 0, args[1].Int(), args[2].Int()))
	if n := js.CopyBytesToGo(img.Pix, args[0]); n != len(img.Pix) {
		return map[string]any{"error": "pixel data does not match the image size"}
	}

	options, onProgress := args[5], args[6]
	opts := Options{
		BlurRadius:     options.Get("blurRadius").Int(),
		SobelThreshold: options.Get("sobelThreshold").Int(),
		ProtectFaces:   options.Get("protectFaces").Bool(),
	}

	out, err := carve(img, args[3].Int(), args[4].Int(), opts, func(done, total int) {
		onProgress.Invoke(done, total)
	})
	if err != nil {
		return map[string]any{"error": err.Error()}
	}

	pixels := js.Global().Get("Uint8ClampedArray").New(len(out.Pix))
	js.CopyBytesToJS(pixels, out.Pix)
	return map[string]any{"pixels": pixels, "width": out.Rect.Dx(), "height": out.Rect.Dy()}
}
