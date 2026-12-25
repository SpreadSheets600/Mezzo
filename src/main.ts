import { defaults, type Values } from "./fx/def";
import { BLENDS, MASKS } from "./fx/glsl";
import {
  CATEGORIES,
  IMAGE_EFFECTS,
  META,
  PRESETS,
  SAMPLES,
  SOURCE_EFFECTS,
  effects,
  type Category,
  type EffectMeta,
} from "./fx";
import { Renderer } from "./gl";
import {
  FULL_CROP,
  History,
  applyPreset,
  cloneState,
  createLayer,
  decodeRecipe,
  encodeRecipe,
  initialState,
  loadFavorites,
  loadRecipes,
  loadTheme,
  saveFavorites,
  saveRecipes,
  saveTheme,
  type DocState,
  type Layer,
  type SavedRecipe,
  type Theme,
} from "./state";
import { loadFile, loadImageUrl, openCamera, outputSize, type LoadedMedia } from "./media";
import {
  baseFilename,
  copyPngToClipboard,
  downloadBlob,
  exportGif,
  exportRaster,
  exportSvg,
  exportTextArt,
  exportVideo,
  type ExportFormat,
} from "./export";
import { buildControl, buildUnifiedHeader, el, icon } from "./ui";
import { attachDockMagnify, attachMagnet, attachSpotlight, scrambleText, triggerClickSpark } from "./fx_ui";

const app = document.getElementById("app")!;

let renderer: Renderer;
let thumbRenderer: Renderer | null = null;
let state: DocState = initialState();
const history = new History<DocState>();
let media: LoadedMedia | null = null;
let favorites = loadFavorites();
let recipes = loadRecipes();
let theme: Theme = loadTheme();

type SheetTab = "styles" | "looks" | "saved" | "shaders";
let sheetTab: SheetTab = "styles";
let activeCat: Category | "All" = "All";
let searchQuery = "";
let stylesOpen = false;
let inspectorOpen = false;
let cropOpen = false;
let hoverFx: string | null = null;
let phase = 0;
let gifTime = 0;
let gifPaused = false;
let lastFrame = performance.now();
let dirty = true;
let sourceVersion = 0;
const thumbCache = new Map<string, string>();
let thumbQueue: { fxId: string; img: HTMLImageElement; version: number }[] = [];
let thumbBusy = false;
let rafId = 0;

// DOM refs
let auraEl!: HTMLElement;
let workspaceEl!: HTMLElement;
let canvasEl!: HTMLCanvasElement;
let frameEl!: HTMLElement;
let telemetrySourceEl!: HTMLElement;
let telemetryDimEl!: HTMLElement;
let telemetryLoupeEl!: HTMLElement;
let telemetryFxEl!: HTMLElement;
let compareCanvasEl!: HTMLCanvasElement;
let compareLayerEl!: HTMLElement;
let compareBarEl!: HTMLElement;
let compareBeforeLbl!: HTMLElement;
let compareAfterLbl!: HTMLElement;
let handleOverlayEl!: HTMLElement;
let styleSheetEl!: HTMLElement;
let sheetScrollEl!: HTMLElement;
let catStripEl!: HTMLElement;
let inspectorScrollEl!: HTMLElement;
let stylesToggleBtn!: HTMLButtonElement;
let tuneToggleBtn!: HTMLButtonElement;
let undoBtn!: HTMLButtonElement;
let redoBtn!: HTMLButtonElement;
let compareBtn!: HTMLButtonElement;
let cropBtn!: HTMLButtonElement;
let playBtn!: HTMLButtonElement;
let themeBtn!: HTMLButtonElement;
let cropBarEl!: HTMLElement;
let videoBarEl!: HTMLElement;
let videoScrubEl!: HTMLInputElement;
let videoTimeEl!: HTMLElement;
let videoPlayBtn!: HTMLButtonElement;
let fileInputEl!: HTMLInputElement;
let stockStripEl!: HTMLElement;
let modalRootEl: HTMLElement | null = null;
let toastTimer = 0;
let toastEl: HTMLElement | null = null;

function applyTheme(next: Theme) {
  theme = next;
  document.documentElement.setAttribute("data-theme", next);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", next === "dark" ? "#09090b" : "#f1f1f4");
  saveTheme(next);
  if (themeBtn) {
    themeBtn.replaceChildren(icon(next === "dark" ? "sun" : "moon"));
    themeBtn.title = next === "dark" ? "Switch to light theme" : "Switch to dark theme";
  }
}

function toast(msg: string) {
  toastEl?.remove();
  toastEl = el("div", { class: "toast glass", role: "status" }, msg);
  document.body.append(toastEl);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl?.remove();
    toastEl = null;
  }, 2200);
}

function commit(prev: DocState) {
  history.push(prev);
  syncToolbar();
}

function activeLayer(): Layer | null {
  if (state.sourceKind === "generator" && state.selectedId === state.generator?.id) return state.generator;
  return state.layers.find((l) => l.id === state.selectedId) ?? state.layers[0] ?? state.generator;
}

function hasMotion(): boolean {
  const check = (l: Layer | null) => {
    if (!l || !l.on) return false;
    if (l.fx === "rain" || l.fx === "beacon") return true;
    return Number(l.p.motion ?? 0) > 0;
  };
  return (state.sourceKind === "generator" && check(state.generator)) || state.layers.some(check);
}

function requestRender() {
  dirty = true;
}

function triggerReveal() {
  frameEl.classList.remove("reveal");
  void frameEl.offsetWidth;
  frameEl.classList.add("reveal");
}

function updateAura() {
  if (state.sourceKind === "generator") {
    auraEl.style.backgroundImage = "none";
    return;
  }
  const sample = SAMPLES.find((s) => s.id === state.sampleId);
  if (sample) {
    auraEl.style.backgroundImage = `url("${sample.src}")`;
  } else if (media?.picture && media.kind === "image") {
    try {
      const c = document.createElement("canvas");
      c.width = 48;
      c.height = 48;
      c.getContext("2d")!.drawImage(media.picture.image as CanvasImageSource, 0, 0, 48, 48);
      auraEl.style.backgroundImage = `url("${c.toDataURL("image/jpeg", 0.6)}")`;
    } catch {}
  }
}

function renderNow() {
  if (!renderer) return;
  const isGen = state.sourceKind === "generator";
  const srcDim = isGen ? { w: 1200, h: 900 } : media?.picture ?? null;
  if (!isGen && !srcDim) return;

  const stageEl = frameEl.closest(".stage-scroll") as HTMLElement;
  const maxBoxW = Math.max(220, stageEl.clientWidth - 24);
  const maxBoxH = Math.max(220, stageEl.clientHeight - 58);
  const { w: baseW, h: baseH } = outputSize(srcDim, state.crop, 1440);
  const aspect = baseW / baseH;
  let dispW = maxBoxW;
  let dispH = dispW / aspect;
  if (dispH > maxBoxH) {
    dispH = maxBoxH;
    dispW = dispH * aspect;
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const renderMax = Math.min(1800, Math.max(480, Math.round(Math.max(dispW, dispH) * dpr)));
  const sz = outputSize(srcDim, state.crop, renderMax);

  const layers: Layer[] = hoverFx ? [createLayer(hoverFx)] : state.layers;

  try {
    renderer.render({
      source: isGen ? null : (media?.picture ?? null),
      generator: isGen ? state.generator : null,
      crop: state.crop,
      layers,
      w: sz.w,
      h: sz.h,
      phase,
    });
    const out = renderer.present();
    if (canvasEl.width !== sz.w || canvasEl.height !== sz.h) {
      canvasEl.width = sz.w;
      canvasEl.height = sz.h;
    }
    const ctx = canvasEl.getContext("2d")!;
    ctx.clearRect(0, 0, sz.w, sz.h);
    ctx.drawImage(out, 0, 0);
  } catch (err) {
    console.error(err);
    toast(err instanceof Error ? err.message : "Shader render error");
  }

  frameEl.style.width = `${Math.round(dispW)}px`;
  frameEl.style.height = `${Math.round(dispH)}px`;
  frameEl.style.transform = `scale(${state.zoom})`;

  const srcLabel = isGen
    ? (META[state.generator?.fx ?? ""]?.name ?? "Shader").toUpperCase()
    : `${(media?.name ?? "Image").replace(/-/g, " ").toUpperCase()}${media?.kind === "gif" ? " · GIF" : ""}`;
  scrambleText(telemetrySourceEl, srcLabel, 240);
  telemetryDimEl.textContent = `${srcDim?.w ?? sz.w} × ${srcDim?.h ?? sz.h}`;
  const active = activeLayer();
  const activeName = hoverFx ? (META[hoverFx]?.name ?? hoverFx) : active ? (META[active.fx]?.name ?? active.fx) : "Original";
  const sizeVal = active && "size" in active.p ? ` · ${active.p.size}` : "";
  if (hoverFx) telemetryFxEl.textContent = `${activeName}${sizeVal}`;
  else scrambleText(telemetryFxEl, `${activeName}${sizeVal}`, 190);

  if (state.compare !== null && !isGen && media?.picture) {
    const split = state.compare;
    if (compareCanvasEl.width !== sz.w || compareCanvasEl.height !== sz.h) {
      compareCanvasEl.width = sz.w;
      compareCanvasEl.height = sz.h;
    }
    renderer.render({
      source: media.picture,
      generator: null,
      crop: state.crop,
      layers: [],
      w: sz.w,
      h: sz.h,
      phase: 0,
    });
    const raw = renderer.present();
    compareCanvasEl.getContext("2d")!.drawImage(raw, 0, 0);
    compareLayerEl.hidden = false;
    compareBarEl.hidden = false;
    compareBeforeLbl.hidden = false;
    compareAfterLbl.hidden = false;
    compareLayerEl.style.clipPath = `inset(0 ${(1 - split) * 100}% 0 0)`;
    compareBarEl.style.left = `${split * 100}%`;
  } else {
    compareLayerEl.hidden = true;
    compareBarEl.hidden = true;
    compareBeforeLbl.hidden = true;
    compareAfterLbl.hidden = true;
  }

  updateHandles();
}

function updateHandles() {
  handleOverlayEl.innerHTML = "";
  if (!state.guides || hoverFx) return;
  const layer = activeLayer();
  if (!layer || !layer.on) return;
  const fx = effects[layer.fx];
  if (!fx || !("cx" in fx.params && "cy" in fx.params)) return;
  const handle = el("div", { class: "canvas-handle", title: "Drag to reposition centre", role: "slider", "aria-label": "Effect centre" });
  handle.style.left = `${Number(layer.p.cx ?? 50)}%`;
  handle.style.top = `${Number(layer.p.cy ?? 50)}%`;
  let prev: DocState | null = null;
  handle.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    prev = cloneState(state);
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener("pointermove", (e) => {
    if (!prev) return;
    const rect = frameEl.getBoundingClientRect();
    layer.p.cx = Math.round(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)) * 2) / 2;
    layer.p.cy = Math.round(Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)) * 2) / 2;
    handle.style.left = `${layer.p.cx}%`;
    handle.style.top = `${layer.p.cy}%`;
    requestRender();
  });
  const end = () => {
    if (!prev) return;
    commit(prev);
    prev = null;
    renderInspector();
  };
  handle.addEventListener("pointerup", end);
  handle.addEventListener("pointercancel", end);
  handleOverlayEl.append(handle);
}

function tick(now: number) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  const liveVideo = media && (media.kind === "video" || media.kind === "camera") && state.sourceKind === "image";
  if (state.playing && hasMotion()) {
    phase = (phase + dt / state.duration) % 1;
    dirty = true;
  }
  if (media?.kind === "gif" && media.gif && state.sourceKind === "image" && !gifPaused) {
    gifTime = (gifTime + dt) % Math.max(0.05, media.duration ?? 1);
    const nextImg = media.gif.frameAt(gifTime);
    if (nextImg !== media.picture.image) {
      media.picture.image = nextImg;
      dirty = true;
    }
    if (media.duration) {
      videoScrubEl.value = String((gifTime / media.duration) * 1000);
      videoTimeEl.textContent = `${gifTime.toFixed(1)}s`;
    }
  }
  if (liveVideo && media?.video && !media.video.paused) {
    dirty = true;
    if (media.kind === "video" && media.duration) {
      videoScrubEl.value = String((media.video.currentTime / media.duration) * 1000);
      videoTimeEl.textContent = `${media.video.currentTime.toFixed(1)}s`;
    }
  }
  if (dirty) {
    dirty = false;
    renderNow();
  }
  rafId = requestAnimationFrame(tick);
}

// ---------- Thumbnails ----------
function ensureThumbRenderer(): Renderer | null {
  if (thumbRenderer) return thumbRenderer;
  try {
    thumbRenderer = new Renderer();
  } catch {
    thumbRenderer = null;
  }
  return thumbRenderer;
}

function clearThumbs() {
  sourceVersion++;
  thumbCache.clear();
  thumbQueue = [];
}

function enqueueThumb(fxId: string, img: HTMLImageElement) {
  const isSource = Boolean(META[fxId]?.source);
  const key = `${isSource ? "gen" : sourceVersion}:${fxId}`;
  const cached = thumbCache.get(key);
  if (cached) {
    img.src = cached;
    img.hidden = false;
    return;
  }
  thumbQueue.push({ fxId, img, version: isSource ? -1 : sourceVersion });
  pumpThumbQueue();
}

function pumpThumbQueue() {
  if (thumbBusy || !thumbQueue.length) return;
  const tr = ensureThumbRenderer();
  if (!tr) return;
  thumbBusy = true;
  const run = () => {
    const start = performance.now();
    while (thumbQueue.length && performance.now() - start < 10) {
      const job = thumbQueue.shift()!;
      const isSource = Boolean(META[job.fxId]?.source);
      if (!isSource && job.version !== sourceVersion) continue;
      if (!job.img.isConnected) continue;
      const key = `${isSource ? "gen" : job.version}:${job.fxId}`;
      let url = thumbCache.get(key);
      if (!url) {
        try {
          if (!isSource && !media?.picture) continue;
          const layer = createLayer(job.fxId);
          tr.render({
            source: isSource ? null : media!.picture,
            generator: isSource ? layer : null,
            crop: FULL_CROP,
            layers: isSource ? [] : [layer],
            w: 220,
            h: 165,
            phase: 0.15,
            units: 560,
          });
          url = tr.present().toDataURL("image/webp", 0.78);
          thumbCache.set(key, url);
        } catch {
          continue;
        }
      }
      job.img.src = url;
      job.img.hidden = false;
    }
    thumbBusy = false;
    if (thumbQueue.length) requestAnimationFrame(run);
  };
  requestAnimationFrame(run);
}

// ---------- Media loading ----------
async function setMedia(loaded: LoadedMedia, sampleId: string | null = null) {
  media?.dispose();
  media = loaded;
  state.sourceKind = "image";
  state.sampleId = sampleId;
  state.crop = { ...FULL_CROP };
  state.zoom = 1;
  clearThumbs();
  updateAura();
  renderStockStrip();
  gifTime = 0;
  gifPaused = false;
  videoBarEl.hidden = loaded.kind !== "video" && loaded.kind !== "gif";
  videoPlayBtn.replaceChildren(icon("pause"));
  videoScrubEl.value = "0";
  videoTimeEl.textContent = "0.0s";
  syncToolbar();
  if (stylesOpen) renderStyleSheet();
  triggerReveal();
  requestRender();
}

async function loadSample(id: string) {
  const sample = SAMPLES.find((s) => s.id === id) ?? SAMPLES[0]!;
  try {
    const loaded = await loadImageUrl(sample.src, sample.name);
    await setMedia(loaded, sample.id);
  } catch (err) {
    toast(err instanceof Error ? err.message : "Could not load sample");
  }
}

async function handleFiles(files: FileList | File[]) {
  const file = files[0];
  if (!file) return;
  try {
    const loaded = await loadFile(file);
    state.compare = null;
    await setMedia(loaded, null);
    toast(`Loaded ${file.name}`);
  } catch (err) {
    toast(err instanceof Error ? err.message : "Could not open file");
  }
}

function renderStockStrip() {
  if (!stockStripEl) return;
  stockStripEl.innerHTML = "";
  SAMPLES.slice(0, 3).forEach((s) => {
    const b = el(
      "button",
      {
        type: "button",
        class: `mini-shot${state.sourceKind === "image" && state.sampleId === s.id ? " active" : ""}`,
        title: `Switch to ${s.name}`,
        "aria-label": `Switch to ${s.name}`,
      },
      el("img", { src: s.src, alt: s.name }),
    );
    b.addEventListener("click", () => loadSample(s.id));
    stockStripEl.append(b);
  });
  const add = el("button", { type: "button", class: "icon-btn", title: "Browse all samples or upload", "aria-label": "Library" }, icon("plus"));
  add.addEventListener("click", openLibraryModal);
  stockStripEl.append(add);
}

// ---------- Toggle Panels ----------
function setStylesOpen(open: boolean) {
  stylesOpen = open;
  styleSheetEl.hidden = !open;
  stylesToggleBtn.classList.toggle("active", open);
  if (open) renderStyleSheet();
}

function setInspectorOpen(open: boolean) {
  inspectorOpen = open;
  workspaceEl.classList.toggle("inspector-open", open);
  tuneToggleBtn.classList.toggle("active", open);
  if (open) renderInspector();
  setTimeout(requestRender, 260);
  requestRender();
}

// ---------- Build Shell ----------
function buildShell() {
  auraEl = el("div", { class: "aura", "aria-hidden": "true" });

  // Unified top header (identical across Studio, Text, Shaders, Backgrounds)
  stockStripEl = el("div", { class: "stock-strip desktop-only" });
  undoBtn = el("button", { type: "button", class: "icon-btn desktop-only", "aria-label": "Undo", title: "Undo (Ctrl+Z)" }, icon("undo")) as HTMLButtonElement;
  redoBtn = el("button", { type: "button", class: "icon-btn desktop-only", "aria-label": "Redo", title: "Redo (Ctrl+Shift+Z)" }, icon("redo")) as HTMLButtonElement;
  compareBtn = el("button", { type: "button", class: "icon-btn", "aria-label": "Compare before and after", title: "Split compare (\\)" }, icon("compare")) as HTMLButtonElement;
  cropBtn = el("button", { type: "button", class: "icon-btn desktop-only", "aria-label": "Crop and rotate", title: "Crop & rotate" }, icon("crop")) as HTMLButtonElement;
  playBtn = el("button", { type: "button", class: "icon-btn desktop-only", "aria-label": "Play or pause motion", title: "Play / Pause (Space)" }, icon("pause")) as HTMLButtonElement;
  const shareBtn = el("button", { type: "button", class: "icon-btn desktop-only", "aria-label": "Copy recipe link", title: "Copy recipe link" }, icon("share"));
  themeBtn = el("button", { type: "button", class: "icon-btn", "aria-label": "Switch theme" }, icon("sun")) as HTMLButtonElement;

  undoBtn.addEventListener("click", doUndo);
  redoBtn.addEventListener("click", doRedo);
  compareBtn.addEventListener("click", toggleCompare);
  cropBtn.addEventListener("click", () => {
    cropOpen = !cropOpen;
    cropBarEl.hidden = !cropOpen;
    cropBtn.classList.toggle("active", cropOpen);
  });
  playBtn.addEventListener("click", togglePlay);
  shareBtn.addEventListener("click", copyRecipeUrl);
  themeBtn.addEventListener("click", () => applyTheme(theme === "dark" ? "light" : "dark"));

  const hudTop = buildUnifiedHeader("studio", [undoBtn, redoBtn, compareBtn, cropBtn, playBtn, shareBtn, themeBtn]);

  // Full-bleed Canvas Stage
  canvasEl = el("canvas", { class: "output", "aria-label": "Processed image preview" }) as HTMLCanvasElement;
  compareCanvasEl = el("canvas") as HTMLCanvasElement;
  compareLayerEl = el("div", { class: "compare-layer", hidden: true }, compareCanvasEl);
  compareBarEl = el("div", { class: "compare-bar", hidden: true }, el("div", { class: "compare-knob" }, icon("arrowsX")));
  compareBeforeLbl = el("div", { class: "compare-label before", hidden: true }, "Original");
  compareAfterLbl = el("div", { class: "compare-label after", hidden: true }, "Transformed");
  handleOverlayEl = el("div", { class: "handle-overlay" });
  setupCompareDrag(compareBarEl);

  frameEl = el("div", { class: "canvas-frame" }, canvasEl, compareLayerEl, compareBarEl, compareBeforeLbl, compareAfterLbl, handleOverlayEl);
  telemetrySourceEl = el("span", {}, "HELLEBORE");
  telemetryDimEl = el("span", {}, "- × -");
  telemetryLoupeEl = el("span", {}, "DRAG SPLIT TO REVEAL");
  telemetryFxEl = el("span", {}, "CHARACTERS");

  frameEl.addEventListener("pointermove", (e) => {
    const r = frameEl.getBoundingClientRect();
    if (!r.width || !r.height || !canvasEl.width || !canvasEl.height) return;
    const px = Math.floor(Math.max(0, Math.min(0.999, (e.clientX - r.left) / r.width)) * canvasEl.width);
    const py = Math.floor(Math.max(0, Math.min(0.999, (e.clientY - r.top) / r.height)) * canvasEl.height);
    const ctx = canvasEl.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const d = ctx.getImageData(px, py, 1, 1).data;
    const hex = `#${[d[0]!, d[1]!, d[2]!].map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
    const lum = Math.round(((0.299 * d[0]! + 0.587 * d[1]! + 0.114 * d[2]!) / 255) * 100);
    telemetryLoupeEl.textContent = `${px}, ${py}  ${hex}  ${lum}%`;
  });
  frameEl.addEventListener("pointerleave", () => {
    telemetryLoupeEl.textContent = state.compare !== null ? "DRAG SPLIT TO REVEAL" : "DROP IMAGE OR PASTE";
  });

  const plateEl = el(
    "div",
    { class: "plate" },
    el("div", { class: "telemetry-row" }, telemetrySourceEl, telemetryDimEl),
    frameEl,
    el("div", { class: "telemetry-row" }, telemetryLoupeEl, telemetryFxEl),
  );
  const stageScroll = el("div", { class: "stage-scroll" }, plateEl);
  cropBarEl = buildCropBar();
  cropBarEl.hidden = true;

  // Video / animated GIF scrub bar
  videoPlayBtn = el("button", { type: "button", class: "icon-btn", "aria-label": "Play/pause animation" }, icon("pause")) as HTMLButtonElement;
  videoPlayBtn.addEventListener("click", () => {
    if (media?.kind === "gif") {
      gifPaused = !gifPaused;
      videoPlayBtn.replaceChildren(icon(gifPaused ? "play" : "pause"));
      return;
    }
    if (!media?.video) return;
    if (media.video.paused) media.video.play();
    else media.video.pause();
    videoPlayBtn.replaceChildren(icon(media.video.paused ? "play" : "pause"));
  });
  videoScrubEl = el("input", { type: "range", min: 0, max: 1000, value: 0, "aria-label": "Seek timeline" }) as HTMLInputElement;
  videoScrubEl.addEventListener("input", () => {
    if (media?.kind === "gif" && media.gif && media.duration) {
      gifTime = (Number(videoScrubEl.value) / 1000) * media.duration;
      media.picture.image = media.gif.frameAt(gifTime);
      videoTimeEl.textContent = `${gifTime.toFixed(1)}s`;
      requestRender();
      return;
    }
    if (!media?.video || !media.duration) return;
    media.video.currentTime = (Number(videoScrubEl.value) / 1000) * media.duration;
    requestRender();
  });
  videoTimeEl = el("span", { class: "ctrl-val" }, "0.0s");
  videoBarEl = el("div", { class: "video-bar glass", hidden: true }, videoPlayBtn, videoScrubEl, videoTimeEl);

  const stage = el("main", { class: "stage" }, stageScroll);

  // On-demand Style Contact Sheet
  const searchInput = el("input", { type: "search", class: "search-input", placeholder: "Search 137 styles…", "aria-label": "Search styles" }) as HTMLInputElement;
  const searchClear = el("button", { type: "button", class: "search-clear", "aria-label": "Clear search", hidden: true }, icon("x"));
  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value.trim().toLowerCase();
    searchClear.hidden = !searchQuery;
    renderStyleSheet();
  });
  searchClear.addEventListener("click", () => {
    searchQuery = "";
    searchInput.value = "";
    searchClear.hidden = true;
    renderStyleSheet();
  });

  const sheetTabs = el("div", { class: "sheet-tabs", role: "tablist" });
  const sheetTabDefs: [SheetTab, string][] = [
    ["styles", "Styles"],
    ["looks", "Looks"],
    ["saved", "Saved"],
    ["shaders", "Shaders"],
  ];
  const sheetTabBtns = {} as Record<SheetTab, HTMLButtonElement>;
  sheetTabDefs.forEach(([id, label]) => {
    const b = el("button", { type: "button", role: "tab", class: id === sheetTab ? "active" : undefined }, label);
    b.addEventListener("click", () => {
      sheetTab = id;
      sheetTabDefs.forEach(([k]) => sheetTabBtns[k].classList.toggle("active", k === id));
      renderStyleSheet();
    });
    sheetTabBtns[id] = b;
    sheetTabs.append(b);
  });

  const closeSheetBtn = el("button", { type: "button", class: "icon-btn", style: "margin-left:auto", "aria-label": "Close style gallery" }, icon("x"));
  closeSheetBtn.addEventListener("click", () => setStylesOpen(false));
  catStripEl = el("div", { class: "cat-strip" });
  sheetScrollEl = el("div", { class: "sheet-scroll" });
  styleSheetEl = el(
    "section",
    { class: "style-sheet glass", hidden: true, "aria-label": "Style gallery" },
    el("div", { class: "sheet-head" }, el("div", { class: "search-wrap" }, icon("search"), searchInput, searchClear), sheetTabs, closeSheetBtn),
    catStripEl,
    sheetScrollEl,
  );

  // On-demand Right Inspector Drawer
  inspectorScrollEl = el("div", { class: "panel-scroll" });
  const inspectorEl = el("aside", { class: "inspector glass", "aria-label": "Adjust parameters and layers" }, inspectorScrollEl);

  // Single Primary Bottom Command Dock
  stylesToggleBtn = el("button", { type: "button", class: "dock-btn", title: "Browse all 137 styles (S)" }, icon("grid"), el("span", { class: "label" }, "Styles")) as HTMLButtonElement;
  stylesToggleBtn.addEventListener("click", () => setStylesOpen(!stylesOpen));

  const quickFx: [string, string][] = [
    ["ascii", "ASCII"],
    ["dither", "Dither"],
    ["pixel", "Pixel"],
    ["halftone", "Halftone"],
    ["glass", "Glass"],
    ["crt", "CRT"],
    ["ridges", "Ridges"],
  ];
  const quickBtns = quickFx.map(([fxId, label]) => {
    const b = el("button", { type: "button", class: "dock-quick desktop-only", "data-quick": fxId }, label);
    b.addEventListener("click", () => {
      const prev = cloneState(state);
      const next = createLayer(fxId);
      state.layers = [next];
      state.selectedId = next.id;
      if (fxId === "ascii") {
        next.p.ramp = 2;
        next.p.size = 12;
        next.p.ink = 0;
        next.p.bgCol = "#090809";
        next.p.bri = 8;
        next.p.con = 16;
      }
      commit(prev);
      triggerReveal();
      if (inspectorOpen) renderInspector();
      requestRender();
    });
    return b;
  });

  tuneToggleBtn = el("button", { type: "button", class: "dock-btn", title: "Tune parameters & layers (T)" }, icon("sliders"), el("span", { class: "label" }, "Tune")) as HTMLButtonElement;
  tuneToggleBtn.addEventListener("click", () => setInspectorOpen(!inspectorOpen));

  const uploadBtn = el("button", { type: "button", class: "dock-btn", title: "Upload image or video" }, icon("upload"));
  uploadBtn.addEventListener("click", () => fileInputEl.click());

  const restyleBtn = el("button", { type: "button", class: "dock-btn", title: "Try a random curated look (R)" }, icon("dice"));
  restyleBtn.addEventListener("click", (e) => {
    triggerClickSpark(e, "var(--signal)");
    doRestyle();
  });

  const exportBtn = el("button", { type: "button", class: "dock-export", title: "Export PNG, SVG, TXT, GIF or MP4 (E)" }, icon("download"), el("span", {}, "Export"));
  exportBtn.addEventListener("click", (e) => {
    triggerClickSpark(e, "var(--accent)");
    openExportModal();
  });
  attachMagnet(exportBtn, 0.14);

  const dock = el(
    "nav",
    { class: "dock glass", "aria-label": "Studio controls" },
    stockStripEl,
    el("span", { class: "sep desktop-only" }),
    stylesToggleBtn,
    el("span", { class: "sep desktop-only" }),
    ...quickBtns,
    el("span", { class: "sep" }),
    tuneToggleBtn,
    uploadBtn,
    restyleBtn,
    exportBtn,
  );
  attachDockMagnify(dock);
  attachSpotlight(styleSheetEl);

  const dropOverlay = el("div", { class: "drop-overlay", hidden: true }, "Drop photo or video to transform");
  fileInputEl = el("input", { type: "file", accept: "image/*,image/gif,video/*", hidden: true }) as HTMLInputElement;
  fileInputEl.addEventListener("change", () => {
    if (fileInputEl.files?.length) handleFiles(fileInputEl.files);
    fileInputEl.value = "";
  });

  // Drag & drop + pinch/wheel zoom
  let dragDepth = 0;
  app.addEventListener("dragenter", (e) => {
    e.preventDefault();
    dragDepth++;
    dropOverlay.hidden = false;
  });
  app.addEventListener("dragover", (e) => e.preventDefault());
  app.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) dropOverlay.hidden = true;
  });
  app.addEventListener("drop", (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropOverlay.hidden = true;
    if (e.dataTransfer?.files.length) handleFiles(e.dataTransfer.files);
  });
  stage.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      state.zoom = Math.max(0.25, Math.min(4, state.zoom + (e.deltaY < 0 ? 0.15 : -0.15)));
      requestRender();
    },
    { passive: false },
  );

  workspaceEl = el("div", { class: "workspace" }, stage, cropBarEl, videoBarEl, styleSheetEl, inspectorEl);
  app.append(auraEl, hudTop, workspaceEl, dock, dropOverlay, fileInputEl);
}

function buildCropBar(): HTMLElement {
  const bar = el("div", { class: "stage-pill glass", role: "toolbar", "aria-label": "Crop and rotate" });
  const ratios: [string, number | null][] = [["Free", null], ["1:1", 1], ["4:5", 4 / 5], ["16:9", 16 / 9], ["9:16", 9 / 16], ["3:2", 3 / 2]];
  ratios.forEach(([lbl, target]) => {
    const b = el("button", { type: "button", class: "btn ghost sm" }, lbl);
    b.addEventListener("click", () => {
      const prev = cloneState(state);
      if (target === null) state.crop = { ...state.crop, x: 0, y: 0, w: 1, h: 1 };
      else {
        const pic = state.sourceKind === "generator" ? { w: 1200, h: 900 } : media?.picture;
        if (pic) {
          const sw = state.crop.turn % 2 ? pic.h : pic.w;
          const sh = state.crop.turn % 2 ? pic.w : pic.h;
          const cur = sw / sh;
          if (cur > target) {
            const w = target / cur;
            state.crop = { ...state.crop, x: (1 - w) / 2, y: 0, w, h: 1 };
          } else {
            const h = cur / target;
            state.crop = { ...state.crop, x: 0, y: (1 - h) / 2, w: 1, h };
          }
        }
      }
      commit(prev);
      requestRender();
    });
    bar.append(b);
  });
  const rot = el("button", { type: "button", class: "icon-btn", title: "Rotate 90°" }, icon("rotate"));
  rot.addEventListener("click", () => { const prev = cloneState(state); state.crop = { ...state.crop, turn: (state.crop.turn + 1) % 4 }; commit(prev); requestRender(); });
  const fx = el("button", { type: "button", class: "icon-btn", title: "Flip horizontal" }, icon("flipH"));
  fx.addEventListener("click", () => { const prev = cloneState(state); state.crop = { ...state.crop, flipX: !state.crop.flipX }; commit(prev); requestRender(); });
  const fy = el("button", { type: "button", class: "icon-btn", title: "Flip vertical" }, icon("flipV"));
  fy.addEventListener("click", () => { const prev = cloneState(state); state.crop = { ...state.crop, flipY: !state.crop.flipY }; commit(prev); requestRender(); });
  bar.append(el("span", { class: "sep" }), rot, fx, fy);
  return bar;
}

function setupCompareDrag(bar: HTMLElement) {
  let dragging = false;
  bar.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    dragging = true;
    bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const r = frameEl.getBoundingClientRect();
    state.compare = Math.max(0.02, Math.min(0.98, (e.clientX - r.left) / r.width));
    requestRender();
  });
  const stop = () => (dragging = false);
  bar.addEventListener("pointerup", stop);
  bar.addEventListener("pointercancel", stop);
}

// ---------- Contact Sheet Gallery ----------
function renderStyleSheet() {
  catStripEl.innerHTML = "";
  sheetScrollEl.innerHTML = "";

  if (sheetTab === "styles") {
    const cats: (Category | "All")[] = ["All", ...CATEGORIES];
    catStripEl.hidden = false;
    cats.forEach((c) => {
      const chip = el("button", { type: "button", class: `chip${activeCat === c ? " active" : ""}` }, c);
      chip.addEventListener("click", () => {
        activeCat = c;
        renderStyleSheet();
      });
      catStripEl.append(chip);
    });
    const list = IMAGE_EFFECTS.filter((m) => (activeCat === "All" || m.category === activeCat) && (!searchQuery || `${m.name} ${m.category} ${m.tags.join(" ")} ${m.desc}`.toLowerCase().includes(searchQuery)));
    if (!list.length) {
      sheetScrollEl.append(el("div", { class: "empty-note" }, "No styles match that search."));
      return;
    }
    const grid = el("div", { class: "style-grid", role: "listbox" });
    list.forEach((m) => grid.append(makeStyleTile(m)));
    sheetScrollEl.append(grid);
    return;
  }

  catStripEl.hidden = true;
  if (sheetTab === "saved") {
    const list = [...IMAGE_EFFECTS, ...SOURCE_EFFECTS].filter((m) => favorites.has(m.id));
    if (!list.length) {
      sheetScrollEl.append(el("div", { class: "empty-note" }, "Star any style to keep it here."));
      return;
    }
    const grid = el("div", { class: "style-grid" });
    list.forEach((m) => grid.append(makeStyleTile(m)));
    sheetScrollEl.append(grid);
    return;
  }

  if (sheetTab === "shaders") {
    const list = SOURCE_EFFECTS.filter((m) => !searchQuery || `${m.name} ${m.tags.join(" ")}`.toLowerCase().includes(searchQuery));
    const grid = el("div", { class: "style-grid" });
    list.forEach((m) => grid.append(makeStyleTile(m)));
    sheetScrollEl.append(grid);
    return;
  }

  if (sheetTab === "looks") {
    const wrap = el("div", { style: "display:flex;flex-direction:column;gap:12px" });
    const saveCur = el("button", { type: "button", class: "btn pill", style: "align-self:flex-start" }, icon("bookmark"), "Save current look");
    saveCur.addEventListener("click", saveCurrentRecipe);
    wrap.append(saveCur);

    if (recipes.length) {
      const rGrid = el("div", { class: "preset-grid" });
      recipes.forEach((r) => {
        const main = el("button", { type: "button", class: "recipe-row-main" }, el("strong", {}, r.name), el("span", {}, `${r.layers.length} layer${r.layers.length === 1 ? "" : "s"}`));
        main.addEventListener("click", () => {
          const prev = cloneState(state);
          if (r.sourceFx) { state.sourceKind = "generator"; state.generator = structuredClone(r.sourceFx); }
          state.layers = structuredClone(r.layers);
          state.selectedId = state.layers[0]?.id ?? state.generator?.id ?? null;
          commit(prev);
          setStylesOpen(false);
          updateAura();
          triggerReveal();
          if (inspectorOpen) renderInspector();
          requestRender();
        });
        const del = el("button", { type: "button", class: "icon-btn", "aria-label": `Delete ${r.name}` }, icon("trash"));
        del.addEventListener("click", () => { recipes = recipes.filter((x) => x.id !== r.id); saveRecipes(recipes); renderStyleSheet(); });
        rGrid.append(el("div", { class: "recipe-row" }, main, del));
      });
      wrap.append(rGrid);
    }

    const pGrid = el("div", { class: "preset-grid" });
    PRESETS.filter((p) => !searchQuery || `${p.name} ${p.tags.join(" ")}`.toLowerCase().includes(searchQuery)).forEach((preset) => {
      const card = el("button", { type: "button", class: "preset-card" }, el("span", { class: "preset-title" }, preset.name), el("span", { class: "preset-meta" }, preset.layers.map((l) => META[l.fx]?.name ?? l.fx).join(" + ")));
      card.addEventListener("click", () => {
        const prev = cloneState(state);
        state = applyPreset(state, preset);
        commit(prev);
        setStylesOpen(false);
        updateAura();
        triggerReveal();
        if (inspectorOpen) renderInspector();
        requestRender();
      });
      pGrid.append(card);
    });
    wrap.append(pGrid);
    sheetScrollEl.append(wrap);
  }
}

function makeStyleTile(m: EffectMeta): HTMLElement {
  const isCurrent = m.source
    ? state.sourceKind === "generator" && state.generator?.fx === m.id
    : state.layers.some((l) => l.fx === m.id && l.on && l.id === state.selectedId);
  const img = el("img", { alt: m.name, hidden: true }) as HTMLImageElement;
  const thumb = el("div", { class: "style-thumb" }, img);
  const isFav = favorites.has(m.id);
  const favBtn = el("button", { type: "button", class: `fav-dot${isFav ? " on" : ""}`, "aria-label": isFav ? `Unstar ${m.name}` : `Star ${m.name}` }, icon(isFav ? "starFill" : "star"));
  favBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (favorites.has(m.id)) favorites.delete(m.id);
    else favorites.add(m.id);
    saveFavorites(favorites);
    favBtn.classList.toggle("on", favorites.has(m.id));
    favBtn.replaceChildren(icon(favorites.has(m.id) ? "starFill" : "star"));
    if (sheetTab === "saved") renderStyleSheet();
  });

  const tile = el("button", { type: "button", class: `style-tile${isCurrent ? " active" : ""}`, title: m.desc }, thumb, el("div", { class: "style-name" }, el("span", {}, m.name)), favBtn);
  tile.addEventListener("mouseenter", () => {
    if (m.source || window.matchMedia("(pointer: coarse)").matches) return;
    hoverFx = m.id;
    requestRender();
  });
  tile.addEventListener("mouseleave", () => {
    if (hoverFx === m.id) { hoverFx = null; requestRender(); }
  });
  tile.addEventListener("click", () => {
    hoverFx = null;
    const prev = cloneState(state);
    if (m.source) {
      state.sourceKind = "generator";
      state.generator = createLayer(m.id);
      state.selectedId = state.generator.id;
      state.compare = null;
    } else {
      const next = createLayer(m.id);
      if (state.layers.length <= 1) state.layers = [next];
      else {
        const idx = state.layers.findIndex((l) => l.id === state.selectedId);
        if (idx >= 0) state.layers[idx] = next;
        else state.layers.unshift(next);
      }
      state.selectedId = next.id;
    }
    commit(prev);
    updateAura();
    setStylesOpen(false);
    triggerReveal();
    if (inspectorOpen) renderInspector();
    requestRender();
  });

  requestAnimationFrame(() => enqueueThumb(m.id, img));
  return tile;
}

// ---------- Floating Right Inspector ----------
function renderInspector() {
  inspectorScrollEl.innerHTML = "";

  const layersSec = el("section", { class: "panel-section" });
  const addBtn = el("button", { type: "button", class: "btn sm" }, icon("plus"), "Stack");
  addBtn.addEventListener("click", openAddLayerModal);
  const closeBtn = el("button", { type: "button", class: "icon-btn", style: "min-width:26px;height:26px", "aria-label": "Close inspector" }, icon("x"));
  closeBtn.addEventListener("click", () => setInspectorOpen(false));
  layersSec.append(el("div", { class: "section-head" }, el("span", { class: "section-title" }, "Layers"), el("div", { style: "display:flex;align-items:center;gap:4px" }, addBtn, closeBtn)));

  const list = el("div", { class: "layer-list" });
  if (state.sourceKind === "generator" && state.generator) {
    const g = state.generator;
    const item = el("div", { class: `layer-item on${state.selectedId === g.id ? " selected" : ""}` });
    const lbl = el("button", { type: "button", class: "layer-label" }, `Source: ${META[g.fx]?.name ?? g.fx}`);
    lbl.addEventListener("click", () => { state.selectedId = g.id; renderInspector(); });
    const toImg = el("button", { type: "button", class: "icon-btn", title: "Switch back to photo" }, icon("x"));
    toImg.addEventListener("click", () => {
      const prev = cloneState(state);
      state.sourceKind = "image";
      if (!media) loadSample("hellebore");
      state.selectedId = state.layers[0]?.id ?? null;
      commit(prev);
      updateAura();
      renderInspector();
      requestRender();
    });
    item.append(el("span", { class: "led" }), lbl, el("div", { class: "layer-actions" }, toImg));
    list.append(item);
  }

  [...state.layers].reverse().forEach((layer) => {
    const realIdx = state.layers.indexOf(layer);
    const meta = META[layer.fx];
    const item = el("div", { class: `layer-item${layer.id === state.selectedId ? " selected" : ""}${layer.on ? " on" : " off"}` });
    const eyeBtn = el("button", { type: "button", class: "icon-btn", title: layer.on ? "Hide" : "Show" }, icon(layer.on ? "eye" : "eyeOff"));
    eyeBtn.addEventListener("click", (e) => { e.stopPropagation(); const prev = cloneState(state); layer.on = !layer.on; commit(prev); renderInspector(); requestRender(); });
    const lbl = el("button", { type: "button", class: "layer-label" }, meta?.name ?? layer.fx);
    lbl.addEventListener("click", () => { state.selectedId = layer.id; renderInspector(); updateHandles(); });
    const upBtn = el("button", { type: "button", class: "icon-btn", title: "Move up", disabled: realIdx >= state.layers.length - 1 }, icon("up"));
    upBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (realIdx >= state.layers.length - 1) return;
      const prev = cloneState(state);
      [state.layers[realIdx], state.layers[realIdx + 1]] = [state.layers[realIdx + 1]!, state.layers[realIdx]!];
      commit(prev);
      renderInspector();
      requestRender();
    });
    const delBtn = el("button", { type: "button", class: "icon-btn", title: "Remove" }, icon("trash"));
    delBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const prev = cloneState(state);
      state.layers.splice(realIdx, 1);
      if (state.selectedId === layer.id) state.selectedId = state.layers[state.layers.length - 1]?.id ?? state.generator?.id ?? null;
      commit(prev);
      renderInspector();
      requestRender();
    });
    item.append(el("span", { class: "led" }), el("div", { class: "layer-actions" }, eyeBtn), lbl, el("div", { class: "layer-actions" }, upBtn, delBtn));
    list.append(item);
  });
  layersSec.append(list);

  const sel = activeLayer();
  if (sel && state.layers.includes(sel)) {
    const opVal = el("span", { class: "ctrl-val" }, `${sel.opacity}%`);
    const opRange = el("input", { type: "range", min: 0, max: 100, step: 1, value: sel.opacity }) as HTMLInputElement;
    opRange.style.setProperty("--pct", `${sel.opacity}%`);
    let opPrev: DocState | null = null;
    opRange.addEventListener("pointerdown", () => (opPrev = cloneState(state)));
    opRange.addEventListener("input", () => {
      sel.opacity = Number(opRange.value);
      opVal.textContent = `${sel.opacity}%`;
      opRange.style.setProperty("--pct", `${sel.opacity}%`);
      requestRender();
    });
    opRange.addEventListener("change", () => { if (opPrev) commit(opPrev); opPrev = null; });
    const blendSel = el("select", { class: "select" }) as HTMLSelectElement;
    BLENDS.forEach((b, i) => blendSel.append(el("option", { value: i, selected: sel.blend === i }, b)));
    blendSel.addEventListener("change", () => { const prev = cloneState(state); sel.blend = Number(blendSel.value); commit(prev); requestRender(); });
    const maskSel = el("select", { class: "select" }) as HTMLSelectElement;
    MASKS.forEach((m, i) => maskSel.append(el("option", { value: i, selected: sel.mask === i }, m)));
    maskSel.addEventListener("change", () => { const prev = cloneState(state); sel.mask = Number(maskSel.value); commit(prev); requestRender(); });
    layersSec.append(
      el("div", { class: "ctrl", style: "margin-top:10px" }, el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, "Opacity"), opVal), opRange),
      el("div", { class: "blend-grid" }, blendSel, maskSel),
    );
  }
  inspectorScrollEl.append(layersSec);

  if (sel) {
    const fx = effects[sel.fx];
    const meta = META[sel.fx];
    if (fx) {
      const pSec = el("section", { class: "panel-section" });
      const resetBtn = el("button", { type: "button", class: "btn ghost sm" }, "Reset");
      resetBtn.addEventListener("click", () => { const prev = cloneState(state); sel.p = defaults(fx); commit(prev); renderInspector(); requestRender(); });
      pSec.append(el("div", { class: "section-head" }, el("span", { class: "section-main-title" }, meta?.name ?? sel.fx), resetBtn));
      if (meta?.desc) pSec.append(el("p", { class: "section-sub" }, meta.desc));

      if ("ink" in fx.params && "inkCol" in fx.params && "bgCol" in fx.params) {
        const stocks: { label: string; ink: number; fg: string; bg: string }[] = [
          { label: "Colour", ink: 0, fg: "#f2efe8", bg: "#090809" },
          { label: "Bone", ink: 1, fg: "#f2efe8", bg: "#0c0c0d" },
          { label: "Rose", ink: 1, fg: "#e9c4c0", bg: "#0e090a" },
          { label: "Amber", ink: 1, fg: "#ffb84d", bg: "#0c0905" },
          { label: "Paper", ink: 1, fg: "#161514", bg: "#f3efe6" },
          { label: "Blue", ink: 1, fg: "#eef5ff", bg: "#10316b" },
        ];
        const stockGrid = el("div", { class: "stock-grid" });
        stocks.forEach((st) => {
          const isMatch = sel.p.ink === st.ink && (st.ink === 0 || (String(sel.p.inkCol).toLowerCase() === st.fg && String(sel.p.bgCol).toLowerCase() === st.bg));
          const swStyle = st.ink === 0 ? "background:conic-gradient(from 90deg,#e4572e,#f3a712,#6ef08f,#2d7dd2,#e4572e)" : `background:linear-gradient(135deg,${st.bg} 50%,${st.fg} 50%)`;
          const b = el("button", { type: "button", class: `stock-btn${isMatch ? " active" : ""}` }, el("span", { class: "stock-swatch", style: swStyle }), st.label);
          b.addEventListener("click", () => {
            const prev = cloneState(state);
            sel.p.ink = st.ink;
            sel.p.inkCol = st.fg;
            sel.p.bg = 0;
            sel.p.bgCol = st.bg;
            commit(prev);
            renderInspector();
            requestRender();
          });
          stockGrid.append(b);
        });
        pSec.append(stockGrid);
      }

      const controls = el("div", { class: "controls" });
      let pendingPrev: DocState | null = null;
      for (const [key, param] of Object.entries(fx.params)) {
        if (param.show && !param.show(sel.p)) continue;
        controls.append(
          buildControl(
            key,
            param,
            sel.p,
            (k, v) => { if (!pendingPrev) pendingPrev = cloneState(state); sel.p[k] = v as Values[string]; requestRender(); },
            () => { if (pendingPrev) { commit(pendingPrev); pendingPrev = null; } },
            () => { renderInspector(); requestRender(); },
          ),
        );
      }
      pSec.append(controls);
      inspectorScrollEl.append(pSec);
    }
  }
}

// ---------- Actions ----------
function doUndo() {
  const prev = history.undo(cloneState(state));
  if (!prev) return;
  state = prev;
  syncToolbar();
  if (inspectorOpen) renderInspector();
  updateAura();
  requestRender();
}
function doRedo() {
  const next = history.redo(cloneState(state));
  if (!next) return;
  state = next;
  syncToolbar();
  if (inspectorOpen) renderInspector();
  updateAura();
  requestRender();
}
function toggleCompare() {
  state.compare = state.compare === null ? 0.48 : null;
  syncToolbar();
  requestRender();
}
function togglePlay() {
  state.playing = !state.playing;
  syncToolbar();
}
function doRestyle() {
  const prev = cloneState(state);
  const pool = PRESETS.filter((p) => !p.sourceFx);
  const pick = pool[Math.floor(Math.random() * pool.length)]!;
  state = applyPreset(state, pick);
  commit(prev);
  triggerReveal();
  if (inspectorOpen) renderInspector();
  requestRender();
  toast(pick.name);
}
function saveCurrentRecipe() {
  const defaultName = state.layers.map((l) => META[l.fx]?.name ?? l.fx).slice(0, 2).join(" + ") || "Custom Look";
  const name = prompt("Name this look", defaultName)?.trim();
  if (!name) return;
  recipes.unshift({
    id: `r${Date.now().toString(36)}`,
    name,
    created: Date.now(),
    sourceFx: state.sourceKind === "generator" && state.generator ? structuredClone(state.generator) : null,
    layers: structuredClone(state.layers),
  });
  saveRecipes(recipes);
  if (stylesOpen) renderStyleSheet();
  toast(`Saved “${name}”`);
}
async function copyRecipeUrl() {
  const code = encodeRecipe(state);
  const url = `${location.origin}${location.pathname}#r=${code}`;
  window.history.replaceState(null, "", `#r=${code}`);
  try { await navigator.clipboard.writeText(url); toast("Recipe link copied"); }
  catch { toast("Recipe URL updated"); }
}
function syncToolbar() {
  undoBtn.disabled = !history.canUndo;
  redoBtn.disabled = !history.canRedo;
  compareBtn.classList.toggle("active", state.compare !== null);
  playBtn.replaceChildren(icon(state.playing ? "pause" : "play"));
  const curFx = state.layers[0]?.fx;
  document.querySelectorAll<HTMLButtonElement>(".dock-quick").forEach((b) => b.classList.toggle("active", b.dataset.quick === curFx));
}

// ---------- Modals ----------
function openModal(title: string, body: HTMLElement, foot?: HTMLElement): () => void {
  closeModal();
  const closeBtn = el("button", { type: "button", class: "icon-btn", "aria-label": "Close" }, icon("x"));
  closeBtn.addEventListener("click", closeModal);
  const modal = el("div", { class: "modal glass", role: "dialog", "aria-modal": "true" }, el("div", { class: "modal-head" }, el("h2", {}, title), closeBtn), el("div", { class: "modal-body" }, body), foot ? el("div", { class: "modal-foot" }, foot) : null);
  const backdrop = el("div", { class: "modal-backdrop" }, modal);
  backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeModal(); });
  document.body.append(backdrop);
  modalRootEl = backdrop;
  return closeModal;
}
function closeModal() { modalRootEl?.remove(); modalRootEl = null; }

function openAddLayerModal() {
  const body = el("div", { style: "display:flex;flex-direction:column;gap:12px" });
  const search = el("input", { type: "search", class: "search-input", placeholder: "Search effects to stack…" }) as HTMLInputElement;
  const list = el("div", { class: "picker-list" });
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    list.innerHTML = "";
    IMAGE_EFFECTS.filter((m) => !q || `${m.name} ${m.category} ${m.tags.join(" ")}`.toLowerCase().includes(q)).forEach((m) => {
      const btn = el("button", { type: "button", class: "picker-item" }, el("strong", {}, m.name), el("span", {}, m.category));
      btn.addEventListener("click", () => {
        const prev = cloneState(state);
        const layer = createLayer(m.id);
        state.layers.push(layer);
        state.selectedId = layer.id;
        commit(prev);
        closeModal();
        renderInspector();
        requestRender();
      });
      list.append(btn);
    });
  };
  search.addEventListener("input", draw);
  draw();
  body.append(el("div", { class: "search-wrap", style: "width:100%" }, icon("search"), search), list);
  openModal("Stack effect layer", body);
  setTimeout(() => search.focus(), 20);
}

function openLibraryModal() {
  const body = el("div", { style: "display:flex;flex-direction:column;gap:14px" });
  const actions = el("div", { style: "display:flex;flex-wrap:wrap;gap:8px" });
  const uploadBtn = el("button", { type: "button", class: "btn primary pill" }, icon("upload"), "Upload image or video");
  uploadBtn.addEventListener("click", () => { closeModal(); fileInputEl.click(); });
  const camBtn = el("button", { type: "button", class: "btn pill" }, icon("camera"), "Use webcam");
  camBtn.addEventListener("click", async () => {
    try {
      const loaded = await openCamera();
      state.compare = null;
      await setMedia(loaded, null);
      closeModal();
      toast("Live camera active");
    } catch (err) { toast(err instanceof Error ? err.message : "Camera unavailable"); }
  });
  const importBtn = el("button", { type: "button", class: "btn pill" }, "Import recipe");
  importBtn.addEventListener("click", () => {
    const raw = prompt("Paste recipe code or URL hash (#r=...)");
    if (!raw) return;
    const decoded = decodeRecipe(raw);
    if (!decoded) return toast("Could not decode recipe");
    const prev = cloneState(state);
    if (decoded.generator) { state.sourceKind = "generator"; state.generator = decoded.generator; }
    state.layers = decoded.layers;
    state.selectedId = state.layers[0]?.id ?? state.generator?.id ?? null;
    commit(prev);
    closeModal();
    updateAura();
    if (inspectorOpen) renderInspector();
    requestRender();
    toast("Recipe loaded");
  });
  actions.append(uploadBtn, camBtn, importBtn);

  const grid = el("div", { class: "sample-grid" });
  SAMPLES.forEach((s) => {
    const card = el(
      "button",
      { type: "button", class: `sample-card${state.sampleId === s.id && state.sourceKind === "image" ? " active" : ""}` },
      el("img", { src: s.src, alt: s.name, loading: "lazy" }),
      el("span", {}, s.name),
    );
    card.addEventListener("click", async () => { await loadSample(s.id); closeModal(); });
    grid.append(card);
  });
  body.append(actions, grid);
  openModal("Samples & media", body);
}

function openExportModal() {
  let format: ExportFormat = "png";
  let scale = 2;
  let quality = 0.92;
  let cols = 100;
  let vidEdge = 960;
  let fps = 15;
  let duration = media?.duration ? Math.min(10, Math.max(1, Math.round(media.duration))) : 4;
  let gifColors = 128;
  let abortCtrl: AbortController | null = null;

  const formats: ExportFormat[] = ["png", "webp", "jpeg", "svg", "txt", "ansi", "html", "gif", "mp4", "webm"];
  const tabs = el("div", { class: "export-tabs" });
  const optionsBox = el("div", { class: "controls" });
  const infoLine = el("div", { class: "ctrl-val", style: "color:var(--muted)" });
  const progWrap = el("div", { class: "progress", hidden: true });
  const progFill = el("div", { style: "width:0%" });
  progWrap.append(progFill);
  const body = el("div", { style: "display:flex;flex-direction:column;gap:14px" }, tabs, optionsBox, progWrap);
  const copyBtn = el("button", { type: "button", class: "btn pill" }, icon("copy"), "Copy");
  const goBtn = el("button", { type: "button", class: "btn primary pill" }, icon("download"), "Download");
  const foot = el("div", { style: "display:flex;align-items:center;justify-content:space-between;width:100%;gap:8px" }, infoLine, el("div", { style: "display:flex;gap:8px" }, copyBtn, goBtn));

  const updateInfo = () => {
    const srcDim = state.sourceKind === "generator" ? { w: 1200, h: 900 } : media?.picture ?? { w: 1200, h: 900 };
    if (format === "png" || format === "webp" || format === "jpeg") {
      const baseMax = state.sourceKind === "generator" ? 1200 : Math.min(2048, Math.max(srcDim.w, srcDim.h));
      const sz = outputSize(srcDim, state.crop, Math.min(renderer.maxSize, Math.round(baseMax * scale)));
      infoLine.textContent = `${sz.w} × ${sz.h} px`;
      copyBtn.hidden = false;
    } else if (format === "svg" || format === "txt" || format === "ansi" || format === "html") {
      infoLine.textContent = `${cols} columns · ${format.toUpperCase()}`;
      copyBtn.hidden = false;
    } else {
      const sz = outputSize(srcDim, state.crop, vidEdge, format !== "gif");
      infoLine.textContent = `${sz.w} × ${sz.h} · ${fps} fps · ${duration}s`;
      copyBtn.hidden = true;
    }
  };

  const renderOptions = () => {
    optionsBox.innerHTML = "";
    [...tabs.children].forEach((btn, i) => btn.classList.toggle("active", formats[i] === format));
    if (format === "png" || format === "webp" || format === "jpeg") {
      const scaleSel = el("select", { class: "select" }) as HTMLSelectElement;
      [1, 2, 3, 4].forEach((s) => scaleSel.append(el("option", { value: s, selected: s === scale }, `${s}× resolution`)));
      scaleSel.addEventListener("change", () => { scale = Number(scaleSel.value); updateInfo(); });
      optionsBox.append(el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Scale"), scaleSel));
      if (format !== "png") {
        const qVal = el("span", { class: "ctrl-val" }, `${Math.round(quality * 100)}%`);
        const qRange = el("input", { type: "range", min: 50, max: 100, value: Math.round(quality * 100) }) as HTMLInputElement;
        qRange.addEventListener("input", () => { quality = Number(qRange.value) / 100; qVal.textContent = `${qRange.value}%`; });
        optionsBox.append(el("div", { class: "ctrl" }, el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, "Quality"), qVal), qRange));
      }
    } else if (format === "svg" || format === "txt" || format === "ansi" || format === "html") {
      const cVal = el("span", { class: "ctrl-val" }, `${cols} cols`);
      const cRange = el("input", { type: "range", min: 32, max: 200, value: cols }) as HTMLInputElement;
      const preview = el("pre", { class: "export-preview" });
      const refresh = () => {
        preview.textContent = format === "svg"
          ? exportSvg(renderer, media, state, Math.min(cols, 48), phase).slice(0, 1200) + "\n…"
          : exportTextArt(renderer, media, state, "txt", Math.min(cols, 76), phase);
      };
      cRange.addEventListener("input", () => { cols = Number(cRange.value); cVal.textContent = `${cols} cols`; updateInfo(); refresh(); });
      optionsBox.append(el("div", { class: "ctrl" }, el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, "Width (columns)"), cVal), cRange), preview);
      refresh();
    } else {
      const wVal = el("span", { class: "ctrl-val" }, `${vidEdge}px`);
      const wRange = el("input", { type: "range", min: 320, max: format === "gif" ? 960 : 1920, step: 32, value: vidEdge }) as HTMLInputElement;
      wRange.addEventListener("input", () => { vidEdge = Number(wRange.value); wVal.textContent = `${vidEdge}px`; updateInfo(); });
      const fVal = el("span", { class: "ctrl-val" }, `${fps} fps`);
      const fRange = el("input", { type: "range", min: 8, max: format === "gif" ? 24 : 60, value: fps }) as HTMLInputElement;
      fRange.addEventListener("input", () => { fps = Number(fRange.value); fVal.textContent = `${fps} fps`; updateInfo(); });
      const dVal = el("span", { class: "ctrl-val" }, `${duration}s`);
      const dRange = el("input", { type: "range", min: 1, max: 10, value: duration }) as HTMLInputElement;
      dRange.addEventListener("input", () => { duration = Number(dRange.value); dVal.textContent = `${duration}s`; updateInfo(); });
      optionsBox.append(
        el("div", { class: "ctrl" }, el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, "Max edge"), wVal), wRange),
        el("div", { class: "ctrl" }, el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, "Frame rate"), fVal), fRange),
        el("div", { class: "ctrl" }, el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, "Duration"), dVal), dRange),
      );
      if (format === "gif") {
        const palSel = el("select", { class: "select" }) as HTMLSelectElement;
        [32, 64, 128, 256].forEach((n) => palSel.append(el("option", { value: n, selected: n === gifColors }, `${n} colours`)));
        palSel.addEventListener("change", () => (gifColors = Number(palSel.value)));
        optionsBox.append(el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Palette"), palSel));
      }
    }
    updateInfo();
  };

  formats.forEach((f) => {
    const b = el("button", { type: "button", class: f === format ? "active" : undefined }, f.toUpperCase());
    b.addEventListener("click", () => { format = f; if (f === "gif" && vidEdge > 720) vidEdge = 540; if (f === "gif" && fps > 15) fps = 12; renderOptions(); });
    tabs.append(b);
  });

  copyBtn.addEventListener("click", async () => {
    try {
      if (format === "png" || format === "webp" || format === "jpeg") { await copyPngToClipboard(renderer, media, state, phase); toast("Image copied"); }
      else if (format === "svg") { await navigator.clipboard.writeText(exportSvg(renderer, media, state, cols, phase)); toast("SVG copied"); }
      else { await navigator.clipboard.writeText(exportTextArt(renderer, media, state, format as "txt" | "ansi" | "html", cols, phase)); toast(`${format.toUpperCase()} copied`); }
    } catch (err) { toast(err instanceof Error ? err.message : "Copy failed"); }
  });

  goBtn.addEventListener("click", async () => {
    if (abortCtrl) { abortCtrl.abort(); return; }
    const name = baseFilename(media, state);
    try {
      if (format === "png" || format === "webp" || format === "jpeg") {
        const { blob } = await exportRaster(renderer, media, state, format, scale, quality, phase);
        downloadBlob(blob, `${name}.${format === "jpeg" ? "jpg" : format}`);
        toast(`Saved ${format.toUpperCase()}`);
      } else if (format === "svg") {
        downloadBlob(new Blob([exportSvg(renderer, media, state, cols, phase)], { type: "image/svg+xml" }), `${name}.svg`);
        toast("Saved SVG");
      } else if (format === "txt" || format === "ansi" || format === "html") {
        downloadBlob(new Blob([exportTextArt(renderer, media, state, format, cols, phase)], { type: format === "html" ? "text/html" : "text/plain" }), `${name}.${format === "ansi" ? "ans" : format}`);
        toast(`Saved ${format.toUpperCase()}`);
      } else if (format === "gif") {
        abortCtrl = new AbortController(); progWrap.hidden = false; goBtn.textContent = "Cancel";
        const blob = await exportGif(renderer, media, state, { maxEdge: vidEdge, fps, duration, colors: gifColors, signal: abortCtrl.signal, onProgress: (f) => (progFill.style.width = `${Math.round(f * 100)}%`) });
        downloadBlob(blob, `${name}.gif`); toast("Saved GIF");
      } else {
        abortCtrl = new AbortController(); progWrap.hidden = false; goBtn.textContent = "Cancel";
        const { blob, ext } = await exportVideo(renderer, media, state, { format, maxEdge: vidEdge, fps, duration, highQuality: true, signal: abortCtrl.signal, onProgress: (f) => (progFill.style.width = `${Math.round(f * 100)}%`) });
        downloadBlob(blob, `${name}.${ext}`); toast(`Saved ${ext.toUpperCase()}`);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : "Export failed");
    } finally {
      abortCtrl = null; progWrap.hidden = true; progFill.style.width = "0%"; goBtn.replaceChildren(icon("download"), "Download");
    }
  });
  renderOptions();
  openModal("Export", body, foot);
}

// ---------- Keyboard ----------
function setupGlobalEvents() {
  window.addEventListener("resize", () => requestRender());
  window.addEventListener("paste", (e) => {
    for (const item of e.clipboardData?.items ?? []) {
      if (item.type.startsWith("image/")) {
        const f = item.getAsFile();
        if (f) handleFiles([f]);
        break;
      }
    }
  });
  window.addEventListener("keydown", (e) => {
    const target = e.target as HTMLElement | null;
    const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
    if (e.key === "Escape") {
      if (modalRootEl) closeModal();
      else if (stylesOpen) setStylesOpen(false);
      else if (inspectorOpen) setInspectorOpen(false);
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !typing) {
      e.preventDefault();
      if (e.shiftKey) doRedo(); else doUndo();
      return;
    }
    if (typing || modalRootEl) return;
    if (e.key === " ") { e.preventDefault(); togglePlay(); }
    else if (e.key === "\\") toggleCompare();
    else if (e.key.toLowerCase() === "s") setStylesOpen(!stylesOpen);
    else if (e.key.toLowerCase() === "t") setInspectorOpen(!inspectorOpen);
    else if (e.key.toLowerCase() === "r") doRestyle();
    else if (e.key.toLowerCase() === "e") openExportModal();
    else if (e.key === "0") { state.zoom = 1; requestRender(); }
    else if (e.key === "[") { state.zoom = Math.max(0.25, state.zoom - 0.25); requestRender(); }
    else if (e.key === "]") { state.zoom = Math.min(4, state.zoom + 0.25); requestRender(); }
  });
}

// ---------- Boot ----------
async function init() {
  applyTheme(theme);
  try {
    renderer = new Renderer();
  } catch (err) {
    app.append(el("div", { class: "empty-note", style: "margin:auto" }, el("h2", {}, "WebGL 2 is required"), el("p", {}, err instanceof Error ? err.message : "Enable hardware acceleration.")));
    return;
  }

  if (location.hash.startsWith("#r=")) {
    const decoded = decodeRecipe(location.hash);
    if (decoded) {
      if (decoded.generator) { state.sourceKind = "generator"; state.generator = decoded.generator; }
      state.layers = decoded.layers;
      state.selectedId = state.layers[0]?.id ?? state.generator?.id ?? null;
      state.compare = null;
    }
  }

  buildShell();
  applyTheme(theme);
  renderStockStrip();
  syncToolbar();
  setupGlobalEvents();

  if (state.sourceKind === "image") await loadSample(state.sampleId ?? "hellebore");
  else updateAura();

  document.fonts?.ready?.then(() => {
    renderer.dropAux();
    thumbRenderer?.dropAux();
    requestRender();
  });
  rafId = requestAnimationFrame(tick);
}

init();
void rafId;
