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
import { el, icon } from "./ui";
import { attachSpotlight, triggerClickSpark } from "./fx_ui";

const FONTS: [string, string][] = [
  ["Standard", fStandard],
  ["ANSI Shadow", fAnsi],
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

for (const [name, data] of FONTS) {
  figlet.parseFont(name, data);
}

const FACES: { group: string; items: [string, string][] }[] = [
  {
    group: "Classic",
    items: [
      ["Shrug", "¯\\_(ツ)_/¯"],
      ["Table flip", "(╯°□°）╯︵ ┻━┻"],
      ["Put back", "┬─┬ ノ( ゜-゜ノ)"],
      ["Disapproval", "ಠ_ಠ"],
      ["Lenny", "( ͡° ͜ʖ ͡°)"],
      ["Sparkle", "(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧"],
      ["Finger guns", "(☞ﾟヮﾟ)☞"],
      ["Bear", "ʕ•ᴥ•ʔ"],
    ],
  },
  {
    group: "Mood",
    items: [
      ["Happy", "(＾▽＾)"],
      ["Excited", "＼(＾O＾)／"],
      ["Shy", "(⁄ ⁄•⁄ω⁄•⁄ ⁄)"],
      ["Cozy", "(っ˘ω˘ς )"],
      ["Sleepy", "(－_－) zzZ"],
      ["Cry", "(╥﹏╥)"],
      ["Cool", "( •_•)>⌐■-■"],
      ["Deal with it", "(⌐■_■)"],
    ],
  },
  {
    group: "Minimal",
    items: [
      ["Wave", "( •◡•)/"],
      ["Thinking", "(・_・ヾ"],
      ["Flex", "ᕙ(⇀‸↼‶)ᕗ"],
      ["Run", "ε=ε=ε=┌(;*´Д`)ノ"],
      ["Cat", "=^._.^= ∫"],
      ["Flower", "(✿◠‿◠)"],
      ["Magic", "(∩｀-´)⊃━☆ﾟ.*･｡ﾟ"],
      ["Salute", "(￣^￣)ゞ"],
    ],
  },
];

const UP = ["\u030d", "\u030e", "\u0304", "\u0305", "\u033f", "\u0311", "\u0306", "\u0310", "\u0352", "\u0357", "\u0351", "\u0307", "\u0308", "\u030a", "\u0342", "\u0343", "\u0344", "\u034a", "\u034b", "\u034c", "\u0303", "\u0302", "\u030c", "\u0350", "\u0300", "\u0301", "\u030b", "\u030f", "\u0312", "\u0313", "\u0314", "\u033d", "\u0309", "\u0363", "\u0364", "\u0365", "\u0366", "\u0367", "\u0368", "\u0369", "\u036a", "\u036b", "\u036c", "\u036d", "\u036e", "\u036f"];
const MID = ["\u0315", "\u031b", "\u0340", "\u0341", "\u0358", "\u0321", "\u0322", "\u0327", "\u0328", "\u0334", "\u0335", "\u0336", "\u034f", "\u035c", "\u035d", "\u035e", "\u035f", "\u0360", "\u0362", "\u0338", "\u0337", "\u0361"];
const DOWN = ["\u0316", "\u0317", "\u0318", "\u0319", "\u031c", "\u031d", "\u031e", "\u031f", "\u0320", "\u0324", "\u0325", "\u0326", "\u0329", "\u032a", "\u032b", "\u032c", "\u032d", "\u032e", "\u032f", "\u0330", "\u0331", "\u0332", "\u0333", "\u0339", "\u033a", "\u033b", "\u033c", "\u0345", "\u0347", "\u0348", "\u0349", "\u034d", "\u034e", "\u0353", "\u0354", "\u0355", "\u0356", "\u0359", "\u035a", "\u0323"];

function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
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
    // Combining haze
    const marks = ["\u0334", "\u0336", "\u0307", "\u0323", "\u0308", "\u0324", "\u034f"];
    return [...text]
      .map((ch) => {
        if (ch === " " || ch === "\n") return ch;
        let out = ch;
        for (let i = 0; i < strength; i++) out += marks[Math.floor(rand() * marks.length)]!;
        return out;
      })
      .join("");
  }
  if (style === 1) {
    // Shade blocks progressively obscuring characters
    const shades = ["░", "▒", "▓"];
    const density = Math.min(0.95, strength / 8);
    return [...text].map((ch) => (ch === " " || ch === "\n" ? ch : rand() < density ? shades[Math.min(2, Math.floor(rand() * 3))]! : ch)).join("");
  }
  // Spaced dotted veil
  const pad = "·".repeat(Math.max(1, Math.min(3, Math.ceil(strength / 3))));
  return [...text].map((ch) => (ch === "\n" ? ch : ch === " " ? " " : `${ch}${pad}`)).join("");
}

function censorText(text: string, glyph: string, mode: number, seed: number): string {
  const rand = rng(seed);
  if (mode === 0) return [...text].map((ch) => (ch === " " || ch === "\n" ? ch : glyph)).join("");
  if (mode === 1) {
    // Keep first letter of each word
    return text.replace(/\S+/g, (w) => (w.length <= 1 ? w : w[0]! + glyph.repeat(w.length - 1)));
  }
  if (mode === 2) {
    // Redact roughly half of characters randomly
    return [...text].map((ch) => (ch === " " || ch === "\n" ? ch : rand() < 0.55 ? glyph : ch)).join("");
  }
  // Redact alternating words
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

const SMALL_CAPS: Record<string, string> = {
  a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ғ", g: "ɢ", h: "ʜ", i: "ɪ", j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ",
  n: "ɴ", o: "ᴏ", p: "ᴘ", q: "ǫ", r: "ʀ", s: "s", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ",
};
const FLIP: Record<string, string> = {
  a: "ɐ", b: "q", c: "ɔ", d: "p", e: "ǝ", f: "ɟ", g: "ƃ", h: "ɥ", i: "ı", j: "ɾ", k: "ʞ", l: "l", m: "ɯ",
  n: "u", o: "o", p: "d", q: "b", r: "ɹ", s: "s", t: "ʇ", u: "n", v: "ʌ", w: "ʍ", x: "x", y: "ʎ", z: "z",
  A: "∀", B: "𐐒", C: "Ɔ", D: "p", E: "Ǝ", F: "Ⅎ", G: "פ", H: "H", I: "I", J: "ſ", K: "ʞ", L: "˥", M: "W",
  N: "N", O: "O", P: "Ԁ", Q: "Q", R: "ɹ", S: "S", T: "⊥", U: "∩", V: "Λ", W: "M", X: "X", Y: "⅄", Z: "Z",
  "!": "¡", "?": "¿", ".": "˙", ",": "'", "(": ")", ")": "(", "[": "]", "]": "[",
};

function unicodeVariants(text: string): [string, string][] {
  return [
    ["Bold Sans", mapCode(text, 0x1d5d4, 0x1d5ee, 0x1d7ec)],
    ["Italic Sans", mapCode(text, 0x1d608, 0x1d622)],
    ["Bold Serif", mapCode(text, 0x1d400, 0x1d41a, 0x1d7ce)],
    ["Monospace", mapCode(text, 0x1d670, 0x1d68a, 0x1d7f6)],
    ["Double-Struck", mapCode(text, 0x1d538, 0x1d552, 0x1d7d8)],
    ["Fullwidth", [...text].map((c) => { const n = c.charCodeAt(0); return n === 32 ? "\u3000" : n >= 33 && n <= 126 ? String.fromCodePoint(n + 0xfee0) : c; }).join("")],
    ["Circled", mapCode(text, 0x24b6, 0x24d0)],
    ["Small Caps", [...text].map((c) => SMALL_CAPS[c.toLowerCase()] ?? c).join("")],
    ["Upside Down", [...text].reverse().map((c) => FLIP[c] ?? c).join("")],
  ];
}

// ---------- UI ----------
const root = document.getElementById("text-app")!;
let theme: Theme = loadTheme();
let activeTool: "banner" | "faces" | "glitch" | "blur" | "censor" | "style" = "banner";
let toastTimer = 0;
let toastEl: HTMLElement | null = null;
let themeBtn!: HTMLButtonElement;

function applyTheme(next: Theme) {
  theme = next;
  document.documentElement.setAttribute("data-theme", next);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", next === "dark" ? "#111110" : "#eee9e0");
  saveTheme(next);
  if (themeBtn) themeBtn.replaceChildren(icon(next === "dark" ? "sun" : "moon"));
}

function toast(msg: string) {
  toastEl?.remove();
  toastEl = el("div", { class: "toast glass", role: "status" }, msg);
  document.body.append(toastEl);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl?.remove();
    toastEl = null;
  }, 2000);
}

async function copyText(str: string, label = "Copied", ev?: MouseEvent) {
  if (ev) triggerClickSpark(ev, "var(--accent)");
  try {
    await navigator.clipboard.writeText(str);
    toast(label);
  } catch {
    toast("Could not access clipboard");
  }
}

function downloadBannerPng(text: string, fg: string, bg: string) {
  const lines = text.split("\n");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const font = `600 18px "JetBrains Mono Variable", ui-monospace, monospace`;
  ctx.font = font;
  const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width), 200);
  const lh = 22;
  const pad = 40;
  canvas.width = Math.ceil(maxW + pad * 2);
  canvas.height = Math.ceil(lines.length * lh + pad * 2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = fg;
  ctx.font = font;
  ctx.textBaseline = "top";
  lines.forEach((l, i) => ctx.fillText(l, pad, pad + i * lh));
  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, "mezzo-ascii-banner.png");
  });
}

function build() {
  const topbar = el("header", { class: "topbar" });
  const brand = el("a", { href: "/", class: "brand" }, el("span", { class: "brand-dot" }), el("span", {}, "Mezzo"));
  const navSwitch = el(
    "div",
    { class: "nav-switch" },
    el("a", { href: "/", class: "nav-link" }, "Studio"),
    el("a", { href: "/text.html", class: "nav-link active" }, "Text Lab"),
  );
  themeBtn = el("button", { type: "button", class: "icon-btn", "aria-label": "Toggle theme" }, icon(theme === "dark" ? "sun" : "moon")) as HTMLButtonElement;
  themeBtn.addEventListener("click", () => applyTheme(theme === "dark" ? "light" : "dark"));
  topbar.append(el("div", { class: "pill-group glass top-left" }, brand, navSwitch), el("div", {}), el("div", { class: "pill-group glass top-right" }, themeBtn));

  const tabs = el("div", { class: "export-tabs", role: "tablist" });
  const body = el("div", { style: "display:flex;flex-direction:column;gap:16px" });

  const defs: [typeof activeTool, string][] = [
    ["banner", "ASCII Banner"],
    ["faces", "Text Faces"],
    ["glitch", "Glitch Text"],
    ["blur", "Blur Text"],
    ["censor", "Censor Text"],
    ["style", "Unicode Fonts"],
  ];

  const renderTool = () => {
    body.innerHTML = "";
    [...tabs.children].forEach((b, i) => b.classList.toggle("active", defs[i]![0] === activeTool));

    if (activeTool === "banner") {
      let text = "MEZZO";
      let fontName = "ANSI Shadow";
      const out = el("pre", { class: "ascii-out" });
      const draw = () => {
        try {
          out.textContent = figlet.textSync(text || " ", { font: fontName });
        } catch {
          out.textContent = text;
        }
      };
      const input = el("input", { type: "text", class: "text-input", value: text, placeholder: "Type a word or phrase…" }) as HTMLInputElement;
      input.addEventListener("input", () => {
        text = input.value;
        draw();
      });
      const sel = el("select", { class: "select" }) as HTMLSelectElement;
      FONTS.forEach(([n]) => sel.append(el("option", { value: n, selected: n === fontName }, n)));
      sel.addEventListener("change", () => {
        fontName = sel.value;
        draw();
      });
      const copyBtn = el("button", { type: "button", class: "btn primary" }, icon("copy"), "Copy text");
      copyBtn.addEventListener("click", () => copyText(out.textContent ?? "", "Banner copied"));
      const pngBtn = el("button", { type: "button", class: "btn" }, icon("download"), "Download PNG");
      pngBtn.addEventListener("click", () => downloadBannerPng(out.textContent ?? "", theme === "dark" ? "#f2f1f6" : "#17171c", theme === "dark" ? "#111115" : "#f7f7f9"));
      const txtBtn = el("button", { type: "button", class: "btn" }, "Download TXT");
      txtBtn.addEventListener("click", () => downloadBlob(new Blob([out.textContent ?? ""], { type: "text/plain" }), "mezzo-banner.txt"));

      const side = el(
        "div",
        { class: "tools-card glass" },
        el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Text"), input),
        el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "FIGlet font (18)"), sel),
        el("div", { style: "display:flex;flex-direction:column;gap:8px;margin-top:4px" }, copyBtn, pngBtn, txtBtn),
      );
      draw();
      body.append(el("div", { class: "tools-layout" }, el("div", { class: "tools-card glass" }, out), side));
      return;
    }

    if (activeTool === "faces") {
      FACES.forEach((group) => {
        const grid = el("div", { class: "faces-grid" });
        group.items.forEach(([name, glyph]) => {
          const btn = el("button", { type: "button", class: "face-btn" }, el("span", { class: "face-glyph" }, glyph), el("span", { class: "face-name" }, name));
          btn.addEventListener("click", () => copyText(glyph, `Copied ${name}`));
          grid.append(btn);
        });
        body.append(el("div", { class: "tools-card glass" }, el("div", { class: "section-title" }, group.group), grid));
      });
      return;
    }

    if (activeTool === "glitch") {
      let text = "Signal lost in static";
      let amount = 4;
      let upOn = true, midOn = true, downOn = true;
      let seed = 1;
      const out = el("pre", { class: "ascii-out", style: "white-space:pre-wrap;min-height:140px;font-size:18px;line-height:2.2" });
      const draw = () => (out.textContent = zalgo(text, amount, upOn, midOn, downOn, seed));
      const input = el("textarea", { class: "text-input", rows: 3 }) as HTMLTextAreaElement;
      input.value = text;
      input.addEventListener("input", () => { text = input.value; draw(); });
      const aVal = el("span", { class: "ctrl-val" }, String(amount));
      const aRange = el("input", { type: "range", min: 1, max: 14, value: amount }) as HTMLInputElement;
      aRange.addEventListener("input", () => { amount = Number(aRange.value); aVal.textContent = String(amount); draw(); });
      const mkToggle = (lbl: string, val: boolean, set: (v: boolean) => void) => {
        const b = el("button", { type: "button", class: "toggle", role: "switch", "aria-checked": String(val), "aria-label": lbl });
        b.addEventListener("click", () => { const n = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", String(n)); set(n); draw(); });
        return el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, lbl), b);
      };
      const reroll = el("button", { type: "button", class: "btn" }, icon("dice"), "Randomize");
      reroll.addEventListener("click", () => { seed += 7; draw(); });
      const copyBtn = el("button", { type: "button", class: "btn primary" }, icon("copy"), "Copy text");
      copyBtn.addEventListener("click", () => copyText(out.textContent ?? "", "Glitch text copied"));
      draw();
      body.append(
        el(
          "div",
          { class: "tools-layout" },
          el("div", { class: "tools-card glass" }, el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Input"), input), out),
          el("div", { class: "tools-card glass" }, el("div", { class: "ctrl" }, el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, "Intensity"), aVal), aRange), mkToggle("Above marks", upOn, (v) => (upOn = v)), mkToggle("Middle marks", midOn, (v) => (midOn = v)), mkToggle("Below marks", downOn, (v) => (downOn = v)), reroll, copyBtn),
        ),
      );
      return;
    }

    if (activeTool === "blur") {
      let text = "Keep this message hazy until decoded.";
      let mode = 0;
      let strength = 3;
      const out = el("pre", { class: "ascii-out", style: "white-space:pre-wrap;min-height:140px;font-size:18px;line-height:1.8" });
      const draw = () => (out.textContent = blurText(text, mode, strength));
      const input = el("textarea", { class: "text-input", rows: 3 }) as HTMLTextAreaElement;
      input.value = text;
      input.addEventListener("input", () => { text = input.value; draw(); });
      const sel = el("select", { class: "select" }) as HTMLSelectElement;
      ["Combining haze", "Shade blocks", "Dotted veil"].forEach((n, i) => sel.append(el("option", { value: i }, n)));
      sel.addEventListener("change", () => { mode = Number(sel.value); draw(); });
      const sVal = el("span", { class: "ctrl-val" }, String(strength));
      const sRange = el("input", { type: "range", min: 1, max: 8, value: strength }) as HTMLInputElement;
      sRange.addEventListener("input", () => { strength = Number(sRange.value); sVal.textContent = String(strength); draw(); });
      const copyBtn = el("button", { type: "button", class: "btn primary" }, icon("copy"), "Copy text");
      copyBtn.addEventListener("click", () => copyText(out.textContent ?? "", "Blurred text copied"));
      draw();
      body.append(
        el(
          "div",
          { class: "tools-layout" },
          el("div", { class: "tools-card glass" }, el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Input"), input), out),
          el("div", { class: "tools-card glass" }, el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Style"), sel), el("div", { class: "ctrl" }, el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, "Strength"), sVal), sRange), copyBtn),
        ),
      );
      return;
    }

    if (activeTool === "censor") {
      let text = "Project Mezzo ships locally with zero accounts.";
      let glyph = "█";
      let mode = 0;
      let seed = 3;
      const out = el("pre", { class: "ascii-out", style: "white-space:pre-wrap;min-height:140px;font-size:18px;line-height:1.7" });
      const draw = () => (out.textContent = censorText(text, glyph, mode, seed));
      const input = el("textarea", { class: "text-input", rows: 3 }) as HTMLTextAreaElement;
      input.value = text;
      input.addEventListener("input", () => { text = input.value; draw(); });
      const gSel = el("select", { class: "select" }) as HTMLSelectElement;
      [["Solid block (█)", "█"], ["Dark shade (▓)", "▓"], ["Light shade (░)", "░"], ["Asterisk (*)", "*"], ["X mark (X)", "X"]].forEach(([l, v]) => gSel.append(el("option", { value: v }, l)));
      gSel.addEventListener("change", () => { glyph = gSel.value; draw(); });
      const mSel = el("select", { class: "select" }) as HTMLSelectElement;
      ["Full redact", "Keep first letter", "Random partial", "Alternate words"].forEach((l, i) => mSel.append(el("option", { value: i }, l)));
      mSel.addEventListener("change", () => { mode = Number(mSel.value); draw(); });
      const reroll = el("button", { type: "button", class: "btn" }, icon("dice"), "Shuffle mask");
      reroll.addEventListener("click", () => { seed += 5; draw(); });
      const copyBtn = el("button", { type: "button", class: "btn primary" }, icon("copy"), "Copy text");
      copyBtn.addEventListener("click", () => copyText(out.textContent ?? "", "Redacted text copied"));
      draw();
      body.append(
        el(
          "div",
          { class: "tools-layout" },
          el("div", { class: "tools-card glass" }, el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Input"), input), out),
          el("div", { class: "tools-card glass" }, el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Character"), gSel), el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Pattern"), mSel), reroll, copyBtn),
        ),
      );
      return;
    }

    if (activeTool === "style") {
      let text = "Mezzo Studio 2026";
      const list = el("div", { class: "variant-list" });
      const draw = () => {
        list.innerHTML = "";
        unicodeVariants(text || " ").forEach(([label, converted]) => {
          const btn = el("button", { type: "button", class: "btn sm" }, icon("copy"), "Copy");
          btn.addEventListener("click", () => copyText(converted, `Copied ${label}`));
          list.append(el("div", { class: "variant-row" }, el("div", { style: "min-width:0;flex:1" }, el("div", { class: "variant-label" }, label), el("div", { class: "variant-text" }, converted)), btn));
        });
      };
      const input = el("input", { type: "text", class: "text-input", value: text, placeholder: "Type anything…" }) as HTMLInputElement;
      input.addEventListener("input", () => { text = input.value; draw(); });
      draw();
      body.append(el("div", { class: "tools-card glass" }, el("div", { class: "ctrl" }, el("span", { class: "ctrl-label" }, "Input text"), input), list));
    }
  };

  defs.forEach(([id, label]) => {
    const b = el("button", { type: "button", role: "tab" }, label);
    b.addEventListener("click", () => {
      activeTool = id;
      renderTool();
    });
    tabs.append(b);
  });

  const shell = el(
    "main",
    { class: "tools-shell" },
    el("div", { class: "tools-hero" }, el("h1", {}, "Text tools"), el("p", {}, "Instant, local generators for ASCII banners, text faces, glitch text, redaction, and Unicode typography. Nothing leaves your browser.")),
    tabs,
    body,
  );

  root.append(topbar, shell);
  attachSpotlight(shell, ".tools-card, .face-btn");
  applyTheme(theme);
  renderTool();
}

build();
