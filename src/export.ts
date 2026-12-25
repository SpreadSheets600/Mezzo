import { GIFEncoder, applyPalette, quantize } from "gifenc";
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_HIGH, QUALITY_MEDIUM, WebMOutputFormat, getFirstEncodableVideoCodec } from "mediabunny";
import type { Renderer } from "./gl";
import { rampOf, rampText } from "./fx/ascii";
import { outputSize, type LoadedMedia } from "./media";
import type { DocState } from "./state";

export type ExportFormat = "png" | "webp" | "jpeg" | "svg" | "txt" | "ansi" | "html" | "gif" | "mp4" | "webm";

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function baseFilename(media: LoadedMedia | null, state: DocState): string {
  const src = state.sourceKind === "generator" ? (state.generator?.fx ?? "canvas") : (media?.name ?? "image");
  const primary = state.layers.find((l) => l.on)?.fx ?? "export";
  return `mezzo-${src}-${primary}`;
}

function renderToCanvas(renderer: Renderer, media: LoadedMedia | null, state: DocState, w: number, h: number, phase: number): HTMLCanvasElement {
  renderer.render({
    source: state.sourceKind === "image" ? (media?.picture ?? null) : null,
    generator: state.sourceKind === "generator" ? state.generator : null,
    crop: state.crop,
    layers: state.layers,
    w,
    h,
    phase,
  });
  return renderer.present();
}

export async function exportRaster(
  renderer: Renderer,
  media: LoadedMedia | null,
  state: DocState,
  format: "png" | "webp" | "jpeg",
  scale: number,
  quality: number,
  phase: number,
): Promise<{ blob: Blob; w: number; h: number }> {
  const baseMax = state.sourceKind === "generator" ? 1200 : Math.min(2048, Math.max(media?.picture.w ?? 1200, media?.picture.h ?? 900));
  const targetEdge = Math.min(renderer.maxSize, Math.round(baseMax * scale));
  const { w, h } = outputSize(state.sourceKind === "generator" ? { w: 1200, h: 900 } : media?.picture ?? null, state.crop, targetEdge);
  const glCanvas = renderToCanvas(renderer, media, state, w, h, phase);
  const copy = document.createElement("canvas");
  copy.width = w;
  copy.height = h;
  const ctx = copy.getContext("2d")!;
  if (format === "jpeg") {
    ctx.fillStyle = "#0b0b0d";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(glCanvas, 0, 0);
  const mime = format === "png" ? "image/png" : format === "webp" ? "image/webp" : "image/jpeg";
  const blob = await new Promise<Blob>((resolve, reject) =>
    copy.toBlob((b) => (b ? resolve(b) : reject(new Error("Export failed"))), mime, format === "png" ? undefined : quality),
  );
  renderer.release(w, h);
  return { blob, w, h };
}

export async function copyPngToClipboard(renderer: Renderer, media: LoadedMedia | null, state: DocState, phase: number) {
  const { blob } = await exportRaster(renderer, media, state, "png", 1, 1, phase);
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function sampleSourceGrid(renderer: Renderer, media: LoadedMedia | null, state: DocState, cols: number, rows: number, phase: number): Uint8ClampedArray {
  // Render source/generator without the primary ascii/dither layer if possible for clean sampling.
  const withoutPrimary = state.layers.filter((l, i) => !(i === 0 && ["ascii", "braille", "halfblock", "typeset", "keycaps", "shapes", "pixel", "mosaic", "halftone", "led"].includes(l.fx)));
  renderer.render({
    source: state.sourceKind === "image" ? (media?.picture ?? null) : null,
    generator: state.sourceKind === "generator" ? state.generator : null,
    crop: state.crop,
    layers: withoutPrimary,
    w: cols,
    h: rows,
    phase,
  });
  // Read flips y in WebGL, so invert rows to top-to-bottom.
  const raw = renderer.read(cols, rows);
  const out = new Uint8ClampedArray(cols * rows * 4);
  for (let y = 0; y < rows; y++) {
    const srcOff = (rows - 1 - y) * cols * 4;
    const dstOff = y * cols * 4;
    out.set(raw.subarray(srcOff, srcOff + cols * 4), dstOff);
  }
  renderer.release(cols, rows);
  return out;
}

function applyTone(l: number, p: Record<string, unknown>): number {
  const bri = Number(p.bri ?? 0);
  const con = Number(p.con ?? 0);
  const inv = Boolean(p.inv);
  let v = (l - 0.5) * (1 + (con / 100) * (con > 0 ? 3 : 1)) + 0.5 + bri / 100;
  v = Math.max(0, Math.min(1, v));
  return inv ? 1 - v : v;
}

export function exportTextArt(
  renderer: Renderer,
  media: LoadedMedia | null,
  state: DocState,
  mode: "txt" | "ansi" | "html",
  cols = 110,
  phase = 0,
): string {
  const primary = state.layers.find((l) => l.on);
  const p = primary?.p ?? {};
  const srcDim = state.sourceKind === "generator" ? { w: 1200, h: 900 } : media?.picture ?? { w: 1200, h: 900 };
  const sz = outputSize(srcDim, state.crop, 1000);
  const aspect = sz.h / sz.w;

  if (primary?.fx === "braille") {
    const pxW = cols * 2;
    const pxH = Math.max(4, Math.round(cols * 2 * aspect)) & ~3;
    const data = sampleSourceGrid(renderer, media, state, pxW, pxH, phase);
    const dotMap = [
      [0, 0, 0x01], [0, 1, 0x02], [0, 2, 0x04], [1, 0, 0x08],
      [1, 1, 0x10], [1, 2, 0x20], [0, 3, 0x40], [1, 3, 0x80],
    ] as const;
    const rows: string[] = [];
    for (let y = 0; y < pxH; y += 4) {
      let line = "";
      for (let x = 0; x < pxW; x += 2) {
        let bits = 0;
        let rr = 0, gg = 0, bb = 0;
        for (const [dx, dy, bit] of dotMap) {
          const i = ((y + dy) * pxW + (x + dx)) * 4;
          const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
          rr += r; gg += g; bb += b;
          const l = applyTone((0.299 * r + 0.587 * g + 0.114 * b) / 255, p);
          if (l > 0.45) bits |= bit;
        }
        const ch = String.fromCharCode(0x2800 + bits);
        rr = Math.round(rr / 8); gg = Math.round(gg / 8); bb = Math.round(bb / 8);
        line += mode === "ansi" ? `\x1b[38;2;${rr};${gg};${bb}m${ch}` : mode === "html" ? `<span style="color:rgb(${rr},${gg},${bb})">${ch}</span>` : ch;
      }
      rows.push(mode === "ansi" ? line + "\x1b[0m" : line);
    }
    if (mode === "html") return wrapHtml(rows.join("\n"), (p.bgCol as string) || "#0b0b0d", "#f2efe9");
    return rows.join("\n");
  }

  if (primary?.fx === "halfblock") {
    const pxW = cols;
    const pxH = Math.max(2, Math.round(cols * aspect)) & ~1;
    const data = sampleSourceGrid(renderer, media, state, pxW, pxH, phase);
    const rows: string[] = [];
    for (let y = 0; y < pxH; y += 2) {
      let line = "";
      for (let x = 0; x < pxW; x++) {
        const i1 = (y * pxW + x) * 4;
        const i2 = ((y + 1) * pxW + x) * 4;
        const r1 = data[i1]!, g1 = data[i1 + 1]!, b1 = data[i1 + 2]!;
        const r2 = data[i2]!, g2 = data[i2 + 1]!, b2 = data[i2 + 2]!;
        if (mode === "ansi") line += `\x1b[38;2;${r1};${g1};${b1}m\x1b[48;2;${r2};${g2};${b2}m▀`;
        else if (mode === "html") line += `<span style="color:rgb(${r1},${g1},${b1});background:rgb(${r2},${g2},${b2})">▀</span>`;
        else {
          const l = (0.299 * (r1 + r2) + 0.587 * (g1 + g2) + 0.114 * (b1 + b2)) / 510;
          line += " ░▒▓█"[Math.min(4, Math.floor(l * 5))]!;
        }
      }
      rows.push(mode === "ansi" ? line + "\x1b[0m" : line);
    }
    if (mode === "html") return wrapHtml(rows.join("\n"), "#0b0b0d", "#f2efe9", 1);
    return rows.join("\n");
  }

  const rowsCount = Math.max(12, Math.round(cols * aspect * 0.56));
  const data = sampleSourceGrid(renderer, media, state, cols, rowsCount, phase);
  const ramp =
    primary?.fx === "typeset"
      ? [...((p.text as string) || "MEZZO ")].slice(0, 80)
      : rampOf((primary?.fx === "ascii" && p.ramp !== undefined) || primary?.fx === "keycaps" ? rampText(p) : " .:-=+*#%@", Number(p.font ?? 0), p.bold === false ? 400 : 700);
  const bg = (p.bgCol as string) || "#0b0b0d";
  const fg = (p.inkCol as string) || "#f2efe9";
  const singleInk = p.ink === 1;
  const lines: string[] = [];
  for (let y = 0; y < rowsCount; y++) {
    let line = "";
    for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4;
      const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
      const l = applyTone((0.299 * r + 0.587 * g + 0.114 * b) / 255, p);
      const ch = primary?.fx === "typeset" ? ramp[(x + y * cols) % ramp.length]! : ramp[Math.min(ramp.length - 1, Math.floor(l * ramp.length))]!;
      if (mode === "ansi") line += singleInk ? ch : `\x1b[38;2;${r};${g};${b}m${ch}`;
      else if (mode === "html") line += singleInk ? escapeHtml(ch) : `<span style="color:rgb(${r},${g},${b})">${escapeHtml(ch)}</span>`;
      else line += ch;
    }
    lines.push(mode === "ansi" ? line + "\x1b[0m" : line);
  }
  if (mode === "html") return wrapHtml(lines.join("\n"), bg, fg);
  return lines.join("\n");
}

function wrapHtml(body: string, bg: string, fg: string, lineHeight = 1.05): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Mezzo export</title><style>body{margin:0;padding:24px;background:${bg};color:${fg};display:grid;place-items:center;min-height:100svh}pre{margin:0;font:12px/${lineHeight} "JetBrains Mono",ui-monospace,monospace;white-space:pre;letter-spacing:0}</style></head><body><pre>${body}</pre></body></html>`;
}

export function exportSvg(renderer: Renderer, media: LoadedMedia | null, state: DocState, cols = 80, phase = 0): string {
  const primary = state.layers.find((l) => l.on);
  const p = primary?.p ?? {};
  const srcDim = state.sourceKind === "generator" ? { w: 1200, h: 900 } : media?.picture ?? { w: 1200, h: 900 };
  const sz = outputSize(srcDim, state.crop, 1000);
  const aspect = sz.h / sz.w;
  const rows = Math.max(8, Math.round(cols * aspect));
  const cell = 12;
  const W = cols * cell;
  const H = rows * cell;
  const bg = p.bg === 3 ? "none" : ((p.bgCol as string) || "#0b0b0d");
  const fg = (p.inkCol as string) || "#f2efe9";
  const data = sampleSourceGrid(renderer, media, state, cols, rows, phase);
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`,
  ];
  if (bg !== "none") parts.push(`<rect width="${W}" height="${H}" fill="${bg}"/>`);

  if (primary?.fx === "ascii" || primary?.fx === "typeset" || primary?.fx === "keycaps") {
    const tRows = Math.max(10, Math.round(cols * aspect * 0.6));
    const tData = sampleSourceGrid(renderer, media, state, cols, tRows, phase);
    const chH = H / tRows;
    const ramp = rampOf(primary.fx === "ascii" && p.ramp !== undefined ? rampText(p) : " .:-=+*#%@", Number(p.font ?? 0), p.bold === false ? 400 : 700);
    parts.push(`<g font-family="JetBrains Mono, ui-monospace, monospace" font-size="${(chH * 0.92).toFixed(2)}" text-anchor="middle" dominant-baseline="central">`);
    for (let y = 0; y < tRows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        const r = tData[i]!, g = tData[i + 1]!, b = tData[i + 2]!;
        const l = applyTone((0.299 * r + 0.587 * g + 0.114 * b) / 255, p);
        const ch = ramp[Math.min(ramp.length - 1, Math.floor(l * ramp.length))]!;
        if (ch === " ") continue;
        const fill = p.ink === 1 ? fg : `rgb(${r},${g},${b})`;
        parts.push(`<text x="${((x + 0.5) * cell).toFixed(1)}" y="${((y + 0.5) * chH).toFixed(1)}" fill="${fill}">${escapeHtml(ch)}</text>`);
      }
    }
    parts.push("</g>");
  } else if (primary?.fx === "pixel" || primary?.fx === "mosaic" || primary?.fx === "lego") {
    const gap = primary.fx === "mosaic" ? 1.4 : primary.fx === "pixel" ? (Number(p.gap ?? 0) / 100) * cell * 0.6 : 0;
    const rx = primary.fx === "mosaic" ? 2.2 : 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
        parts.push(`<rect x="${(x * cell + gap / 2).toFixed(2)}" y="${(y * cell + gap / 2).toFixed(2)}" width="${(cell - gap).toFixed(2)}" height="${(cell - gap).toFixed(2)}" rx="${rx}" fill="rgb(${r},${g},${b})"/>`);
        if (primary.fx === "lego") {
          parts.push(`<circle cx="${((x + 0.5) * cell).toFixed(2)}" cy="${((y + 0.5) * cell).toFixed(2)}" r="${(cell * 0.28).toFixed(2)}" fill="rgba(255,255,255,0.16)" stroke="rgba(0,0,0,0.22)" stroke-width="0.6"/>`);
        }
      }
    }
  } else {
    // Dots / halftone / shapes vector grid
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
        const l = applyTone((0.299 * r + 0.587 * g + 0.114 * b) / 255, p);
        const rad = Math.sqrt(Math.max(0, l)) * cell * 0.48;
        if (rad < 0.35) continue;
        const fill = p.ink === 1 ? fg : `rgb(${r},${g},${b})`;
        parts.push(`<circle cx="${((x + 0.5) * cell).toFixed(1)}" cy="${((y + 0.5) * cell).toFixed(1)}" r="${rad.toFixed(2)}" fill="${fill}"/>`);
      }
    }
  }
  parts.push("</svg>");
  return parts.join("\n");
}

export async function exportGif(
  renderer: Renderer,
  media: LoadedMedia | null,
  state: DocState,
  opts: { maxEdge: number; fps: number; duration: number; colors: number; onProgress: (f: number) => void; signal?: AbortSignal },
): Promise<Blob> {
  const { w, h } = outputSize(state.sourceKind === "generator" ? { w: 1200, h: 900 } : media?.picture ?? null, state.crop, opts.maxEdge);
  const frames = Math.max(2, Math.round(opts.fps * opts.duration));
  const delay = Math.round(1000 / opts.fps);
  const gif = GIFEncoder();
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

  for (let i = 0; i < frames; i++) {
    if (opts.signal?.aborted) throw new Error("Export cancelled");
    const phase = i / frames;
    if (media?.video && media.kind === "video" && media.duration) {
      await seekVideo(media.video, (phase * opts.duration) % media.duration);
    } else if (media?.gif && media.kind === "gif") {
      media.picture.image = media.gif.frameAt(phase * opts.duration);
    }
    const glCanvas = renderToCanvas(renderer, media, state, w, h, phase);
    ctx.fillStyle = "#0b0b0d";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(glCanvas, 0, 0);
    const { data } = ctx.getImageData(0, 0, w, h);
    const palette = quantize(data, opts.colors);
    const index = applyPalette(data, palette);
    gif.writeFrame(index, w, h, { palette, delay, repeat: 0 });
    opts.onProgress((i + 1) / frames);
    await new Promise((r) => setTimeout(r, 0));
  }
  gif.finish();
  renderer.release(w, h);
  return new Blob([gif.bytes() as BlobPart], { type: "image/gif" });
}

export async function exportVideo(
  renderer: Renderer,
  media: LoadedMedia | null,
  state: DocState,
  opts: { format: "mp4" | "webm"; maxEdge: number; fps: number; duration: number; highQuality: boolean; onProgress: (f: number) => void; signal?: AbortSignal },
): Promise<{ blob: Blob; ext: "mp4" | "webm" }> {
  if (typeof VideoEncoder === "undefined") {
    throw new Error("Video encoding (WebCodecs) is not supported in this browser. Try GIF export instead.");
  }
  const { w, h } = outputSize(state.sourceKind === "generator" ? { w: 1200, h: 900 } : media?.picture ?? null, state.crop, opts.maxEdge, true);
  const preferWebm = opts.format === "webm";
  const codecs = preferWebm ? (["vp9", "vp8", "av1"] as const) : (["avc", "hevc", "av1"] as const);
  const codec = await getFirstEncodableVideoCodec([...codecs], { width: w, height: h });
  let actualExt: "mp4" | "webm" = opts.format;
  let pickedCodec = codec;
  if (!pickedCodec) {
    actualExt = preferWebm ? "mp4" : "webm";
    pickedCodec = await getFirstEncodableVideoCodec(actualExt === "mp4" ? ["avc", "hevc"] : ["vp9", "vp8"], { width: w, height: h });
  }
  if (!pickedCodec) throw new Error("No encodable video codec found on this device. Try GIF export instead.");

  const target = new BufferTarget();
  const output = new Output({
    format: actualExt === "mp4" ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(),
    target,
  });
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const source = new CanvasSource(canvas, { codec: pickedCodec, bitrate: opts.highQuality ? QUALITY_HIGH : QUALITY_MEDIUM });
  output.addVideoTrack(source, { frameRate: opts.fps });
  await output.start();

  const frames = Math.max(2, Math.round(opts.fps * opts.duration));
  const frameDur = 1 / opts.fps;
  for (let i = 0; i < frames; i++) {
    if (opts.signal?.aborted) {
      await output.cancel();
      throw new Error("Export cancelled");
    }
    const phase = i / frames;
    if (media?.video && media.kind === "video" && media.duration) {
      await seekVideo(media.video, (phase * opts.duration) % media.duration);
    } else if (media?.gif && media.kind === "gif") {
      media.picture.image = media.gif.frameAt(phase * opts.duration);
    }
    const glCanvas = renderToCanvas(renderer, media, state, w, h, phase);
    ctx.fillStyle = "#0b0b0d";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(glCanvas, 0, 0);
    await source.add(i * frameDur, frameDur, { keyFrame: i % opts.fps === 0 });
    opts.onProgress((i + 1) / frames);
  }
  await output.finalize();
  renderer.release(w, h);
  if (!target.buffer) throw new Error("Video buffer was empty");
  return { blob: new Blob([target.buffer], { type: actualExt === "mp4" ? "video/mp4" : "video/webm" }), ext: actualExt };
}

async function seekVideo(video: HTMLVideoElement, t: number) {
  if (Math.abs(video.currentTime - t) < 0.01) return;
  video.pause();
  await new Promise<void>((resolve) => {
    const done = () => {
      video.removeEventListener("seeked", done);
      resolve();
    };
    video.addEventListener("seeked", done, { once: true });
    video.currentTime = t;
    setTimeout(done, 400);
  });
}
