/**
 * The 60-second School-Connect film: scene list, transitions and finishing.
 * renderFrame(ctx, t) draws one 1920×1080 frame at time t (seconds).
 */
import { TL } from './timeline.gen.js';
import { W, H, E, clamp, lerp, makeCanvas, grain, vignette, glow, rgba } from './engine.js';
import s1 from './scenes/s1-coldopen.js';
import s2 from './scenes/s2-logo.js';
import s3 from './scenes/s3-cbt.js';
import s4 from './scenes/s4-loop.js';
import s5 from './scenes/s5-pyq.js';
import s6 from './scenes/s6-ai.js';
import s7 from './scenes/s7-revise.js';
import s8 from './scenes/s8-portals.js';
import s9 from './scenes/s9-cta.js';

export { TL };
const MODS = { coldopen: s1, logo: s2, cbt: s3, loop: s4, pyq: s5, ai: s6, revise: s7, portals: s8, cta: s9 };

export const SCENES = TL.scenes.map((s) => ({ ...s, dur: s.end - s.start, mod: MODS[s.id], sync: TL.sync[s.id], images: null }));

/** transition k joins scene k → k+1 around the cut (scene k+1 start) */
export const TRANS = [
  { type: 'circle', pre: 0.46, post: 0.14, x: 960, y: 520, colors: ['#FFC933'] },
  { type: 'zoom', pre: 0.3, post: 0.32 },
  { type: 'wipe', pre: 0.3, post: 0.32 },
  { type: 'circle', pre: 0.42, post: 0.14, x: 1690, y: 310, colors: ['#1E3A8A'] },
  { type: 'slide', pre: 0.3, post: 0.32 },
  { type: 'flash', pre: 0.3, post: 0.34 },
  { type: 'push', pre: 0.3, post: 0.32 },
  { type: 'circle', pre: 0.42, post: 0.14, x: 960, y: 600, colors: ['#FFC933'] },
];

export function setImages(images) { SCENES.forEach((s) => { s.images = images; }); }

let A = null, B = null, M = null, M2 = null;
function layers() {
  if (!A) { A = makeCanvas(W, H); B = makeCanvas(W, H); M = makeCanvas(W, H); M2 = makeCanvas(W, H); }
  return [A, B];
}

function drawScene(ctx, i, t) {
  const s = SCENES[i];
  ctx.save();
  s.mod.draw(ctx, t - s.start, s);
  ctx.restore();
}

/**
 * Whip-pan with real motion blur: the A|B strip is downscaled along the motion axis
 * (mipmapped → box filter) and stretched back, giving a smear proportional to speed.
 */
function smearPair(ctx, A, B, p, dur, axis) {
  const ease = E.inOutQuint;
  const e = ease(p);
  const d = 0.004;
  const speed = Math.abs(ease(clamp(p + d)) - ease(clamp(p - d))) / (2 * d); // de/dp
  const span = axis === 'x' ? W : H;
  const pxPerFrame = (speed * span) / (dur * TL.fps);
  const f = clamp((pxPerFrame * 0.55) / 2.2, 1, 64); // ~200° shutter; box(f) ⊛ upscale kernel ≈ 2.2f
  const off = -span * e;
  const place = (c) => {
    if (axis === 'x') { c.drawImage(A, off, 0); c.drawImage(B, off + W, 0); }
    else { c.drawImage(A, 0, off); c.drawImage(B, 0, off + H); }
  };
  if (f < 1.3) { place(ctx); return; }
  // progressive ≤2× reductions along the motion axis = exact box filtering with bilinear taps
  let tgt = M, oth = M2, cw = W, ch = H, rem = f, cur = null;
  while (rem > 1.0001) {
    const k = Math.min(2, rem);
    const c = tgt.getContext('2d');
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'low';
    const nw = axis === 'x' ? cw / k : cw, nh = axis === 'y' ? ch / k : ch;
    if (!cur) {
      c.setTransform(nw / W, 0, 0, nh / H, 0, 0);
      place(c);
      c.setTransform(1, 0, 0, 1, 0, 0);
    } else {
      c.drawImage(cur, 0, 0, cw, ch, 0, 0, nw, nh);
    }
    cur = tgt; cw = nw; ch = nh;
    [tgt, oth] = [oth, tgt];
    rem /= k;
  }
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(cur, 0, 0, cw, ch, 0, 0, W, H);
  ctx.restore();
}

function composite(ctx, tr, p, A, B) {
  const pc = tr.pre / (tr.pre + tr.post); // progress at the cut
  switch (tr.type) {
    case 'circle': {
      const q = clamp(p / pc);
      const R = Math.hypot(Math.max(tr.x, W - tr.x), Math.max(tr.y, H - tr.y)) + 20;
      ctx.drawImage(A, 0, 0);
      const n = tr.colors.length;
      tr.colors.forEach((c, k) => {
        const r = R * E.inOutCubic(clamp((q - k * 0.14) / (1 - n * 0.14)));
        if (r <= 0) return;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, r, 0, Math.PI * 2);
        ctx.fillStyle = c;
        ctx.fill();
      });
      const rb = R * E.inOutCubic(clamp((q - n * 0.14) / (1 - n * 0.14)));
      if (rb > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, rb, 0, Math.PI * 2);
        ctx.clip();
        const s = lerp(1.08, 1, E.outCubic(clamp((p - pc * 0.6) / (1 - pc * 0.6))));
        ctx.translate(tr.x, tr.y); ctx.scale(s, s); ctx.translate(-tr.x, -tr.y);
        ctx.drawImage(B, 0, 0);
        ctx.restore();
      }
      break;
    }
    case 'zoom': {
      const a = E.inCubic(clamp(p / 0.62));
      const b = E.outCubic(clamp((p - 0.38) / 0.62));
      ctx.fillStyle = '#0B1640';
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.globalAlpha = 1 - clamp((p - 0.3) / 0.4);
      const sa = 1 + 0.5 * a;
      ctx.translate(W / 2, H / 2); ctx.scale(sa, sa); ctx.translate(-W / 2, -H / 2);
      ctx.drawImage(A, 0, 0);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = clamp((p - 0.3) / 0.4);
      const sb = lerp(0.82, 1, b);
      ctx.translate(W / 2, H / 2); ctx.scale(sb, sb); ctx.translate(-W / 2, -H / 2);
      ctx.drawImage(B, 0, 0);
      ctx.restore();
      ctx.fillStyle = `rgba(255,255,255,${0.22 * Math.sin(p * Math.PI)})`;
      ctx.fillRect(0, 0, W, H);
      break;
    }
    case 'wipe': {
      const e = E.inOutCubic(p);
      const xb = lerp(-520, W + 520, e);
      ctx.drawImage(A, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-10, -10); ctx.lineTo(xb + 260, -10); ctx.lineTo(xb - 260, H + 10); ctx.lineTo(-10, H + 10); ctx.closePath();
      ctx.clip();
      ctx.drawImage(B, 0, 0);
      ctx.restore();
      const band = (off, w, col) => {
        ctx.beginPath();
        ctx.moveTo(xb + 260 + off, -10); ctx.lineTo(xb + 260 + off + w, -10); ctx.lineTo(xb - 260 + off + w, H + 10); ctx.lineTo(xb - 260 + off, H + 10); ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
      };
      band(0, 120, '#FFC933');
      band(120, 26, '#FF6B57');
      break;
    }
    case 'slide': {
      smearPair(ctx, A, B, p, tr.pre + tr.post, 'x');
      break;
    }
    case 'push': {
      smearPair(ctx, A, B, p, tr.pre + tr.post, 'y');
      break;
    }
    case 'flash': {
      const w = Math.sin(clamp(p) * Math.PI);
      if (p < 0.5) ctx.drawImage(A, 0, 0);
      else {
        ctx.save();
        const s = lerp(1.06, 1, E.outCubic((p - 0.5) / 0.5));
        ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
        ctx.drawImage(B, 0, 0);
        ctx.restore();
      }
      glow(ctx, 900, 170, 1500 * (0.3 + w), '#E9E3FF', 0.9 * w);
      ctx.fillStyle = `rgba(245,243,255,${Math.pow(w, 2.2)})`;
      ctx.fillRect(0, 0, W, H);
      break;
    }
    default:
      ctx.drawImage(p < pc ? A : B, 0, 0);
  }
}

function vignetteAt(t) {
  const i = SCENES.findIndex((s) => t >= s.start && t < s.end);
  return SCENES[Math.max(0, i)].mod.vignette ?? 0.3;
}

export function renderFrame(ctx, t) {
  t = clamp(t, 0, TL.duration - 1e-6);
  let drawn = false;
  for (let k = 0; k < TRANS.length; k++) {
    const cut = SCENES[k + 1].start;
    const tr = TRANS[k];
    if (t >= cut - tr.pre && t < cut + tr.post) {
      const p = (t - (cut - tr.pre)) / (tr.pre + tr.post);
      const [la, lb] = layers();
      drawScene(la.getContext('2d'), k, t);
      drawScene(lb.getContext('2d'), k + 1, t);
      ctx.save();
      composite(ctx, tr, p, la, lb);
      ctx.restore();
      drawn = true;
      break;
    }
  }
  if (!drawn) {
    const i = SCENES.findIndex((s) => t >= s.start && t < s.end);
    drawScene(ctx, i, t);
  }
  vignette(ctx, vignetteAt(t));
  grain(ctx, 0.04);
  // fade from black at the very start
  if (t < 0.25) {
    ctx.fillStyle = `rgba(0,0,0,${1 - t / 0.25})`;
    ctx.fillRect(0, 0, W, H);
  }
}

/** every sound-design cue, in absolute seconds */
export function allCues() {
  const out = [];
  SCENES.forEach((s) => {
    for (const c of s.mod.cues?.(s) || []) out.push({ ...c, t: +(s.start + c.t).toFixed(3), scene: s.id });
  });
  TRANS.forEach((tr, k) => {
    const cut = SCENES[k + 1].start;
    const start = cut - tr.pre;
    if (tr.type === 'circle') out.push({ t: start, type: 'whoosh', dur: tr.pre + 0.1, gain: 0.45, scene: 'transition' });
    else if (tr.type === 'flash') out.push({ t: start, type: 'whoosh', dur: 0.55, gain: 0.35, bright: true, scene: 'transition' });
    else out.push({ t: start, type: 'whoosh', dur: tr.pre + tr.post, gain: 0.5, pan: tr.type === 'slide' ? 1 : 0, scene: 'transition' });
  });
  return out.sort((a, b) => a.t - b.t);
}
