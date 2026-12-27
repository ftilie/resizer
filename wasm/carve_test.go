package main

import (
	"bytes"
	"image"
	"image/color"
	_ "image/jpeg"
	"os"
	"os/exec"
	"path/filepath"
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

func red(img *image.NRGBA) (n int) {
	for i := 0; i < len(img.Pix); i += 4 {
		if img.Pix[i] == 250 {
			n++
		}
	}
	return n
}

func TestCarveSizes(t *testing.T) {
	for _, tc := range []struct{ w, h int }{{120, 100}, {160, 70}, {120, 70}, {160, 100}, {159, 100}, {220, 100}, {160, 140}, {200, 80}, {161, 100}} {
		var last, total int
		out, err := carve(scene(160, 100), tc.w, tc.h, testOpts, func(d, n int) { last, total = d, n })
		if err != nil {
			t.Fatal(err)
		}
		if out.Bounds() != image.Rect(0, 0, tc.w, tc.h) {
			t.Errorf("got %v, want %dx%d", out.Bounds(), tc.w, tc.h)
		}
		if last != total {
			t.Errorf("progress ended at %d of %d", last, total)
		}
	}
}

func TestCarveKeepsDetail(t *testing.T) {
	src := scene(160, 100)
	out, err := carve(src, 100, 100, testOpts, nil)
	if err != nil {
		t.Fatal(err)
	}
	if red(out) != red(src) {
		t.Errorf("detailed block lost pixels: %d, want %d", red(out), red(src))
	}
}

func TestBatchingMatchesCaire(t *testing.T) {
	batched, err := carve(scene(260, 80), 130, 80, testOpts, nil)
	if err != nil {
		t.Fatal(err)
	}
	p := &caire.Processor{NewWidth: 130, BlurRadius: testOpts.BlurRadius, SobelThreshold: testOpts.SobelThreshold}
	direct, err := p.Resize(scene(260, 80))
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(batched.Pix, toNRGBA(direct).Pix) {
		t.Error("batched carving differs from a single caire run")
	}
}

func TestGrowingKeepsDetail(t *testing.T) {
	src := scene(160, 100)
	for _, size := range []image.Point{{230, 100}, {160, 145}} {
		out, err := carve(src, size.X, size.Y, testOpts, nil)
		if err != nil {
			t.Fatal(err)
		}
		if red(out) != red(src) {
			t.Errorf("detailed block changed at %v: %d pixels, want %d", size, red(out), red(src))
		}
	}
}

func TestCarveRejectsEmptySize(t *testing.T) {
	if _, err := carve(scene(50, 50), 0, 50, testOpts, nil); err == nil {
		t.Error("expected an error")
	}
}

// pigo ships a portrait with its source, so no photo has to live in this repo.
func TestFaceProtection(t *testing.T) {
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
	img := toNRGBA(src)
	w, h := img.Bounds().Dx()-20, img.Bounds().Dy()

	opts := testOpts
	plain, err := carve(img, w, h, opts, nil)
	if err != nil {
		t.Fatal(err)
	}
	opts.ProtectFaces = true
	protected, err := carve(img, w, h, opts, nil)
	if err != nil {
		t.Fatal(err)
	}
	if protected.Bounds().Dx() != w {
		t.Errorf("got width %d, want %d", protected.Bounds().Dx(), w)
	}
	if bytes.Equal(plain.Pix, protected.Pix) {
		t.Error("face protection did not change which seams were removed")
	}
}
