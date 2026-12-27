package main

import (
	"bytes"
	"image"
	"image/color"
	_ "image/jpeg"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/esimov/caire"
)

var testOpts = Options{BlurRadius: 4, SobelThreshold: 2}

// scene is a flat background with a detailed block, the case seam carving is for.
func scene(w, h int) *image.NRGBA {
	img := image.NewNRGBA(image.Rect(0, 0, w, h))
	for y := range h {
		for x := range w {
			c := color.NRGBA{120, 160, 200, 255}
			if x >= w/2 && x < w/2+30 && y >= h/3 && y < h/3+30 && (x/3+y/3)%2 == 0 {
				c = color.NRGBA{250, 20, 20, 255}
			}
			img.SetNRGBA(x, y, c)
		}
	}
	return img
}

// render applies a map to the image it was made from.
func render(src *image.NRGBA, m *seamMap, w, h int) *image.NRGBA {
	out := image.NewNRGBA(image.Rect(0, 0, w, h))
	for y := range h {
		for x := range w {
			if h == src.Bounds().Dy() {
				out.SetNRGBA(x, y, src.NRGBAAt(int(m.line(y)[x]+0.5), y))
			} else {
				out.SetNRGBA(x, y, src.NRGBAAt(x, int(m.line(x)[y]+0.5)))
			}
		}
	}
	return out
}

func mustCarve(t *testing.T, src *image.NRGBA, w, h int, opts Options) *image.NRGBA {
	t.Helper()
	m, err := carve(src, w, h, opts, nil)
	if err != nil {
		t.Fatal(err)
	}
	return render(src, m, w, h)
}

func red(img *image.NRGBA) (n int) {
	for i := 0; i < len(img.Pix); i += 4 {
		if img.Pix[i] == 250 {
			n++
		}
	}
	return n
}

func TestMapCoversTheSource(t *testing.T) {
	for _, tc := range []struct{ w, h int }{{120, 100}, {160, 70}, {160, 100}, {159, 100}, {220, 100}, {160, 140}} {
		var last, total int
		m, err := carve(scene(160, 100), tc.w, tc.h, testOpts, func(d, n int) { last, total = d, n })
		if err != nil {
			t.Fatal(err)
		}
		lines, length, limit := tc.h, tc.w, float32(159)
		if tc.h != 100 {
			lines, length, limit = tc.w, tc.h, 99
		}
		if m.length != length || len(m.from) != lines*length {
			t.Fatalf("%v: map is %d of %d", tc, m.length, len(m.from))
		}
		for n := range lines {
			line := m.line(n)
			for i, from := range line {
				if from < 0 || from > limit || (i > 0 && from < line[i-1]) {
					t.Fatalf("%v: line %d jumps to %v at %d", tc, n, from, i)
				}
			}
		}
		if last != total {
			t.Errorf("progress ended at %d of %d", last, total)
		}
	}
}

func TestCarveKeepsDetail(t *testing.T) {
	src := scene(160, 100)
	for _, size := range []image.Point{{100, 100}, {160, 60}, {230, 100}, {160, 145}} {
		if out := mustCarve(t, src, size.X, size.Y, testOpts); red(out) != red(src) {
			t.Errorf("detailed block changed at %v: %d pixels, want %d", size, red(out), red(src))
		}
	}
}

func TestMatchesCaire(t *testing.T) {
	for _, size := range []image.Point{{130, 80}, {260, 50}} {
		p := &caire.Processor{BlurRadius: testOpts.BlurRadius, SobelThreshold: testOpts.SobelThreshold}
		if size.X != 260 {
			p.NewWidth = size.X
		} else {
			p.NewHeight = size.Y
		}
		direct, err := p.Resize(scene(260, 80))
		if err != nil {
			t.Fatal(err)
		}
		if !bytes.Equal(mustCarve(t, scene(260, 80), size.X, size.Y, testOpts).Pix, toNRGBA(direct).Pix) {
			t.Errorf("%v differs from caire's own resize", size)
		}
	}
}

func TestCarveRejectsBadSizes(t *testing.T) {
	for _, size := range []image.Point{{0, 50}, {40, 40}} {
		if _, err := carve(scene(50, 50), size.X, size.Y, testOpts, nil); err == nil {
			t.Errorf("expected an error for %v", size)
		}
	}
}

// portrait has a plain, dark figure that is cut off at the bottom. Without
// protection it looks as empty as the wall behind it.
func portrait(w, h int) *image.NRGBA {
	img := image.NewNRGBA(image.Rect(0, 0, w, h))
	for y := range h {
		for x := range w {
			c := color.NRGBA{200, 200, 190, 255}
			if x >= w/3 && x < 2*w/3 && y >= h/3 {
				c = color.NRGBA{20, 20, 60, 255}
			}
			img.SetNRGBA(x, y, c)
		}
	}
	return img
}

func TestProtectedSubjectKeepsItsShape(t *testing.T) {
	src := portrait(120, 150)
	opts := testOpts
	opts.ProtectSubjects = true
	dark := func(img *image.NRGBA, x, y int) bool { return img.NRGBAAt(x, y).R < 100 }

	// Narrower: there is enough wall to remove.
	out := mustCarve(t, src, 70, 150, opts)
	width := 0
	for x := range 70 {
		if dark(out, x, 140) {
			width++
		}
	}
	if width != 40 {
		t.Errorf("figure is %d wide, want 40", width)
	}

	// Lower than the figure: its top has to stay and its bottom is cut off.
	m, err := carve(src, 120, 60, opts, nil)
	if err != nil {
		t.Fatal(err)
	}
	line := m.line(60)
	for i := 1; i < len(line); i++ {
		if line[i-1] >= 50 && line[i] > line[i-1]+1.1 {
			t.Fatalf("figure is squashed at %v", line[i])
		}
	}
	if line[0] >= 50 || line[len(line)-1] >= 140 {
		t.Errorf("kept %v to %v, want the top of the figure", line[0], line[len(line)-1])
	}
}

// Repeated seams would flatten parts of a slanted line, so it would look bent.
func TestAddedBackgroundKeepsLinesStraight(t *testing.T) {
	src := portrait(120, 150)
	for x := range 120 {
		for y := range 20 + x/4 {
			src.SetNRGBA(x, y, color.NRGBA{170, 170, 160, 255})
		}
	}
	opts := testOpts
	opts.ProtectSubjects = true
	m, err := carve(src, 200, 150, opts, nil)
	if err != nil {
		t.Fatal(err)
	}
	// Left of the figure, every step along the line has to be about as long.
	line := m.line(30)
	shortest, longest := float32(1), float32(0)
	for i := 5; line[i] < 30; i++ {
		step := line[i] - line[i-1]
		shortest, longest = min(shortest, step), max(longest, step)
	}
	if longest > 1.3*shortest {
		t.Errorf("background is stretched unevenly: steps from %v to %v", shortest, longest)
	}
	// The figure itself is not stretched.
	line = m.line(140)
	inside := 0
	for _, from := range line {
		if from >= 40 && from < 80 {
			inside++
		}
	}
	if inside < 39 || inside > 42 {
		t.Errorf("figure is %d wide, want 40", inside)
	}
}

// Removing one zone of a sky would turn its soft gradient into a hard edge.
func TestRemovedBackgroundKeepsGradientsSoft(t *testing.T) {
	src := portrait(120, 150)
	for y := range 150 {
		for x := range 120 {
			if src.NRGBAAt(x, y).R > 100 {
				src.SetNRGBA(x, y, color.NRGBA{120, 150, uint8(100 + y), 255})
			}
		}
	}
	opts := testOpts
	opts.ProtectSubjects = true
	m, err := carve(src, 120, 130, opts, nil)
	if err != nil {
		t.Fatal(err)
	}
	line := m.line(60)
	for i := 1; i < len(line); i++ {
		if step := line[i] - line[i-1]; step > 2.5 {
			t.Fatalf("%v pixels are skipped at %d", step, i)
		}
	}
}

func TestPlainImageHasNoSubject(t *testing.T) {
	for _, weight := range findSubject(image.NewNRGBA(image.Rect(0, 0, 90, 60))) {
		if weight != 0 {
			t.Fatal("found a subject in an empty image")
		}
	}
}

// pigo ships a portrait with its source, so no photo has to live in this repo.
func TestFindsFace(t *testing.T) {
	dir, err := exec.Command("go", "list", "-m", "-f", "{{.Dir}}", "github.com/esimov/pigo").Output()
	if err != nil {
		t.Fatal(err)
	}
	f, err := os.Open(filepath.Join(strings.TrimSpace(string(dir)), "testdata", "sample.jpg"))
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	src, _, err := image.Decode(f)
	if err != nil {
		t.Fatal(err)
	}
	if !slices.Contains(findSubject(toNRGBA(src)), faceWeight) {
		t.Error("no face found")
	}
}
