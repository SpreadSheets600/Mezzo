import figlet from "figlet";
import fStandard from "figlet/importable-fonts/Standard.js";
import fBig from "figlet/importable-fonts/Big.js";
import fSlant from "figlet/importable-fonts/Slant.js";
import fSmall from "figlet/importable-fonts/Small.js";
import fBlock from "figlet/importable-fonts/Block.js";
import fDoom from "figlet/importable-fonts/Doom.js";
import fGraffiti from "figlet/importable-fonts/Graffiti.js";
import fShadow from "figlet/importable-fonts/Shadow.js";
import fIso from "figlet/importable-fonts/Isometric1.js";
import fBanner3 from "figlet/importable-fonts/Banner3.js";
import fAnsi from "figlet/importable-fonts/ANSI Shadow.js";
import fColossal from "figlet/importable-fonts/Colossal.js";
import fLarry from "figlet/importable-fonts/Larry 3D.js";
import fRect from "figlet/importable-fonts/Rectangles.js";
import fRounded from "figlet/importable-fonts/Rounded.js";
import fSpeed from "figlet/importable-fonts/Speed.js";
import fStop from "figlet/importable-fonts/Stop.js";
import fCyber from "figlet/importable-fonts/Cyberlarge.js";

import { loadTheme, saveTheme, type Theme } from "./state";
import { downloadBlob } from "./export";
import { buildUnifiedHeader, el, icon } from "./ui";
import { attachDockMagnify, attachSpotlight, scrambleText, triggerClickSpark } from "./fx_ui";

const FONTS: [string, string][] = [
  ["ANSI Shadow", fAnsi],
  ["Standard", fStandard],
  ["Slant", fSlant],
  ["Big", fBig],
  ["Small", fSmall],
  ["Block", fBlock],
  ["Doom", fDoom],
  ["Graffiti", fGraffiti],
  ["Shadow", fShadow],
  ["Isometric1", fIso],
  ["Banner3", fBanner3],
  ["Colossal", fColossal],
  ["Larry 3D", fLarry],
  ["Rectangles", fRect],
  ["Rounded", fRounded],
  ["Speed", fSpeed],
  ["Stop", fStop],
  ["Cyberlarge", fCyber],
];
for (const [name, data] of FONTS) figlet.parseFont(name, data);

const BANNER_THEMES = [
  { name: "Bone", fg: "#f2efe8", bg: "#0d0c0c" },
  { name: "Rose", fg: "#e9c0bb", bg: "#110a0b" },
  { name: "Amber", fg: "#ffb84d", bg: "#0e0a05" },
  { name: "Green", fg: "#6ef08f", bg: "#070d09" },
  { name: "Ice", fg: "#b7dcff", bg: "#08101a" },
  { name: "Paper", fg: "#181615", bg: "#f4efe6" },
];

const FRAME_STYLES = ["None", "Single", "Double", "Rounded", "Heavy", "Comment"];

function wrapBannerFrame(text: string, style: number): string {
  if (style === 0) return text;
  const lines = text.split("\n");
  const max = Math.max(...lines.map((l) => l.length), 1);
  const pad = lines.map((l) => l.padEnd(max, " "));
  if (style === 1) return [`┌${"─".repeat(max + 2)}┐`, ...pad.map((l) => `│ ${l} │`), `└${"─".repeat(max + 2)}┘`].join("\n");
  if (style === 2) return [`╔${"═".repeat(max + 2)}╗`, ...pad.map((l) => `║ ${l} ║`), `╚${"═".repeat(max + 2)}╝`].join("\n");
  if (style === 3) return [`╭${"─".repeat(max + 2)}╮`, ...pad.map((l) => `│ ${l} │`), `╰${"─".repeat(max + 2)}╯`].join("\n");
  if (style === 4) return [`┏${"━".repeat(max + 2)}┓`, ...pad.map((l) => `┃ ${l} ┃`), `┗${"━".repeat(max + 2)}┛`].join("\n");
  return [`/*`, ...pad.map((l) => ` * ${l}`), ` */`].join("\n");
}

const SPINNERS: [string, string[]][] = [
  ["Braille", ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]],
  ["Dots", ["⣾", "⣽", "⣻", "⢿", "⡿", "⣟", "⣯", "⣯"]],
  ["Orbit", ["◐", "◓", "◑", "◒"]],
  ["Pulse", ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█", "▇", "▆", "▅", "▄", "▃", "▂"]],
  ["Blocks", ["▖", "▘", "▝", "▗"]],
  ["Scanner", ["[=   ]", "[==  ]", "[=== ]", "[ ===]", "[  ==]", "[   =]"]],
  ["Cross", ["+", "×", "*", "×"]],
  ["Arrows", ["←", "↖", "↑", "↗", "→", "↘", "↓", "↙"]],
  ["Moon", ["·", "◐", "●", "◑"]],
  ["Wave", ["~  ", "~~ ", "~~~", " ~~", "  ~", "   "]],
  ["Binary", ["0101", "1010", "0110", "1001"]],
  ["Box", ["◰", "◳", "◲", "◱"]],
];

const DIVIDERS = [
  ["Hairline", "────────────────────────────────────────"],
  ["Double", "════════════════════════════════════════"],
  ["Dotted", "· · · · · · · · · · · · · · · · · · · ·"],
  ["Diamond", "────────── ◇ ──────────"],
  ["Star", "────────── ✦ ──────────"],
  ["Shade", "░▒▓████████████████████████████████▓▒░"],
  ["Tilde", "∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼"],
  ["Corners", "┌────────────────────┐"],
];

const FACES: { group: string; items: [string, string][] }[] = [
  {
    group: "Classic",
    items: [
      ["Shrug", "¯\\_(ツ)_/¯"], ["Table flip", "(╯°□°）╯︵ ┻━┻"], ["Put back", "┬─┬ ノ( ゜-゜ノ)"],
      ["Disapproval", "ಠ_ಠ"], ["Lenny", "( ͡° ͜ʖ ͡°)"], ["Sparkle", "(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧"],
      ["Finger guns", "(☞ﾟヮﾟ)☞"], ["Bear", "ʕ•ᴥ•ʔ"],
    ],
  },
  {
    group: "Mood",
    items: [
      ["Happy", "(＾▽＾)"], ["Excited", "＼(＾O＾)／"], ["Shy", "(⁄ ⁄•⁄ω⁄•⁄ ⁄)"], ["Cozy", "(っ˘ω˘ς )"],
      ["Sleepy", "(－_－) zzZ"], ["Cry", "(╥﹏╥)"], ["Cool", "( •_•)>⌐■-■"], ["Deal with it", "(⌐■_■)"],
    ],
  },
  {
    group: "Minimal",
    items: [
      ["Wave", "( •◡•)/"], ["Thinking", "(・_・ヾ"], ["Flex", "ᕙ(⇀‸↼‶)ᕗ"], ["Run", "ε=ε=ε=┌(;*´Д`)ノ"],
      ["Cat", "=^._.^= ∫"], ["Flower", "(✿◠‿◠)"], ["Magic", "(∩｀-´)⊃━☆ﾟ.*･｡ﾟ"], ["Salute", "(￣^￣)ゞ"],
    ],
  },
  {
    group: "Tiny Symbols",
    items: [
      ["Spark", "✦"], ["Cross", "✛"], ["Star", "★"], ["Arrow", "↗"],
      ["Note", "♪"], ["Degree", "°"], ["Bullet", "∙"], ["Section", "§"],
    ],
  },
];

const UP = ["\u030d", "\u030e", "\u0304", "\u0305", "\u033f", "\u0311", "\u0306", "\u0310", "\u0352", "\u0357", "\u0351", "\u0307", "\u0308", "\u030a", "\u0342", "\u0343", "\u0344", "\u034a", "\u034b", "\u034c", "\u0303", "\u0302", "\u030c", "\u0350", "\u0300", "\u0301", "\u030b", "\u030f", "\u0312", "\u0313", "\u0314"];
const MID = ["\u0315", "\u031b", "\u0340", "\u0341", "\u0358", "\u0321", "\u0322", "\u0327", "\u0328", "\u0334", "\u0335", "\u0336", "\u034f", "\u0338", "\u0337"];
const DOWN = ["\u0316", "\u0317", "\u0318", "\u0319", "\u031c", "\u031d", "\u031e", "\u031f", "\u0320", "\u0324", "\u0325", "\u0326", "\u0329", "\u032a", "\u032b", "\u032c", "\u032d", "\u032e", "\u032f", "\u0330", "\u0331", "\u0332", "\u0333", "\u0339", "\u033a", "\u033b", "\u033c", "\u0323"];

function rng(seed: number) {
  let s = seed | 0;
  return () => ((s = (s * 1664525 + 1013904223) | 0), (s >>> 0) / 4294967296);
}

function zalgo(text: string, amount: number, upOn: boolean, midOn: boolean, downOn: boolean, seed: number): string {
  const rand = rng(seed);
  const pick = (arr: string[]) => arr[Math.floor(rand() * arr.length)]!;
  return [...text]
    .map((ch) => {
      if (ch === " " || ch === "\n") return ch;
      let out = ch;
      if (upOn) for (let i = 0; i < Math.ceil(rand() * amount); i++) out += pick(UP);
      if (midOn) for (let i = 0; i < Math.ceil(rand() * Math.max(1, amount * 0.4)); i++) out += pick(MID);
      if (downOn) for (let i = 0; i < Math.ceil(rand() * amount); i++) out += pick(DOWN);
      return out;
    })
    .join("");
}

function blurText(text: string, style: number, strength: number): string {
  const rand = rng(42);
  if (style === 0) {
    const marks = ["\u0334", "\u0336", "\u0307", "\u0323", "\u0308", "\u0324", "\u034f"];
    return [...text].map((ch) => (ch === " " || ch === "\n" ? ch : ch + Array.from({ length: strength }, () => marks[Math.floor(rand() * marks.length)]!).join(""))).join("");
  }
  if (style === 1) {
    const shades = ["░", "▒", "▓"];
    const d = Math.min(0.95, strength / 8);
    return [...text].map((ch) => (ch === " " || ch === "\n" ? ch : rand() < d ? shades[Math.min(2, Math.floor(rand() * 3))]! : ch)).join("");
  }
  if (style === 2) {
    const pad = "·".repeat(Math.max(1, Math.min(3, Math.ceil(strength / 3))));
    return [...text].map((ch) => (ch === "\n" ? ch : ch === " " ? " " : `${ch}${pad}`)).join("");
  }
  return `||${text}||`;
}

function censorText(text: string, glyph: string, mode: number, seed: number): string {
  const rand = rng(seed);
  if (mode === 0) return [...text].map((ch) => (ch === " " || ch === "\n" ? ch : glyph)).join("");
  if (mode === 1) return text.replace(/\S+/g, (w) => (w.length <= 1 ? w : w[0]! + glyph.repeat(w.length - 1)));
  if (mode === 2) return [...text].map((ch) => (ch === " " || ch === "\n" ? ch : rand() < 0.55 ? glyph : ch)).join("");
  let idx = 0;
  return text.replace(/\S+/g, (w) => (idx++ % 2 === 1 ? glyph.repeat(w.length) : w));
}

function mapCode(text: string, upperBase: number, lowerBase: number, digitBase?: number): string {
  return [...text]
    .map((ch) => {
      const c = ch.charCodeAt(0);
      if (c >= 65 && c <= 90) return String.fromCodePoint(upperBase + (c - 65));
      if (c >= 97 && c <= 122) return String.fromCodePoint(lowerBase + (c - 97));
      if (digitBase && c >= 48 && c <= 57) return String.fromCodePoint(digitBase + (c - 48));
      return ch;
    })
    .join("");
}

const SMALL_CAPS: Record<string, string> = { a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ғ", g: "ɢ", h: "ʜ", i: "ɪ", j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ", q: "ǫ", r: "ʀ", s: "s", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ" };
const FLIP: Record<string, string> = { a: "ɐ", b: "q", c: "ɔ", d: "p", e: "ǝ", f: "ɟ", g: "ƃ", h: "ɥ", i: "ı", j: "ɾ", k: "ʞ", l: "l", m: "ɯ", n: "u", o: "o", p: "d", q: "b", r: "ɹ", s: "s", t: "ʇ", u: "n", v: "ʌ", w: "ʍ", x: "x", y: "ʎ", z: "z", "!": "¡", "?": "¿", ".": "˙", ",": "'" };

function unicodeVariants(text: string): [string, string][] {
  return [
    ["Bold Sans", mapCode(text, 0x1d5d4, 0x1d5ee, 0x1d7ec)],
    ["Italic Sans", mapCode(text, 0x1d608, 0x1d622)],
    ["Bold Italic", mapCode(text, 0x1d63c, 0x1d656)],
    ["Bold Serif", mapCode(text, 0x1d400, 0x1d41a, 0x1d7ce)],
    ["Script", mapCode(text, 0x1d4d0, 0x1d4ea)],
    ["Fraktur", mapCode(text, 0x1d504, 0x1d51e)],
    ["Monospace", mapCode(text, 0x1d670, 0x1d68a, 0x1d7f6)],
    ["Double-Struck", mapCode(text, 0x1d538, 0x1d552, 0x1d7d8)],
    ["Fullwidth", [...text].map((c) => { const n = c.charCodeAt(0); return n === 32 ? "\u3000" : n >= 33 && n <= 126 ? String.fromCodePoint(n + 0xfee0) : c; }).join("")],
    ["Circled", mapCode(text, 0x24b6, 0x24d0)],
    ["Squared", mapCode(text.toUpperCase(), 0x1f130, 0x1f130)],
    ["Small Caps", [...text].map((c) => SMALL_CAPS[c.toLowerCase()] ?? c).join("")],
    ["Vaporwave", [...text.toUpperCase()].join(" ")],
    ["Strikethrough", [...text].map((c) => (c === " " ? c : c + "\u0336")).join("")],
    ["Underline", [...text].map((c) => (c === " " ? c : c + "\u0332")).join("")],
    ["Upside Down", [...text].reverse().map((c) => FLIP[c] ?? c).join("")],
  ];
}

function decorators(text: string): [string, string][] {
  const clean = text || "Mezzo";
  const w = clean.length;
  return [
    ["Minimal Box", `┌${"─".repeat(w + 2)}┐\n│ ${clean} │\n└${"─".repeat(w + 2)}┘`],
    ["Double Box", `╔${"═".repeat(w + 2)}╗\n║ ${clean} ║\n╚${"═".repeat(w + 2)}╝`],
    ["Rounded Pill", `╭${"─".repeat(w + 2)}╮\n│ ${clean} │\n╰${"─".repeat(w + 2)}╯`],
    ["Code Banner", `/* ── ${clean} ${"─".repeat(Math.max(4, 24 - w))} */`],
    ["Hash Header", `// ${clean.toUpperCase()}\n// ${"=".repeat(w)}`],
    ["Bracketed", `⟦ ${clean} ⟧`],
    ["Sparkled", `✦ ${clean} ✦`],
    ["Terminal Prompt", `$ echo "${clean}"\n> ${clean}`],
  ];
}

function escapeXml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function downloadBannerPng(text: string, fg: string, bg: string) {
  const lines = text.split("\n");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const font = `600 20px "JetBrains Mono Variable", ui-monospace, monospace`;
  ctx.font = font;
  const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width), 200);
  const lh = 22;
  const pad = 48;
  canvas.width = Math.ceil(maxW + pad * 2);
  canvas.height = Math.ceil(lines.length * lh + pad * 2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = fg;
  ctx.font = font;
  ctx.textBaseline = "top";
  lines.forEach((l, i) => ctx.fillText(l, pad, pad + i * lh));
  canvas.toBlob((blob) => { if (blob) downloadBlob(blob, "mezzo-ascii-banner.png"); });
}

function downloadBannerSvg(text: string, fg: string, bg: string) {
  const lines = text.split("\n");
  const maxLen = Math.max(...lines.map((l) => l.length), 10);
  const cw = 9.6;
  const lh = 16;
  const pad = 32;
  const W = Math.ceil(maxLen * cw + pad * 2);
  const H = Math.ceil(lines.length * lh + pad * 2);
  const body = lines.map((l, i) => `<text x="${pad}" y="${pad + i * lh + 12}" xml:space="preserve">${escapeXml(l)}</text>`).join("\n");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${bg}"/><g fill="${fg}" font-family="JetBrains Mono, ui-monospace, monospace" font-size="15">${body}</g></svg>`;
  downloadBlob(new Blob([svg], { type: "image/svg+xml" }), "mezzo-ascii-banner.svg");
}

// ---------- UI ----------
const root = document.getElementById("text-app")!;
let theme: Theme = loadTheme();
let activeTool: "banner" | "spinners" | "decorate" | "animate" | "faces" | "glitch" | "blur" | "censor" | "style" = "banner";
let toastTimer = 0;
let toastEl: HTMLElement | null = null;
let themeBtn!: HTMLButtonElement;
let cleanupTimer = 0;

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

async function copyText(str: string, label = "Copied", ev?: MouseEvent) {
  if (ev) triggerClickSpark(ev, "var(--accent)");
  try { await navigator.clipboard.writeText(str); toast(label); }
  catch { toast("Could not access clipboard"); }
}

function build() {
  themeBtn = el("button", { type: "button", class: "icon-btn", "aria-label": "Toggle theme" }, icon(theme === "dark" ? "sun" : "moon")) as HTMLButtonElement;
  themeBtn.addEventListener("click", () => applyTheme(theme === "dark" ? "light" : "dark"));
  const topbar = buildUnifiedHeader("text", [themeBtn]);

  const dock = el("nav", { class: "lab-dock glass", "aria-label": "Text tools" });
  const stageBox = el("div", { class: "text-stage-box" });
  const telemetryLeft = el("span", {}, "TEXT LAB · ASCII BANNER");
  const telemetryRight = el("span", {}, "18 FONTS · LOCAL");
  const stage = el(
    "main",
    { class: "lab-stage" },
    el("div", { class: "plate", style: "width:min(980px,100%);height:100%" }, el("div", { class: "telemetry-row" }, telemetryLeft, telemetryRight), stageBox),
  );
  const panelScroll = el("div", { class: "panel-scroll" });
  const panel = el("aside", { class: "lab-panel glass", "aria-label": "Text tool controls" }, panelScroll);

  const defs: [typeof activeTool, string][] = [
    ["banner", "Banner"],
    ["spinners", "Spinners"],
    ["decorate", "Frames"],
    ["animate", "Motion"],
    ["faces", "Faces"],
    ["glitch", "Glitch"],
    ["blur", "Blur"],
    ["censor", "Censor"],
    ["style", "Unicode"],
  ];

  const renderTool = () => {
    clearInterval(cleanupTimer);
    stageBox.innerHTML = "";
    panelScroll.innerHTML = "";
    dock.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => b.classList.toggle("active", b.dataset.tool === activeTool));
    const curLabel = defs.find(([id]) => id === activeTool)?.[1] ?? activeTool;
    scrambleText(telemetryLeft, `TEXT LAB · ${curLabel}`.toUpperCase(), 200);

    const setPanel = (...sections: HTMLElement[]) => panelScroll.append(...sections);
    const makeSec = (title: string, ...children: (Node | string | null | undefined | false)[]) =>
      el("section", { class: "panel-section" }, el("div", { class: "section-head" }, el("span", { class: "section-title" }, title)), ...children);

    if (activeTool === "banner") {
      let text = "MEZZO";
      let fontName = "ANSI Shadow";
      let themeIdx = 0;
      let frameIdx = 0;
      const stageInner = el("div", { class: "banner-stage" });
      const out = el("pre");
      stageInner.append(out);
      const gallery = el("div", { class: "font-gallery" });

      const draw = () => {
        const th = BANNER_THEMES[themeIdx]!;
        let art = "";
        try { art = figlet.textSync(text || " ", { font: fontName }); } catch { art = text; }
        art = wrapBannerFrame(art, frameIdx);
        out.textContent = art;
        stageInner.style.background = th.bg;
        out.style.color = th.fg;
        telemetryRight.textContent = `${fontName.toUpperCase()} · LOCAL`;
      };
      const drawGallery = () => {
        gallery.innerHTML = "";
        const sampleWord = (text || "MEZZO").slice(0, 7);
        FONTS.forEach(([n]) => {
          let preview = "";
          try { preview = figlet.textSync(sampleWord, { font: n }); } catch { preview = sampleWord; }
          const card = el("button", { type: "button", class: `font-card${n === fontName ? " active" : ""}` }, el("span", { class: "ctrl-label" }, n), el("pre", {}, preview));
          card.addEventListener("click", () => { fontName = n; sel.value = n; draw(); drawGallery(); });
          gallery.append(card);
        });
      };

      const input = el("input", { type: "text", class: "text-input", value: text, placeholder: "Type a word or phrase…" }) as HTMLInputElement;
      input.addEventListener("input", () => { text = input.value; draw(); drawGallery(); });
      const sel = el("select", { class: "select" }) as HTMLSelectElement;
      FONTS.forEach(([n]) => sel.append(el("option", { value: n, selected: n === fontName }, n)));
      sel.addEventListener("change", () => { fontName = sel.value; draw(); drawGallery(); });
      const frameSel = el("select", { class: "select" }) as HTMLSelectElement;
      FRAME_STYLES.forEach((n, i) => frameSel.append(el("option", { value: i, selected: i === frameIdx }, n)));
      frameSel.addEventListener("change", () => { frameIdx = Number(frameSel.value); draw(); });

      const stockGrid = el("div", { class: "stock-grid", style: "margin-bottom:0" });
      BANNER_THEMES.forEach((th, i) => {
        const b = el("button", { type: "button", class: `stock-btn${i === themeIdx ? " active" : ""}` }, el("span", { class: "stock-swatch", style: `background:linear-gradient(135deg,${th.bg} 50%,${th.fg} 50%)` }), th.name);
        b.addEventListener("click", () => {
          themeIdx = i;
          [...stockGrid.children].forEach((c, idx) => c.classList.toggle("active", idx === i));
          draw();
        });
        stockGrid.append(b);
      });

      const copyBtn = el("button", { type: "button", class: "btn primary pill" }, icon("copy"), "Copy text");
      copyBtn.addEventListener("click", (e) => copyText(out.textContent ?? "", "Banner copied", e));
      const mdBtn = el("button", { type: "button", class: "btn pill" }, "Copy Markdown");
      mdBtn.addEventListener("click", (e) => copyText(`\`\`\`\n${out.textContent ?? ""}\n\`\`\``, "Markdown copied", e));
      const pngBtn = el("button", { type: "button", class: "btn pill" }, "PNG");
      pngBtn.addEventListener("click", () => { const th = BANNER_THEMES[themeIdx]!; downloadBannerPng(out.textContent ?? "", th.fg, th.bg); });
      const svgBtn = el("button", { type: "button", class: "btn pill" }, "SVG");
      svgBtn.addEventListener("click", () => { const th = BANNER_THEMES[themeIdx]!; downloadBannerSvg(out.textContent ?? "", th.fg, th.bg); });
      const txtBtn = el("button", { type: "button", class: "btn pill" }, "TXT");
      txtBtn.addEventListener("click", () => downloadBlob(new Blob([out.textContent ?? ""], { type: "text/plain" }), "mezzo-banner.txt"));

      draw();
      drawGallery();
      stageBox.append(stageInner, el("div", { class: "ctrl-label", style: "padding:2px 2px 0" }, "Font specimen — click any to switch"), gallery);
      setPanel(
        makeSec("Banner", el("div", { class: "controls" }, el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Text"), input), el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Font (18)"), sel), el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Frame"), frameSel))),
        makeSec("Theme", stockGrid),
        makeSec("Export", el("div", { style: "display:flex;flex-direction:column;gap:8px" }, copyBtn, mdBtn, el("div", { style: "display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px" }, pngBtn, svgBtn, txtBtn))),
      );
      return;
    }

    if (activeTool === "spinners") {
      telemetryRight.textContent = "12 SPINNERS · 8 DIVIDERS";
      const sGrid = el("div", { class: "spinner-grid" });
      const nodes: { el: HTMLElement; frames: string[] }[] = [];
      SPINNERS.forEach(([name, frames]) => {
        const g = el("span", { class: "spinner-glyph" }, frames[0]!);
        nodes.push({ el: g, frames });
        const card = el("button", { type: "button", class: "spinner-card" }, g, el("span", { class: "face-name" }, name));
        card.addEventListener("click", (e) => copyText(JSON.stringify(frames), `Copied ${name} frames`, e));
        sGrid.append(card);
      });
      let tick = 0;
      cleanupTimer = window.setInterval(() => { tick++; nodes.forEach((n) => (n.el.textContent = n.frames[tick % n.frames.length]!)); }, 110);
      const dGrid = el("div", { class: "decor-grid" });
      DIVIDERS.forEach(([name, line]) => {
        const card = el("button", { type: "button", class: "decor-card" }, el("span", { class: "ctrl-label" }, name), el("pre", {}, line));
        card.addEventListener("click", (e) => copyText(line, `Copied ${name}`, e));
        dGrid.append(card);
      });
      stageBox.append(sGrid, dGrid);
      setPanel(makeSec("About", el("p", { class: "section-sub", style: "margin:0" }, "Click any spinner to copy its JSON frame array for CLIs or terminal UIs. Click any divider to copy plain text.")));
      return;
    }

    if (activeTool === "decorate") {
      telemetryRight.textContent = "8 BOX STYLES";
      let text = "Mezzo Studio";
      const grid = el("div", { class: "decor-grid" });
      const draw = () => {
        grid.innerHTML = "";
        decorators(text).forEach(([name, out]) => {
          const card = el("button", { type: "button", class: "decor-card" }, el("span", { class: "ctrl-label" }, name), el("pre", {}, out));
          card.addEventListener("click", (e) => copyText(out, `Copied ${name}`, e));
          grid.append(card);
        });
      };
      const input = el("input", { type: "text", class: "text-input", value: text }) as HTMLInputElement;
      input.addEventListener("input", () => { text = input.value; draw(); });
      draw();
      stageBox.append(grid);
      setPanel(makeSec("Input", el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Text"), input)));
      return;
    }

    if (activeTool === "animate") {
      telemetryRight.textContent = "LIVE PREVIEW";
      let text = "LOCAL. FAST. ZERO WATERMARKS.";
      let mode = 0;
      const stageInner = el("div", { class: "anim-stage" });
      const runAnim = () => {
        clearInterval(cleanupTimer);
        if (mode === 0) scrambleText(stageInner, text, 650);
        else if (mode === 1) {
          let i = 0; stageInner.textContent = "";
          cleanupTimer = window.setInterval(() => { i++; stageInner.textContent = text.slice(0, i) + (i < text.length ? "▌" : ""); if (i >= text.length) clearInterval(cleanupTimer); }, 55);
        } else {
          let t = 0;
          cleanupTimer = window.setInterval(() => { t += 0.25; stageInner.innerHTML = [...text].map((ch, i) => `<span style="display:inline-block;transform:translateY(${(Math.sin(t + i * 0.45) * 6).toFixed(1)}px)">${ch === " " ? "&nbsp;" : ch}</span>`).join(""); }, 40);
        }
      };
      const input = el("input", { type: "text", class: "text-input", value: text }) as HTMLInputElement;
      input.addEventListener("input", () => { text = input.value || " "; runAnim(); });
      const sel = el("select", { class: "select" }) as HTMLSelectElement;
      ["Decrypt / Scramble", "Typewriter", "Sine Wave"].forEach((n, i) => sel.append(el("option", { value: i }, n)));
      sel.addEventListener("change", () => { mode = Number(sel.value); runAnim(); });
      const replay = el("button", { type: "button", class: "btn primary pill" }, icon("rotate"), "Replay");
      replay.addEventListener("click", runAnim);
      runAnim();
      stageBox.append(el("div", { class: "text-stage-card glass" }, stageInner));
      setPanel(makeSec("Motion", el("div", { class: "controls" }, el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Message"), input), el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Style"), sel), replay)));
      return;
    }

    if (activeTool === "faces") {
      telemetryRight.textContent = "32 FACES & SYMBOLS";
      FACES.forEach((group) => {
        const grid = el("div", { class: "faces-grid" });
        group.items.forEach(([name, glyph]) => {
          const btn = el("button", { type: "button", class: "face-btn" }, el("span", { class: "face-glyph" }, glyph), el("span", { class: "face-name" }, name));
          btn.addEventListener("click", (e) => copyText(glyph, `Copied ${name}`, e));
          grid.append(btn);
        });
        stageBox.append(el("div", { class: "text-stage-card glass" }, el("div", { class: "section-title" }, group.group), grid));
      });
      setPanel(makeSec("Text Faces", el("p", { class: "section-sub", style: "margin:0" }, "Click any kaomoji or symbol to copy instantly.")));
      return;
    }

    if (activeTool === "glitch") {
      telemetryRight.textContent = "ZALGO DIACRITICS";
      let text = "Signal lost in static";
      let amount = 4;
      let upOn = true, midOn = true, downOn = true;
      let seed = 1;
      const out = el("pre", { class: "ascii-out", style: "white-space:pre-wrap;min-height:240px;font-size:20px;line-height:2.2" });
      const draw = () => (out.textContent = zalgo(text, amount, upOn, midOn, downOn, seed));
      const input = el("textarea", { class: "text-input", rows: 3 }) as HTMLTextAreaElement;
      input.value = text; input.addEventListener("input", () => { text = input.value; draw(); });
      const aVal = el("span", { class: "ctrl-val" }, String(amount));
      const aRange = el("input", { type: "range", min: 1, max: 14, value: amount }) as HTMLInputElement;
      aRange.addEventListener("input", () => { amount = Number(aRange.value); aVal.textContent = String(amount); draw(); });
      const presets = el("div", { class: "ratio-grid", style: "grid-template-columns:1fr 1fr" });
      ([["Whisper", 1], ["Corrupt", 4], ["Haunted", 8], ["Cursed", 13]] as [string, number][]).forEach(([lbl, v]) => {
        const b = el("button", { type: "button", class: "ratio-btn" }, lbl);
        b.addEventListener("click", () => { amount = v; aRange.value = String(v); aVal.textContent = String(v); draw(); });
        presets.append(b);
      });
      const mkToggle = (lbl: string, val: boolean, set: (v: boolean) => void) => {
        const b = el("button", { type: "button", class: "toggle", role: "switch", "aria-checked": String(val), "aria-label": lbl });
        b.addEventListener("click", () => { const n = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", String(n)); set(n); draw(); });
        return el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, lbl), b);
      };
      const reroll = el("button", { type: "button", class: "btn pill" }, icon("dice"), "Randomize");
      reroll.addEventListener("click", () => { seed += 7; draw(); });
      const copyBtn = el("button", { type: "button", class: "btn primary pill" }, icon("copy"), "Copy text");
      copyBtn.addEventListener("click", (e) => copyText(out.textContent ?? "", "Glitch text copied", e));
      draw();
      stageBox.append(el("div", { class: "text-stage-card glass" }, out));
      setPanel(makeSec("Glitch", el("div", { class: "controls" }, input, presets, el("div", { class: "ctrl" }, el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, "Intensity"), aVal), aRange), mkToggle("Above marks", upOn, (v) => (upOn = v)), mkToggle("Middle marks", midOn, (v) => (midOn = v)), mkToggle("Below marks", downOn, (v) => (downOn = v)), reroll, copyBtn)));
      return;
    }

    if (activeTool === "blur") {
      telemetryRight.textContent = "4 VEIL MODES";
      let text = "Keep this message hazy until decoded.";
      let mode = 0;
      let strength = 3;
      const out = el("pre", { class: "ascii-out", style: "white-space:pre-wrap;min-height:220px;font-size:20px;line-height:1.8" });
      const draw = () => (out.textContent = blurText(text, mode, strength));
      const input = el("textarea", { class: "text-input", rows: 3 }) as HTMLTextAreaElement;
      input.value = text; input.addEventListener("input", () => { text = input.value; draw(); });
      const sel = el("select", { class: "select" }) as HTMLSelectElement;
      ["Combining haze", "Shade blocks", "Dotted veil", "Spoiler tag"].forEach((n, i) => sel.append(el("option", { value: i }, n)));
      sel.addEventListener("change", () => { mode = Number(sel.value); draw(); });
      const sVal = el("span", { class: "ctrl-val" }, String(strength));
      const sRange = el("input", { type: "range", min: 1, max: 8, value: strength }) as HTMLInputElement;
      sRange.addEventListener("input", () => { strength = Number(sRange.value); sVal.textContent = String(strength); draw(); });
      const copyBtn = el("button", { type: "button", class: "btn primary pill" }, icon("copy"), "Copy text");
      copyBtn.addEventListener("click", (e) => copyText(out.textContent ?? "", "Copied", e));
      draw();
      stageBox.append(el("div", { class: "text-stage-card glass" }, out));
      setPanel(makeSec("Blur & Veil", el("div", { class: "controls" }, input, sel, el("div", { class: "ctrl" }, el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, "Strength"), sVal), sRange), copyBtn)));
      return;
    }

    if (activeTool === "censor") {
      telemetryRight.textContent = "REDACTION";
      let text = "Project Mezzo ships locally with zero accounts.";
      let glyph = "█";
      let mode = 0;
      let seed = 3;
      const out = el("pre", { class: "ascii-out", style: "white-space:pre-wrap;min-height:220px;font-size:20px;line-height:1.7" });
      const draw = () => (out.textContent = censorText(text, glyph, mode, seed));
      const input = el("textarea", { class: "text-input", rows: 3 }) as HTMLTextAreaElement;
      input.value = text; input.addEventListener("input", () => { text = input.value; draw(); });
      const gSel = el("select", { class: "select" }) as HTMLSelectElement;
      [["Solid block (█)", "█"], ["Dark shade (▓)", "▓"], ["Light shade (░)", "░"], ["Barcode (▌)", "▌"], ["Asterisk (*)", "*"], ["X mark (X)", "X"]].forEach(([l, v]) => gSel.append(el("option", { value: v }, l)));
      gSel.addEventListener("change", () => { glyph = gSel.value; draw(); });
      const mSel = el("select", { class: "select" }) as HTMLSelectElement;
      ["Full redact", "Keep first letter", "Random partial", "Alternate words"].forEach((l, i) => mSel.append(el("option", { value: i }, l)));
      mSel.addEventListener("change", () => { mode = Number(mSel.value); draw(); });
      const reroll = el("button", { type: "button", class: "btn pill" }, icon("dice"), "Shuffle mask");
      reroll.addEventListener("click", () => { seed += 5; draw(); });
      const copyBtn = el("button", { type: "button", class: "btn primary pill" }, icon("copy"), "Copy text");
      copyBtn.addEventListener("click", (e) => copyText(out.textContent ?? "", "Redacted text copied", e));
      draw();
      stageBox.append(el("div", { class: "text-stage-card glass" }, out));
      setPanel(makeSec("Censor", el("div", { class: "controls" }, input, gSel, mSel, reroll, copyBtn)));
      return;
    }

    if (activeTool === "style") {
      telemetryRight.textContent = "16 UNICODE FONTS";
      let text = "Mezzo Studio 2026";
      const list = el("div", { class: "variant-list" });
      const draw = () => {
        list.innerHTML = "";
        unicodeVariants(text || " ").forEach(([label, converted]) => {
          const btn = el("button", { type: "button", class: "btn sm pill" }, icon("copy"), "Copy");
          btn.addEventListener("click", (e) => copyText(converted, `Copied ${label}`, e));
          list.append(el("div", { class: "variant-row" }, el("div", { style: "min-width:0;flex:1" }, el("div", { class: "variant-label" }, label), el("div", { class: "variant-text" }, converted)), btn));
        });
      };
      const input = el("input", { type: "text", class: "text-input", value: text }) as HTMLInputElement;
      input.addEventListener("input", () => { text = input.value; draw(); });
      draw();
      stageBox.append(el("div", { class: "text-stage-card glass" }, list));
      setPanel(makeSec("Input", el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Text"), input)));
    }
  };

  defs.forEach(([id, label]) => {
    const b = el("button", { type: "button", class: `dock-quick${id === activeTool ? " active" : ""}`, "data-tool": id }, label);
    b.addEventListener("click", () => { activeTool = id; renderTool(); });
    dock.append(b);
  });

  root.append(topbar, stage, panel, dock);
  attachDockMagnify(dock);
  attachSpotlight(stageBox, ".text-stage-card, .face-btn, .font-card, .spinner-card, .decor-card");
  applyTheme(theme);
  renderTool();
}

build();
