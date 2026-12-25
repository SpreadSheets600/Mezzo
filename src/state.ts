import { defaults, type Values } from "./fx/def";
import { effects, makeLayer, type Preset } from "./fx";

export type Crop = {
  x: number;
  y: number;
  w: number;
  h: number;
  turn: number; // 0..3 quarter turns
  flipX: boolean;
  flipY: boolean;
};

export type Layer = {
  id: string;
  fx: string;
  on: boolean;
  opacity: number;
  blend: number;
  mask: number;
  p: Values;
};

export type SavedRecipe = {
  id: string;
  name: string;
  created: number;
  sourceFx: Layer | null;
  layers: Layer[];
};

export type DocState = {
  sourceKind: "image" | "generator";
  sampleId: string | null;
  generator: Layer | null;
  crop: Crop;
  layers: Layer[];
  selectedId: string | null;
  zoom: number;
  compare: number | null; // null = off, 0..1 = split position
  guides: boolean;
  playing: boolean;
  duration: number; // loop duration in seconds for animated effects / export
};

export const FULL_CROP: Crop = { x: 0, y: 0, w: 1, h: 1, turn: 0, flipX: false, flipY: false };

let seq = 1;
export const uid = () => `l${Date.now().toString(36)}_${(seq++).toString(36)}`;

export function createLayer(fx: string, patch?: { opacity?: number; blend?: number; mask?: number; p?: Values }): Layer {
  const base = makeLayer(fx, patch);
  return { id: uid(), ...base };
}

export function cloneState(s: DocState): DocState {
  return structuredClone(s);
}

export function initialState(): DocState {
  const primary = createLayer("ascii", {
    p: { size: 12, mode: 0, ramp: 2, ink: 0, inkCol: "#f2efe8", bg: 0, bgCol: "#080708", con: 18, bri: 10, edge: 0, bold: true },
  });
  return {
    sourceKind: "image",
    sampleId: "hellebore",
    generator: null,
    crop: { ...FULL_CROP },
    layers: [primary],
    selectedId: primary.id,
    zoom: 1,
    compare: 0.5,
    guides: true,
    playing: true,
    duration: 4,
  };
}

export function applyPreset(state: DocState, preset: Preset): DocState {
  const next = cloneState(state);
  if (preset.sourceFx) {
    next.sourceKind = "generator";
    next.generator = createLayer(preset.sourceFx.fx, { p: preset.sourceFx.p });
  } else if (next.sourceKind === "generator" && !next.generator) {
    next.sourceKind = "image";
  }
  next.layers = preset.layers.map((l) => createLayer(l.fx, l));
  next.selectedId = next.layers[0]?.id ?? null;
  return next;
}

/** Compact JSON recipe encoding for URL hashes and sharing. */
export type RecipePayload = {
  v: 1;
  g?: { fx: string; p: Values };
  l: { fx: string; on?: boolean; o?: number; b?: number; m?: number; p: Values }[];
};

function diffParams(fxId: string, values: Values): Values {
  const fx = effects[fxId];
  if (!fx) return {};
  const def = defaults(fx);
  const out: Values = {};
  for (const [k, v] of Object.entries(values)) {
    if (JSON.stringify(v) !== JSON.stringify(def[k])) out[k] = v;
  }
  return out;
}

export function encodeRecipe(state: Pick<DocState, "sourceKind" | "generator" | "layers">): string {
  const payload: RecipePayload = {
    v: 1,
    l: state.layers.map((l) => {
      const entry: RecipePayload["l"][number] = { fx: l.fx, p: diffParams(l.fx, l.p) };
      if (!l.on) entry.on = false;
      if (l.opacity !== 100) entry.o = l.opacity;
      if (l.blend !== 0) entry.b = l.blend;
      if (l.mask !== 0) entry.m = l.mask;
      return entry;
    }),
  };
  if (state.sourceKind === "generator" && state.generator) {
    payload.g = { fx: state.generator.fx, p: diffParams(state.generator.fx, state.generator.p) };
  }
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeRecipe(code: string): { generator: Layer | null; layers: Layer[] } | null {
  try {
    const clean = code.trim().replace(/^#?r=/, "");
    const b64 = clean.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((clean.length + 3) % 4);
    const raw = atob(b64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as RecipePayload;
    if (parsed.v !== 1 || !Array.isArray(parsed.l)) return null;
    const layers = parsed.l
      .filter((l) => l.fx && l.fx in effects)
      .map((l) => createLayer(l.fx, { opacity: l.o ?? 100, blend: l.b ?? 0, mask: l.m ?? 0, p: l.p }));
    parsed.l.forEach((src, i) => {
      if (src.on === false && layers[i]) layers[i]!.on = false;
    });
    const generator = parsed.g && parsed.g.fx in effects ? createLayer(parsed.g.fx, { p: parsed.g.p }) : null;
    if (!layers.length && !generator) return null;
    return { generator, layers };
  } catch {
    return null;
  }
}

export class History<T> {
  private past: T[] = [];
  private future: T[] = [];
  private limit = 60;

  push(snapshot: T) {
    this.past.push(snapshot);
    if (this.past.length > this.limit) this.past.shift();
    this.future.length = 0;
  }

  undo(current: T): T | null {
    if (!this.past.length) return null;
    this.future.push(current);
    return this.past.pop()!;
  }

  redo(current: T): T | null {
    if (!this.future.length) return null;
    this.past.push(current);
    return this.future.pop()!;
  }

  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
  clear() {
    this.past.length = 0;
    this.future.length = 0;
  }
}

const FAV_KEY = "mezzo.favorites.v1";
const REC_KEY = "mezzo.recipes.v1";
const THEME_KEY = "mezzo.theme.v1";

export function loadFavorites(): Set<string> {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : ["ascii", "dither", "halftone", "glass", "pixel", "crt"]);
  } catch {
    return new Set(["ascii", "dither", "halftone", "glass", "pixel", "crt"]);
  }
}

export function saveFavorites(favs: Set<string>) {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify([...favs]));
  } catch {}
}

export function loadRecipes(): SavedRecipe[] {
  try {
    const raw = localStorage.getItem(REC_KEY);
    return raw ? (JSON.parse(raw) as SavedRecipe[]) : [];
  } catch {
    return [];
  }
}

export function saveRecipes(list: SavedRecipe[]) {
  try {
    localStorage.setItem(REC_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {}
}

export type Theme = "dark" | "light";
export function loadTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {}
  return "dark";
}
export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
}
