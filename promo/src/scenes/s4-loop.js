// 0:18.5 — the mistake loop: wrong answers fly into tomorrow's revision list
import { W, H, E, P, clamp, lerp, pulse, glow, rgba, about, dots, blobs, rr, fillRR, strokeRR, circle, text, textW, F, MONO, icon, burst, pill, drawCross, drawCheck } from '../engine.js';
import { C, eyebrow, headline, marker, owl, bug } from '../brand.js';

const WRONG = [2, 5, 9, 14, 18, 23];
const ROW_OF = [0, 1, 0, 2, 1, 3];
const ROWS = [
  { name: 'Ray optics', sub: 'Physics', ic: 'atom', col: C.cyan },
  { name: 'Chemical kinetics', sub: 'Chemistry', ic: 'flask-conical', col: C.lav },
  { name: 'Laws of motion', sub: 'Physics', ic: 'atom', col: C.cyan },
  { name: 'Coordination compounds', sub: 'Chemistry', ic: 'flask-conical', col: C.lav },
];
const GX = 155, GY = 580, CELL = 54, GAP = 10;
const LX = 1000, LY = 150, LW = 800, LH = 520;
const rowY = (i) => LY + 118 + i * 96;
const cellXY = (n) => {
  const i = n - 1;
  return [GX + (i % 10) * (CELL + GAP) + CELL / 2, GY + Math.floor(i / 10) * (CELL + GAP) + CELL / 2];
};
const flipAt = (k) => 0.35 + k * 0.16;

export default {
  id: 'loop',
  vignette: 0.1,
  draw(ctx, lt, S) {
    const ph = S.sync.phrases; // [0.3, lands, automatically, revise, test again]
    const T0 = ph[1] + 0.05;
    const tokenAt = (k) => T0 + k * 0.13;
    const landAt = (k) => tokenAt(k) + 0.55;
    const tRev = ph[3], tTest = ph[4];

    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, W, H);
    blobs(ctx, lt, [
      { x: 1720, y: 980, r: 560, c: C.pink, a: 0.55, f: 0.4 },
      { x: 180, y: 120, r: 480, c: C.cyan, a: 0.3, f: 0.35, ph: 1 },
      { x: 860, y: 1040, r: 520, c: C.lavSoft, a: 0.45, f: 0.3, ph: 2 },
      { x: 1500, y: 90, r: 420, c: C.yellow, a: 0.28, f: 0.45, ph: 3 },
    ]);
    dots(ctx, { spacing: 38, r: 1.6, color: 'rgba(100,116,139,0.18)', ox: lt * 6 });
    bug(ctx, C.blue, P(lt, 0.3, 0.5) * 0.9);

    // headline
    eyebrow(ctx, 120, 205, '02', 'THE MISTAKE LOOP', C.blue, lt, 0.05);
    const hl = headline(ctx, [[{ t: 'Wrong', c: C.red }, { t: 'today.' }], [{ t: 'Right', c: C.blue }, { t: 'tomorrow.' }]], 120, 318, lt, 0.1, { size: 96, color: C.ink, measureOnly: false });
    // highlighter behind line 2 (drawn first so it sits under the words)
    const l2 = hl[1];
    const mw = l2.total + 28;
    const mp = P(lt, ph[1] + 0.1, 0.45, E.inOutCubic);
    if (mp > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      marker(ctx, 106, 318 + 102 - 82, mw, 100, mp, C.yellow, -0.06);
      ctx.restore();
    }

    // ---- practice sheet
    const sheetIn = P(lt, -0.05, 0.8, E.outExpo);
    ctx.save();
    ctx.globalAlpha = clamp(sheetIn * 1.6);
    ctx.translate(0, (1 - sheetIn) * 80);
    fillRR(ctx, 120, 488, 700, 448, [10, 34, 34, 34], '#fff', { color: 'rgba(15,23,42,.13)', blur: 46, y: 20 });
    text(ctx, 'Practice sheet', 156, 545, { font: F(800, 30), color: C.ink, ls: -0.5 });
    const wrongNow = WRONG.filter((_, k) => lt >= flipAt(k) + 0.09).length;
    pill(ctx, `${wrongNow} wrong`, 784, 518, { font: F(800, 18), h: 38, padX: 16, bg: wrongNow ? '#FFE3DE' : '#F1F5F9', color: wrongNow ? C.red : C.slate, align: 'right' });
    for (let n = 1; n <= 30; n++) {
      const [cx, cy] = cellXY(n);
      const k = WRONG.indexOf(n);
      const fp = k >= 0 ? clamp((lt - flipAt(k)) / 0.18) : 0;
      const flip = Math.abs(Math.cos(fp * Math.PI));
      const isWrong = fp >= 0.5;
      const pop = k >= 0 ? Math.sin(clamp((lt - flipAt(k) - 0.18) / 0.2) * Math.PI) * 0.12 : 0;
      ctx.save();
      about(ctx, cx, cy, { sx: 1 + pop, sy: Math.max(0.05, flip) * (1 + pop) });
      fillRR(ctx, cx - CELL / 2, cy - CELL / 2, CELL, CELL, 13, isWrong ? C.coral : '#E8F6FF');
      if (isWrong) drawCross(ctx, cx, cy, 34, '#fff', 5.5);
      else text(ctx, String(n), cx, cy + 1, { font: F(700, 19), color: C.blue, align: 'center', baseline: 'middle' });
      ctx.restore();
    }
    // owl + speech bubble
    const bub = P(lt, 1.25, 0.45, E.outBack);
    const blink = Math.max(pulse(lt, 2.2, 2.36, 0.07), pulse(lt, 4.3, 4.46, 0.07), pulse(lt, 6.1, 6.26, 0.07));
    const hop = Math.abs(Math.sin(clamp((lt - 1.2) / 0.5) * Math.PI)) * 14;
    owl(ctx, 205, 920 - hop, 0.5, lt, { blink, wing: Math.sin(lt * 9) * 0.15 * pulse(lt, 1.2, 2.0, 0.2), look: [lt > T0 ? 4 : 0, lt > T0 ? -2 : 0], tassel: Math.sin(lt * 3) * 0.25, squash: Math.sin(clamp((lt - 1.2) / 0.3) * Math.PI) });
    if (bub > 0) {
      ctx.save();
      about(ctx, 275, 880, { s: bub });
      ctx.globalAlpha = clamp(bub * 2);
      fillRR(ctx, 275, 800, 510, 100, [24, 24, 24, 6], '#F1F5F9');
      text(ctx, 'Oops, 6 mistakes. No stress —', 301, 842, { font: F(700, 22), color: C.ink });
      text(ctx, "they're all waiting in tomorrow's list.", 301, 874, { font: F(600, 21), color: '#334155' });
      ctx.restore();
    }
    ctx.restore();

    // ---- tomorrow's revision list
    const listIn = P(lt, 0.15, 0.8, E.outExpo);
    const fixedAt = [tTest + 0.22, tTest + 0.5];
    const rowShown = ROWS.map((_, i) => {
      const ks = ROW_OF.map((r, k) => (r === i ? k : -1)).filter((k) => k >= 0);
      return Math.min(...ks.map(landAt));
    });
    const visible = rowShown.filter((t) => lt >= t).length;
    const fixedN = fixedAt.filter((t) => lt >= t + 0.15).length;
    ctx.save();
    ctx.globalAlpha = clamp(listIn * 1.6);
    ctx.translate((1 - listIn) * 120, 0);
    fillRR(ctx, LX, LY, LW, LH, [34, 34, 34, 10], '#fff', { color: 'rgba(15,23,42,.13)', blur: 50, y: 22 });
    circle(ctx, LX + 62, LY + 64, 30, C.yellow);
    icon(ctx, 'calendar-days', LX + 62, LY + 64, 30, C.ink, { lw: 2.3 });
    text(ctx, "Tomorrow's revision", LX + 108, LY + 77, { font: F(800, 34), color: C.ink, ls: -0.6 });
    const left = visible - fixedN;
    const summary = fixedN ? `${left} left · ~${left * 15} min` : visible ? `${visible} chapter${visible > 1 ? 's' : ''} · ~${visible * 15} min` : 'Nothing queued';
    pill(ctx, summary, LX + LW - 30, LY + 42, { font: F(800, 19), h: 44, padX: 18, bg: visible ? C.blue : '#E2E8F0', color: visible ? '#fff' : C.slate, align: 'right' });
    ROWS.forEach((r, i) => {
      const ap = P(lt, rowShown[i] - 0.05, 0.45, E.outBack);
      if (ap <= 0) return;
      const y = rowY(i);
      const count = ROW_OF.filter((ri, k) => ri === i && lt >= landAt(k)).length;
      const fx = i < 2 ? clamp((lt - fixedAt[i]) / 0.26) : 0;
      ctx.save();
      ctx.globalAlpha = clamp(ap * 2);
      ctx.translate((1 - ap) * 60, 0);
      fillRR(ctx, LX + 30, y, LW - 60, 84, 20, fx >= 0.5 ? '#F0FDF4' : '#F8FAFC');
      circle(ctx, LX + 82, y + 42, 27, rgba(r.col, 0.3));
      icon(ctx, r.ic, LX + 82, y + 42, 28, C.ink, { lw: 2 });
      text(ctx, r.name, LX + 126, y + 38, { font: F(700, 27), color: C.ink, ls: -0.3 });
      text(ctx, r.sub, LX + 126, y + 64, { font: F(500, 18), color: C.slate });
      const bump = Math.sin(clamp((lt - landAt(ROW_OF.lastIndexOf(i))) / 0.2) * Math.PI) * 0.15;
      const flip = Math.abs(Math.cos(fx * Math.PI));
      ctx.save();
      about(ctx, LX + LW - 110, y + 42, { sx: 1 + bump, sy: Math.max(0.05, flip) * (1 + bump) });
      if (fx >= 0.5) pill(ctx, 'Fixed', LX + LW - 52, y + 22, { font: F(800, 19), h: 40, padX: 16, bg: '#DCFCE7', color: C.greenDeep, align: 'right', iconName: 'check', iconColor: C.greenDeep, iconSize: 18 });
      else pill(ctx, `${count} missed`, LX + LW - 52, y + 22, { font: F(800, 19), h: 40, padX: 16, bg: '#FFE3DE', color: C.red, align: 'right' });
      ctx.restore();
      ctx.restore();
      if (i < 2) burst(ctx, LX + LW - 110, y + 42, lt, fixedAt[i] + 0.13, { n: 16, seed: 40 + i, colors: [C.green, C.yellow, C.cyan, '#fff'], speed: [240, 560], life: 0.8, size: [4, 9], gravity: 500, shape: 'rect' });
    });
    ctx.restore();

    // ---- revise card
    const rv = P(lt, tRev - 0.12, 0.7, E.outExpo);
    if (rv > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(rv * 1.6);
      ctx.translate(0, (1 - rv) * 70);
      fillRR(ctx, LX, 700, LW, 236, [10, 34, 34, 34], C.blue, { color: 'rgba(30,58,138,.35)', blur: 40, y: 18 });
      const cd = clamp((lt - (tRev + 0.15)) / 1.5);
      const remain = 1 - E.inOutQuad(cd);
      const cx = LX + 104, cy = 818;
      ctx.lineCap = 'round';
      ctx.lineWidth = 12;
      ctx.strokeStyle = 'rgba(255,255,255,.16)';
      ctx.beginPath(); ctx.arc(cx, cy, 62, 0, Math.PI * 2); ctx.stroke();
      if (remain > 0.001) {
        ctx.strokeStyle = C.yellow;
        ctx.beginPath(); ctx.arc(cx, cy, 62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remain); ctx.stroke();
      }
      const secs = Math.round(remain * 900);
      text(ctx, `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`, cx, cy + 9, { font: MONO(700, 25), color: '#fff', align: 'center' });
      text(ctx, 'Revise for 15 minutes', LX + 200, 782, { font: F(800, 34), color: '#fff', ls: -0.6 });
      let x = LX + 200;
      [['file-text', 'Formula sheet'], ['notebook-pen', 'Short notes'], ['zap', '5-min drill']].forEach(([ic, l], k) => {
        const cp = P(lt, tRev + 0.15 + k * 0.15, 0.4, E.outBack);
        const box = pill(ctx, l, x, 808, { font: F(700, 20), h: 46, padX: 16, bg: 'rgba(255,255,255,.14)', color: '#fff', iconName: ic, iconColor: C.yellow, iconSize: 20, alpha: clamp(cp * 2) });
        x += box.w + 12;
      });
      const tb = P(lt, tTest - 0.08, 0.45, E.outBack);
      if (tb > 0) {
        const press = Math.sin(clamp((lt - tTest - 0.05) / 0.16) * Math.PI);
        ctx.save();
        about(ctx, LX + LW - 130, 890, { s: tb * (1 - 0.07 * press) });
        ctx.shadowColor = rgba(C.yellow, 0.6);
        ctx.shadowBlur = 24 * (0.5 + 0.5 * Math.sin(lt * 6));
        pill(ctx, 'Test it again', LX + LW - 36, 866, { font: F(800, 20), h: 48, padX: 18, bg: C.yellow, color: C.ink, align: 'right', iconName: 'trophy', iconColor: C.ink, iconSize: 20 });
        ctx.restore();
      }
      ctx.restore();
    }

    // ---- flying mistake tokens (on top of everything)
    WRONG.forEach((n, k) => {
      const t0 = tokenAt(k);
      const p = clamp((lt - t0) / 0.55);
      if (p <= 0 || p >= 1) return;
      const [sx, sy] = cellXY(n);
      const ex = LX + LW - 110, ey = rowY(ROW_OF[k]) + 42;
      const e = E.inOutCubic(p);
      const cx = lerp(sx, ex, e);
      const cy = lerp(sy, ey, e) - Math.sin(e * Math.PI) * 220;
      for (let g = 3; g >= 0; g--) {
        const pe = E.inOutCubic(clamp(p - g * 0.05));
        const gx = lerp(sx, ex, pe), gy = lerp(sy, ey, pe) - Math.sin(pe * Math.PI) * 220;
        ctx.save();
        ctx.globalAlpha = g ? 0.18 / g : 1;
        about(ctx, gx, gy, { s: lerp(1, 0.7, pe), r: pe * 0.9 });
        fillRR(ctx, gx - 20, gy - 20, 40, 40, 11, C.coral, g ? null : { color: 'rgba(232,71,47,.45)', blur: 18, y: 6 });
        if (!g) drawCross(ctx, gx, gy, 24, '#fff', 4.5);
        ctx.restore();
      }
      void cx; void cy;
    });
  },
  cues(S) {
    const ph = S.sync.phrases;
    const T0 = ph[1] + 0.05;
    const out = [];
    WRONG.forEach((n, k) => {
      out.push({ t: flipAt(k) + 0.06, type: 'blip', midi: 64 - k, gain: 0.28, pan: -0.6 + (n % 10) * 0.05, wave: 'square' });
      out.push({ t: T0 + k * 0.13, type: 'swoosh', dur: 0.3, gain: 0.08, pan: -0.3 });
      out.push({ t: T0 + k * 0.13 + 0.55, type: 'pluck', midi: 74 + [0, 2, 4, 7, 9, 12][k], gain: 0.3, pan: 0.5 });
    });
    out.push({ t: 1.25, type: 'pop', midi: 67, gain: 0.3, pan: -0.6 });
    out.push({ t: ph[3] - 0.12, type: 'swoosh', dur: 0.45, gain: 0.25, pan: 0.4 });
    [0, 1, 2].forEach((k) => out.push({ t: ph[3] + 0.15 + k * 0.15, type: 'pop', midi: 76 + k * 3, gain: 0.22, pan: 0.4 }));
    out.push({ t: ph[3] + 0.15, type: 'ticks', dur: 1.5, gain: 0.16, pan: 0.2 });
    out.push({ t: ph[4] + 0.03, type: 'click', gain: 0.45, pan: 0.6 });
    out.push({ t: ph[4] + 0.22, type: 'success', gain: 0.38, pan: 0.6 });
    out.push({ t: ph[4] + 0.5, type: 'success', gain: 0.3, pan: 0.6, up: 2 });
    return out;
  },
};
