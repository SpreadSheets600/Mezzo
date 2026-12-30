# Mezzo

Local-first WebGL2 image, ASCII, dither, shader, and video studio. Runs entirely in your browser with zero accounts, zero watermarks, zero uploads, and zero generative AI credits.

![Mezzo Studio](docs/screenshots/studio.png)

## Labs

Five unified workspaces sharing one obsidian darkroom interface, dark and light themes, and instant client-side export.

| Lab | Route | What it does |
| --- | --- | --- |
| **Studio** | `/` | Turn photos, animated GIFs, videos, or webcam feeds into 138 real-time WebGL2 effects with multi-layer blending, masks, tone curves, and split compare. |
| **Text Lab** | `/text` | 18 FIGlet ASCII banner fonts with live specimen gallery, frames, themes, animated spinners, box decorators, glitch, blur, censor, text faces, and 16 Unicode fonts. |
| **Shaders Lab** | `/shaders` | 11 procedural WebGL2 generators (raymarched 3D, metaballs, mesh gradients, clouds, dunes, tunnels, voronoi) piped live through ASCII, dither, halftone, glass, CRT, and more, plus a GLSL code viewer. |
| **Background Lab** | `/backgrounds` | 4K wallpapers, OG cards, mesh gradients, dunes, ripples, dither textures, glass refraction, film grain, dot/line grids, and CSS copy. |
| **Banner Studio** | `/banners` | Turns a photo into a clean one-colour dot banner: header, LinkedIn, OG and 16:9 sizes, any two colours, adjustable pixelation, optional text, PNG export. |

## Screenshots

### Style Contact Sheet
Hover any live preview to see it across the canvas, or click to apply.

![Style Contact Sheet](docs/screenshots/styles.png)

### Text, Shaders & Backgrounds
<table>
  <tr>
    <td><img src="docs/screenshots/text-lab.png" alt="Text Lab" /></td>
    <td><img src="docs/screenshots/shaders-lab.png" alt="Shaders Lab" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Text Lab</b> - banners, spinners, decorators, Unicode</sub></td>
    <td align="center"><sub><b>Shaders Lab</b> - raymarched 3D + ASCII & GLSL viewer</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/backgrounds-lab.png" alt="Background Lab" /></td>
    <td><img src="docs/screenshots/studio-light.png" alt="Light Theme" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Background Lab</b> - wallpapers, mesh, grain, 4K PNG</sub></td>
    <td align="center"><sub><b>Light Theme</b> - full dark/light parity</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/mobile.png" alt="Mobile layout" width="260" />
</p>

## Effect Library (138)

- **Text & Dots (7):** Characters (ASCII + edge tracing), Typeset, Signal Rain, Keycaps, Dots & Shapes, Braille, Tracking
- **Pixel (12):** Pixel Art, Mosaic, Bricks, Voxel Cubes, Extrude, Hex Mosaic, LED Matrix, Cross Stitch, Fuse Beads, LCD Pixels, Quadtree, Half Blocks
- **Dot Bloom:** One-colour Bayer 4x4 dots on an empty ground, tuned for flowers and clouds
- **Dither (17 algorithms):** Bayer 2x2/4x4/8x8/16x16, Clustered dots, Radial, Lines, White & Blue noise, Floyd-Steinberg, Atkinson, Stucki, Sierra Lite, Jarvis-Judice-Ninke, Burkes
- **Print (17):** Halftone, CMYK Drops, Risograph, Comic, Sketch, Crosshatch, Engraving, Stipple, Mezzotint, Pointillize, Pop Panels, Cyanotype, Blueprint, Woodblock, Posterize, Crumpled Print, Photocopy
- **Geometric (11):** Lines, Rings & Spiral, Ridges, Low Poly, Droste, Truchet, Flow Field, Lattice, Contours, Schematic, Wire Grid
- **Glass (6):** 14 Glass refraction patterns, Tinted Glass, Shatter, Stained Glass, Vitrine, Glass Orb
- **Material (11):** Oil Paint, Watercolor, Chrome, Molten, Thin Film, Marble, Crystallize, Emboss, Wave Surface, Knit, Brushed Metal
- **Light (17):** Gradient Map, Duotone, Solarize, Aberration, Prism, Anaglyph 3D, Edge Glow, Kaleidoscope, Disco, Dream Dust, Light Wind, Warp Bloom, Petrol Sheen, Heat Tint, Light Rays, Light Leak, Holo Foil
- **Signal (13):** CRT Screen, CRT Curve, Scanlines, Scanimate, Pixel Sort, Glitch, Datamosh, Lo-Fi, RGB Split, VHS Tape, Thermal, Night Vision, Beacon
- **Distort (15):** Pinch/Bulge, Spherize, Twirl, ZigZag, Ripple, Polar, Shear, Smudge, Slices, Liquify, Mirror, Motion Blur, Tilt-Shift, Soft Blur, Radial Blur
- **Finish (16):** Adjust, Levels, RGB/R/G/B Curves, Colour Wash, Vignette, Bloom, Film Grain, Digital Noise, Sharpen, Denoise, Diffuse, Threshold, Fragment, Dust & Scratches, Text Overlay, Frame
- **Procedural Sources (11):** Mesh Gradient, Clouds, Planet Sphere, Raymarched 3D, Metaballs, Dunes, Tunnel, Wave Interference, Voronoi Cells, Gradient, Solid Colour

## Export

- **Images:** PNG, WebP, JPEG up to 4x resolution + clipboard copy
- **Vector & Text:** SVG, TXT, 24-bit ANSI, styled HTML
- **Motion:** Animated GIF (`gifenc`), MP4 & WebM (`mediabunny` + WebCodecs)
- **Recipes:** Shareable URL hashes (`#r=...`) and local saved looks

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `S` | Open/close Style Contact Sheet |
| `T` | Open/close Tune inspector |
| `\` | Toggle before/after split compare |
| `R` | Restyle with a random curated look |
| `E` | Open export dialog |
| `Space` | Play/pause motion |
| `Ctrl/Cmd + Z` | Undo (`+ Shift` to redo) |
| `Ctrl/Cmd + V` | Paste image from clipboard |
| `[` / `]` / `0` | Zoom out / in / reset |

## Quick Start

```bash
bun install
bun run dev
```

Open `http://localhost:3000` (routes: `/`, `/text`, `/shaders`, `/backgrounds`, `/banners`).

## Build & Deploy

```bash
bun run check   # type-check + tests
bun run build   # production bundle in dist/
bun run deploy  # deploy to Cloudflare Workers Static Assets
```

## Credits

- Bundled icons from [icons.d2studio.dev](https://icons.d2studio.dev/icons) (`@iconify-json/solar`)
- Fonts: Instrument Sans & JetBrains Mono
- Sample archive includes public-domain works from Vermeer, Hokusai, Van Gogh, Haeckel, Friedrich, and NASA/ESA
