import { SAMPLES, effects } from "./fx";
import { defaults, type Param, type Values } from "./fx/def";
import { Renderer } from "./gl";
import { cleanName, loadImageBlob, loadImageUrl, type LoadedMedia } from "./media";
import { FULL_CROP, createLayer, loadTheme, saveTheme, type Crop, type Theme } from "./state";
import { downloadBlob } from "./export";
import { buildControl, buildUnifiedHeader, el, icon } from "./ui";
import { attachDockMagnify, attachMagnet, triggerClickSpark } from "./fx_ui";

const SIZES: [string, number, number][] = [
  ["Header 3:1", 3000, 1000],
  ["LinkedIn 4:1", 3168, 792],
  ["OG 1.91:1", 2400, 1260],
  ["Wide 16:9", 3200, 1800],
];

const COLOURS: [string, string, string][] = [
  ["Cornflower", "#628cd6", "#19191b"],
  ["Ice", "#a9c8ee", "#0f1722"],
  ["Lagoon", "#4aa6b5", "#10191b"],
  ["Iris", "#8d83dc", "#17161d"],
  ["Rose", "#c95179", "#19191b"],
  ["Amber", "#d99a4e", "#1a1714"],
  ["Blueprint", "#dce8ff", "#234a9c"],
  ["Ink on paper", "#2f55a4", "#f2f0e9"],
];

const PIXELATION: [string, number][] = [
  ["Less", 2.75],
  ["Medium", 5],
  ["Full", 9],
];

const DOTS = effects.dotbloom!.params;
const TEXT = effects.text!.params;
const FRAMING: Record<string, Param> = {
  zoom: { type: "range", label: "Zoom", min: 1, max: 6, step: 0.05, def: 1 },
  left: { type: "range", label: "Left to right", min: 0, max: 100, step: 0.5, def: 50 },
  top: { type: "range", label: "Top to bottom", min: 0, max: 100, step: 0.5, def: 50 },
};

const root = document.getElementById("banner-app")!;
let theme: Theme = loadTheme();
let renderer: Renderer;
let media: LoadedMedia | null = null;
let sampleId: string | null = null;
let loadSeq = 0;
let sizeIdx = 0;
let queued = false;
const dots = defaults(effects.dotbloom!);
const text: Values = { ...defaults(effects.text!), text: "", size: 80, cy: 50, col: "#eef2fa" };
const framing: Values = { zoom: 1, left: 50, top: 50 };

let canvasEl!: HTMLCanvasElement;
let wrapEl!: HTMLElement;
let panelScrollEl!: HTMLElement;
let sourceEl!: HTMLElement;
let dimEl!: HTMLElement;
let themeBtn!: HTMLButtonElement;
let fileInput!: HTMLInputElement;
let toastEl: HTMLElement | null = null;
let toastTimer = 0;

function applyTheme(next: Theme) {
  theme = next;
  document.documentElement.setAttribute("data-theme", next);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#09090b" : "#f1f1f4");
  saveTheme(next);
  themeBtn.replaceChildren(icon(next === "dark" ? "sun" : "moon"));
}

function toast(msg: string) {
  toastEl?.remove();
  toastEl = el("div", { class: "toast glass", role: "status" }, msg);
  document.body.append(toastEl);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl?.remove(), 2400);
}

/** The largest window of the banner's shape that fits the picture, shrunk by the zoom. */
function framingCrop(pic: { w: number; h: number }, w: number, h: number): Crop {
  const shape = w / h / (pic.w / pic.h);
  const zoom = framing.zoom as number;
  const cw = Math.min(1, shape) / zoom;
  const ch = Math.min(1, 1 / shape) / zoom;
  return { ...FULL_CROP, x: ((1 - cw) * (framing.left as number)) / 100, y: ((1 - ch) * (framing.top as number)) / 100, w: cw, h: ch };
}

/** Draws at export size, so the preview is the exact file you download. */
function draw() {
  queued = false;
  if (!media) return;
  const [, w, h] = SIZES[sizeIdx]!;
  // Each text edit leaves a banner-sized texture in the cache.
  renderer.dropAux();
  const layers = [createLayer("dotbloom", { p: dots })];
  if ((text.text as string).trim()) layers.push(createLayer("text", { p: text }));
  renderer.render({ source: media.picture, generator: null, crop: framingCrop(media.picture, w, h), layers, w, h, phase: 0 });
  canvasEl.width = w;
  canvasEl.height = h;
  canvasEl.getContext("2d")!.drawImage(renderer.present(), 0, 0);
}

function redraw() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(draw);
}

async function load(job: Promise<LoadedMedia>, sample: string | null) {
  const seq = ++loadSeq;
  try {
    const next = await job;
    if (seq !== loadSeq) return next.dispose();
    media?.dispose();
    media = next;
    sampleId = sample;
    sourceEl.textContent = (SAMPLES.find((s) => s.id === sample)?.name ?? next.name).toUpperCase();
    Object.assign(framing, { zoom: 1, left: 50, top: 50 });
    renderPanel();
    redraw();
  } catch (err) {
    console.error(err);
    if (seq === loadSeq) toast("Could not open that picture. Try a PNG, JPG or WebP.");
  }
}

const loadFile = (file: File) => load(loadImageBlob(file, file.name), null);

function fitCanvas() {
  const stage = wrapEl.closest(".lab-stage") as HTMLElement;
  const st = getComputedStyle(stage);
  const [, rw, rh] = SIZES[sizeIdx]!;
  const maxW = stage.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
  const maxH = stage.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom) - 36;
  const w = Math.min(maxW, (maxH * rw) / rh);
  wrapEl.style.width = `${Math.round(w)}px`;
  wrapEl.style.height = `${Math.round((w * rh) / rw)}px`;
  dimEl.textContent = `${rw} × ${rh}`;
}

function section(title: string, ...children: Node[]) {
  panelScrollEl.append(el("section", { class: "panel-section" }, el("div", { class: "section-head" }, el("span", { class: "section-title" }, title)), ...children));
}

function controls(params: Record<string, Param>, values: Values, keys: string[]) {
  const live = (key: string, val: Values[string]) => {
    values[key] = val;
    redraw();
  };
  return el("div", { class: "controls" }, ...keys.map((key) => buildControl(key, params[key]!, values, live, () => {}, renderPanel)));
}

function renderPanel() {
  const scroll = panelScrollEl.scrollTop;
  panelScrollEl.replaceChildren();

  const uploadBtn = el("button", { type: "button", class: "btn", style: "width:100%;margin-bottom:8px" }, icon("upload"), "Use your own photo");
  uploadBtn.addEventListener("click", () => fileInput.click());
  const samples = el("div", { class: "sample-strip" });
  SAMPLES.forEach((s) => {
    const b = el("button", { type: "button", class: `sample-card${s.id === sampleId ? " active" : ""}`, "aria-label": s.name, title: s.name }, el("img", { src: s.src, alt: "" }));
    b.addEventListener("click", () => load(loadImageUrl(s.src, s.name), s.id));
    samples.append(b);
  });
  section("Photo", uploadBtn, samples);

  const levels = el("div", { class: "ratio-grid", role: "group", "aria-label": "Pixelation", style: "grid-template-columns:repeat(3,1fr);margin-bottom:12px" });
  const markLevel = () =>
    PIXELATION.forEach(([, gap], i) => {
      levels.children[i]!.classList.toggle("active", dots.gap === gap);
      levels.children[i]!.setAttribute("aria-pressed", String(dots.gap === gap));
    });
  PIXELATION.forEach(([label, gap]) => {
    const b = el("button", { type: "button", class: "ratio-btn" }, label);
    b.addEventListener("click", () => {
      dots.gap = gap;
      renderPanel();
      redraw();
    });
    levels.append(b);
  });
  markLevel();
  const spacing = controls(DOTS, dots, ["gap"]);
  spacing.addEventListener("input", markLevel);
  section("Pixelation", levels, spacing);

  const sizes = el("div", { class: "ratio-grid", style: "grid-template-columns:repeat(2,1fr);margin-bottom:12px" });
  SIZES.forEach(([label], i) => {
    const b = el("button", { type: "button", class: `ratio-btn${i === sizeIdx ? " active" : ""}`, "aria-pressed": String(i === sizeIdx) }, label);
    b.addEventListener("click", () => {
      sizeIdx = i;
      renderPanel();
      fitCanvas();
      redraw();
    });
    sizes.append(b);
  });
  section("Frame", sizes, controls(FRAMING, framing, ["zoom", "left", "top"]));

  const colours = el("div", { class: "palette-grid", style: "margin-bottom:12px" });
  COLOURS.forEach(([name, dot, back]) => {
    const on = dots.dotCol === dot && dots.backCol === back;
    const b = el("button", { type: "button", class: `pal-preset-btn${on ? " active" : ""}`, "aria-pressed": String(on) }, el("div", { class: "pal-bar", style: `background:linear-gradient(90deg,${back} 60%,${dot} 60%)` }), el("span", {}, name));
    b.addEventListener("click", () => {
      Object.assign(dots, { dotCol: dot, backCol: back });
      renderPanel();
      redraw();
    });
    colours.append(b);
  });
  section("Colour", colours, controls(DOTS, dots, ["dotCol", "backCol"]));

  section("Dots", controls(DOTS, dots, ["pick", "empty", "fade", "clean", "dot", "flip"]));
  section("Text (optional)", controls(TEXT, text, ["text", "font", "size", "cx", "cy", "col"]));
  panelScrollEl.scrollTop = scroll;
}

function build() {
  themeBtn = el("button", { type: "button", class: "icon-btn", "aria-label": "Toggle theme" }) as HTMLButtonElement;
  themeBtn.addEventListener("click", () => applyTheme(theme === "dark" ? "light" : "dark"));

  canvasEl = el("canvas", { role: "img", "aria-label": "Banner preview" }) as HTMLCanvasElement;
  wrapEl = el("div", { class: "lab-canvas-wrap" }, canvasEl);
  sourceEl = el("span");
  dimEl = el("span");
  const stage = el("main", { class: "lab-stage" }, el("div", { class: "plate" }, el("div", { class: "telemetry-row" }, sourceEl, dimEl), wrapEl));

  panelScrollEl = el("div", { class: "panel-scroll" });
  const panel = el("aside", { class: "lab-panel glass", "aria-label": "Banner settings" }, panelScrollEl);

  fileInput = el("input", { type: "file", accept: "image/*", hidden: true }) as HTMLInputElement;
  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (file) void loadFile(file);
    fileInput.value = "";
  });
  root.addEventListener("dragover", (e) => e.preventDefault());
  root.addEventListener("drop", (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files[0];
    if (file) void loadFile(file);
  });

  const saveBtn = el("button", { type: "button", class: "dock-export" }, icon("download"), el("span", {}, "Download PNG"));
  saveBtn.addEventListener("click", (e) => {
    if (!media) return;
    triggerClickSpark(e);
    draw();
    const name = `mezzo-banner-${cleanName(media.name)}-${canvasEl.width}x${canvasEl.height}.png`;
    canvasEl.toBlob((blob) => {
      if (!blob) return toast("Could not save the banner");
      downloadBlob(blob, name);
      toast(`Saved ${name}`);
    }, "image/png");
  });
  attachMagnet(saveBtn, 0.14);
  const dock = el("nav", { class: "lab-dock glass", "aria-label": "Banner actions" }, saveBtn);
  attachDockMagnify(dock);

  root.append(buildUnifiedHeader("banners", [themeBtn]), stage, panel, dock, fileInput);
  applyTheme(theme);
  renderPanel();
  fitCanvas();
  window.addEventListener("resize", fitCanvas);
  const first = SAMPLES.find((s) => s.id === "hellebore")!;
  void load(loadImageUrl(first.src, first.name), first.id);
  void document.fonts.ready.then(redraw);
}

try {
  renderer = new Renderer();
  build();
} catch (err) {
  root.append(el("div", { class: "empty-note", style: "margin:auto" }, err instanceof Error ? err.message : "WebGL 2 is required"));
}
