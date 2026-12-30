import type { CurveSet, Param, Points, Values } from "./fx/def";
import { curveTable } from "./fx/finish";
import { PALETTES } from "./fx/dither";
import { ICONS, type IconName } from "./icons";

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number | boolean | undefined> = {},
  ...children: (Node | string | null | undefined | false)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, String(v));
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.append(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

export type LabRoute = "studio" | "text" | "shaders" | "backgrounds" | "banners";

export function buildLabNav(active: LabRoute): HTMLElement {
  const items: [LabRoute, string, string][] = [
    ["studio", "/", "Studio"],
    ["text", "/text", "Text"],
    ["shaders", "/shaders", "Shaders"],
    ["backgrounds", "/backgrounds", "Backgrounds"],
    ["banners", "/banners", "Banners"],
  ];
  const wrap = el("nav", { class: "nav-switch", "aria-label": "Labs" });
  items.forEach(([id, href, label]) => {
    wrap.append(el("a", { href, class: `nav-link${id === active ? " active" : ""}` }, label));
  });
  return wrap;
}

export function buildUnifiedHeader(active: LabRoute, rightItems: (Node | string | null | undefined | false)[]): HTMLElement {
  const brand = el("a", { href: "/", class: "brand", "aria-label": "Mezzo" }, el("span", { class: "brand-dot" }), el("span", {}, "Mezzo"));
  const nav = buildLabNav(active);
  nav.classList.add("desktop-only");
  const leftPill = el("div", { class: "pill-group glass" }, brand, el("span", { class: "sep desktop-only" }), nav);
  const rightPill = el("div", { class: "pill-group glass" }, ...rightItems);
  return el("header", { class: "topbar" }, leftPill, rightPill);
}

export function icon(name: IconName | "arrowsX"): HTMLElement {
  const wrap = document.createElement("span");
  wrap.className = "ico";
  wrap.style.display = "inline-flex";
  wrap.style.alignItems = "center";
  wrap.style.justifyContent = "center";
  if (name === "arrowsX") {
    wrap.innerHTML = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9.5 8.5L6 12l3.5 3.5M14.5 8.5L18 12l-3.5 3.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  } else {
    wrap.innerHTML = ICONS[name] ?? "";
  }
  return wrap.firstElementChild as HTMLElement;
}

export function fmtVal(n: number, step: number): string {
  if (step >= 1) return String(Math.round(n));
  if (step >= 0.1) return n.toFixed(1);
  return n.toFixed(2);
}

/** Build an interactive parameter control for a single Effect param. */
export function buildControl(
  key: string,
  param: Param,
  values: Values,
  onLive: (key: string, val: Values[string]) => void,
  onCommit: () => void,
  onStructureChange: () => void,
): HTMLElement {
  const wrap = el("div", { class: "ctrl" });

  if (param.type === "range") {
    const val = Number(values[key] ?? param.def);
    const pct = () => `${Math.max(0, Math.min(100, ((Number(input.value) - param.min) / Math.max(param.max - param.min, 1e-6)) * 100))}%`;
    const out = el("span", { class: "ctrl-val" }, fmtVal(val, param.step));
    const head = el("div", { class: "ctrl-row" }, el("label", { class: "ctrl-label", for: `p-${key}` }, param.label), out);
    const input = el("input", {
      id: `p-${key}`,
      type: "range",
      min: param.min,
      max: param.max,
      step: param.step,
      value: val,
      title: "Double-click to reset",
    }) as HTMLInputElement;
    input.style.setProperty("--pct", pct());
    input.addEventListener("input", () => {
      const next = Number(input.value);
      out.textContent = fmtVal(next, param.step);
      input.style.setProperty("--pct", pct());
      onLive(key, next);
    });
    input.addEventListener("change", onCommit);
    input.addEventListener("dblclick", () => {
      input.value = String(param.def);
      out.textContent = fmtVal(param.def, param.step);
      input.style.setProperty("--pct", pct());
      onLive(key, param.def);
      onCommit();
    });
    const rangeWrap = el("div", { class: "range-wrap" }, param.min < 0 && param.max > 0 ? el("span", { class: "range-zero" }) : null, input);
    wrap.append(head, rangeWrap);
    return wrap;
  }

  if (param.type === "select") {
    const cur = Number(values[key] ?? param.def);
    const head = el("div", { class: "ctrl-row" }, el("label", { class: "ctrl-label", for: `p-${key}` }, param.label));
    if (param.options.length <= 4 && param.options.every((o) => o.length <= 12)) {
      const seg = el("div", { class: "segmented", role: "radiogroup", "aria-label": param.label });
      param.options.forEach((opt, i) => {
        const b = el("button", { type: "button", role: "radio", "aria-checked": String(cur === i), class: cur === i ? "active" : undefined }, opt);
        b.addEventListener("click", () => {
          onLive(key, i);
          onCommit();
          onStructureChange();
        });
        seg.append(b);
      });
      wrap.append(head, seg);
      return wrap;
    }
    const sel = el("select", { id: `p-${key}`, class: "select" }) as HTMLSelectElement;
    param.options.forEach((opt, i) => {
      sel.append(el("option", { value: i, selected: cur === i }, opt));
    });
    sel.addEventListener("change", () => {
      onLive(key, Number(sel.value));
      onCommit();
      onStructureChange();
    });
    wrap.append(head, sel);
    return wrap;
  }

  if (param.type === "bool") {
    const on = Boolean(values[key] ?? param.def);
    const toggle = el("button", {
      type: "button",
      class: "toggle",
      role: "switch",
      "aria-checked": String(on),
      "aria-label": param.label,
    });
    toggle.addEventListener("click", () => {
      const next = toggle.getAttribute("aria-checked") !== "true";
      toggle.setAttribute("aria-checked", String(next));
      onLive(key, next);
      onCommit();
      onStructureChange();
    });
    wrap.append(el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, param.label), toggle));
    return wrap;
  }

  if (param.type === "color") {
    const cur = String(values[key] ?? param.def);
    const picker = el("input", { type: "color", value: cur, "aria-label": param.label }) as HTMLInputElement;
    const hex = el("input", { type: "text", class: "color-hex", value: cur, maxlength: 7, "aria-label": `${param.label} hex` }) as HTMLInputElement;
    picker.addEventListener("input", () => {
      hex.value = picker.value;
      onLive(key, picker.value);
    });
    picker.addEventListener("change", onCommit);
    hex.addEventListener("change", () => {
      if (/^#[0-9a-f]{6}$/i.test(hex.value.trim())) {
        picker.value = hex.value.trim();
        onLive(key, picker.value);
        onCommit();
      } else {
        hex.value = picker.value;
      }
    });
    wrap.append(
      el(
        "div",
        { class: "ctrl-row" },
        el("span", { class: "ctrl-label" }, param.label),
        el("div", { class: "color-ctrl" }, el("div", { class: "color-swatch" }, picker), hex),
      ),
    );
    return wrap;
  }

  if (param.type === "text") {
    const cur = String(values[key] ?? param.def);
    const head = el("div", { class: "ctrl-row" }, el("label", { class: "ctrl-label", for: `p-${key}` }, param.label));
    const input = key === "text"
      ? (el("textarea", { id: `p-${key}`, class: "text-input", rows: 2 }) as HTMLTextAreaElement)
      : (el("input", { id: `p-${key}`, class: "text-input", type: "text" }) as HTMLInputElement);
    input.value = cur;
    input.addEventListener("input", () => onLive(key, input.value));
    input.addEventListener("change", onCommit);
    wrap.append(head, input);
    return wrap;
  }

  if (param.type === "palette") {
    const colors = [...((values[key] as string[]) ?? param.def)];
    const head = el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, param.label));
    const presetSel = el("select", { class: "select", "aria-label": "Palette presets" }) as HTMLSelectElement;
    presetSel.append(el("option", { value: "" }, "Load palette preset…"));
    for (const name of Object.keys(PALETTES)) presetSel.append(el("option", { value: name }, name));
    presetSel.addEventListener("change", () => {
      const picked = PALETTES[presetSel.value];
      if (!picked) return;
      onLive(key, [...picked]);
      onCommit();
      onStructureChange();
    });
    const chips = el("div", { class: "palette-chips" });
    colors.forEach((c, idx) => {
      const picker = el("input", { type: "color", value: c, "aria-label": `Colour ${idx + 1}` }) as HTMLInputElement;
      picker.addEventListener("input", () => {
        colors[idx] = picker.value;
        onLive(key, [...colors]);
      });
      picker.addEventListener("change", onCommit);
      const rm = colors.length > 2 ? el("button", { type: "button", class: "pal-rm", "aria-label": "Remove colour" }, "×") : null;
      rm?.addEventListener("click", () => {
        colors.splice(idx, 1);
        onLive(key, [...colors]);
        onCommit();
        onStructureChange();
      });
      chips.append(el("div", { class: "pal-wrap" }, el("div", { class: "pal-chip" }, picker), rm));
    });
    if (colors.length < 16) {
      const add = el("button", { type: "button", class: "pal-add", "aria-label": "Add colour" }, "+");
      add.addEventListener("click", () => {
        colors.push("#ffffff");
        onLive(key, [...colors]);
        onCommit();
        onStructureChange();
      });
      chips.append(add);
    }
    wrap.append(head, chips, presetSel);
    return wrap;
  }

  if (param.type === "curve") {
    wrap.append(buildCurveEditor(param.label, (values[key] as CurveSet) ?? param.def, (next) => {
      onLive(key, next);
    }, onCommit));
    return wrap;
  }

  return wrap;
}

function buildCurveEditor(
  label: string,
  initial: CurveSet,
  onLive: (next: CurveSet) => void,
  onCommit: () => void,
): HTMLElement {
  const box = el("div", { class: "curve-box" });
  const set: CurveSet = structuredClone(initial);
  let channel: keyof CurveSet = "rgb";
  const channelColors: Record<keyof CurveSet, string> = {
    rgb: "var(--text)",
    r: "#f05c5c",
    g: "#4dcf7f",
    b: "#5c9cff",
  };
  const seg = el("div", { class: "segmented" });
  const buttons: Record<string, HTMLButtonElement> = {};
  (["rgb", "r", "g", "b"] as (keyof CurveSet)[]).forEach((ch) => {
    const b = el("button", { type: "button", class: ch === channel ? "active" : undefined }, ch.toUpperCase());
    b.addEventListener("click", () => {
      channel = ch;
      Object.entries(buttons).forEach(([k, btn]) => btn.classList.toggle("active", k === ch));
      draw();
    });
    buttons[ch] = b;
    seg.append(b);
  });

  const resetBtn = el("button", { type: "button", class: "btn ghost sm" }, "Reset");
  resetBtn.addEventListener("click", () => {
    set[channel] = [[0, 0], [1, 1]];
    onLive(structuredClone(set));
    onCommit();
    draw();
  });

  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 200 200");
  svg.classList.add("curve-svg");

  const mk = (tag: string, attrs: Record<string, string>) => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };

  let draggingIdx = -1;
  const toSvg = (e: PointerEvent) => {
    const r = svg.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height)),
    ] as [number, number];
  };

  const draw = () => {
    svg.innerHTML = "";
    for (let i = 1; i < 4; i++) {
      const pos = String(i * 50);
      svg.append(mk("line", { x1: pos, y1: "0", x2: pos, y2: "200", stroke: "var(--line)", "stroke-width": "1" }));
      svg.append(mk("line", { x1: "0", y1: pos, x2: "200", y2: pos, stroke: "var(--line)", "stroke-width": "1" }));
    }
    svg.append(mk("line", { x1: "0", y1: "200", x2: "200", y2: "0", stroke: "var(--line-strong)", "stroke-dasharray": "4 4", "stroke-width": "1" }));
    const pts = set[channel];
    const table = curveTable(pts);
    const d = table.map((y, i) => `${i === 0 ? "M" : "L"}${((i / 255) * 200).toFixed(1)},${(200 - (y / 255) * 200).toFixed(1)}`).join(" ");
    svg.append(mk("path", { d, fill: "none", stroke: channelColors[channel], "stroke-width": "2.2", "stroke-linecap": "round" }));
    pts.forEach(([x, y], i) => {
      const c = mk("circle", {
        cx: String(x * 200),
        cy: String((1 - y) * 200),
        r: "6",
        fill: "var(--surface)",
        stroke: channelColors[channel],
        "stroke-width": "2",
        style: "cursor:grab",
      });
      c.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        draggingIdx = i;
        svg.setPointerCapture(e.pointerId);
      });
      c.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        if (i === 0 || i === pts.length - 1) return;
        pts.splice(i, 1);
        onLive(structuredClone(set));
        onCommit();
        draw();
      });
      svg.append(c);
    });
  };

  svg.addEventListener("pointerdown", (e) => {
    const [x, y] = toSvg(e);
    const pts = set[channel];
    if (pts.some(([px, py]) => Math.hypot(px - x, py - y) < 0.06)) return;
    pts.push([x, y]);
    pts.sort((a, b) => a[0] - b[0]);
    draggingIdx = pts.findIndex((p) => p[0] === x && p[1] === y);
    svg.setPointerCapture(e.pointerId);
    onLive(structuredClone(set));
    draw();
  });
  svg.addEventListener("pointermove", (e) => {
    if (draggingIdx < 0) return;
    const [x, y] = toSvg(e);
    const pts = set[channel];
    const minX = draggingIdx === 0 ? 0 : pts[draggingIdx - 1]![0] + 0.02;
    const maxX = draggingIdx === pts.length - 1 ? 1 : pts[draggingIdx + 1]![0] - 0.02;
    pts[draggingIdx] = [draggingIdx === 0 ? 0 : draggingIdx === pts.length - 1 ? 1 : Math.max(minX, Math.min(maxX, x)), y];
    onLive(structuredClone(set));
    draw();
  });
  const endDrag = () => {
    if (draggingIdx >= 0) {
      draggingIdx = -1;
      onCommit();
    }
  };
  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", endDrag);

  draw();
  box.append(el("div", { class: "ctrl-row" }, el("span", { class: "ctrl-label" }, label), resetBtn), seg, svg);
  return box;
}
