// 0:52.5 — CTA: "Attempt one paper today. Fix what you missed tomorrow. School Connect. Start free."
import { W, H, E, P, clamp, lerp, glow, rgba, about, fillRR, circle, text, textW, F, MONO, icon, sparkle, confetti, burst, cursor, ripple, revealWords, drawCross, drawCheck } from '../engine.js';
import { C, drawLockup, lockupMetrics, heroShapes, blobPath, pencil, rocket, swoosh } from '../brand.js';

const IMG = { x: 1160, y: 268, s: 560 };

function chip(ctx, x, y, label, kind, alpha) {
  if (alpha <= 0) return;
  const font = F(800, 21);
  const w = textW(ctx, label, font) + 74;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = 'rgba(30,22,80,.22)';
  ctx.beginPath(); ctx.roundRect(x, y + 6, w, 52, 26); ctx.fill();
  fillRR(ctx, x, y, w, 52, 26, '#fff');
  const cx = x + 30, cy = y + 26;
  if (kind === 'x') { circle(ctx, cx, cy, 15, '#FFE3DE'); drawCross(ctx, cx, cy, 18, C.red, 3.4); }
  if (kind === 'ok') { circle(ctx, cx, cy, 15, '#DDF3FF'); drawCheck(ctx, cx, cy, 18, C.ink, 3.2); }
  if (kind === 'ai') { circle(ctx, cx, cy, 15, '#FFF1BF'); sparkle(ctx, cx, cy, 18, C.amber); }
  text(ctx, label, x + 56, y + 34, { font, color: C.ink });
  ctx.restore();
}

export default {
  id: 'cta',
  vignette: 0.28,
  draw(ctx, lt, S) {
    const ph = S.sync.phrases; // [attempt…, fix…, School Connect, Start free]
    const [p1, p2, tBrand, tFree] = ph;

    ctx.fillStyle = C.blue;
    ctx.fillRect(0, 0, W, H);
    glow(ctx, 520, 520, 900, '#3157C9', 0.5);
    heroShapes(ctx, lt, {
      pink: P(lt, -0.3, 0.9, E.outExpo),
      wave: P(lt, -0.25, 0.9, E.outExpo),
      cyan: P(lt, 0.25, 0.5, E.outBack),
      yellow: P(lt, 0.32, 0.5, E.outBack),
      lav: P(lt, 0.4, 0.5, E.outBack),
    }, { pinkScale: 0.9 });
    const tHit = 6.0; // final chord of the score (0:58.5)
    const bump = lt > tHit ? 0.014 * Math.exp(-(lt - tHit) / 0.16) : 0;
    const cam = 1.0 + 0.025 * E.inOutQuad(clamp(lt / S.dur)) + bump;
    ctx.save();
    about(ctx, 960, 540, { s: cam });

    // ---- hero photo in the landing-page blob
    const ip = P(lt, -0.12, 0.9, E.outBack);
    if (ip > 0) {
      const cx = IMG.x + IMG.s / 2, cy = IMG.y + IMG.s / 2;
      ctx.save();
      ctx.globalAlpha = clamp(ip * 2);
      about(ctx, cx, cy, { s: 0.7 + 0.3 * ip, r: (1 - ip) * 0.12 });
      ctx.save();
      about(ctx, cx + 10, cy + 6, { r: (-7 * Math.PI) / 180 + Math.sin(lt * 0.8) * 0.015 });
      blobPath(ctx, IMG.x - 2, IMG.y + 6, IMG.s + 30, IMG.s + 14, [0.55, 0.45, 0.52, 0.48], [0.48, 0.56, 0.44, 0.52]);
      ctx.fillStyle = C.yellow;
      ctx.fill();
      ctx.restore();
      ctx.save();
      blobPath(ctx, IMG.x, IMG.y, IMG.s, IMG.s);
      ctx.fillStyle = '#46399A';
      ctx.fill();
      ctx.clip();
      const img = S.images?.hero;
      if (img) {
        const zoom = 1.04 - 0.04 * clamp(lt / S.dur);
        const sw = 600 / zoom;
        ctx.drawImage(img, 450 - sw / 2, 300 - sw / 2, sw, sw, IMG.x, IMG.y, IMG.s, IMG.s);
      }
      ctx.restore();
      blobPath(ctx, IMG.x, IMG.y, IMG.s, IMG.s);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.restore();
    }
    pencil(ctx, 1712, 262 + Math.sin(lt * 1.4) * 8, 1.3 * P(lt, 0.5, 0.5, E.outBack), (28 * Math.PI) / 180);
    rocket(ctx, 1712, 846 + Math.sin(lt * 1.2 + 1) * 10, 0.95 * P(lt, 0.6, 0.5, E.outBack), (14 * Math.PI) / 180, lt);
    sparkle(ctx, 1196, 462, 30 * P(lt, 0.7, 0.4, E.outBack), '#fff', Math.sin(lt) * 0.2);
    sparkle(ctx, 1680, 650, 22 * P(lt, 0.8, 0.4, E.outBack), C.lav, -Math.sin(lt) * 0.2);
    const bob = (k) => Math.sin(lt * 1.3 + k * 2) * 9;
    chip(ctx, 1092, 318 + bob(0), 'Ray optics, missed', 'x', P(lt, 0.55, 0.4));
    chip(ctx, 1078, 772 + bob(1), 'Revise for 15 min', 'ok', P(lt, 0.7, 0.4));
    chip(ctx, 1560, 540 + bob(2), 'Ask Connect AI', 'ai', P(lt, 0.85, 0.4));

    // ---- headline, word-synced
    const size = 88, ls = -2.6;
    const w1 = [p1, p1 + 0.36, p1 + 0.54, p1 + 0.9];
    const w2 = [p2, p2 + 0.19, p2 + 0.36, p2 + 0.54, p2 + 0.78];
    revealWords(ctx, [{ t: 'Attempt', at: w1[0] - 0.06 }, { t: 'one', at: w1[1] - 0.06 }], 120, 256, lt, 0, { size, ls });
    revealWords(ctx, [{ t: 'paper', at: w1[2] - 0.06 }, { t: 'today.', at: w1[3] - 0.06 }], 120, 352, lt, 0, { size, ls });
    revealWords(ctx, [{ t: 'Fix', at: w2[0] - 0.06 }, { t: 'what', at: w2[1] - 0.06 }, { t: 'you', at: w2[2] - 0.06 }, { t: 'missed', at: w2[3] - 0.06 }], 120, 470, lt, 0, { size, ls });
    const r4 = revealWords(ctx, [{ t: 'tomorrow.', at: w2[4] - 0.06, c: C.yellow }], 120, 566, lt, 0, { size, ls });
    swoosh(ctx, 122, 594, r4.boxes[0].w - 20, P(lt, w2[4] + 0.35, 0.45, E.inOutQuad), C.yellow, 10);

    // ---- brand + button
    const bp = P(lt, tBrand - 0.12, 0.6, E.outBack);
    if (bp > 0) {
      const m = lockupMetrics(ctx, 54);
      ctx.save();
      about(ctx, 120 + m.total / 2, 686, { s: 0.7 + 0.3 * bp });
      ctx.globalAlpha = clamp(bp * 2);
      drawLockup(ctx, 120, 686, 54, { color: '#fff' });
      ctx.restore();
      const sh = lt - (tBrand + 0.35);
      if (sh > 0 && sh < 0.7) {
        const gx = lerp(80, 120 + m.total + 120, E.inOutQuad(sh / 0.7));
        glow(ctx, gx, 686, 120, '#FFFFFF', 0.25 * Math.sin((sh / 0.7) * Math.PI));
      }
    }
    const btn = P(lt, tBrand + 0.2, 0.55, E.outBack);
    if (btn > 0) {
      const bx = 120, by = 764, bw = 318, bh = 88;
      const press = Math.sin(clamp((lt - tFree - 0.02) / 0.18) * Math.PI);
      const breathe = lt > tFree + 0.3 ? 0.025 * Math.sin((lt - tFree) * 5) : 0;
      ctx.save();
      about(ctx, bx + bw / 2, by + bh / 2, { s: btn * (1 - 0.07 * press + breathe) });
      ctx.shadowColor = rgba(C.yellow, 0.55);
      ctx.shadowBlur = 30 + 20 * Math.sin(lt * 4);
      ctx.fillStyle = 'rgba(15,10,60,.35)';
      ctx.beginPath(); ctx.roundRect(bx, by + 8, bw, bh, bh / 2); ctx.fill();
      ctx.shadowBlur = 0;
      fillRR(ctx, bx, by, bw, bh, bh / 2, C.yellow);
      const sw = lt - (tFree + 0.25);
      if (sw > 0 && sw < 0.6) {
        ctx.save();
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, bh / 2); ctx.clip();
        const gx = lerp(bx - 80, bx + bw + 80, sw / 0.6);
        const g = ctx.createLinearGradient(gx - 60, 0, gx + 60, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.5, 'rgba(255,255,255,.75)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(bx, by, bw, bh);
        ctx.restore();
      }
      text(ctx, 'Start free', bx + 46, by + 57, { font: F(800, 36), color: C.ink, ls: -0.6 });
      icon(ctx, 'arrow-right', bx + bw - 54, by + bh / 2, 34, C.ink, { lw: 3 });
      ctx.restore();
      text(ctx, 'Google · Email · Mobile OTP', 470, 800, { font: F(700, 25), color: '#fff', alpha: P(lt, tBrand + 0.45, 0.5) });
      text(ctx, 'No institute needed.', 470, 836, { font: F(600, 23), color: C.sky2, alpha: P(lt, tBrand + 0.55, 0.5) });
      text(ctx, 'school-connect-4-bvtv.vercel.app', 122, 914, { font: MONO(700, 25), color: C.sky, alpha: P(lt, tFree - 0.1, 0.5), ls: 0.3 });
      ripple(ctx, bx + bw - 70, by + bh / 2 + 6, lt, tFree + 0.02, { color: '#fff', r: 90, life: 0.6, lw: 6 });
      burst(ctx, bx + bw / 2, by + bh / 2, lt, tFree + 0.06, { n: 22, seed: 91, colors: [C.yellow, '#fff', C.pink, C.cyan], speed: [300, 760], life: 1.0, size: [5, 11], gravity: 400, shape: 'sparkle' });
      const ca = P(lt, tFree - 0.55, 0.3) * (1 - P(lt, tFree + 0.9, 0.4));
      const k = E.inOutCubic(clamp((lt - (tFree - 0.55)) / 0.5));
      cursor(ctx, lerp(560, bx + bw - 70, k), lerp(980, by + bh / 2 + 6, k), { alpha: ca, scale: 1.3, press });
    }
    ctx.restore();

    // final hit: warm bloom + sparkles off the lockup
    const hp = lt - tHit;
    if (hp > 0 && hp < 1.2) glow(ctx, 330, 740, 620, C.yellow, 0.2 * Math.exp(-hp / 0.35));
    burst(ctx, 300, 690, lt, tHit, { n: 18, seed: 97, colors: [C.yellow, '#fff', C.cyan, C.pink], speed: [220, 560], life: 1.1, size: [4, 9], gravity: 140, shape: 'sparkle' });
    confetti(ctx, lt, 0.05, { n: 150, seed: 5, colors: [C.yellow, C.pink, C.cyan, C.lav, C.coral, '#fff'], life: 3.6 });
  },
  cues(S) {
    const [, , tBrand, tFree] = S.sync.phrases;
    return [
      { t: 0.04, type: 'confetti', gain: 0.4 },
      { t: 0.1, type: 'swoosh', dur: 0.6, gain: 0.25, pan: 0.5 },
      ...[0.55, 0.7, 0.85].map((t, i) => ({ t, type: 'pop', midi: 76 + i * 3, gain: 0.2, pan: 0.5 })),
      { t: tBrand - 0.1, type: 'shimmer', gain: 0.32 },
      { t: tBrand + 0.2, type: 'pop', midi: 74, gain: 0.3, pan: -0.5 },
      { t: tFree, type: 'click', gain: 0.55, pan: -0.5 },
      { t: tFree + 0.06, type: 'success', gain: 0.4, pan: -0.4 },
    ];
  },
};
