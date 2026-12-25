import { defaults, type Values } from "./fx/def";
import { META, SOURCE_EFFECTS, effects } from "./fx";
import { fragment } from "./fx/glsl";
import { Renderer } from "./gl";
import { createLayer, encodeRecipe, loadTheme, saveTheme, type Layer, type Theme } from "./state";
import { downloadBlob, exportGif, exportRaster, exportVideo } from "./export";
import { buildControl, buildUnifiedHeader, el, icon } from "./ui";
import { attachDockMagnify, attachMagnet, scrambleText, triggerClickSpark } from "./fx_ui";

const PALETTES: { name: string; colors: string[] }[] = [
  { name: "Obsidian Rose", colors: ["#0b0708", "#3d1620", "#b86b72", "#f2e5e2"] },
  { name: "Twilight Meadow", colors: ["#080a0f", "#24192b", "#9e5e7d", "#f0d4dc"] },
  { name: "Amber CRT", colors: ["#0c0804", "#4a2500", "#d47a00", "#ffdf8c"] },
  { name: "Phosphor", colors: ["#050b07", "#0d3d22", "#39b56a", "#c8ffd9"] },
  { name: "Cobalt", colors: ["#060a16", "#163578", "#4d86f0", "#e6f1ff"] },
  { name: "Bone", colors: ["#0b0b0c", "#3a3936", "#9a968c", "#f3f0e8"] },
  { name: "Ember", colors: ["#120908", "#5c1b12", "#e05a2b", "#ffe3b8"] },
  { name: "Glacier", colors: ["#0a1520", "#22536b", "#7bc1d1", "#eff8fa"] },
];

const POST_FX: [string, string, Values?][] = [
  ["none", "Clean"],
  ["ascii", "ASCII", { size: 13, ramp: 2, ink: 0, bg: 0, bgCol: "#090809", bri: 6, con: 18 }],
  ["z_ascii", "Glyph Tint", { unit: 1.6, mix_: 58, vivid: 55 }],
  ["dither", "Dither", { unit: 2.5, contrast: 58, recede: 7 }],
  ["halftone", "Halftone", { pitch: 7, push: 2.2, recede: 7 }],
  ["scanlines", "Scanlines", { period: 4, band: 55, soft: 25 }],
  ["decode", "Decode", { progress: 62, band: 34, unit: 2.4, motion: 55 }],
  ["pixel", "Pixel", { size: 12, levels: 8 }],
  ["glass", "Glass", { kind: 1 }],
  ["crt", "CRT"],
  ["chrome", "Chrome"],
  ["riso", "Risograph"],
  ["thermal", "Thermal"],
];

const RATIOS: [string, number, number][] = [
  ["16:9", 1600, 900],
  ["1:1", 1080, 1080],
  ["4:5", 1080, 1350],
  ["9:16", 900, 1600],
  ["21:9", 1680, 720],
  ["OG", 1200, 630],
];

const COMBOS: { name: string; src: string; post: string; pal?: number; p?: Values }[] = [
  { name: "Donut ASCII", src: "donut", post: "ascii", pal: 5, p: { kind: 0, motion: 55 } },
  { name: "Rose Mesh Dither", src: "mesh", post: "dither", pal: 0, p: { motion: 45 } },
  { name: "Glass Dunes", src: "dunes", post: "glass", pal: 6, p: { motion: 35 } },
  { name: "CRT Tunnel", src: "tunnel", post: "crt", pal: 4, p: { motion: 60 } },
  { name: "Mercury Blobs", src: "blobs", post: "chrome", pal: 5, p: { motion: 50 } },
  { name: "Halftone Planet", src: "sphere", post: "halftone", pal: 2, p: { kind: 1, motion: 45 } },
  { name: "Decode Donut", src: "donut", post: "decode", pal: 4, p: { kind: 2, motion: 55 } },
];

const root = document.getElementById("shaders-app")!;
let theme: Theme = loadTheme();
let renderer: Renderer;
let generator: Layer = createLayer("donut", { p: { kind: 0, size: 108, motion: 55, pal: [...PALETTES[0]!.colors] } });
let postId = "ascii";
let postLayer: Layer | null = createLayer("ascii", { p: POST_FX[1]![2] });
let ratioIdx = 0;
let playing = true;
let phase = 0;
let lastFrame = performance.now();
let codeOpen = false;

let canvasEl!: HTMLCanvasElement;
let wrapEl!: HTMLElement;
let panelScrollEl!: HTMLElement;
let codeDrawerEl!: HTMLElement;
let codePreEl!: HTMLPreElement;
let playBtn!: HTMLButtonElement;
let themeBtn!: HTMLButtonElement;
let telemetryEl!: HTMLElement;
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

function setPost(id: string) {
  postId = id;
  const def = POST_FX.find(([k]) => k === id);
  postLayer = id === "none" ? null : createLayer(id, { p: def?.[2] });
  document.querySelectorAll<HTMLButtonElement>("[data-post]").forEach((b) => b.classList.toggle("active", b.dataset.post === id));
  updateCode();
  scrambleText(telemetryEl, `${META[generator.fx]?.name ?? generator.fx}${postId !== "none" ? " + " + (META[postId]?.name ?? postId) : ""}`.toUpperCase(), 200);
}

function updateCode() {
  if (!codePreEl) return;
  const fx = effects[generator.fx];
  codePreEl.textContent = fx ? fragment(fx) : "";
}

function renderPanel() {
  panelScrollEl.innerHTML = "";

  // Aspect ratio
  const rSec = el("section", { class: "panel-section" });
  const rGrid = el("div", { class: "ratio-grid" });
  RATIOS.forEach(([lbl], i) => {
    const b = el("button", { type: "button", class: `ratio-btn${i === ratioIdx ? " active" : ""}` }, lbl);
    b.addEventListener("click", () => {
      ratioIdx = i;
      renderPanel();
      fitCanvas();
    });
    rGrid.append(b);
  });
  rSec.append(el("div", { class: "section-head" }, el("span", { class: "section-title" }, "Canvas ratio")), rGrid);
  panelScrollEl.append(rSec);

  // Palettes (when generator supports pal)
  const fx = effects[generator.fx]!;
  if ("pal" in fx.params) {
    const pSec = el("section", { class: "panel-section" });
    const pGrid = el("div", { class: "palette-grid" });
    PALETTES.forEach((pal) => {
      const bar = el("div", { class: "pal-bar", style: `background:linear-gradient(90deg,${pal.colors.join(",")})` });
      const b = el("button", { type: "button", class: "pal-preset-btn" }, bar, el("span", {}, pal.name));
      b.addEventListener("click", () => {
        generator.p.pal = [...pal.colors];
        renderPanel();
      });
      pGrid.append(b);
    });
    pSec.append(el("div", { class: "section-head" }, el("span", { class: "section-title" }, "Palettes")), pGrid);
    panelScrollEl.append(pSec);
  }

  // Curated Combos
  const cSec = el("section", { class: "panel-section" });
  const cGrid = el("div", { class: "palette-grid" });
  COMBOS.forEach((c) => {
    const b = el("button", { type: "button", class: "ratio-btn", style: "padding:0 8px;overflow:hidden;text-overflow:ellipsis" }, c.name);
    b.addEventListener("click", () => {
      generator = createLayer(c.src, { p: { ...(c.p ?? {}), ...(c.pal !== undefined ? { pal: [...PALETTES[c.pal]!.colors] } : {}) } });
      setPost(c.post);
      document.querySelectorAll<HTMLButtonElement>("[data-src]").forEach((x) => x.classList.toggle("active", x.dataset.src === c.src));
      renderPanel();
    });
    cGrid.append(b);
  });
  cSec.append(el("div", { class: "section-head" }, el("span", { class: "section-title" }, "Combos")), cGrid);
  panelScrollEl.append(cSec);

  // Generator params
  const gSec = el("section", { class: "panel-section" });
  const reset = el("button", { type: "button", class: "btn ghost sm" }, "Reset");
  reset.addEventListener("click", () => { generator.p = defaults(fx); renderPanel(); });
  gSec.append(el("div", { class: "section-head" }, el("span", { class: "section-main-title" }, META[generator.fx]?.name ?? generator.fx), reset));
  const controls = el("div", { class: "controls" });
  for (const [key, param] of Object.entries(fx.params)) {
    if (param.show && !param.show(generator.p)) continue;
    controls.append(buildControl(key, param, generator.p, (k, v) => { generator.p[k] = v as Values[string]; }, () => {}, () => renderPanel()));
  }
  gSec.append(controls);
  panelScrollEl.append(gSec);

  // Post-FX selector
  const fxSec = el("section", { class: "panel-section" });
  const fGrid = el("div", { class: "ratio-grid", style: "grid-template-columns:repeat(2,1fr)" });
  POST_FX.forEach(([id, label]) => {
    const b = el("button", { type: "button", class: `ratio-btn${id === postId ? " active" : ""}`, "data-post": id }, label);
    b.addEventListener("click", () => setPost(id));
    fGrid.append(b);
  });
  fxSec.append(el("div", { class: "section-head" }, el("span", { class: "section-title" }, "Stylize pass")), fGrid);
  panelScrollEl.append(fxSec);
}

function fitCanvas() {
  const stage = wrapEl.closest(".lab-stage") as HTMLElement;
  const st = getComputedStyle(stage);
  const [, rw, rh] = RATIOS[ratioIdx]!;
  const maxW = Math.max(240, stage.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) - 8);
  const maxH = Math.max(240, stage.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom) - 36);
  let w = maxW;
  let h = (w * rh) / rw;
  if (h > maxH) {
    h = maxH;
    w = (h * rw) / rh;
  }
  wrapEl.style.width = `${Math.round(w)}px`;
  wrapEl.style.height = `${Math.round(h)}px`;
}

function build() {
  playBtn = el("button", { type: "button", class: "icon-btn", title: "Play / Pause (Space)" }, icon("pause")) as HTMLButtonElement;
  playBtn.addEventListener("click", () => {
    playing = !playing;
    playBtn.replaceChildren(icon(playing ? "pause" : "play"));
  });
  const codeBtn = el("button", { type: "button", class: "btn ghost sm pill", title: "Inspect GLSL fragment shader" }, "GLSL");
  codeBtn.addEventListener("click", () => {
    codeOpen = !codeOpen;
    codeDrawerEl.hidden = !codeOpen;
    codeBtn.classList.toggle("active", codeOpen);
    updateCode();
  });
  themeBtn = el("button", { type: "button", class: "icon-btn", "aria-label": "Toggle theme" }, icon(theme === "dark" ? "sun" : "moon")) as HTMLButtonElement;
  themeBtn.addEventListener("click", () => applyTheme(theme === "dark" ? "light" : "dark"));
  const topbar = buildUnifiedHeader("shaders", [playBtn, codeBtn, themeBtn]);

  canvasEl = el("canvas", { "aria-label": "Live WebGL2 shader canvas" }) as HTMLCanvasElement;
  wrapEl = el("div", { class: "lab-canvas-wrap" }, canvasEl);
  telemetryEl = el("span", {}, "RAYMARCHED 3D + CHARACTERS");
  const stage = el("main", { class: "lab-stage" }, el("div", { class: "plate" }, el("div", { class: "telemetry-row" }, telemetryEl, el("span", {}, "60 FPS · WEBGL2")), wrapEl));

  panelScrollEl = el("div", { class: "panel-scroll" });
  const panel = el("aside", { class: "lab-panel glass" }, panelScrollEl);

  codePreEl = el("pre", { class: "code-pre" });
  const copyCode = el("button", { type: "button", class: "btn sm pill" }, icon("copy"), "Copy GLSL");
  copyCode.addEventListener("click", async (e) => {
    triggerClickSpark(e);
    await navigator.clipboard.writeText(codePreEl.textContent ?? "");
    toast("GLSL copied");
  });
  const closeCode = el("button", { type: "button", class: "icon-btn" }, icon("x"));
  closeCode.addEventListener("click", () => { codeOpen = false; codeDrawerEl.hidden = true; });
  codeDrawerEl = el("div", { class: "code-drawer glass", hidden: true }, el("div", { class: "modal-head" }, el("strong", {}, "Compiled GLSL Fragment"), el("div", { style: "display:flex;gap:6px" }, copyCode, closeCode)), codePreEl);

  // Bottom dock with all 11 shader sources + studio handoff + exports
  const dock = el("nav", { class: "lab-dock glass", "aria-label": "Shader sources" });
  SOURCE_EFFECTS.forEach((m) => {
    const b = el("button", { type: "button", class: `dock-quick${m.id === generator.fx ? " active" : ""}`, "data-src": m.id }, m.name.replace(" Gradient", "").replace(" Interference", ""));
    b.addEventListener("click", () => {
      const oldPal = generator.p.pal;
      generator = createLayer(m.id);
      if (oldPal && "pal" in effects[m.id]!.params) generator.p.pal = [...(oldPal as string[])];
      dock.querySelectorAll("[data-src]").forEach((x) => x.classList.toggle("active", (x as HTMLElement).dataset.src === m.id));
      renderPanel();
      updateCode();
      scrambleText(telemetryEl, `${m.name}${postId !== "none" ? " + " + (META[postId]?.name ?? postId) : ""}`.toUpperCase(), 200);
    });
    dock.append(b);
  });

  const studioBtn = el("button", { type: "button", class: "dock-btn", title: "Open in Studio" }, "Studio");
  studioBtn.addEventListener("click", () => {
    const code = encodeRecipe({ sourceKind: "generator", generator, layers: postLayer ? [postLayer] : [] });
    location.href = `/#r=${code}`;
  });
  const gifBtn = el("button", { type: "button", class: "dock-btn" }, "GIF");
  gifBtn.addEventListener("click", async () => {
    toast("Rendering 3s GIF…");
    const [, rw, rh] = RATIOS[ratioIdx]!;
    const blob = await exportGif(renderer, null, { sourceKind: "generator", sampleId: null, generator, crop: { x: 0, y: 0, w: 1, h: 1, turn: 0, flipX: false, flipY: false }, layers: postLayer ? [postLayer] : [], selectedId: null, zoom: 1, compare: null, guides: false, playing: true, duration: 3 }, { maxEdge: Math.max(rw, rh) > 900 ? 640 : 540, fps: 12, duration: 3, colors: 96, onProgress: () => {} });
    downloadBlob(blob, `mezzo-shader-${generator.fx}.gif`);
    toast("Saved GIF");
  });
  const exportBtn = el("button", { type: "button", class: "dock-export" }, icon("download"), el("span", {}, "PNG"));
  exportBtn.addEventListener("click", async (e) => {
    triggerClickSpark(e);
    const { blob } = await exportRaster(renderer, null, { sourceKind: "generator", sampleId: null, generator, crop: { x: 0, y: 0, w: 1, h: 1, turn: 0, flipX: false, flipY: false }, layers: postLayer ? [postLayer] : [], selectedId: null, zoom: 1, compare: null, guides: false, playing: true, duration: 4 }, "png", 2, 1, phase);
    downloadBlob(blob, `mezzo-shader-${generator.fx}.png`);
    toast("Saved PNG");
  });
  attachMagnet(exportBtn, 0.14);
  dock.append(el("span", { class: "sep" }), studioBtn, gifBtn, exportBtn);
  attachDockMagnify(dock);

  root.append(topbar, stage, panel, codeDrawerEl, dock);
  applyTheme(theme);
  renderPanel();
  fitCanvas();
  window.addEventListener("resize", fitCanvas);
  window.addEventListener("keydown", (e) => {
    if (e.key === " " && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); playing = !playing; playBtn.replaceChildren(icon(playing ? "pause" : "play")); }
    if (e.key.toLowerCase() === "r" && !(e.target instanceof HTMLInputElement)) {
      const c = COMBOS[Math.floor(Math.random() * COMBOS.length)]!;
      generator = createLayer(c.src, { p: { ...(c.p ?? {}), ...(c.pal !== undefined ? { pal: [...PALETTES[c.pal]!.colors] } : {}) } });
      setPost(c.post);
      renderPanel();
    }
  });
  // Keep unused import check satisfied
  void exportVideo;
}

function tick(now: number) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (playing) phase = (phase + dt / 5) % 1;
  const [, rw, rh] = RATIOS[ratioIdx]!;
  const max = 960;
  const scale = max / Math.max(rw, rh);
  const w = Math.max(64, Math.round(rw * scale));
  const h = Math.max(64, Math.round(rh * scale));
  try {
    renderer.render({ source: null, generator, crop: { x: 0, y: 0, w: 1, h: 1, turn: 0, flipX: false, flipY: false }, layers: postLayer ? [postLayer] : [], w, h, phase });
    const out = renderer.present();
    if (canvasEl.width !== w || canvasEl.height !== h) { canvasEl.width = w; canvasEl.height = h; }
    canvasEl.getContext("2d")!.drawImage(out, 0, 0);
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
