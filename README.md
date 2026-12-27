# Resizer

Resize images in your browser: crop them, pad them, or use content-aware
resizing to remove the parts that matter least. Images are never uploaded.

## Features

- Preset aspect ratios or custom dimensions
- Three ways to fit: crop, show all over a blurred copy or a color, or content-aware
- Content-aware resizing by [caire](https://github.com/esimov/caire), with subject protection. It can remove space or add it
- JPG, PNG and WebP output with adjustable quality
- Live preview and file size
- Layouts for phones, tablets and desktops, with sharing on phones

## Getting started

You need Node.js 22.12 or later.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

| Command | What it does |
| --- | --- |
| `npm run build` | Builds for production |
| `npm test` | Runs the TypeScript unit tests |
| `npm run test:wasm` | Runs the Go tests (needs Go 1.27) |
| `npm run typecheck` | Checks types |
| `npm run lint` | Lints the code |
| `npm run build:theme` | Rebuilds the brand theme after a change in `app/brand/brandTheme.ts` |
| `npm run build:wasm` | Rebuilds `public/caire` after a change in `wasm/` (needs Go 1.27) |

## How it works

There is no backend. Cropping and padding use the canvas API. Content-aware
resizing runs caire, a Go library, compiled to WebAssembly in a web worker. The
compiled files are committed, so you only need Go to change the wrapper.

Safari can't write WebP files, so there the app uses Google's encoder
([jSquash](https://github.com/jamsinclair/jSquash)), which downloads only when needed.

caire can't tell a plain suit from a plain wall, so on its own it squashes people.
`wasm/subject.go` first looks for faces and for things that differ from the edges
of the image. Seams then go around them, and when no space is left the rest is
cropped. This is a guess from colors, so a subject that blends in can be missed.

To enlarge an image, caire inserts seams instead of removing them. The app picks
this when the new size is larger than the original, and you can switch it.

Carving is slow: its time grows with the image area times the number of seams. The
app scales the image to cover the target size (or to fit inside it when adding
space), so that only the difference is carved. If that would still take more than
about two seconds, caire picks the seams on a small copy, and the app applies them
to the full-size pixels. The result stays sharp, and the preview is always the file
you download.

```
app/
├── brand/        Brand theme source and generated CSS
├── components/   UI, including the landing page and editor
├── lib/
│   ├── geometry.ts          Sizes, ratios and carving plans
│   ├── imageProcessor.ts    Scaling, cropping, padding and encoding
│   ├── caireIntegration.ts  Client for the caire worker
│   ├── warp.ts              Applies seams to the full-size image
│   ├── webp.ts              WebP encoder for browsers without one
│   └── useResizer.ts        Keeps the preview in sync with the settings
└── theme.ts      Maps Astryx tokens to the MUI theme
public/caire/     Worker and compiled WebAssembly
wasm/             Go wrapper around caire
```

## Deployment

The app deploys to [Vercel](https://vercel.com) as a single Next.js project, with
no environment variables. `wasm/` is not a service: its compiled output is
already in `public/caire`, so Vercel doesn't need Go. After changing `wasm/`, run
`npm run build:wasm` and commit the result before deploying.

## UI conventions

- [MUI](https://mui.com) provides the controls and feedback.
- [Astryx](https://github.com/meta/astryx) provides the design tokens, page shell and drop zone.
- The app is always dark. White marks selected options, and red is only for the logo and the main action.
- The editor uses the `stacked` and `wide` Tailwind variants from `app/globals.css`, not `lg`.
- Colors, fonts and radii come from Astryx tokens. `app/theme.ts` passes them to MUI, so don't hardcode them.
- Tailwind is for layout.

## Photo credits

The photos in `public/demo` are not covered by this project's license.

- Yellow wall: [Rodion Kutsaev](https://unsplash.com/photos/IJ25m7fXqtk), Unsplash License
- Canoe: [Matthew Clark](https://unsplash.com/photos/_IMinUHfUs0), Unsplash License
- Lighthouse: [Joshua Hibbert](https://unsplash.com/photos/Pn6iimgM-wo), Unsplash License
- Puppy: [Brooke Cagle](https://commons.wikimedia.org/wiki/File:Brooke_Cagle_2017_(Unsplash).jpg), CC0

The night balloon illustration was drawn for this project.

## License

MIT
