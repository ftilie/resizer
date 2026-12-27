package main

import (
	"image"
	"math"
	"slices"

	"github.com/esimov/caire"
)

const (
	// gridSide is the most cells the stretch is worked out on, per side.
	gridSide = 128
	// The stiffness of each part of the image, compared to 1 for a plain
	// background. Stiffer parts stretch less.
	subjectStiffness = 4000
	detailStiffness  = 1.5
	// Neighboring lines move apart easily in a plain background, which keeps
	// slanted lines straight. Edges that run across the lines hold them together,
	// or else a horizon would bend.
	lineStiffness = 3
	edgeStiffness = 15000
	// edgeReach is how many lines an edge has to run across, in both directions.
	edgeReach = 4
	// maxStretch is how much wider a person may become.
	maxStretch = 0.08
	// maxSqueeze is how much narrower the background may become before the image
	// is cropped instead. In a background without any change along the way,
	// nobody can tell, so that may lose nearly everything.
	maxSqueeze      = 0.55
	maxPlainSqueeze = 0.96
	// plainChange is the change in color, from one 60th of the image to the next,
	// from which a background isn't plain anymore.
	plainChange = 4
	// maxSubjectSqueeze is how much narrower a subject may become.
	maxSubjectSqueeze = 0.03

	stretchSteps = 500
)

// stretchWidth makes img wider or narrower by spreading the change evenly over
// the background, while the subject keeps its shape. When the background can't get
// any narrower, the rest is cropped. isSideways tells that the left of img is the
// top of the picture.
//
// Seams would add or remove a few spots of the background instead. That shows as
// streaks, bent lines and hard edges in soft gradients. Here the image is a net of
// springs, stiff in the subject and soft around it, that is brought to the new
// width.
func stretchWidth(img *image.NRGBA, width int, subject []float32, isSideways bool, opts Options) (*seamMap, error) {
	srcW, height := img.Bounds().Dx(), img.Bounds().Dy()
	energy, err := caire.NewCarver(srcW, height).ComputeSeams(newProcessor(width, opts), img)
	if err != nil {
		return nil, err
	}

	cols, rows := min(srcW, gridSide), min(height, gridSide)
	stiffness, isFace := make([]float64, cols*rows), make([]bool, cols*rows)
	marked := make([]float64, cols*rows)
	count, edges := make([]float64, cols*rows), make([]float64, cols*rows)
	for y := range height {
		for x := range srcW {
			cell := y*rows/height*cols + x*cols/srcW
			count[cell]++
			stiffness[cell] += float64(energy.Pix[y*energy.Stride+x*4]) / 255
			if x > 0 {
				i := y*img.Stride + x*4
				for c := range 3 {
					edges[cell] += (float64(img.Pix[i+c]) - float64(img.Pix[i+c-4])) / (3 * 255)
				}
			}
			marked[cell] = max(marked[cell], float64(subject[y*srcW+x]))
			isFace[cell] = isFace[cell] || subject[y*srcW+x] >= faceWeight
		}
	}
	for i := range edges {
		edges[i] /= count[i]
	}
	ties := make([]float64, cols*rows)
	for i := range stiffness {
		stiffness[i] = 1 + detailStiffness*stiffness[i]/count[i] + subjectStiffness*marked[i]

		// In a texture, changes to lighter and darker cancel out along the way.
		var sum, n float64
		for y := max(0, i/cols-edgeReach); y <= min(rows-1, i/cols+edgeReach); y++ {
			sum += edges[y*cols+i%cols]
			n++
		}
		ties[i] = lineStiffness + edgeStiffness*math.Abs(sum/n) + subjectStiffness*marked[i]
	}

	// shift[y][x] is how far the left side of cell x moves. Lengths are in
	// pixels of img, except for the springs, which are all one cell long.
	shift := pull(stiffness, ties, cols, rows, float64(width-srcW))

	cellWidth := float64(srcW) / float64(cols)
	// How much wider each cell gets, by what is in it. Negative is narrower.
	var background, subjects, faces []float64
	for i := range stiffness {
		at := i/cols*(cols+1) + i%cols
		growth := (shift[at+1] - shift[at]) / cellWidth
		if marked[i] > 0 {
			subjects = append(subjects, growth)
		} else {
			background = append(background, growth)
		}
		if isFace[i] {
			faces = append(faces, growth)
		}
	}
	if width > srcW {
		if len(faces) > 0 && mean(faces) > maxStretch {
			return nil, errNoSpace
		}
		return follow(shift, cols, rows, srcW, width, height), nil
	}

	// Springs are linear, so half the change moves everything half as far.
	part := 1.0
	plain := max(0, 1-backgroundChange(img, subject)/plainChange)
	limit := maxSqueeze + (maxPlainSqueeze-maxSqueeze)*plain
	if most := -percentile(background, 0.02); most > limit {
		part = limit / most
	}
	if most := -percentile(subjects, 0.1); most > maxSubjectSqueeze {
		part = min(part, maxSubjectSqueeze/most)
	}
	for i := range shift {
		shift[i] *= part
	}
	squeezed := max(width, srcW-int(float64(srcW-width)*part))
	return follow(shift, cols, rows, srcW, squeezed, height).crop(width, energy, subject, isSideways), nil
}

// backgroundChange is how much the color of the background typically changes from
// left to right, between neighboring blocks. Averaging blocks leaves noise out.
func backgroundChange(img *image.NRGBA, subject []float32) float64 {
	const blockHeight = 8
	w, h := img.Bounds().Dx(), img.Bounds().Dy()
	blockWidth := max(1, w/60)
	var changes []float64
	for top := 0; top+blockHeight <= h; top += blockHeight {
		for left := 0; left+2*blockWidth <= w; left += blockWidth {
			var change [3]float64
			isBackground := true
			for y := top; y < top+blockHeight; y++ {
				for x := left; x < left+blockWidth; x++ {
					i := y*w + x
					next := i + blockWidth
					isBackground = isBackground && subject[i] == 0 && subject[next] == 0
					for c := range change {
						change[c] += float64(img.Pix[next*4+c]) - float64(img.Pix[i*4+c])
					}
				}
			}
			if isBackground {
				sum := math.Abs(change[0]) + math.Abs(change[1]) + math.Abs(change[2])
				changes = append(changes, sum/float64(blockWidth*blockHeight))
			}
		}
	}
	return percentile(changes, 0.75)
}

func mean(values []float64) float64 {
	var sum float64
	for _, v := range values {
		sum += v
	}
	return sum / float64(len(values))
}

// percentile returns the value that a share of the values is below.
func percentile(values []float64, share float64) float64 {
	if len(values) == 0 {
		return 0
	}
	slices.Sort(values)
	return values[int(share*float64(len(values)-1))]
}

// follow turns the shift of every knot of the net into a map.
func follow(shift []float64, cols, rows, srcW, width, height int) *seamMap {
	cellWidth := float64(srcW) / float64(cols)
	m := &seamMap{from: make([]float32, width*height), length: width}
	moved := make([]float64, cols+1)
	for y := range height {
		// Where the sides of the cells end up in this line.
		at := min(max((float64(y)+0.5)*float64(rows)/float64(height)-0.5, 0), float64(rows-1))
		above := int(at)
		below, t := min(above+1, rows-1), at-float64(above)
		for x := range moved {
			a, b := shift[above*(cols+1)+x], shift[below*(cols+1)+x]
			moved[x] = float64(x)*cellWidth + a + (b-a)*t
			if x > 0 {
				moved[x] = max(moved[x], moved[x-1]+1e-6)
			}
		}
		cell := 0
		line := m.line(y)
		for i := range line {
			position := float64(i) + 0.5
			for cell < cols-1 && moved[cell+1] < position {
				cell++
			}
			part := (position - moved[cell]) / (moved[cell+1] - moved[cell])
			from := (float64(cell)+part)*cellWidth - 0.5
			line[i] = float32(min(max(from, 0), float64(srcW-1)))
		}
	}
	return m
}

// pull holds the left side of the net, moves the right side by change and returns
// where every knot comes to rest. ties hold each line to the next.
func pull(stiffness, ties []float64, cols, rows int, change float64) []float64 {
	knots := cols + 1
	shift := make([]float64, knots*rows)
	// Start as if all lines were tied together, which is close to the answer.
	column := make([]float64, cols)
	var total float64
	for x := range cols {
		var sum float64
		for y := range rows {
			sum += stiffness[y*cols+x]
		}
		column[x] = 1 / sum
		total += column[x]
	}
	for y := range rows {
		for x := range cols {
			shift[y*knots+x+1] = shift[y*knots+x] + change*column[x]/total
		}
	}

	between := func(x, y int) float64 { // knot x of lines y and y+1
		cell := y*cols + min(x, cols-1)
		return min(ties[cell], ties[cell+cols])
	}
	const overshoot = 1.9 // gets to rest in far fewer steps
	for range stretchSteps {
		for y := range rows {
			for x := 1; x < cols; x++ {
				i := y*knots + x
				left, right := stiffness[y*cols+x-1], stiffness[y*cols+x]
				sum, weight := left*shift[i-1]+right*shift[i+1], left+right
				if y > 0 {
					k := between(x, y-1)
					sum += k * shift[i-knots]
					weight += k
				}
				if y < rows-1 {
					k := between(x, y)
					sum += k * shift[i+knots]
					weight += k
				}
				shift[i] += overshoot * (sum/weight - shift[i])
			}
		}
	}
	return shift
}
