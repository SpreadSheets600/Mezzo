export type Points = [number, number][];
export type CurveSet = { rgb: Points; r: Points; g: Points; b: Points };
export type Value = number | string | boolean | string[] | CurveSet;
export type Values = Record<string, Value>;

type Base = { label: string; show?: (p: Values) => boolean };
export type Param = Base &
  (
    | { type: "range"; def: number; min: number; max: number; step: number }
    | { type: "select"; def: number; options: string[] }
    | { type: "color"; def: string }
    | { type: "bool"; def: boolean }
    | { type: "text"; def: string }
    | { type: "palette"; def: string[] }
    | { type: "curve"; def: CurveSet }
  );

export type AuxInput = {
  p: Values;
  /** Output size in pixels. */
  w: number;
  h: number;
  /** Pixels per unit. The long side of every picture is 1000 units. */
  px: number;
  phase: number;
  /** The layer's input, averaged down to the given size, RGBA rows from the top. */
  read(w: number, h: number): Uint8ClampedArray<ArrayBuffer>;
};
export type AuxOutput = { image: ImageData | HTMLCanvasElement; info?: number[]; nearest?: boolean };

export type Effect = {
  id: string;
  params: Record<string, Param>;
  /** Defines `vec4 fx(vec2 uv)`, premultiplied, y down. */
  glsl: string;
  /** Extra texture made on the CPU: glyph atlases, error diffusion, text. */
  aux?: { key: (c: AuxInput) => string | null; make: (c: AuxInput) => AuxOutput };
};

export const R = (label: string, min: number, max: number, def: number, step = 1, show?: Base["show"]): Param => ({ type: "range", label, min, max, def, step, show });
export const S = (label: string, options: string[], def = 0, show?: Base["show"]): Param => ({ type: "select", label, options, def, show });
export const C = (label: string, def: string, show?: Base["show"]): Param => ({ type: "color", label, def, show });
export const B = (label: string, def = false, show?: Base["show"]): Param => ({ type: "bool", label, def, show });
export const T = (label: string, def: string, show?: Base["show"]): Param => ({ type: "text", label, def, show });
export const P = (label: string, def: string[], show?: Base["show"]): Param => ({ type: "palette", label, def, show });

export const MAX_PALETTE = 24;

/** Shared control groups. Their GLSL counterparts are in `glsl.ts`, added when the keys are present. */
export const MOTION = (def = 0) => ({ motion: R("Motion", 0, 100, def) });
export const TONE = (bri = 0, con = 15) => ({
  bri: R("Brightness", -100, 100, bri),
  con: R("Contrast", -100, 100, con),
  inv: B("Invert tone"),
});
export const INK = (o: { ink?: number; inkCol?: string; bg?: number; bgCol?: string } = {}) => ({
  ink: S("Ink", ["Picture", "One colour"], o.ink ?? 0),
  inkCol: C("Ink colour", o.inkCol ?? "#f2efe9", (p) => p.ink === 1),
  bg: S("Backdrop", ["Solid", "Blurred", "Picture", "None"], o.bg ?? 0),
  bgCol: C("Backdrop colour", o.bgCol ?? "#0b0b0d", (p) => p.bg === 0),
});
export const CENTER = (x = 50, y = 50) => ({ cx: R("Centre X", 0, 100, x, 0.5), cy: R("Centre Y", 0, 100, y, 0.5) });
export const RADIUS = (def = 60) => ({ radius: R("Radius", 5, 150, def) });

export const defaults = (fx: Effect): Values => {
  const out: Values = {};
  for (const [key, param] of Object.entries(fx.params)) out[key] = structuredClone(param.def);
  return out;
};
