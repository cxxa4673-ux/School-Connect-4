/**
 * School-Connect brand kit, lifted from public/landing.html:
 * palette, graduation-cap mark, the owl mascot, the hero's organic shapes,
 * the pencil / rocket / book-stack doodles and the blob photo mask.
 */
import { P2D, W, H, F, MONO, E, P, clamp, lerp, text, textW, rr, fillRR, circle, TAU, rgba, revealWords } from './engine.js';

export const C = {
  blue: '#1E3A8A',
  navy: '#172554',
  ink: '#0F172A',
  night: '#050A1C',
  yellow: '#FFC933',
  yellowSoft: '#FFE9A3',
  amber: '#F2A900',
  pink: '#FFD3E2',
  cyan: '#4FC3F7',
  lav: '#B7A8F2',
  lavSoft: '#D6CCFA',
  coral: '#FF6B57',
  red: '#E8472F',
  green: '#22C55E',
  greenDeep: '#15803D',
  sky: '#DBEAFE',
  sky2: '#BFDBFE',
  paper: '#F1F5F9',
  slate: '#64748B',
  white: '#FFFFFF',
};

/* ------------------------------------------------------------- the mark */
const CAP = 'M12 2L1 7l11 5 9-4.09V17h2V7L12 2zm-8.2 8.7L12 14.3l8.2-3.6-2.2 6.7c-.3.9-1.2 1.6-2.2 1.6H8.2c-1 0-1.9-.7-2.2-1.6L3.8 10.7z';
export function drawCap(ctx, cx, cy, size, color = C.yellow, { glowColor, glowBlur = 0, rot = 0 } = {}) {
  const s = size / 22;
  ctx.save();
  ctx.translate(cx, cy);
  if (rot) ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.translate(-12, -10.5);
  if (glowColor) { ctx.shadowColor = glowColor; ctx.shadowBlur = glowBlur / s; }
  ctx.fillStyle = color;
  ctx.fill(P2D(CAP));
  ctx.restore();
}

/** logo lockup: cap + wordmark. Returns geometry. */
export function lockupMetrics(ctx, size) {
  const font = F(800, size);
  const ls = -size * 0.025;
  const tw = textW(ctx, 'School-Connect', font, ls);
  const cap = size * 1.18;
  const gap = size * 0.26;
  return { font, ls, tw, cap, gap, total: cap + gap + tw };
}
export function drawLockup(ctx, x, cy, size, { color = '#fff', capColor = C.yellow, align = 'left', alpha = 1 } = {}) {
  const m = lockupMetrics(ctx, size);
  const x0 = align === 'center' ? x - m.total / 2 : x;
  ctx.save();
  ctx.globalAlpha *= alpha;
  drawCap(ctx, x0 + m.cap / 2, cy - size * 0.02, m.cap, capColor);
  text(ctx, 'School-Connect', x0 + m.cap + m.gap, cy + size * 0.36, { font: m.font, color, ls: m.ls });
  ctx.restore();
  return { ...m, x0 };
}

/** small corner bug used on the feature scenes */
export function bug(ctx, color = '#fff', alpha = 0.9) {
  const size = 26;
  const m = lockupMetrics(ctx, size);
  drawLockup(ctx, W - 110 - m.total, 92, size, { color, capColor: color === '#fff' ? C.yellow : C.blue, alpha });
}

/** "01 — LABEL" eyebrow with a growing accent bar */
export function eyebrow(ctx, x, y, idx, label, color, t, t0 = 0, { align = 'left', textColor } = {}) {
  const p = P(t, t0, 0.6, E.outExpo);
  if (p <= 0) return;
  const font = MONO(700, 22);
  const s = `${idx}  /  ${label}`;
  const tw = textW(ctx, s, font, 4);
  const barW = 46 * p;
  const total = 46 + 18 + tw;
  const x0 = align === 'center' ? x - total / 2 : x;
  ctx.save();
  fillRR(ctx, x0, y - 9, barW, 6, 3, color);
  ctx.beginPath();
  ctx.rect(x0 + 64, y - 30, tw * p + 10, 50);
  ctx.clip();
  text(ctx, s, x0 + 64 - (1 - p) * 30, y, { font, color: textColor || color, ls: 4, baseline: 'middle', alpha: p });
  ctx.restore();
}

/** multi-line masked headline. lines: [[{t,c?,at?}...], ...] */
export function headline(ctx, lines, x, y, t, t0, { size = 96, lh = 1.06, color = '#fff', align = 'left', stagger = 0.07, lineDelay = 0.16, ls = -0.028, weight = 800 } = {}) {
  const out = [];
  lines.forEach((words, i) => {
    out.push(revealWords(ctx, words, x, y + i * size * lh, t, t0 + i * lineDelay, { size, weight, color, align, stagger, ls: ls * size }));
  });
  return out;
}

/** yellow highlighter swipe behind a word box */
export function marker(ctx, x, y, w, h, p, color = C.yellow, skew = -0.08) {
  if (p <= 0) return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  const ww = w * E.outCubic(clamp(p));
  ctx.moveTo(x, y + h * 0.1);
  ctx.lineTo(x + ww, y);
  ctx.lineTo(x + ww + h * skew, y + h);
  ctx.lineTo(x + h * skew, y + h * 0.95);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** hand-drawn underline swoosh */
export function swoosh(ctx, x, y, w, p, color = C.yellow, lw = 10) {
  if (p <= 0) return;
  const pts = [];
  for (let i = 0; i <= 30; i++) {
    const k = i / 30;
    pts.push([x + w * k, y + Math.sin(k * Math.PI) * -w * 0.035 + k * 6]);
  }
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const n = Math.max(1, Math.floor(pts.length * clamp(p)));
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < n; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
  ctx.restore();
}

/* ---------------------------------------------------------- hero shapes */
const PINK = 'M1440 0H1020C1090 110 1040 220 1150 320C1260 420 1360 400 1440 500Z';
const WAVE = 'M-60 560C140 470 320 600 480 690L480 820L-60 820Z';
/** organic background of the landing hero, `p` = 0..1 entrance per element */
export function heroShapes(ctx, t, p = {}, { pinkScale = 1 } = {}) {
  const k = 1.35, ox = -12;
  const pp = (v) => (v === undefined ? 1 : v);
  const bob = (ph) => Math.sin(t * 1.1 + ph) * 8;
  ctx.save();
  // pink blob (slides from top-right)
  const pk = pp(p.pink);
  if (pk > 0) {
    ctx.save();
    ctx.translate((1 - pk) * 420, -(1 - pk) * 420 + bob(0) * 0.5);
    ctx.translate(W, 0);
    ctx.scale(pinkScale, pinkScale);
    ctx.translate(-W, 0);
    ctx.translate(ox, 0);
    ctx.scale(k, k);
    ctx.fillStyle = C.pink;
    ctx.fill(P2D(PINK));
    ctx.restore();
  }
  const wv = pp(p.wave);
  if (wv > 0) {
    ctx.save();
    ctx.translate(0, (1 - wv) * 380);
    ctx.translate(ox, 0);
    ctx.scale(k, k);
    ctx.fillStyle = C.navy;
    ctx.fill(P2D(WAVE));
    ctx.restore();
  }
  const dots = [
    { x: 1290, y: 660, r: 64, c: C.cyan, key: 'cyan', ph: 1 },
    { x: 960, y: 86, r: 18, c: C.yellow, key: 'yellow', ph: 2 },
    { x: 520, y: 60, r: 9, c: C.lav, key: 'lav', ph: 3 },
  ];
  for (const d of dots) {
    const v = pp(p[d.key]);
    if (v <= 0) continue;
    circle(ctx, ox + d.x * k, d.y * k + bob(d.ph), d.r * k * v, d.c);
  }
  ctx.restore();
}

/** CSS border-radius blob, e.g. "58% 42% 54% 46% / 52% 56% 44% 48%" */
export function blobPath(ctx, x, y, w, h, rx = [0.58, 0.42, 0.54, 0.46], ry = [0.52, 0.56, 0.44, 0.48]) {
  const [tlx, trx, brx, blx] = rx.map((v) => v * w);
  const [tly, try_, bry, bly] = ry.map((v) => v * h);
  ctx.beginPath();
  ctx.moveTo(x + tlx, y);
  ctx.lineTo(x + w - trx, y);
  ctx.ellipse(x + w - trx, y + try_, trx, try_, 0, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - bry);
  ctx.ellipse(x + w - brx, y + h - bry, brx, bry, 0, 0, Math.PI / 2);
  ctx.lineTo(x + blx, y + h);
  ctx.ellipse(x + blx, y + h - bly, blx, bly, 0, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + tly);
  ctx.ellipse(x + tlx, y + tly, tlx, tly, 0, Math.PI, Math.PI * 1.5);
  ctx.closePath();
}

/* ---------------------------------------------------------------- mascot */
const OWL = {
  feet: 'M52 176h22l-4 10H56zM86 176h22l-4 10H90z',
  wingL: 'M26 108C8 128 14 156 36 162C40 142 38 122 26 108Z',
  wingR: 'M134 108C152 128 146 156 124 162C120 142 122 122 134 108Z',
  beak: 'M72 114H88L80 130Z',
  board: 'M80 14L138 38L80 58L22 38Z',
  capBase: 'M48 50V66C62 76 98 76 112 66V50L80 62Z',
  feathers: 'M64 142q6 6 12 0M82 142q6 6 12 0M73 158q6 6 12 0',
};
/** the landing-page owl. x,y = feet centre. */
export function owl(ctx, x, y, scale, t, { blink = 0, wing = 0, look = [0, 0], tassel = 0, squash = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * (1 + squash * 0.06), scale * (1 - squash * 0.06));
  ctx.translate(-80, -186);
  ctx.fillStyle = C.coral;
  ctx.fill(P2D(OWL.feet));
  ctx.beginPath(); ctx.ellipse(80, 116, 56, 64, 0, 0, TAU); ctx.fillStyle = C.yellow; ctx.fill();
  ctx.beginPath(); ctx.ellipse(80, 136, 34, 42, 0, 0, TAU); ctx.fillStyle = C.yellowSoft; ctx.fill();
  for (const [d, px, dir] of [[OWL.wingL, 26, -1], [OWL.wingR, 134, 1]]) {
    ctx.save();
    ctx.translate(px, 108);
    ctx.rotate(dir * wing * 0.5);
    ctx.translate(-px, -108);
    ctx.fillStyle = C.amber;
    ctx.fill(P2D(d));
    ctx.restore();
  }
  const ey = 1 - clamp(blink);
  for (const ex of [58, 102]) {
    ctx.save();
    ctx.translate(ex, 98);
    ctx.scale(1, Math.max(0.08, ey));
    circle(ctx, 0, 0, 22, '#fff');
    circle(ctx, 2 * Math.sign(80 - ex) * -1 + look[0], 2 + look[1], 10, C.navy);
    circle(ctx, 6 * (ex < 80 ? 1 : 1) + look[0], -2 + look[1], 3.5, '#fff');
    ctx.restore();
  }
  ctx.fillStyle = C.coral;
  ctx.fill(P2D(OWL.beak));
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke(P2D(OWL.feathers));
  ctx.fillStyle = C.navy;
  ctx.fill(P2D(OWL.capBase));
  ctx.fillStyle = C.blue;
  ctx.fill(P2D(OWL.board));
  ctx.save();
  ctx.translate(132, 40);
  ctx.rotate(tassel);
  ctx.strokeStyle = C.coral;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 28); ctx.stroke();
  circle(ctx, 0, 32, 5, C.coral);
  ctx.restore();
  ctx.restore();
}

/* ---------------------------------------------------------------- doodles */
export function pencil(ctx, x, y, scale, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.translate(-60, -20);
  const R = (x0, y0, w, h, r, c) => { rr(ctx, x0, y0, w, h, r); ctx.fillStyle = c; ctx.fill(); };
  R(22, 8, 62, 24, 3, C.yellow);
  R(22, 8, 62, 7, 0, '#FFE07A');
  ctx.fillStyle = '#F6D8B0'; ctx.beginPath(); ctx.moveTo(84, 8); ctx.lineTo(112, 20); ctx.lineTo(84, 32); ctx.fill();
  ctx.fillStyle = C.navy; ctx.beginPath(); ctx.moveTo(102, 16); ctx.lineTo(112, 20); ctx.lineTo(102, 24); ctx.fill();
  R(14, 8, 10, 24, 0, '#B8B3D6');
  R(4, 8, 12, 24, 4, '#FF8FAE');
  ctx.restore();
}

export function rocket(ctx, x, y, scale, rot, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.translate(-50, -70);
  ctx.fillStyle = C.coral;
  ctx.fill(P2D('M30 78L8 112l24-8z'));
  ctx.fill(P2D('M70 78l22 34-24-8z'));
  ctx.fillStyle = '#fff';
  ctx.fill(P2D('M50 6C72 28 78 70 70 102H30C22 70 28 28 50 6Z'));
  ctx.fillStyle = C.coral;
  ctx.fill(P2D('M50 6C60 16 66 26 69 40H31C34 26 40 16 50 6Z'));
  circle(ctx, 50, 66, 13, C.cyan);
  ctx.strokeStyle = C.blue; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(50, 66, 13, 0, TAU); ctx.stroke();
  const fl = 1 + Math.sin(t * 30) * 0.12;
  ctx.save();
  ctx.translate(50, 106);
  ctx.scale(1, fl);
  ctx.translate(-50, -106);
  ctx.fillStyle = C.yellow;
  ctx.fill(P2D('M38 106Q50 140 62 106Z'));
  ctx.restore();
  ctx.restore();
}

export function books(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const R = (x0, y0, w, h, r, c) => { rr(ctx, x0, y0, w, h, r); ctx.fillStyle = c; ctx.fill(); };
  R(8, 76, 114, 28, 7, C.coral);
  R(20, 83, 96, 6, 3, '#FFB3A8');
  R(18, 50, 94, 26, 7, C.yellow);
  R(30, 57, 76, 6, 3, C.yellowSoft);
  ctx.save();
  ctx.translate(65, 30); ctx.rotate(-8 * Math.PI / 180); ctx.translate(-65, -30);
  R(22, 24, 86, 26, 7, C.cyan);
  R(34, 31, 68, 6, 3, '#BFE9FF');
  ctx.restore();
  ctx.restore();
}
