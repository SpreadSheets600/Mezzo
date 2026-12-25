import { MOTION, P, R, S, TONE, type AuxInput, type AuxOutput, type Effect } from "./def";

export const PALETTES: Record<string, string[]> = {
  "Black and white": ["#000000", "#ffffff"],
  "Grey, 4 levels": ["#000000", "#555555", "#aaaaaa", "#ffffff"],
  "Grey, 8 levels": ["#000000", "#242424", "#494949", "#6d6d6d", "#929292", "#b6b6b6", "#dbdbdb", "#ffffff"],
  "Game Boy": ["#0f380f", "#306230", "#8bac0f", "#9bbc0f"],
  "CGA cyan": ["#000000", "#55ffff", "#ff55ff", "#ffffff"],
  "CGA red": ["#000000", "#55ff55", "#ff5555", "#ffff55"],
  "Pico-8": ["#000000", "#1d2b53", "#7e2553", "#008751", "#ab5236", "#5f574f", "#c2c3c7", "#fff1e8", "#ff004d", "#ffa300", "#ffec27", "#00e436", "#29adff", "#83769c", "#ff77a8", "#ffccaa"],
  "Commodore 64": ["#000000", "#ffffff", "#813338", "#75cec8", "#8e3c97", "#56ac4d", "#2e2c9b", "#edf171", "#8e5029", "#553800", "#c46c71", "#4a4a4a", "#7b7b7b", "#a9ff9f", "#706deb", "#b2b2b2"],
  NES: ["#000000", "#fcfcfc", "#f8f8f8", "#bcbcbc", "#7c7c7c", "#a4e4fc", "#3cbcfc", "#0078f8", "#0000fc", "#b8f818", "#00b800", "#005800", "#f8b800", "#ac7c00", "#f83800", "#a81000"],
  "RGB, 8 colours": ["#000000", "#ff0000", "#00ff00", "#0000ff", "#ffff00", "#00ffff", "#ff00ff", "#ffffff"],
  "ZX Spectrum": ["#000000", "#0000d7", "#d70000", "#d700d7", "#00d700", "#00d7d7", "#d7d700", "#d7d7d7"],
  Cyberpunk: ["#0b0221", "#2d0f5e", "#ff2a6d", "#05d9e8", "#d1f7ff"],
  Pastel: ["#5b5270", "#f6c6ea", "#b8c0ff", "#c8f2e0", "#fff4d9"],
  Risograph: ["#23306e", "#ff665e", "#ffd447", "#f7f2e6"],
  Sepia: ["#1f130a", "#5c3a21", "#a87449", "#dcb98a", "#f7ead2"],
  Amber: ["#140a00", "#5a3000", "#c87800", "#ffc247"],
  Safelight: ["#0d0403", "#5e0f0a", "#d3301c", "#ffb199"],
  Ocean: ["#03121f", "#0b3a53", "#1f7a8c", "#8fd3d1", "#f2f7ee"],
};

const ALGORITHMS = [
  "Bayer 2×2", "Bayer 4×4", "Bayer 8×8", "Bayer 16×16", "Clustered dots", "Radial", "Horizontal lines", "Vertical lines", "Diagonal lines", "White noise", "Blue noise",
  "Floyd-Steinberg", "Atkinson", "Stucki", "Sierra Lite", "Jarvis-Judice-Ninke", "Burkes",
];
const BLUE = 10;
const DIFFUSION = 11;
type Kernel = { by: number; to: [number, number, number][] };
const KERNELS: Kernel[] = [
  { by: 16, to: [[1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1]] },
  { by: 8, to: [[1, 0, 1], [2, 0, 1], [-1, 1, 1], [0, 1, 1], [1, 1, 1], [0, 2, 1]] },
  { by: 42, to: [[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2], [-2, 2, 1], [-1, 2, 2], [0, 2, 4], [1, 2, 2], [2, 2, 1]] },
  { by: 4, to: [[1, 0, 2], [-1, 1, 1], [0, 1, 1]] },
  { by: 48, to: [[1, 0, 7], [2, 0, 5], [-2, 1, 3], [-1, 1, 5], [0, 1, 7], [1, 1, 5], [2, 1, 3], [-2, 2, 1], [-1, 2, 3], [0, 2, 5], [1, 2, 3], [2, 2, 1]] },
  { by: 32, to: [[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2]] },
];

/** Error diffusion in place. `palette` null keeps the picture's colours at `levels` steps per channel. */
export function diffuse(data: Uint8ClampedArray, w: number, h: number, kernel: Kernel, palette: number[][] | null, levels: number, strength: number, tone: (v: number) => number) {
  const buf = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) buf[i * 3 + c] = tone(data[i * 4 + c]! / 255) * 255;
  const grey = palette !== null && palette.every(([r, g, b]) => r === g && g === b);
  const step = 255 / (levels - 1);
  for (let y = 0; y < h; y++) {
    // Alternate direction each row so the error does not drag to one side.
    const back = y % 2 === 1;
    for (let n = 0; n < w; n++) {
      const x = back ? w - 1 - n : n;
      const i = y * w + x;
      let r = buf[i * 3]!;
      let g = buf[i * 3 + 1]!;
      let b = buf[i * 3 + 2]!;
      if (grey) r = g = b = r * 0.299 + g * 0.587 + b * 0.114;
      let out: number[];
      if (palette) {
        out = palette[0]!;
        let best = Infinity;
        for (const c of palette) {
          const d = 0.299 * (c[0]! - r) ** 2 + 0.587 * (c[1]! - g) ** 2 + 0.114 * (c[2]! - b) ** 2;
          if (d < best) [best, out] = [d, c];
        }
      } else out = [r, g, b].map((v) => Math.min(255, Math.max(0, Math.round(v / step) * step)));
      const er = ((r - out[0]!) * strength) / kernel.by;
      const eg = ((g - out[1]!) * strength) / kernel.by;
      const eb = ((b - out[2]!) * strength) / kernel.by;
      for (const [dx, dy, k] of kernel.to) {
        const nx = back ? x - dx : x + dx;
        if (nx < 0 || nx >= w || y + dy >= h) continue;
        const j = ((y + dy) * w + nx) * 3;
        buf[j]! += er * k;
        buf[j + 1]! += eg * k;
        buf[j + 2]! += eb * k;
      }
      data[i * 4] = out[0]!;
      data[i * 4 + 1] = out[1]!;
      data[i * 4 + 2] = out[2]!;
    }
  }
}

/** Void-and-cluster threshold map: every rank lands as far as possible from the ones before it. */
export function blueNoise(n: number): Uint8ClampedArray<ArrayBuffer> {
  const energy = new Float32Array(n * n);
  const rank = new Int32Array(n * n).fill(-1);
  const kernel = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) kernel[y * n + x] = Math.exp(-(Math.min(x, n - x) ** 2 + Math.min(y, n - y) ** 2) / 4.5);
  for (let r = 0; r < n * n; r++) {
    let at = -1;
    let low = Infinity;
    for (let i = 0; i < n * n; i++) {
      if (rank[i]! < 0 && energy[i]! + ((i * 7919) % 97) * 1e-7 < low) {
        low = energy[i]! + ((i * 7919) % 97) * 1e-7;
        at = i;
      }
    }
    rank[at] = r;
    const ay = Math.floor(at / n);
    const ax = at % n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) energy[y * n + x]! += kernel[((y - ay + n) % n) * n + ((x - ax + n) % n)]!;
  }
  const out = new Uint8ClampedArray(n * n * 4).fill(255);
  for (let i = 0; i < n * n; i++) out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = (rank[i]! / (n * n)) * 255;
  return out;
}

const bytes = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const usesPalette = (p: AuxInput["p"]) => p.colors !== 1;

export const dither: Effect = {
  id: "dither",
  params: {
    algo: S("Pattern", ALGORITHMS, 2),
    size: R("Pixel size", 1, 20, 3),
    colors: S("Colours", ["Palette", "From picture"], 0),
    pal: P("Palette", PALETTES["Black and white"]!, usesPalette),
    levels: R("Shades per channel", 2, 16, 3, 1, (p) => p.colors === 1),
    strength: R("Strength", 0, 150, 100),
    ...TONE(0, 15),
    ...MOTION(),
  },
  glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size,id=floor(p),cu=Q((id+.5)*u_size); vec4 s=M(cu,u_size); if(u_algo>=${DIFFUSION}) return vec4(texture(aux,uv).rgb,1)*step(.5,s.a);
    vec2 m=id+(u_motion>0.?floor(loopv(u_motion*.16)):vec2(0)); float t;
    if(u_algo==0)t=b2(m)+.125; else if(u_algo==1)t=b4(m); else if(u_algo==2)t=b8(m); else if(u_algo==3)t=b16(m);
    else if(u_algo==4){ vec2 q=rot(PI/4.)*(m+.5)*TAU/6.; t=.5+.25*(cos(q.x)+cos(q.y)); } else if(u_algo==5){ t=fract(length((id+.5)*u_size-S*.5)/u_size/6.-ph*floor(u_motion/20.)); t=abs(t*2.-1.); }
    else if(u_algo==6)t=(mod(m.y,4.)+.5)/4.; else if(u_algo==7)t=(mod(m.x,4.)+.5)/4.; else if(u_algo==8)t=(mod(m.x+m.y,4.)+.5)/4.;
    else if(u_algo==9)t=h1(m+floor(ph*24.)*step(1.,u_motion)*vec2(91,57)); else t=texelFetch(aux,ivec2(mod(m,64.)),0).r;
    vec3 c=s.rgb/max(s.a,.01); c=vec3(tone(c.r),tone(c.g),tone(c.b)); t=(t-.5)*u_strength/100.;
    if(u_colors==1){ float n=u_levels-1.; return vec4(floor(c*n+.5+t)/n,1)*step(.5,s.a); }
    bool grey=true; for(int i=0;i<u_pal_n;i++) if(max(abs(u_pal[i].r-u_pal[i].g),abs(u_pal[i].g-u_pal[i].b))>.01) grey=false; if(grey) c=vec3(lum(c));
    c+=t*u_pal_s*(grey?1.:1.15); float best=9.; vec3 o_=u_pal[0]; for(int i=0;i<u_pal_n;i++){ vec3 e=(u_pal[i]-c); float d=dot(e*e,vec3(.299,.587,.114)); if(d<best){best=d;o_=u_pal[i];} }
    return vec4(o_,1)*step(.5,s.a); }`,
  aux: {
    key: ({ p }) => ((p.algo as number) >= DIFFUSION ? null : p.algo === BLUE ? "blue" : "none"),
    make: ({ p, w, h, px, read }): AuxOutput => {
      if ((p.algo as number) < DIFFUSION) return p.algo === BLUE ? { image: new ImageData(blueNoise(64), 64, 64), nearest: true } : { image: new ImageData(1, 1) };
      const gw = Math.max(1, Math.round(w / px / (p.size as number)));
      const gh = Math.max(1, Math.round(h / px / (p.size as number)));
      const data = read(gw, gh);
      const con = 1 + ((p.con as number) / 100) * ((p.con as number) > 0 ? 3 : 1);
      const tone = (v: number) => {
        const t = Math.min(1, Math.max(0, (v - 0.5) * con + 0.5 + (p.bri as number) / 100));
        return p.inv ? 1 - t : t;
      };
      diffuse(data, gw, gh, KERNELS[(p.algo as number) - DIFFUSION]!, usesPalette(p) ? (p.pal as string[]).map(bytes) : null, p.levels as number, Math.min(1, (p.strength as number) / 100), tone);
      for (let i = 3; i < data.length; i += 4) data[i] = 255;
      return { image: new ImageData(data, gw, gh), nearest: true };
    },
  },
};
