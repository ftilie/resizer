// Package main exposes the caire seam carver to the browser.
package main

import (
	"errors"
	"image"
	"image/draw"
	"math"

	"github.com/esimov/caire"
	cimage "github.com/esimov/caire/image"
)

// Options are the seam carving parameters the UI exposes.
type Options struct {
	BlurRadius     int
	SobelThreshold int
	// ProtectSubjects keeps people, animals and other things that stand out in
	// shape. The background is stretched or squeezed instead of using seams.
	ProtectSubjects bool
}

// growthPerBatch is the share of the original side added per batch of seams.
//
// While enlarging, caire remembers the seams it added so that it doesn't repeat
// them. With batches much smaller than this, one spot is repeated into a smear.
// With much larger ones, caire runs out of quiet areas and stretches the
// subjects.
const growthPerBatch = 0.06

const (
	// plainWeight is what a plain part of a subject counts for when cropping. The
	// most detailed part counts for 1 more.
	plainWeight = 0.1
)

// errNoSpace means that adding space would stretch a person.
var errNoSpace = errors.New("no space around the subject")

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
	var subject []float32
	if opts.ProtectSubjects {
		subject = findSubject(img)
	}
	if height == srcH {
		return carveWidth(img, width, subject, false, opts, onProgress)
	}

	// caire only finds seams from top to bottom, so turn the image on its side.
	// That puts the last column first.
	m, err := carveWidth(cimage.RotateImage90(img), height, rotate90(subject, srcW, srcH), true, opts, onProgress)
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

// rotate90 turns weights the way RotateImage90 turns the image.
func rotate90(weights []float32, w, h int) []float32 {
	if weights == nil {
		return nil
	}
	out := make([]float32, len(weights))
	for y := range h {
		for x := range w {
			out[(w-1-x)*h+y] = weights[y*w+x]
		}
	}
	return out
}

// carveWidth changes the width of img. subject holds the weight
// of each pixel of img, or is nil when nothing is protected. isSideways tells that
// the left of img is the top of the picture.
func carveWidth(img *image.NRGBA, width int, subject []float32, isSideways bool, opts Options, onProgress func(done, total int)) (*seamMap, error) {
	srcW, height := img.Bounds().Dx(), img.Bounds().Dy()
	if width != srcW && subject != nil {
		m, err := stretchWidth(img, width, subject, isSideways, opts)
		if err == nil && onProgress != nil {
			onProgress(1, 1)
		}
		return m, err
	}
	m := &seamMap{from: make([]float32, srcW*height), length: srcW}
	for i := range m.from {
		m.from[i] = float32(i % srcW)
	}

	p := newProcessor(width, opts)
	batch := max(1, int(float64(srcW)*growthPerBatch))
	total := max(srcW-width, width-srcW)
	for done := 0; done < total; done++ {
		grow := width > srcW
		if grow && done%batch == 0 {
			// A new processor forgets the seams added so far.
			p = newProcessor(width, opts)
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

// crop cuts both ends off to get to length. It keeps as much as possible of the
// subject, and of its detailed parts first, then centers it. With topFirst, the
// start of the lines counts for more, because heads matter more than feet.
func (m *seamMap) crop(length int, energy *image.NRGBA, subject []float32, topFirst bool) *seamMap {
	if length == m.length {
		return m
	}
	lines := len(m.from) / m.length
	srcLength := len(subject) / lines
	// sums[i] is the weight of the first i positions of all lines.
	sums := make([]float64, m.length+1)
	var moment float64
	for i := range m.length {
		var weight float64
		for n := range lines {
			from := int(m.line(n)[i])
			value := float64(subject[n*srcLength+from])
			if value < faceWeight {
				value *= plainWeight + float64(energy.Pix[n*energy.Stride+from*4])/255
			}
			weight += value
		}
		if topFirst {
			weight *= 1.5 - float64(i)/float64(m.length)
		}
		sums[i+1] = sums[i] + weight
		moment += weight * (float64(i) + 0.5)
	}
	center := float64(m.length) / 2
	if total := sums[m.length]; total > 0 {
		center = moment / total
	}
	start, best := 0, math.Inf(-1)
	for i := 0; i+length <= m.length; i++ {
		// The distance only decides between starts that keep the same amount.
		kept := sums[i+length] - sums[i] - 0.001*math.Abs(float64(i)+float64(length)/2-center)
		if kept > best {
			start, best = i, kept
		}
	}
	next := &seamMap{from: make([]float32, 0, lines*length), length: length}
	for n := range lines {
		next.from = append(next.from, m.line(n)[start:start+length]...)
	}
	return next
}

func newProcessor(width int, opts Options) *caire.Processor {
	return &caire.Processor{
		NewWidth:       width,
		BlurRadius:     opts.BlurRadius,
		SobelThreshold: opts.SobelThreshold,
		// caire draws on this mask and panics when it is nil.
		DebugMask: image.NewNRGBA(image.Rect(0, 0, 1, 1)),
	}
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
