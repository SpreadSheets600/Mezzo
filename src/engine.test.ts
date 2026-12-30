import { expect, test } from "bun:test";
import { defaults } from "./fx/def";
import { IMAGE_EFFECTS, META, PRESETS, SOURCE_EFFECTS, effects } from "./fx";
import { fragment } from "./fx/glsl";
import { curveTable } from "./fx/finish";
import { cleanCells, dotMask } from "./fx/dotbloom";
import { decodeRecipe, encodeRecipe, initialState } from "./state";
import { gifFrameIndex, outputSize } from "./media";

test("all registered effects have metadata and build GLSL fragments", () => {
  const allMeta = [...IMAGE_EFFECTS, ...SOURCE_EFFECTS];
  expect(allMeta.length).toBeGreaterThanOrEqual(130);
  for (const id of Object.keys(effects)) {
    expect(META[id]).toBeDefined();
    const src = fragment(effects[id]!);
    expect(src).toContain("#version 300 es");
    expect(src).toContain("vec4 fx(");
  }
});

test("every curated preset references real effects and valid parameter keys", () => {
  for (const preset of PRESETS) {
    if (preset.sourceFx) {
      const fx = effects[preset.sourceFx.fx];
      expect(fx).toBeDefined();
      for (const k of Object.keys(preset.sourceFx.p ?? {})) expect(k in fx!.params).toBe(true);
    }
    for (const l of preset.layers) {
      const fx = effects[l.fx];
      expect(fx).toBeDefined();
      for (const k of Object.keys(l.p ?? {})) expect(k in fx!.params).toBe(true);
    }
  }
});

test("recipe encode/decode round-trips layers and generator", () => {
  const state = initialState();
  state.layers[0]!.p.size = 18;
  state.layers[0]!.opacity = 72;
  const code = encodeRecipe(state);
  const decoded = decodeRecipe(code);
  expect(decoded).not.toBeNull();
  expect(decoded!.layers[0]!.fx).toBe(state.layers[0]!.fx);
  expect(decoded!.layers[0]!.p.size).toBe(18);
  expect(decoded!.layers[0]!.opacity).toBe(72);
});

test("curveTable preserves endpoints and stays bounded", () => {
  const table = curveTable([[0, 0], [0.25, 0.15], [0.75, 0.9], [1, 1]]);
  expect(table.length).toBe(256);
  expect(Math.round(table[0]!)).toBe(0);
  expect(Math.round(table[255]!)).toBe(255);
  for (const v of table) {
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(255);
  }
});

test("outputSize respects rotation, crop, and even video dims", () => {
  const sz = outputSize({ w: 1000, h: 500 }, { x: 0, y: 0, w: 1, h: 1, turn: 1, flipX: false, flipY: false }, 960, true);
  expect(sz.w).toBe(480);
  expect(sz.h).toBe(960);
  expect(sz.w % 2).toBe(0);
  expect(sz.h % 2).toBe(0);
});

test("gifFrameIndex loops accurately across per-frame delays", () => {
  const delays = [100, 200, 100]; // 400ms total
  expect(gifFrameIndex(delays, 0)).toBe(0);
  expect(gifFrameIndex(delays, 0.05)).toBe(0);
  expect(gifFrameIndex(delays, 0.12)).toBe(1);
  expect(gifFrameIndex(delays, 0.35)).toBe(2);
  expect(gifFrameIndex(delays, 0.45)).toBe(0);
  expect(gifFrameIndex(delays, 0.55)).toBe(1);
});

test("defaults clones cleanly without sharing mutable arrays", () => {
  const a = defaults(effects.thermal!);
  const b = defaults(effects.thermal!);
  (a.pal as string[]).push("#123456");
  expect((b.pal as string[]).length).toBeLessThan((a.pal as string[]).length);
});

test("clean up asks for fewer cells as dots get bigger", () => {
  expect(cleanCells(45, 2.75)).toBe(45);
  expect(cleanCells(45, 11)).toBeCloseTo(11.25);
});

test("dotMask keeps a bright shape, drops specks and leaves flat pictures empty", () => {
  const w = 60;
  const h = 40;
  const shot = (lit: (x: number, y: number) => boolean) => {
    const px = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) px.fill(lit(i % w, Math.floor(i / w)) ? 240 : 10, i * 4, i * 4 + 4);
    return px;
  };
  const o = { pick: 0, flip: false, empty: 68, fade: 100, clean: 45 };
  const speck = (x: number, y: number) => x === 50 && y === 30;
  const mask = dotMask(shot((x, y) => (x >= 5 && x < 25 && y >= 5 && y < 25) || speck(x, y)), w, h, o);
  expect(mask[15 * w + 15]).toBe(255);
  expect(mask[30 * w + 50]).toBe(0);
  expect(dotMask(shot(() => true), w, h, o).every((v) => v === 0)).toBe(true);
});
