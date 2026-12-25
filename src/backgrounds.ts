import { effects } from "./fx";
import { Renderer } from "./gl";
import { createLayer, encodeRecipe, loadTheme, saveTheme, type Layer, type Theme } from "./state";
import { downloadBlob, exportGif, exportRaster } from "./export";
import { buildUnifiedHeader, el, icon } from "./ui";
import { attachDockMagnify, attachMagnet, scrambleText, triggerClickSpark } from "./fx_ui";

const PALETTES: { name: string; colors: string[] }[] = [
  { name: "Obsidian Rose", colors: ["#0b0708", "#3d1620", "#b86b72", "#f2e5e2"] },
  { name: "Twilight Meadow", colors: ["#080a0f", "#24192b", "#9e5e7d", "#f0d4dc"] },
  { name: "Warm Sand", colors: ["#1a1410", "#5d4432", "#c99b72", "#f6efe4"] },
  { name: "Midnight Cobalt", colors: ["#060a16", "#163578", "#4d86f0", "#e6f1ff"] },
  { name: "Moss & Bone", colors: ["#0a0e0b", "#294032", "#88a186", "#f2f0e6"] },
  { name: "Ember", colors: ["#140908", "#611b10", "#e05a2b", "#ffe3b8"] },
  { name: "Glacier", colors: ["#0b1622", "#22536b", "#7bc1d1", "#eff8fa"] },
  { name: "Graphite", colors: ["#0d0d0f", "#2a2b30", "#6c6e78", "#e8e8ec"] },
  { name: "Terracotta", colors: ["#1c0f0c", "#703324", "#d97852", "#f8e7d6"] },
  { name: "Sakura Dusk", colors: ["#120c14", "#4d2740", "#d48ca3", "#fceef2"] },
  { name: "Paper & Ink", colors: ["#f5f1e8", "#ded5c4", "#706658", "#171614"] },
  { name: "Abyss", colors: ["#04060c", "#0f203b", "#1e6a7a", "#b4f0e8"] },
];

const RATIOS: [string, number, number][] = [
  ["Desktop 16:9", 1920, 1080],
  ["Ultrawide", 2560, 1080],
  ["Mobile 9:16", 1080, 1920],
  ["Square 1:1", 1200, 1200],
  ["OG 1200×630", 1200, 630],
  ["Header 3:1", 1500, 500],
];

type BgMode = "mesh" | "gradient" | "clouds" | "dunes" | "ripples" | "cells" | "quiet";
const MODES: [BgMode, string][] = [
  ["mesh", "Soft Mesh"],
  ["gradient", "Gradient"],
  ["clouds", "Clouds"],
  ["dunes", "Dunes"],
  ["ripples", "Ripples"],
  ["cells", "Voronoi"],
  ["quiet", "Glyphs"],
];

const DITHER_OPTS = ["Off", "Dither (Bayer 8×8)", "Halftone (Rounded)", "Scanlines (Ink Split)", "ASCII (5×7 Glyphs)"];
const GLASS_OPTS = ["Off", "Frosted", "Fluted", "Hammered"];

const root = document.getElementById("bg-app")!;
let theme: Theme = loadTheme();
let renderer: Renderer;
let mode: BgMode = "mesh";
let palIdx = 0;
let ratioIdx = 0;
let scale = 110;
let warp = 60;
let seed = 8;
let motion = 40;
let grain = 24;
let vignette = 35;
let ditherIdx = 0;
let glassIdx = 0;
let dotGrid = 0; // 0 = off, 1 = dots, 2 = lines
let playing = true;
let phase = 0;
let lastFrame = performance.now();

let canvasEl!: HTMLCanvasElement;
let wrapEl!: HTMLElement;
let panelScrollEl!: HTMLElement;
let telemetryEl!: HTMLElement;
let dimEl!: HTMLElement;
let themeBtn!: HTMLButtonElement;
let toastEl: HTMLElement | null = null;
let toastTimer = 0;

function applyTheme(next: Theme) {
  theme = next;
  document.documentElement.setAttribute("data-theme", next);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", next === "dark" ? "#09090b" : "#f1f1f4");
  saveTheme(next);
  if (themeBtn) themeBtn.replaceChildren(icon(next === "dark" ? "sun" : "moon"));
}

function toast(msg: string) {
  toastEl?.remove();
  toastEl = el("div", { class: "toast glass", role: "status" }, msg);
  document.body.append(toastEl);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastEl?.remove(); toastEl = null; }, 2000);
}

function currentJob(): { generator: Layer; layers: Layer[] } {
  const pal = [...PALETTES[palIdx]!.colors];
  const gParams: Record<string, number | string | boolean | string[]> = { pal, motion };
  if (mode === "mesh") Object.assign(gParams, { scale, warp, seed });
  if (mode === "clouds") Object.assign(gParams, { scale: scale * 2.5, warp, seed });
  if (mode === "gradient") Object.assign(gParams, { kind: 0, angle: (seed * 3.6) % 360, wave: warp * 0.5 });
  if (mode === "dunes") Object.assign(gParams, { layers: 8, rough: warp * 0.7, sun: true, seed });
  if (mode === "ripples") Object.assign(gParams, { count: 4, wave: Math.max(20, scale * 0.55), seed });
  if (mode === "cells") Object.assign(gParams, { size: Math.max(40, scale * 1.1), look: 0, seed });
  if (mode === "quiet") Object.assign(gParams, { unit: Math.max(1.2, scale / 62), density: Math.max(10, Math.min(60, warp * 0.65)), clearing: 38, ink: pal[3]!, bgCol: pal[0]!, seed });

  const generator = createLayer(mode, { p: gParams });
  const layers: Layer[] = [];
  if (glassIdx > 0) layers.push(createLayer("glass", { p: { kind: glassIdx === 1 ? 0 : glassIdx === 2 ? 1 : 3 } }));
  if (ditherIdx === 1) {
    layers.push(createLayer("dither", { p: { unit: 2.5, contrast: 58, curve: 1.06, pull: 30, recede: 7, paperCol: pal[0]! } }));
  } else if (ditherIdx === 2) {
    layers.push(createLayer("halftone", { p: { pitch: 7, floor_: 12, most: 62, push: 2.2, recede: 7, paperCol: pal[0]! } }));
  } else if (ditherIdx === 3) {
    layers.push(createLayer("scanlines", { p: { period: 4, band: 55, soft: 25, push: 2.2, recede: 7, paperCol: pal[0]! } }));
  } else if (ditherIdx === 4) {
    layers.push(createLayer("z_ascii", { p: { unit: 1.5, thresh: 10, gamma: 0.8, mix_: 52, vivid: 55, lift: 22, ground: 30, light: palIdx === 10, paperCol: pal[0]! } }));
  }
  if (vignette > 0) layers.push(createLayer("vignette", { p: { amount: vignette, size: 42, soft: 72 } }));
  if (grain > 0) layers.push(createLayer("grain", { p: { amount: grain, size: 1.5 } }));
  return { generator, layers };
}

function drawGridOverlay(ctx: CanvasRenderingContext2D, w: number, h: number) {
  if (dotGrid === 0) return;
  const step = Math.max(24, Math.round(Math.min(w, h) / 28));
  const isLight = palIdx === 10;
  ctx.save();
  if (dotGrid === 1) {
    ctx.fillStyle = isLight ? "rgba(20,18,16,0.18)" : "rgba(255,255,255,0.18)";
    for (let y = step / 2; y < h; y += step) {
      for (let x = step / 2; x < w; x += step) {
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
  } else {
    ctx.strokeStyle = isLight ? "rgba(20,18,16,0.1)" : "rgba(255,255,255,0.09)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = 0; y <= h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  }
  ctx.restore();
}

function cssSnippet(): string {
  const cols = PALETTES[palIdx]!.colors;
  const stops = cols.map((c, i) => `${c} ${Math.round((i / (cols.length - 1)) * 100)}%`).join(", ");
  const base = mode === "gradient" ? `linear-gradient(${Math.round((seed * 3.6) % 360)}deg, ${stops})` : `radial-gradient(at 25% 20%, ${cols[2]} 0px, transparent 55%), radial-gradient(at 80% 75%, ${cols[1]} 0px, transparent 60%), ${cols[0]}`;
  if (dotGrid === 1) return `background: radial-gradient(rgba(255,255,255,0.18) 1px, transparent 1px) 0 0 / 24px 24px, ${base};`;
  if (dotGrid === 2) return `background: linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px) 0 0 / 32px 32px, linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px) 0 0 / 32px 32px, ${base};`;
  return `background: ${base};`;
}

function fitCanvas() {
  const stage = wrapEl.closest(".lab-stage") as HTMLElement;
  const st = getComputedStyle(stage);
  const [, rw, rh] = RATIOS[ratioIdx]!;
  const maxW = Math.max(240, stage.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) - 8);
  const maxH = Math.max(240, stage.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom) - 36);
  let w = maxW;
  let h = (w * rh) / rw;
  if (h > maxH) { h = maxH; w = (h * rw) / rh; }
  wrapEl.style.width = `${Math.round(w)}px`;
  wrapEl.style.height = `${Math.round(h)}px`;
  if (dimEl) dimEl.textContent = `${rw} × ${rh}`;
}

function mkRange(label: string, min: number, max: number, val: number, onChange: (v: number) => void) {
  const out = el("span", { class: "ctrl-val" }, String(Math.round(val)));
  const r = el("input", { type: "range", min, max, value: val }) as HTMLInputElement;
  const pct = () => `${((Number(r.value) - min) / (max - min)) * 100}%`;
  r.style.setProperty("--pct", pct());
  r.addEventListener("input", () => {
    const n = Number(r.value);
    out.textContent = String(Math.round(n));
    r.style.setProperty("--pct", pct());
    onChange(n);
  });
  return el("div", { class: "ctrl" }, el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, label), out), r);
}

function renderPanel() {
  panelScrollEl.innerHTML = "";

  const rSec = el("section", { class: "panel-section" });
  const rGrid = el("div", { class: "ratio-grid", style: "grid-template-columns:repeat(2,1fr)" });
  RATIOS.forEach(([lbl], i) => {
    const b = el("button", { type: "button", class: `ratio-btn${i === ratioIdx ? " active" : ""}` }, lbl);
    b.addEventListener("click", () => { ratioIdx = i; renderPanel(); fitCanvas(); });
    rGrid.append(b);
  });
  rSec.append(el("div", { class: "section-head" }, el("span", { class: "section-title" }, "Wallpaper size")), rGrid);
  panelScrollEl.append(rSec);

  const pSec = el("section", { class: "panel-section" });
  const pGrid = el("div", { class: "palette-grid" });
  PALETTES.forEach((p, i) => {
    const b = el("button", { type: "button", class: `pal-preset-btn${i === palIdx ? " active" : ""}` }, el("div", { class: "pal-bar", style: `background:linear-gradient(90deg,${p.colors.join(",")})` }), el("span", {}, p.name));
    b.addEventListener("click", () => { palIdx = i; renderPanel(); });
    pGrid.append(b);
  });
  pSec.append(el("div", { class: "section-head" }, el("span", { class: "section-title" }, "Palettes (12)")), pGrid);
  panelScrollEl.append(pSec);

  const sSec = el("section", { class: "panel-section" });
  sSec.append(
    el("div", { class: "section-head" }, el("span", { class: "section-title" }, "Finish & Texture")),
    el(
      "div",
      { class: "controls" },
      mkRange("Scale", 30, 240, scale, (v) => (scale = v)),
      mkRange("Warp / Flow", 0, 100, warp, (v) => (warp = v)),
      mkRange("Variation", 0, 100, seed, (v) => (seed = v)),
      mkRange("Motion", 0, 100, motion, (v) => (motion = v)),
      mkRange("Film Grain", 0, 80, grain, (v) => (grain = v)),
      mkRange("Vignette", 0, 100, vignette, (v) => (vignette = v)),
    ),
  );
  const dSel = el("select", { class: "select" }) as HTMLSelectElement;
  DITHER_OPTS.forEach((n, i) => dSel.append(el("option", { value: i, selected: i === ditherIdx }, `Effect: ${n}`)));
  dSel.addEventListener("change", () => (ditherIdx = Number(dSel.value)));
  const gSel = el("select", { class: "select" }) as HTMLSelectElement;
  GLASS_OPTS.forEach((n, i) => gSel.append(el("option", { value: i, selected: i === glassIdx }, `Glass: ${n}`)));
  gSel.addEventListener("change", () => (glassIdx = Number(gSel.value)));
  const grSel = el("select", { class: "select" }) as HTMLSelectElement;
  ["Grid: Off", "Grid: Dot Matrix", "Grid: Drafting Lines"].forEach((n, i) => grSel.append(el("option", { value: i, selected: i === dotGrid }, n)));
  grSel.addEventListener("change", () => (dotGrid = Number(grSel.value)));
  sSec.append(el("div", { class: "controls", style: "margin-top:12px" }, dSel, gSel, grSel));
  panelScrollEl.append(sSec);
}

function build() {
  themeBtn = el("button", { type: "button", class: "icon-btn", "aria-label": "Toggle theme" }, icon(theme === "dark" ? "sun" : "moon")) as HTMLButtonElement;
  themeBtn.addEventListener("click", () => applyTheme(theme === "dark" ? "light" : "dark"));
  const topbar = buildUnifiedHeader("backgrounds", [themeBtn]);

  canvasEl = el("canvas", { "aria-label": "Live wallpaper canvas" }) as HTMLCanvasElement;
  wrapEl = el("div", { class: "lab-canvas-wrap" }, canvasEl);
  telemetryEl = el("span", {}, "OBSIDIAN ROSE · SOFT MESH");
  dimEl = el("span", {}, `${RATIOS[ratioIdx]![1]} × ${RATIOS[ratioIdx]![2]}`);
  const stage = el("main", { class: "lab-stage" }, el("div", { class: "plate" }, el("div", { class: "telemetry-row" }, telemetryEl, dimEl), wrapEl));

  panelScrollEl = el("div", { class: "panel-scroll" });
  const panel = el("aside", { class: "lab-panel glass" }, panelScrollEl);

  const dock = el("nav", { class: "lab-dock glass", "aria-label": "Background styles" });
  MODES.forEach(([id, label]) => {
    const b = el("button", { type: "button", class: `dock-quick${id === mode ? " active" : ""}`, "data-m": id }, label);
    b.addEventListener("click", () => {
      mode = id;
      dock.querySelectorAll("[data-m]").forEach((x) => x.classList.toggle("active", (x as HTMLElement).dataset.m === id));
      scrambleText(telemetryEl, `${PALETTES[palIdx]!.name} · ${label}`.toUpperCase(), 200);
    });
    dock.append(b);
  });

  const rndBtn = el("button", { type: "button", class: "dock-btn", title: "Randomize" }, icon("dice"));
  rndBtn.addEventListener("click", (e) => {
    triggerClickSpark(e, "var(--signal)");
    palIdx = Math.floor(Math.random() * PALETTES.length);
    seed = Math.floor(Math.random() * 100);
    mode = MODES[Math.floor(Math.random() * MODES.length)]![0];
    dock.querySelectorAll("[data-m]").forEach((x) => x.classList.toggle("active", (x as HTMLElement).dataset.m === mode));
    renderPanel();
    scrambleText(telemetryEl, `${PALETTES[palIdx]!.name} · ${mode}`.toUpperCase(), 220);
  });

  const cssBtn = el("button", { type: "button", class: "dock-btn", title: "Copy CSS gradient" }, "CSS");
  cssBtn.addEventListener("click", async (e) => {
    triggerClickSpark(e);
    await navigator.clipboard.writeText(cssSnippet());
    toast("CSS copied");
  });

  const studioBtn = el("button", { type: "button", class: "dock-btn", title: "Open in Studio" }, "Studio");
  studioBtn.addEventListener("click", () => {
    const { generator, layers } = currentJob();
    location.href = `/#r=${encodeRecipe({ sourceKind: "generator", generator, layers })}`;
  });

  const gifBtn = el("button", { type: "button", class: "dock-btn" }, "GIF");
  gifBtn.addEventListener("click", async () => {
    toast("Rendering animated GIF…");
    const { generator, layers } = currentJob();
    const blob = await exportGif(renderer, null, { sourceKind: "generator", sampleId: null, generator, crop: { x: 0, y: 0, w: 1, h: 1, turn: 0, flipX: false, flipY: false }, layers, selectedId: null, zoom: 1, compare: null, guides: false, playing: true, duration: 3 }, { maxEdge: 720, fps: 12, duration: 3, colors: 96, onProgress: () => {} });
    downloadBlob(blob, `mezzo-bg-${mode}.gif`);
    toast("Saved GIF");
  });

  const dlBtn = el("button", { type: "button", class: "dock-export" }, icon("download"), el("span", {}, "4K PNG"));
  dlBtn.addEventListener("click", async (e) => {
    triggerClickSpark(e);
    const { generator, layers } = currentJob();
    const [, rw, rh] = RATIOS[ratioIdx]!;
    const { blob } = await exportRaster(renderer, null, { sourceKind: "generator", sampleId: null, generator, crop: { x: 0, y: 0, w: 1, h: 1, turn: 0, flipX: false, flipY: false }, layers, selectedId: null, zoom: 1, compare: null, guides: false, playing: true, duration: 4 }, "png", Math.max(rw, rh) / 1200, 1, phase);
    // Composite dot/line grid on export when enabled
    if (dotGrid > 0) {
      const bmp = await createImageBitmap(blob);
      const c = document.createElement("canvas");
      c.width = bmp.width; c.height = bmp.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(bmp, 0, 0);
      drawGridOverlay(ctx, c.width, c.height);
      bmp.close();
      const merged = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), "image/png"));
      downloadBlob(merged, `mezzo-bg-${mode}-${rw}x${rh}.png`);
    } else {
      downloadBlob(blob, `mezzo-bg-${mode}-${rw}x${rh}.png`);
    }
    toast(`Saved ${rw}×${rh} PNG`);
  });
  attachMagnet(dlBtn, 0.14);

  dock.append(el("span", { class: "sep" }), rndBtn, cssBtn, studioBtn, gifBtn, dlBtn);
  attachDockMagnify(dock);

  root.append(topbar, stage, panel, dock);
  applyTheme(theme);
  renderPanel();
  fitCanvas();
  window.addEventListener("resize", fitCanvas);
  void effects;
}

function tick(now: number) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (playing && motion > 0) phase = (phase + dt / 6) % 1;
  const [, rw, rh] = RATIOS[ratioIdx]!;
  const max = 960;
  const scaleOut = max / Math.max(rw, rh);
  const w = Math.max(64, Math.round(rw * scaleOut));
  const h = Math.max(64, Math.round(rh * scaleOut));
  const { generator, layers } = currentJob();
  try {
    renderer.render({ source: null, generator, crop: { x: 0, y: 0, w: 1, h: 1, turn: 0, flipX: false, flipY: false }, layers, w, h, phase });
    const out = renderer.present();
    if (canvasEl.width !== w || canvasEl.height !== h) { canvasEl.width = w; canvasEl.height = h; }
    const ctx = canvasEl.getContext("2d")!;
    ctx.drawImage(out, 0, 0);
    drawGridOverlay(ctx, w, h);
  } catch (err) {
    console.error(err);
  }
  requestAnimationFrame(tick);
}

try {
  renderer = new Renderer();
  build();
  requestAnimationFrame(tick);
} catch (err) {
  root.append(el("div", { class: "empty-note", style: "margin:auto" }, err instanceof Error ? err.message : "WebGL 2 is required"));
}
