// Package main exposes the caire seam carver to the browser.
package main

import (
	"errors"
	"image"
	"image/draw"

	"github.com/esimov/caire"
	cimage "github.com/esimov/caire/image"
	pigo "github.com/esimov/pigo/pkg"
)

// Options are the seam carving parameters the UI exposes.
type Options struct {
	BlurRadius     int
	SobelThreshold int
	ProtectFaces   bool
}

// growthPerBatch is the share of the original side added per batch of seams.
//
// While enlarging, caire remembers the seams it added so that it doesn't repeat
// them. With batches much smaller than this, one spot is repeated into a smear.
// With much larger ones, caire runs out of quiet areas and stretches the
// subjects.
const growthPerBatch = 0.06

// verticalFaceAngle is the angle caire uses to find faces in a rotated image.
const verticalFaceAngle = 0.2

// seamMap says where each pixel of a carved image came from. Carving moves
// pixels along one axis only. A line runs along that axis: a row when the width
// changes, a column when the height changes.
type seamMap struct {
	// from holds the source position of each pixel, line by line. Added pixels
	// lie between their neighbors, so positions can be fractional.
	from   []float32
	length int // pixels per line
}

// carve adds or removes seams until img is width x height, changing one side.
// It returns the map instead of the image, so that the caller can apply the
// same change to a larger version of img.
func carve(img *image.NRGBA, width, height int, opts Options, onProgress func(done, total int)) (*seamMap, error) {
	srcW, srcH := img.Bounds().Dx(), img.Bounds().Dy()
	if width < 1 || height < 1 {
		return nil, errors.New("target size must be at least 1x1")
	}
	if width != srcW && height != srcH {
		return nil, errors.New("only one side can change")
	}
	if height == srcH {
		return carveWidth(img, width, 0, opts, onProgress)
	}

	// caire only finds seams from top to bottom, so turn the image on its side.
	// That puts the last column first.
	m, err := carveWidth(cimage.RotateImage90(img), height, verticalFaceAngle, opts, onProgress)
	if err != nil {
		return nil, err
	}
	for a, b := 0, srcW-1; a < b; a, b = a+1, b-1 {
		first, last := m.line(a), m.line(b)
		for i := range first {
			first[i], last[i] = last[i], first[i]
		}
	}
	return m, nil
}

func (m *seamMap) line(n int) []float32 {
	return m.from[n*m.length : (n+1)*m.length]
}

func carveWidth(img *image.NRGBA, width int, faceAngle float64, opts Options, onProgress func(done, total int)) (*seamMap, error) {
	srcW, height := img.Bounds().Dx(), img.Bounds().Dy()
	m := &seamMap{from: make([]float32, srcW*height), length: srcW}
	for i := range m.from {
		m.from[i] = float32(i % srcW)
	}

	var detector *pigo.Pigo
	if opts.ProtectFaces {
		detector = pigo.UnpackCascade()
	}
	newProcessor := func() *caire.Processor {
		return &caire.Processor{
			NewWidth:       width,
			BlurRadius:     opts.BlurRadius,
			SobelThreshold: opts.SobelThreshold,
			FaceDetector:   detector,
			FaceAngle:      faceAngle,
			// caire draws detected faces on this mask and panics when it is nil.
			DebugMask: image.NewNRGBA(image.Rect(0, 0, 1, 1)),
		}
	}

	p := newProcessor()
	batch := max(1, int(float64(srcW)*growthPerBatch))
	total := max(srcW-width, width-srcW)
	for done := 0; done < total; done++ {
		grow := width > srcW
		if grow && done%batch == 0 {
			// A new processor forgets the seams added so far.
			p = newProcessor()
		}
		c := caire.NewCarver(m.length, height)
		if _, err := c.ComputeSeams(p, img); err != nil {
			return nil, err
		}
		seams := c.FindLowestEnergySeams(p)
		if grow {
			img = c.AddSeam(img, seams, false)
		} else {
			img = c.RemoveSeam(img, seams, false)
		}
		m = m.apply(seams, grow)
		if onProgress != nil {
			onProgress(done+1, total)
		}
	}
	return m, nil
}

// apply repeats on the map what caire did to the image.
func (m *seamMap) apply(seams []caire.Seam, grow bool) *seamMap {
	next := &seamMap{length: m.length - 1}
	if grow {
		next.length = m.length + 1
	}
	next.from = make([]float32, len(m.from)/m.length*next.length)
	for _, seam := range seams {
		src, dst := m.line(seam.Y), next.line(seam.Y)
		copy(dst, src[:seam.X])
		if grow {
			dst[seam.X] = (src[max(seam.X-1, 0)] + src[seam.X]) / 2
			copy(dst[seam.X+1:], src[seam.X:])
		} else {
			copy(dst[seam.X:], src[seam.X+1:])
		}
	}
	return next
}

func toNRGBA(src image.Image) *image.NRGBA {
	if img, ok := src.(*image.NRGBA); ok && img.Rect.Min == (image.Point{}) && img.Stride == 4*img.Rect.Dx() {
		return img
	}
	dst := image.NewNRGBA(image.Rect(0, 0, src.Bounds().Dx(), src.Bounds().Dy()))
	draw.Draw(dst, dst.Bounds(), src, src.Bounds().Min, draw.Src)
	return dst
}
