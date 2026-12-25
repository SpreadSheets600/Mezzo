/**
 * Lightweight, reduced-motion-safe interactive UI behaviors inspired by React Bits:
 * - SpotlightCard (cursor-tracking sheen on gallery cards)
 * - Magnet (subtle pointer pull on primary actions)
 * - ClickSpark (crisp radial micro-burst on confirmation actions)
 * - DecryptedText (short monospace glyph settle on telemetry readouts)
 * - DockMagnify (gentle proximity lift along the bottom command dock)
 */

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const GLYPHS = ".:;-=+*#%@/\\[]<>";

export function attachSpotlight(container: HTMLElement, selector = ".style-tile, .sample-card, .preset-card, .tools-card") {
  let active: HTMLElement | null = null;
  container.addEventListener("pointermove", (e) => {
    if (reduced() || e.pointerType === "touch") return;
    const card = (e.target as HTMLElement | null)?.closest(selector) as HTMLElement | null;
    if (active && active !== card) active.style.removeProperty("--spot-o");
    active = card;
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    card.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
    card.style.setProperty("--spot-o", "1");
  });
  container.addEventListener("pointerleave", () => {
    active?.style.removeProperty("--spot-o");
    active = null;
  });
}

export function attachMagnet(target: HTMLElement, strength = 0.16) {
  target.addEventListener("pointermove", (e) => {
    if (reduced() || e.pointerType === "touch") return;
    const r = target.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) * strength;
    const dy = (e.clientY - (r.top + r.height / 2)) * strength;
    target.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  });
  target.addEventListener("pointerleave", () => {
    target.style.transform = "";
  });
}

export function triggerClickSpark(origin: HTMLElement | MouseEvent, color = "var(--text)") {
  if (reduced()) return;
  const x = origin instanceof MouseEvent ? origin.clientX : origin.getBoundingClientRect().left + origin.getBoundingClientRect().width / 2;
  const y = origin instanceof MouseEvent ? origin.clientY : origin.getBoundingClientRect().top + origin.getBoundingClientRect().height / 2;
  const host = document.createElement("div");
  host.className = "spark-host";
  host.style.left = `${x}px`;
  host.style.top = `${y}px`;
  const count = 8;
  for (let i = 0; i < count; i++) {
    const tick = document.createElement("span");
    tick.className = "spark-tick";
    const angle = (i / count) * 360;
    tick.style.setProperty("--a", `${angle}deg`);
    tick.style.background = color;
    host.append(tick);
  }
  document.body.append(host);
  window.setTimeout(() => host.remove(), 420);
}

export function attachDockMagnify(dock: HTMLElement) {
  const items = () => [...dock.querySelectorAll<HTMLElement>("button")];
  dock.addEventListener("pointermove", (e) => {
    if (reduced() || e.pointerType === "touch") return;
    for (const btn of items()) {
      const r = btn.getBoundingClientRect();
      const dist = Math.abs(e.clientX - (r.left + r.width / 2));
      const t = Math.max(0, 1 - dist / 96);
      const lift = t * 2.5;
      const scale = 1 + t * 0.055;
      btn.style.transform = t > 0.02 ? `translate3d(0, ${(-lift).toFixed(1)}px, 0) scale(${scale.toFixed(3)})` : "";
    }
  });
  dock.addEventListener("pointerleave", () => {
    for (const btn of items()) btn.style.transform = "";
  });
}

const activeScrambles = new WeakMap<HTMLElement, number>();
export function scrambleText(node: HTMLElement, text: string, ms = 220) {
  if (reduced() || node.dataset.target === text) {
    node.textContent = text;
    node.dataset.target = text;
    return;
  }
  const prev = activeScrambles.get(node);
  if (prev) cancelAnimationFrame(prev);
  node.dataset.target = text;
  const start = performance.now();
  const len = text.length;
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / ms);
    const revealed = Math.floor(p * len);
    let out = "";
    for (let i = 0; i < len; i++) {
      const ch = text[i]!;
      if (i < revealed || ch === " " || ch === "·" || ch === "×") out += ch;
      else out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)]!;
    }
    node.textContent = out;
    if (p < 1) {
      activeScrambles.set(node, requestAnimationFrame(step));
    } else {
      node.textContent = text;
      activeScrambles.delete(node);
    }
  };
  activeScrambles.set(node, requestAnimationFrame(step));
}
