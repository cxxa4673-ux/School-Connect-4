/**
 * Shared motion-graphics toolkit.
 *
 * Written against the plain Canvas 2D API so the exact same code renders the
 * live browser preview and the frame-accurate MP4 (via @napi-rs/canvas). The
 * host injects Path2D + an offscreen-canvas factory with setEnv().
 */
import { ICONS } from './icons.js';

export const W = 1920;
export const H = 1080;

const ENV = { Path2D: globalThis.Path2D, createCanvas: null };
export function setEnv(e) { Object.assign(ENV, e); }
export function makeCanvas(w, h) { return ENV.createCanvas(w, h); }

/* ------------------------------------------------------------------ math */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const TAU = Math.PI * 2;

export const E = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  inOutQuart: (t) => (t < 0.5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2),
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
  inOutQuint: (t) => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2),
  outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inExpo: (t) => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10)),
  inOutExpo: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2),
  outBack: (t) => { const s = 1.70158; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); },
  outBackSoft: (t) => { const s = 1.1; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); },
  outBackBig: (t) => { const s = 2.6; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); },
  inBack: (t) => { const s = 1.70158; return (s + 1) * t * t * t - s * t * t; },
  outElastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
};

/** eased 0→1 progress of an animation that starts at `start` and lasts `dur` */
export const P = (t, start, dur, ease = E.outCubic) => { const x = (t - start) / dur; return x <= 0 ? 0 : x >= 1 ? 1 : ease(x); };
/** damped spring that settles at 1 */
export const spring = (t, f = 1.6, decay = 6) => (t <= 0 ? 0 : 1 - Math.exp(-decay * t) * Math.cos(TAU * f * t));
/** in→hold→out envelope */
export const pulse = (t, a, b, fade = 0.2) => Math.min(inv(a, a + fade, t), 1 - inv(b - fade, b, t));

export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/* ----------------------------------------------------------------- color */
const hexCache = new Map();
export function hexRgb(hex) {
  let v = hexCache.get(hex);
  if (!v) {
    const h = hex.replace('#', '');
    const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    v = [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
    hexCache.set(hex, v);
  }
  return v;
}
export const rgba = (hex, a = 1) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${a})`; };
export function mix(h1, h2, t) {
  const a = hexRgb(h1), b = hexRgb(h2);
  const c = a.map((v, i) => Math.round(lerp(v, b[i], clamp(t))));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

/* ----------------------------------------------------------------- paths */
const pathCache = new Map();
export function P2D(d) {
  let p = pathCache.get(d);
  if (!p) { p = new ENV.Path2D(d); pathCache.set(d, p); }
  return p;
}

export function rr(ctx, x, y, w, h, r) {
  let [tl, tr, br, bl] = Array.isArray(r) ? r : [r, r, r, r];
  const m = Math.min(w, h) / 2;
  tl = Math.min(tl, m); tr = Math.min(tr, m); br = Math.min(br, m); bl = Math.min(bl, m);
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.arcTo(x + w, y, x + w, y + tr, tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.arcTo(x + w, y + h, x + w - br, y + h, br);
  ctx.lineTo(x + bl, y + h);
  ctx.arcTo(x, y + h, x, y + h - bl, bl);
  ctx.lineTo(x, y + tl);
  ctx.arcTo(x, y, x + tl, y, tl);
  ctx.closePath();
}

export function fillRR(ctx, x, y, w, h, r, fill, shadow) {
  ctx.save();
  if (shadow) {
    ctx.shadowColor = shadow.color || 'rgba(0,0,0,.35)';
    ctx.shadowBlur = shadow.blur ?? 30;
    ctx.shadowOffsetX = shadow.x || 0;
    ctx.shadowOffsetY = shadow.y ?? 12;
  }
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

export function strokeRR(ctx, x, y, w, h, r, color, lw = 2) {
  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.stroke();
  ctx.restore();
}

export function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function glow(ctx, x, y, r, color, alpha = 1) {
  if (r <= 0 || alpha <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.45, rgba(color, alpha * 0.45));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** apply a transform about a pivot */
export function about(ctx, x, y, { s = 1, sx = s, sy = s, r = 0 } = {}) {
  ctx.translate(x, y);
  if (r) ctx.rotate(r);
  if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  ctx.translate(-x, -y);
}

/* ------------------------------------------------------------------ text */
export const F = (w, s) => `${s}px "Inter-${w}"`;
export const MONO = (w, s) => `${s}px "JBM-${w}"`;

export function setFont(ctx, font, ls = 0) {
  ctx.font = font;
  ctx.letterSpacing = `${ls}px`;
}
export function textW(ctx, s, font, ls = 0) {
  setFont(ctx, font, ls);
  const w = ctx.measureText(s).width;
  ctx.letterSpacing = '0px';
  return w;
}
export function text(ctx, s, x, y, { font = F(600, 24), color = '#fff', align = 'left', baseline = 'alphabetic', ls = 0, alpha = 1, maxW } = {}) {
  if (alpha <= 0) return 0;
  ctx.save();
  setFont(ctx, font, ls);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.globalAlpha *= alpha;
  if (maxW) ctx.fillText(s, x, y, maxW); else ctx.fillText(s, x, y);
  const w = ctx.measureText(s).width;
  ctx.restore();
  return w;
}
/** largest size ≤ max at which `s` fits in `maxW` */
export function fitSize(ctx, s, weight, max, maxW, ls = 0) {
  const w = textW(ctx, s, F(weight, max), ls * max / 100);
  return w <= maxW ? max : Math.floor((max * maxW) / w);
}
/** greedy word wrap */
export function wrap(ctx, s, font, maxW, ls = 0) {
  setFont(ctx, font, ls);
  const words = s.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const tryS = cur ? cur + ' ' + w : w;
    if (ctx.measureText(tryS).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tryS;
  }
  if (cur) lines.push(cur);
  ctx.letterSpacing = '0px';
  return lines;
}
export function para(ctx, s, x, y, { font, color, lh, maxW, alpha = 1, ls = 0, align = 'left' }) {
  const lines = wrap(ctx, s, font, maxW, ls);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lh, { font, color, alpha, ls, align }));
  return lines.length;
}

/**
 * Masked per-word reveal (words rise out of a clip box).
 * words: [{ t, c?, at? }]; returns word boxes for decorations.
 */
export function revealWords(ctx, words, x, y, t, t0, o = {}) {
  const { size = 100, weight = 800, ls = 0, stagger = 0.07, dur = 0.55, color = '#fff', align = 'left', ease = E.outExpo, shadow, measureOnly = false } = o;
  const font = F(weight, size);
  setFont(ctx, font, ls);
  const space = ctx.measureText(' ').width + (o.extraSpace || 0);
  const widths = words.map((w) => ctx.measureText(w.t).width);
  const total = widths.reduce((a, b) => a + b, 0) + space * (words.length - 1);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const boxes = [];
  words.forEach((w, i) => {
    const st = w.at ?? t0 + i * stagger;
    const p = clamp((t - st) / dur);
    const e = ease(p);
    if (p > 0 && !measureOnly) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - size * 0.15, y - size * 1.1, widths[i] + size * 0.4, size * 1.45);
      ctx.clip();
      setFont(ctx, font, ls);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.globalAlpha *= Math.min(1, p * 3);
      if (shadow) { ctx.shadowColor = shadow.color; ctx.shadowBlur = shadow.blur; }
      ctx.fillStyle = w.c || color;
      ctx.fillText(w.t, cx, y + (1 - e) * size * 1.15);
      ctx.restore();
    }
    boxes.push({ x: cx, w: widths[i], y, p: e, raw: p, st, word: w });
    cx += widths[i] + space;
  });
  ctx.letterSpacing = '0px';
  return { total, boxes, left: boxes[0]?.x ?? x };
}

/** characters scramble then lock in (glitch reveal) */
const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&@$';
export function scrambleText(ctx, s, x, y, t, t0, { font, color = '#fff', dur = 0.5, ls = 0, align = 'left', seed = 7 } = {}) {
  const tau = t - t0;
  if (tau <= 0) return;
  const r = rng(seed + Math.floor(tau * 30));
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const lock = (i / s.length) * dur * 0.8 + dur * 0.2;
    out += tau >= lock || s[i] === ' ' ? s[i] : GLYPHS[Math.floor(r() * GLYPHS.length)];
  }
  text(ctx, out, x, y, { font, color, ls, align, alpha: clamp(tau / 0.12) });
}

/* ----------------------------------------------------------------- icons */
export function icon(ctx, name, cx, cy, size, color, { lw = 2, alpha = 1, fill = null } = {}) {
  const d = ICONS[name];
  if (!d || alpha <= 0) return;
  const s = size / 24;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(s, s);
  if (fill) { ctx.fillStyle = fill; ctx.fill(P2D(d)); }
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(P2D(d));
  ctx.restore();
}

/** progressive polyline (for hand-drawn checks, crosses, underlines) */
export function polyProgress(ctx, pts, p) {
  if (p <= 0) return;
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    segs.push(l);
    total += l;
  }
  let remain = total * clamp(p);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length && remain > 0; i++) {
    const l = segs[i - 1];
    const k = Math.min(1, remain / l);
    ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k));
    remain -= l;
  }
  ctx.stroke();
}

export function sampleCubic(p0, p1, p2, p3, n = 40) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return pts;
}
export function pointOnPoly(pts, p) {
  const n = pts.length - 1;
  const f = clamp(p) * n;
  const i = Math.min(n - 1, Math.floor(f));
  const k = f - i;
  return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)];
}

export function drawCheck(ctx, x, y, s, color, lw, p = 1) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  polyProgress(ctx, [[x - s * 0.36, y + s * 0.02], [x - s * 0.1, y + s * 0.3], [x + s * 0.4, y - s * 0.3]], p);
  ctx.restore();
}
export function drawCross(ctx, x, y, s, color, lw, p = 1) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  const a = s * 0.34;
  polyProgress(ctx, [[x - a, y - a], [x + a, y + a]], clamp(p * 2));
  polyProgress(ctx, [[x + a, y - a], [x - a, y + a]], clamp(p * 2 - 1));
  ctx.restore();
}

/* ------------------------------------------------------------- particles */
const SPARK = 'M12 0C13 8 16 11 24 12 16 13 13 16 12 24 11 16 8 13 0 12 8 11 11 8 12 0Z';
export function sparkle(ctx, x, y, size, color, rot = 0, alpha = 1) {
  if (alpha <= 0 || size <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(size / 24, size / 24);
  ctx.translate(-12, -12);
  ctx.fillStyle = color;
  ctx.fill(P2D(SPARK));
  ctx.restore();
}

export function burst(ctx, x, y, t, t0, o = {}) {
  const { n = 14, seed = 1, colors = ['#FFC933'], speed = [260, 640], life = 0.9, size = [5, 11], gravity = 500, shape = 'circle', spread = TAU, angle = -Math.PI / 2, drag = 2.2 } = o;
  const tau = t - t0;
  if (tau < 0 || tau > life) return;
  const r = rng(seed);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const a = angle + (r() - 0.5) * spread;
    const v = lerp(speed[0], speed[1], r());
    const sz = lerp(size[0], size[1], r());
    const col = colors[Math.floor(r() * colors.length)];
    const rot0 = r() * TAU;
    const lifeI = life * lerp(0.6, 1, r());
    if (tau > lifeI) continue;
    const d = (v / drag) * (1 - Math.exp(-drag * tau));
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d + 0.5 * gravity * tau * tau;
    const fade = 1 - tau / lifeI;
    const s = sz * (0.35 + 0.65 * fade);
    ctx.globalAlpha = clamp(fade * 1.4);
    if (shape === 'sparkle') sparkle(ctx, px, py, s * 2.2, col, rot0 + tau * 3);
    else if (shape === 'rect') {
      ctx.save(); ctx.translate(px, py); ctx.rotate(rot0 + tau * 8); ctx.fillStyle = col; ctx.fillRect(-s, -s * 0.5, s * 2, s); ctx.restore();
    } else circle(ctx, px, py, s, col);
  }
  ctx.restore();
}

/** falling confetti sheet */
export function confetti(ctx, t, t0, { n = 140, seed = 3, colors, life = 3.4, area = [0, W] } = {}) {
  const tau = t - t0;
  if (tau < 0 || tau > life) return;
  const r = rng(seed);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const x0 = lerp(area[0], area[1], r());
    const vy = lerp(-900, -300, r());
    const vx = lerp(-260, 260, r());
    const g = 1100;
    const delay = r() * 0.25;
    const tt = tau - delay;
    if (tt < 0) continue;
    const drag = 1.6;
    const x = x0 + (vx / drag) * (1 - Math.exp(-drag * tt)) + Math.sin(tt * lerp(3, 6, r()) + i) * 24;
    const yy = H + 40 + (vy / drag) * (1 - Math.exp(-drag * tt)) + 0.5 * g * tt * tt * 0.35;
    const y = yy - (H + 40) + lerp(-60, H * 0.15, r());
    const col = colors[Math.floor(r() * colors.length)];
    const w = lerp(10, 20, r()), h = lerp(6, 12, r());
    const spin = tt * lerp(4, 10, r()) + i;
    ctx.globalAlpha = clamp((life - tau) / 0.6);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    ctx.scale(1, Math.cos(spin * 1.3));
    ctx.fillStyle = col;
    if (i % 3 === 0) { ctx.beginPath(); ctx.arc(0, 0, h * 0.6, 0, TAU); ctx.fill(); } else ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }
  ctx.restore();
}

/* --------------------------------------------------------- backgrounds */
const patternCache = new Map();
export function dotPattern(ctx, spacing, r, color) {
  const key = `${spacing}|${r}|${color}`;
  let pat = patternCache.get(key);
  if (!pat) {
    const c = makeCanvas(spacing, spacing);
    const g = c.getContext('2d');
    g.fillStyle = color;
    g.beginPath();
    g.arc(spacing / 2, spacing / 2, r, 0, TAU);
    g.fill();
    pat = { canvas: c, pattern: null };
    patternCache.set(key, pat);
  }
  return ctx.createPattern(pat.canvas, 'repeat');
}
export function dots(ctx, { spacing = 40, r = 1.6, color = 'rgba(255,255,255,.08)', ox = 0, oy = 0, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(ox % spacing, oy % spacing);
  ctx.fillStyle = dotPattern(ctx, spacing, r, color);
  ctx.fillRect(-spacing, -spacing, W + spacing * 2, H + spacing * 2);
  ctx.restore();
}

export function vGrad(ctx, c1, c2, x = 0, y = 0, w = W, h = H) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

export function stars(ctx, t, { n = 120, seed = 9, color = '#ffffff', alpha = 0.8, area = [0, 0, W, H] } = {}) {
  const r = rng(seed);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const x = area[0] + r() * area[2];
    const y = area[1] + r() * area[3];
    const s = lerp(0.6, 2.2, r() ** 2);
    const tw = 0.5 + 0.5 * Math.sin(t * lerp(1, 3.2, r()) + r() * TAU);
    ctx.globalAlpha = alpha * lerp(0.25, 1, tw) * lerp(0.4, 1, r());
    circle(ctx, x, y, s, color);
  }
  ctx.restore();
}

/** soft drifting colour fields */
export function blobs(ctx, t, list) {
  for (const b of list) {
    const x = b.x + Math.sin(t * (b.f || 0.3) + (b.ph || 0)) * (b.ax || 40);
    const y = b.y + Math.cos(t * (b.f || 0.3) * 0.8 + (b.ph || 0)) * (b.ay || 30);
    glow(ctx, x, y, b.r, b.c, b.a ?? 0.4);
  }
}

/* --------------------------------------------------------------- widgets */
export function pill(ctx, label, x, y, { font = F(700, 24), h = 48, padX = 22, bg = '#fff', color = '#0F172A', border, iconName, iconColor, iconSize = 22, align = 'left', alpha = 1, ls = 0, shadow } = {}) {
  const tw = textW(ctx, label, font, ls);
  const iw = iconName ? iconSize + 10 : 0;
  const w = tw + padX * 2 + iw;
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  if (alpha <= 0) return { x: x0, w, h };
  ctx.save();
  ctx.globalAlpha *= alpha;
  fillRR(ctx, x0, y, w, h, h / 2, bg, shadow);
  if (border) strokeRR(ctx, x0, y, w, h, h / 2, border, 2);
  if (iconName) icon(ctx, iconName, x0 + padX + iconSize / 2, y + h / 2, iconSize, iconColor || color, { lw: 2.4 });
  text(ctx, label, x0 + padX + iw, y + h / 2 + 1, { font, color, baseline: 'middle', ls });
  ctx.restore();
  return { x: x0, w, h };
}

export function cursor(ctx, x, y, { alpha = 1, scale = 1, press = 0 } = {}) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  const s = scale * (1 - press * 0.12);
  ctx.scale(s, s);
  ctx.shadowColor = 'rgba(0,0,0,.35)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(0, 30); ctx.lineTo(7.5, 23); ctx.lineTo(12.5, 34.5); ctx.lineTo(18, 32);
  ctx.lineTo(13, 21); ctx.lineTo(23, 21); ctx.closePath();
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

export function ripple(ctx, x, y, t, t0, { color = '#fff', r = 60, life = 0.5, lw = 4 } = {}) {
  const tau = t - t0;
  if (tau < 0 || tau > life) return;
  const p = tau / life;
  ctx.save();
  ctx.globalAlpha = (1 - p) * 0.9;
  ctx.strokeStyle = color;
  ctx.lineWidth = lw * (1 - p) + 1;
  ctx.beginPath();
  ctx.arc(x, y, r * E.outCubic(p), 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** simple stacked fraction; returns its width */
export function frac(ctx, num, den, x, y, size, color, { weight = 700, mono = false } = {}) {
  const font = mono ? MONO(weight, size) : F(weight, size);
  const w = Math.max(textW(ctx, num, font), textW(ctx, den, font)) + size * 0.3;
  text(ctx, num, x + w / 2, y - size * 0.18, { font, color, align: 'center' });
  text(ctx, den, x + w / 2, y + size * 0.86, { font, color, align: 'center' });
  ctx.save();
  ctx.fillStyle = color;
  ctx.fillRect(x, y + size * 0.02, w, Math.max(2, size * 0.07));
  ctx.restore();
  return w;
}
/** formula built from strings and {n,d} fractions, vertically centred on y */
export function formula(ctx, parts, x, y, size, color, o = {}) {
  let cx = x;
  const font = F(o.weight || 700, size);
  const total = parts.reduce((acc, p) => acc + (typeof p === 'string' ? textW(ctx, p, font) : Math.max(textW(ctx, p.n, font), textW(ctx, p.d, font)) + size * 0.3), 0);
  if (o.align === 'center') cx = x - total / 2;
  for (const p of parts) {
    if (typeof p === 'string') {
      text(ctx, p, cx, y + size * 0.36, { font, color: o.colors?.[p] || color });
      cx += textW(ctx, p, font);
    } else {
      cx += frac(ctx, p.n, p.d, cx, y - size * 0.05, size * 0.82, p.c || color, { weight: o.weight || 700 });
    }
  }
  return total;
}

/* --------------------------------------------------------------- grading */
let grainTile = null;
export function grain(ctx, alpha = 0.035) {
  if (!grainTile) {
    const c = makeCanvas(256, 256);
    const g = c.getContext('2d');
    const id = g.createImageData(256, 256);
    const r = rng(1234);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = 128 + (r() - 0.5) * 255;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
      id.data[i + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    grainTile = c;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(grainTile, 'repeat');
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

export function vignette(ctx, strength = 0.32) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 1.05);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
