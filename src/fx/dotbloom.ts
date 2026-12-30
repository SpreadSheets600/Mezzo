import { B, C, R, S, type AuxInput, type Effect } from "./def";

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const FAINTEST = 0.5 / 16;

/** RGB weights per "Pick out" option. Petals subtracts green so flowers stand clear of grass; Clouds reads red, where blue sky is darkest. */
const MIXES = [
  [0.3, 0.59, 0.11],
  [0.9, -0.25, 0.5],
  [1, 0, 0],
];

export type DotOptions = { pick: number; flip: boolean; empty: number; fade: number; clean: number };

/** Mean over a 9x9 window, clamped at the edges. */
function blur9(src: Float32Array, w: number, h: number): Float32Array {
  const pass = (from: Float32Array, step: number, along: (i: number) => number, count: number) =>
    from.map((_, i) => {
      const at = along(i);
      let sum = 0;
      for (let k = -4; k <= 4; k++) sum += from[i + (Math.min(count - 1, Math.max(0, at + k)) - at) * step]!;
      return sum / 9;
    });
  return pass(pass(src, 1, (i) => i % w, w), w, (i) => Math.floor(i / w), h);
}

/** Blanks connected lit regions smaller than `min` cells, which would otherwise dither into stray dots. */
function despeckle(level: Float32Array, w: number, min: number) {
  const seen = new Uint8Array(level.length);
  const open = (i: number) => i >= 0 && i < level.length && !seen[i] && level[i]! >= FAINTEST;
  for (let start = 0; start < level.length; start++) {
    if (!open(start)) continue;
    seen[start] = 1;
    const blob = [start];
    for (const i of blob) {
      const x = i % w;
      for (const n of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
        if (!open(n)) continue;
        seen[n] = 1;
        blob.push(n);
      }
    }
    if (blob.length < min) for (const i of blob) level[i] = 0;
  }
}

/** One byte per cell, 255 where a dot is drawn. Levels are relative to the picture, so dark and bright photos both leave empty space. */
export function dotMask(rgba: Uint8ClampedArray, w: number, h: number, o: DotOptions): Uint8Array {
  const [r, g, b] = MIXES[o.pick]! as [number, number, number];
  const sign = o.flip ? -1 : 1;
  const tone = Float32Array.from({ length: w * h }, (_, i) => sign * (r * rgba[i * 4]! + g * rgba[i * 4 + 1]! + b * rgba[i * 4 + 2]!));
  const soft = blur9(tone, w, h);
  const sharp = tone.map((t, i) => t + 1.2 * (t - soft[i]!));
  const sorted = sharp.slice().sort();
  const lo = sorted[Math.floor((o.empty / 100) * (sorted.length - 1))]!;
  const hi = sorted[Math.floor(0.995 * (sorted.length - 1))]!;
  const level = sharp.map((t) => Math.min(1, Math.max(0, (t - lo) / Math.max(hi - lo, 1))) ** (o.fade / 100));
  despeckle(level, w, o.clean);
  return Uint8Array.from(level, (v, i) => (v > (BAYER4[(Math.floor(i / w) % 4) * 4 + ((i % w) % 4)]! + 0.5) / 16 ? 255 : 0));
}

/** "Clean up" is set at the default spacing. Bigger cells need a lower limit; scaling by area instead leaves strays. */
export const cleanCells = (clean: number, gap: number) => (clean * 2.75) / gap;

function makeMask({ p, w, h, px, read }: AuxInput) {
  // Whole pixels only: a fractional grid shows moiré.
  const cell = Math.max(2, Math.round((p.gap as number) * px));
  const dot = Math.min(cell, Math.max(1, Math.round((cell * (p.dot as number)) / 100)));
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  const mask = dotMask(read(cols, rows), cols, rows, {
    pick: p.pick as number,
    flip: p.flip as boolean,
    empty: p.empty as number,
    fade: p.fade as number,
    clean: cleanCells(p.clean as number, p.gap as number),
  });
  const image = new ImageData(cols, rows);
  mask.forEach((v, i) => image.data.fill(v, i * 4, i * 4 + 4));
  return { image, info: [cell, dot], nearest: true };
}

export const dotbloom: Record<string, Effect> = {
  dotbloom: {
    id: "dotbloom",
    params: {
      dotCol: C("Dots", "#628cd6"),
      backCol: C("Background", "#19191b"),
      pick: S("Pick out", ["Light", "Petals", "Clouds"]),
      empty: R("Empty space", 0, 95, 68),
      fade: R("Fade", 50, 300, 120, 5),
      clean: R("Clean up", 0, 200, 45),
      gap: R("Dot spacing", 2, 16, 2.75, 0.25),
      dot: R("Dot size", 30, 100, 75),
      flip: B("Draw the dark parts"),
    },
    glsl: `vec4 fx(vec2 uv){ vec2 p=floor(uv*res); vec2 k=mod(p,info.x)-floor((info.x-info.y)*.5);
      bool on=texelFetch(aux,ivec2(p/info.x),0).r>.5&&min(k.x,k.y)>=0.&&max(k.x,k.y)<info.y;
      return vec4(on?u_dotCol:u_backCol,1); }`,
    aux: { key: () => null, make: makeMask },
  },
};
