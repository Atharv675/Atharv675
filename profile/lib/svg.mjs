// Shared SVG helpers: escaping, seeded random, colour maths, and the Card builder
// that collects text (for font subsetting), delays and keyframes for one SVG.
import { createHash } from 'node:crypto';
import { fontFaceCss } from './font.mjs';

export const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// JetBrains Mono advance width is 600 units per 1000 em.
export const charW = (size) => size * 0.6;

export function rng(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const shortHash = (s) => createHash('sha1').update(s).digest('hex').slice(0, 7);

export function fit(str, maxChars) {
  str = String(str);
  if (maxChars < 1) return '';
  return str.length <= maxChars ? str : str.slice(0, Math.max(0, maxChars - 1)) + '…';
}

export function wrap(str, maxChars, maxLines) {
  const words = String(str).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= maxChars) cur = next;
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = fit(kept[maxLines - 1] + ' ' + lines[maxLines], maxChars);
    if (!kept[maxLines - 1].endsWith('…')) kept[maxLines - 1] = fit(kept[maxLines - 1] + '…', maxChars);
    return kept.map((l) => fit(l, maxChars));
  }
  return lines.map((l) => fit(l, maxChars));
}

// ---- colour maths (hex <-> rgb, mixing) ----
const toRgb = (hex) => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const toHex = (rgb) => '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
export const mix = (a, b, t) => {
  const x = toRgb(a), y = toRgb(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
};
// Sample n evenly spaced colours along a list of colour stops.
export function ramp(stops, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = (i / (n - 1)) * (stops.length - 1);
    const k = Math.min(stops.length - 2, Math.floor(p));
    out.push(mix(stops[k], stops[k + 1], p - k));
  }
  return out;
}

// Base animations. Every animation loops over one period T, uses fill-mode
// "backwards" (hidden while waiting for its delay) and leaves the element in its
// finished state when animations are off (prefers-reduced-motion).
function baseCss(T) {
  return [
    `text{font-family:'JBM',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}`,
    `.pop,.flip,.drop{transform-box:fill-box;transform-origin:center}`,
    `.pop{animation:pop ${T}s cubic-bezier(.2,.8,.2,1) infinite backwards}`,
    `.fade{animation:fade ${T}s ease-out infinite backwards}`,
    `.flip{animation:flip ${T}s ease-out infinite backwards}`,
    `.drop{animation:drop ${T}s ease-in infinite backwards}`,
    `@keyframes pop{0%{opacity:0;transform:scale(0)}4%{opacity:1;transform:scale(1.2)}7%,86%{opacity:1;transform:scale(1)}91%,100%{opacity:0;transform:scale(0)}}`,
    `@keyframes fade{0%{opacity:0;transform:translateY(6px)}5%,86%{opacity:1;transform:translateY(0)}90%,100%{opacity:0;transform:translateY(0)}}`,
    `@keyframes flip{0%{opacity:0;transform:scaleX(0)}2%{opacity:1}5%{transform:scaleX(1.06)}7%,86%{opacity:1;transform:scaleX(1)}90%{transform:scaleX(0);opacity:1}91%,100%{opacity:0;transform:scaleX(0)}}`,
    `@keyframes drop{0%{opacity:0;transform:translateY(-260px)}1%{opacity:1}5%{transform:translateY(0)}6%{transform:translateY(-7px)}7%,86%{opacity:1;transform:translateY(0)}90%,100%{opacity:0;transform:translateY(0)}}`,
  ].join('');
}
const REDUCED = `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

export class Card {
  constructor({ width, height, theme, period = 12, title }) {
    Object.assign(this, { width, height, theme, period, title });
    this.parts = [];
    this.defs = [];
    this.css = [];
    this.delays = new Map();
    this.chars = { 400: new Set(), 700: new Set() };
  }

  // Class name for an animation delay, quantised to 20 ms so the CSS stays small.
  d(sec) {
    const q = Math.max(0, Math.round(sec / 0.02));
    const name = `d${q}`;
    this.delays.set(name, q * 0.02);
    return name;
  }

  text(x, y, str, { size = 20, fill = this.theme.text, weight = 400, anchor, cls, extra = '' } = {}) {
    str = String(str);
    for (const ch of str) this.chars[weight].add(ch);
    const a = [`x="${+x.toFixed(2)}"`, `y="${+y.toFixed(2)}"`, `font-size="${size}"`, `fill="${fill}"`];
    if (weight !== 400) a.push(`font-weight="${weight}"`);
    if (anchor) a.push(`text-anchor="${anchor}"`);
    if (cls) a.push(`class="${cls}"`);
    if (extra) a.push(extra);
    return `<text ${a.join(' ')}>${esc(str)}</text>`;
  }

  add(...s) { this.parts.push(...s); return this; }

  // Small "Sample data" pill, top right.
  samplePill() {
    const t = this.theme;
    const label = 'Sample data';
    const w = charW(15) * label.length + 24;
    const x = this.width - w - 20, y = 18;
    this.add(
      `<rect x="${x}" y="${y}" width="${w}" height="28" rx="6" fill="${t.L[0]}" stroke="${t.border}"/>`,
      this.text(x + w / 2, y + 19, label, { size: 15, fill: t.muted, anchor: 'middle' }),
    );
  }

  async render() {
    const t = this.theme;
    const delayCss = [...this.delays.entries()]
      .sort((a, b) => a[1] - b[1])
      .map(([n, s]) => `.${n}{animation-delay:${+s.toFixed(2)}s}`).join('');
    const font = await fontFaceCss(this.chars);
    const style = font + baseCss(this.period) + this.css.join('') + delayCss + REDUCED;
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${this.width}" height="${this.height}" viewBox="0 0 ${this.width} ${this.height}" role="img" aria-labelledby="title">`,
      `<title id="title">${esc(this.title)}</title>`,
      `<style>${style}</style>`,
      this.defs.length ? `<defs>${this.defs.join('')}</defs>` : '',
      `<rect x="0.5" y="0.5" width="${this.width - 1}" height="${this.height - 1}" rx="16" fill="${t.bg}" stroke="${t.border}"/>`,
      ...this.parts,
      `</svg>`,
    ].join('\n');
  }
}
