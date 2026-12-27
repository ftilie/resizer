package main

import (
	"image"
	"math"
	"slices"

	"github.com/disintegration/imaging"
	cimage "github.com/esimov/caire/image"
	pigo "github.com/esimov/pigo/pkg"
)

const (
	// analysisSide is the longest side of the copy used to look for subjects.
	analysisSide = 160
	// minFaceScore is the detection score below which a face is likely a mistake.
	minFaceScore = 8
	// minContrast is how far, in color steps, a subject has to be from its background.
	minContrast = 36
	// clearContrast is a distance that always counts, even if something else in the
	// image stands out far more.
	clearContrast = 70
	// outline is the smallest step between neighbors that can be an outline.
	outline = 7
	// minBandShare is how much wider, as a share of the image, a background band
	// is than the subject in it.
	minBandShare = 0.1
	// minSubjectShare is the share of the image below which marks are just noise.
	minSubjectShare = 0.004
	// maxSubjectShare is the share of the image beyond which nothing stands out.
	maxSubjectShare = 0.6

	// minBodyShare is how much of the area below a face has to stand out before
	// its outline is trusted.
	minBodyShare = 0.35

	bodyWeight = 1
	faceWeight = 4
)

// findSubject says how much each pixel of img matters: 0 for the background,
// bodyWeight for a subject and faceWeight for a face.
func findSubject(img *image.NRGBA) []float32 {
	w, h := img.Bounds().Dx(), img.Bounds().Dy()
	weights := standout(img)
	for _, face := range findFaces(img) {
		size := float64(face.Scale)
		x, y := float64(face.Col), float64(face.Row)
		fill(weights, w, h, x-0.5*size, y-0.8*size, x+0.5*size, y+0.75*size, bodyWeight)
		fill(weights, w, h, x-0.4*size, y-0.4*size, x+0.4*size, y+0.5*size, faceWeight)
		// The shoulders are a guess, only needed when clothes blend in.
		body := image.Rect(int(x-1.5*size), int(y+0.75*size), int(x+1.5*size), h).Intersect(img.Bounds())
		if share(weights, w, body) < minBodyShare {
			fill(weights, w, h, x-1.5*size, y+0.75*size, x+1.5*size, float64(h), bodyWeight)
		} else {
			fillGaps(weights, w, body)
		}
	}
	return weights
}

// share is the part of an area that is marked.
func share(weights []float32, w int, area image.Rectangle) float64 {
	marked := 0
	for y := area.Min.Y; y < area.Max.Y; y++ {
		for x := area.Min.X; x < area.Max.X; x++ {
			if weights[y*w+x] > 0 {
				marked++
			}
		}
	}
	return float64(marked) / float64(max(1, area.Dx()*area.Dy()))
}

// fillGaps marks what lies between marks on the same row, such as a light shirt
// in a dark jacket.
func fillGaps(weights []float32, w int, area image.Rectangle) {
	for y := area.Min.Y; y < area.Max.Y; y++ {
		row := weights[y*w+area.Min.X : y*w+area.Max.X]
		first := slices.IndexFunc(row, func(v float32) bool { return v > 0 })
		last := len(row) - 1
		for last > first && row[last] == 0 {
			last--
		}
		for x := max(first, 0); x < last; x++ {
			row[x] = max(row[x], bodyWeight)
		}
	}
}

func fill(weights []float32, w, h int, left, top, right, bottom float64, value float32) {
	for y := max(0, int(top)); y < min(h, int(bottom)); y++ {
		for x := max(0, int(left)); x < min(w, int(right)); x++ {
			weights[y*w+x] = max(weights[y*w+x], value)
		}
	}
}

func findFaces(img *image.NRGBA) []pigo.Detection {
	w, h := img.Bounds().Dx(), img.Bounds().Dy()
	side := min(w, h)
	detector := pigo.UnpackCascade()
	found := detector.RunClassifier(&pigo.CascadeParams{
		MinSize:     max(20, side/8),
		MaxSize:     side,
		ShiftFactor: 0.1,
		ScaleFactor: 1.1,
		ImageParams: pigo.ImageParams{Pixels: cimage.RgbToGrayscale(img), Rows: h, Cols: w, Dim: w},
	}, 0)
	faces := []pigo.Detection{}
	for _, face := range detector.ClusterDetections(found, 0.1) {
		if face.Q > minFaceScore {
			faces = append(faces, face)
		}
	}
	return faces
}

// standout marks what differs from the edges of the image.
//
// Each pixel gets its distance to every edge. Sky and ground are close to three
// edges. A subject is close to at most one, the one that cuts it off, so the
// second shortest distance tells them apart.
func standout(img *image.NRGBA) []float32 {
	w, h := img.Bounds().Dx(), img.Bounds().Dy()
	scale := math.Min(1, analysisSide/float64(max(w, h)))
	sw, sh := max(2, int(float64(w)*scale)), max(2, int(float64(h)*scale))
	small := imaging.Resize(img, sw, sh, imaging.Box)

	// How much the color has to change on the way to the edge. This follows soft
	// gradients, but in a busy background everything looks far away.
	marks := mark(imaging.Blur(small, 1), barrier)
	if marks == nil {
		// How different the color is from the closest one on the edge, with the
		// texture blurred away.
		marks = mark(imaging.Blur(small, 3), difference)
	}
	weights := make([]float32, w*h)
	if marks == nil {
		return weights
	}
	for y := range h {
		for x := range w {
			if marks[min(sh-1, y*sh/h)*sw+min(sw-1, x*sw/w)] {
				weights[y*w+x] = bodyWeight
			}
		}
	}
	return weights
}

// mark returns the pixels far from the edges, or nil when nothing stands out.
func mark(img *image.NRGBA, distance func(img *image.NRGBA, edge int) []float32) []bool {
	w, h := img.Bounds().Dx(), img.Bounds().Dy()
	var edges [4][]float32
	for edge := range edges {
		edges[edge] = distance(img, edge)
	}
	score := make([]float32, w*h)
	for i := range score {
		d := []float32{edges[0][i], edges[1][i], edges[2][i], edges[3][i]}
		slices.Sort(d)
		score[i] = d[1]
	}
	score = boxBlur(score, w, h, 2)
	outside := reachable(img)

	limit := min(max(minContrast, otsu(score)), clearContrast)
	marks, count := make([]bool, len(score)), 0
	for i, s := range score {
		if s > limit && !outside[i] {
			marks[i] = true
			count++
		}
	}
	if share := float64(count) / float64(len(score)); share < minSubjectShare || share > maxSubjectShare {
		return nil
	}
	trimBands(marks, w)
	return marks
}

// trimBands handles marks that run into a side of the image right next to a
// subject, such as a glowing horizon behind a tower. Where a row suddenly gets
// that much wider than the one above, only what continues from above stays marked.
func trimBands(marks []bool, w int) {
	for y := w; y < len(marks); y += w {
		row, above := marks[y:y+w], marks[y-w:y]
		for start := 0; start < w; start++ {
			if !row[start] {
				continue
			}
			end, held := start, 0
			for ; end < w && row[end]; end++ {
				if above[end] {
					held++
				}
			}
			atSide := start == 0 || end == w
			if size := end - start; atSide && held > 0 && float64(size-held) > minBandShare*float64(w) {
				for x := start; x < end; x++ {
					row[x] = slices.Contains(above[max(0, x-1):min(w, x+2)], true)
				}
			}
			start = end
		}
	}
}

// reachable tells which pixels connect to at least two edges without crossing an
// outline. It rules out soft gradients such as a sky, which can end up far from
// the color of the edges.
func reachable(img *image.NRGBA) []bool {
	w, h := img.Bounds().Dx(), img.Bounds().Dy()
	reached := make([]int, w*h)
	for edge := range 4 {
		seen, queue := make([]bool, w*h), []int{}
		visit := func(i int) {
			seen[i] = true
			reached[i]++
			queue = append(queue, i)
		}
		for i := range w * h {
			if onEdge(edge, i%w, i/w, w, h) {
				visit(i)
			}
		}
		for len(queue) > 0 {
			i := queue[0]
			queue = queue[1:]
			for _, step := range [][2]int{{-1, 0}, {1, 0}, {0, -1}, {0, 1}} {
				x, y := i%w+step[0], i/w+step[1]
				if next := y*w + x; x >= 0 && x < w && y >= 0 && y < h && !seen[next] && apart(img, i, next) < outline {
					visit(next)
				}
			}
		}
	}
	out := make([]bool, w*h)
	for i, n := range reached {
		out[i] = n > 1
	}
	return out
}

// apart is how much the colors of two pixels differ.
func apart(img *image.NRGBA, a, b int) (sum int) {
	for c := range 3 {
		d := int(img.Pix[a*4+c]) - int(img.Pix[b*4+c])
		sum += max(d, -d)
	}
	return sum
}

func onEdge(edge, x, y, w, h int) bool {
	return edge == 0 && y == 0 || edge == 1 && y == h-1 || edge == 2 && x == 0 || edge == 3 && x == w-1
}

// difference is the distance to the closest color on an edge.
func difference(img *image.NRGBA, edge int) []float32 {
	w, h := img.Bounds().Dx(), img.Bounds().Dy()
	colors := [][]uint8{}
	for i := range w * h {
		if onEdge(edge, i%w, i/w, w, h) {
			colors = append(colors, img.Pix[i*4:i*4+3])
		}
	}
	out := make([]float32, w*h)
	for i := range out {
		closest := math.MaxInt
		for _, color := range colors {
			sum := 0
			for c, v := range color {
				d := int(img.Pix[i*4+c]) - int(v)
				sum += max(d, -d)
			}
			closest = min(closest, sum)
		}
		out[i] = float32(closest)
	}
	return out
}

// barrier adds up the barrier distance of the three color channels.
func barrier(img *image.NRGBA, edge int) []float32 {
	out := channelBarrier(img, 0, edge)
	for channel := 1; channel < 3; channel++ {
		for i, d := range channelBarrier(img, channel, edge) {
			out[i] += d
		}
	}
	return out
}

// channelBarrier is the minimum barrier distance to one edge (top, bottom, left,
// right): the smallest range of values on any path there. Sweeping the image
// back and forth a few times gets close to the exact answer.
func channelBarrier(img *image.NRGBA, channel, edge int) []float32 {
	w, h := img.Bounds().Dx(), img.Bounds().Dy()
	dist, low, high := make([]float32, w*h), make([]float32, w*h), make([]float32, w*h)
	value := func(i int) float32 { return float32(img.Pix[i*4+channel]) }
	for y := range h {
		for x := range w {
			i := y*w + x
			low[i], high[i] = value(i), value(i)
			if !onEdge(edge, x, y, w, h) {
				dist[i] = math.MaxFloat32
			}
		}
	}
	relax := func(i, from int) {
		if dist[from] == math.MaxFloat32 {
			return
		}
		lo, hi := min(low[from], value(i)), max(high[from], value(i))
		if hi-lo < dist[i] {
			dist[i], low[i], high[i] = hi-lo, lo, hi
		}
	}
	for range 3 {
		for i := range w * h {
			if i%w > 0 {
				relax(i, i-1)
			}
			if i >= w {
				relax(i, i-w)
			}
		}
		for i := w*h - 1; i >= 0; i-- {
			if i%w < w-1 {
				relax(i, i+1)
			}
			if i < w*(h-1) {
				relax(i, i+w)
			}
		}
		// The same two sweeps, from the other corners.
		for y := range h {
			for x := w - 1; x >= 0; x-- {
				i := y*w + x
				if x < w-1 {
					relax(i, i+1)
				}
				if y > 0 {
					relax(i, i-w)
				}
			}
		}
		for y := h - 1; y >= 0; y-- {
			for x := range w {
				i := y*w + x
				if x > 0 {
					relax(i, i-1)
				}
				if y < h-1 {
					relax(i, i+w)
				}
			}
		}
	}
	return dist
}

func boxBlur(values []float32, w, h, radius int) []float32 {
	out := make([]float32, len(values))
	for y := range h {
		for x := range w {
			var sum float32
			n := 0
			for v := max(0, y-radius); v <= min(h-1, y+radius); v++ {
				for u := max(0, x-radius); u <= min(w-1, x+radius); u++ {
					sum += values[v*w+u]
					n++
				}
			}
			out[y*w+x] = sum / float32(n)
		}
	}
	return out
}

// otsu finds the value that best splits values in two groups.
func otsu(values []float32) float32 {
	var histogram [766]float64
	var sum float64
	for _, v := range values {
		histogram[int(v)]++
		sum += float64(int(v))
	}
	var best, below, sumBelow float64
	split := 0
	for t, n := range histogram {
		below += n
		sumBelow += float64(t) * n
		above := float64(len(values)) - below
		if below == 0 || above == 0 {
			continue
		}
		gap := sumBelow/below - (sum-sumBelow)/above
		if between := below * above * gap * gap; between > best {
			best, split = between, t
		}
	}
	return float32(split)
}
