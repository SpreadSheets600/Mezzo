# Mezzo

Local-first WebGL2 image, ASCII, dither, print, shader, and video studio — built for Cloudflare Workers Static Assets. Zero accounts, zero watermarks, zero generative AI credits, zero uploads.

## Highlights

- **137 real-time WebGL2 effects** (126 image/video filters + 11 procedural shader sources) across Text & Dots, Pixel, Dither (17 algorithms), Print, Geometric, Glass (14 patterns), Material, Light, Signal, Distort, Finish, and Sources.
- **Gallery-first darkroom UI** with ambient palette glow sampled from your image, live 50/50 split compare, circular stock-photo switcher, on-demand visual Style Contact Sheet with live hover previews, and a floating Tune inspector drawer.
- **Multi-layer effect stack** with opacity, 11 blend modes, 8 masks, interactive RGB/R/G/B tone curves, and Stock & Ink swatches.
- **Export everything locally**: PNG/WebP/JPEG (1×–4×), SVG vector, TXT/ANSI (24-bit color)/HTML text art, animated GIF (`gifenc`), and MP4/WebM (`mediabunny` + WebCodecs).
- **Text Lab** (`/text.html`): 18 FIGlet ASCII banner fonts, kaomoji text faces, glitch/Zalgo text, blur text, censor redactor, and Unicode font stylizer.
- **Icons & interactions**: Solar icons from `icons.d2studio.dev` (`@iconify-json/solar`) plus lightweight React Bits–inspired interactions (Spotlight cards, Dock magnification, Click Spark, Magnet CTA, and scrambled mono telemetry).

## Development

```bash
bun install
bun run dev
```

## Check & Build

```bash
bun run check   # tsc --noEmit && bun test
bun run build   # outputs static bundle to dist/
```

## Deploy to Cloudflare

```bash
bun run deploy
```

Powered by `wrangler.jsonc` Static Assets (`./dist`).
