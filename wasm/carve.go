// Package main exposes the caire seam carver to the browser.
package main

import (
	"errors"
	"image"
	"image/draw"

	"github.com/esimov/caire"
	pigo "github.com/esimov/pigo/pkg"
)

// Options are the seam carving parameters the UI exposes.
type Options struct {
	BlurRadius     int
	SobelThreshold int
	ProtectFaces   bool
}

// progressSteps is how many times a removal reports progress.
const progressSteps = 50

// growthPerBatch is the share of the original side added per batch of seams.
//
// While enlarging, caire remembers the seams it added so that it doesn't repeat
// them, and it forgets them on each Resize call. With batches much smaller than
// this, one spot is repeated into a smear. With much larger ones, caire runs
// out of quiet areas and stretches the subjects.
const growthPerBatch = 0.06

// carve adds or removes seams until img is width x height. The caller scales
// the image up front, so that only the difference in shape is left.
//
// caire has no progress callback, so the work is split into batches of seams.
// When removing, that does not change the result: each seam only depends on the
// current pixels.
func carve(img *image.NRGBA, width, height int, opts Options, onProgress func(done, total int)) (*image.NRGBA, error) {
	if width < 1 || height < 1 {
		return nil, errors.New("target size must be at least 1x1")
	}

	var detector *pigo.Pigo
	if opts.ProtectFaces {
		detector = pigo.UnpackCascade()
	}

	srcW, srcH := img.Bounds().Dx(), img.Bounds().Dy()
	total := abs(srcW-width) + abs(srcH-height)
	shrinkBatch := max(1, total/progressSteps)
	done := 0

	// next returns the size of a side after one more batch.
	next := func(current, target, original int) int {
		if current > target {
			return max(target, current-shrinkBatch)
		}
		return min(target, current+max(1, int(float64(original)*growthPerBatch)))
	}

	for img.Bounds().Dx() != width || img.Bounds().Dy() != height {
		p := &caire.Processor{
			BlurRadius:     opts.BlurRadius,
			SobelThreshold: opts.SobelThreshold,
			FaceDetector:   detector,
			FaceDetect:     detector != nil,
			// caire draws detected faces on this mask and panics when it is nil.
			DebugMask: image.NewNRGBA(image.Rect(0, 0, 1, 1)),
		}
		// One axis per call: caire rescales the image when both are set.
		if w := img.Bounds().Dx(); w != width {
			p.NewWidth = next(w, width, srcW)
			done += abs(w - p.NewWidth)
		} else {
			h := img.Bounds().Dy()
			p.NewHeight = next(h, height, srcH)
			done += abs(h - p.NewHeight)
		}

		out, err := p.Resize(img)
		if err != nil {
			return nil, err
		}
		img = toNRGBA(out)
		if onProgress != nil {
			onProgress(done, total)
		}
	}
	return img, nil
}

func abs(n int) int {
	return max(n, -n)
}

func toNRGBA(src image.Image) *image.NRGBA {
	if img, ok := src.(*image.NRGBA); ok && img.Rect.Min == (image.Point{}) && img.Stride == 4*img.Rect.Dx() {
		return img
	}
	dst := image.NewNRGBA(image.Rect(0, 0, src.Bounds().Dx(), src.Bounds().Dy()))
	draw.Draw(dst, dst.Bounds(), src, src.Bounds().Min, draw.Src)
	return dst
}
