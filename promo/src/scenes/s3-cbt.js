// 0:10.5 — NTA-style CBT mock test
import { W, H, E, P, clamp, lerp, pulse, glow, rgba, about, vGrad, dots, rr, fillRR, strokeRR, circle, text, para, textW, F, MONO, icon, cursor, ripple, pill } from '../engine.js';
import { C, drawCap, eyebrow, headline, bug } from '../brand.js';

const SX = 760, SY = 176, SW = 1040, SH = 720;
const INIT = ['A', 'A', 'N', 'A', 'M', 'A', 'A', 'AM', 'A', 'N', 'A', 'M', 'A'];
const WAVE = ['A', 'A', 'M', 'A', 'N', 'A', 'A', 'A', 'AM', 'A', 'M', 'A', 'A', 'N', 'A', 'A'];
const Q = [
  { n: 14, q: 'A convex lens of focal length 20 cm forms a real image 60 cm away from it. How far from the lens is the object?', o: ['30 cm', '40 cm', '15 cm', '60 cm'] },
  { n: 15, q: 'Two identical balls collide head-on elastically. If one was at rest, what happens to the moving ball after impact?', o: ['It stops', 'It moves back', 'It moves at half speed', 'It keeps its speed'] },
];
const ST = {
  A: { fill: '#22C55E', text: '#fff' },
  N: { fill: '#EF4444', text: '#fff' },
  M: { fill: '#7C3AED', text: '#fff', round: true },
  AM: { fill: '#7C3AED', text: '#fff', round: true, dot: true },
  V: { fill: '#FFFFFF', text: '#475569', border: '#CBD5E1' },
};
const CUR = [
  { t: 1.3, x: 1150, y: 820 },
  { t: 2.15, x: 132, y: 368 },
  { t: 2.4, x: 132, y: 368 },
  { t: 2.95, x: 918, y: 684 },
  { t: 3.15, x: 918, y: 684 },
  { t: 3.75, x: 860, y: 470 },
];
function keyframes(list, t) {
  if (t <= list[0].t) return list[0];
  for (let i = 1; i < list.length; i++) {
    if (t <= list[i].t) {
      const a = list[i - 1], b = list[i];
      const k = E.inOutCubic((t - a.t) / (b.t - a.t));
      return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) };
    }
  }
  return list[list.length - 1];
}
function fmt(sec) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

function cellRect(i) {
  const col = i % 5, row = Math.floor(i / 5);
  return { x: 725 + col * 60, y: 300 + row * 52, w: 50, h: 42 };
}
function drawCell(ctx, i, state, current, pop) {
  const r = cellRect(i);
  const s = ST[state];
  ctx.save();
  about(ctx, r.x + r.w / 2, r.y + r.h / 2, { s: 1 + 0.22 * pop });
  if (s.round) {
    circle(ctx, r.x + r.w / 2, r.y + r.h / 2, r.h / 2 + 1, s.fill);
    if (s.dot) circle(ctx, r.x + r.w / 2 + 15, r.y + r.h / 2 + 13, 7, '#22C55E');
  } else {
    fillRR(ctx, r.x, r.y, r.w, r.h, 10, s.fill);
    if (s.border) strokeRR(ctx, r.x, r.y, r.w, r.h, 10, s.border, 2);
  }
  if (current) strokeRR(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 13, '#3B82F6', 3);
  text(ctx, String(i + 1), r.x + r.w / 2, r.y + r.h / 2 + 1, { font: F(700, 18), color: s.text, align: 'center', baseline: 'middle' });
  ctx.restore();
}

export default {
  id: 'cbt',
  vignette: 0.32,
  draw(ctx, lt, S) {
    const ph = S.sync.phrases;
    const [, tTimer, tPal, tNeg, tDay] = ph;

    vGrad(ctx, '#060C26', '#0B1640');
    glow(ctx, 1290, 540, 820, C.cyan, 0.17);
    glow(ctx, 240, 920, 640, '#3B82F6', 0.2);
    dots(ctx, { spacing: 44, r: 1.6, color: 'rgba(148,190,255,0.10)', oy: -lt * 10 });
    bug(ctx, '#fff', P(lt, 0.3, 0.5) * 0.9);

    // ---- left column
    eyebrow(ctx, 120, 250, '01', 'CBT MOCK TESTS', C.cyan, lt, 0.05);
    headline(ctx, [[{ t: 'Feels' }, { t: 'like' }], [{ t: 'exam', c: C.yellow }, { t: 'day.', c: C.yellow }]], 120, 372, lt, 0.12, { size: 104 });
    const rows = [
      ['timer', 'Live exam timer', tTimer],
      ['layout-grid', 'Question palette', tPal],
      ['circle-minus', 'Negative marking', tNeg],
      ['chart-column', 'Chapter-wise analysis', tDay],
    ];
    rows.forEach(([ic, label, at], k) => {
      const p = P(lt, at - 0.12, 0.55, E.outExpo);
      if (p <= 0) return;
      const y = 594 + k * 86;
      const pop = P(lt, at - 0.12, 0.5, E.outBack);
      ctx.save();
      ctx.globalAlpha = p;
      ctx.translate(-36 * (1 - p), 0);
      about(ctx, 154, y, { s: pop });
      fillRR(ctx, 120, y - 34, 68, 68, 20, rgba(C.cyan, 0.16));
      strokeRR(ctx, 120, y - 34, 68, 68, 20, rgba(C.cyan, 0.35), 2);
      icon(ctx, ic, 154, y, 34, C.cyan, { lw: 2.2 });
      ctx.restore();
      text(ctx, label, 212 - 36 * (1 - p), y + 12, { font: F(700, 33), color: '#fff', alpha: p, ls: -0.5 });
    });

    // ---- the exam screen
    const enter = P(lt, -0.1, 1.0, E.outExpo);
    const floatY = Math.sin(lt * 1.3) * 5;
    ctx.save();
    ctx.globalAlpha = clamp(enter * 1.5);
    ctx.translate(0, (1 - enter) * 160 + floatY);
    about(ctx, SX + SW / 2, SY + SH / 2, { s: lerp(0.9, 1, enter), r: (1 - enter) * 0.05 });

    fillRR(ctx, SX - 16, SY - 16, SW + 32, SH + 32, 36, '#0D1426', { color: 'rgba(0,4,20,.6)', blur: 90, y: 40 });
    strokeRR(ctx, SX - 16, SY - 16, SW + 32, SH + 32, 36, 'rgba(255,255,255,.10)', 2);
    ctx.save();
    ctx.translate(SX, SY);
    rr(ctx, 0, 0, SW, SH, 22);
    ctx.clip();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, SW, SH);

    // header
    ctx.fillStyle = C.blue;
    ctx.fillRect(0, 0, SW, 70);
    drawCap(ctx, 42, 35, 34, C.yellow);
    text(ctx, 'School-Connect', 70, 43, { font: F(800, 22), color: '#fff', ls: -0.4 });
    text(ctx, 'JEE Main 2026  ·  Full Mock Test 07', 520, 42, { font: F(600, 19), color: C.sky2, align: 'center' });
    const ff = Math.floor(84 * E.inOutCubic(clamp((lt - tTimer) / 1.2)));
    const secs = 10799 - Math.floor(Math.max(0, lt - 0.4)) - ff;
    const timerBox = { x: 780, y: 14, w: 236, h: 42 };
    const drawTimer = (g) => {
      fillRR(g, timerBox.x, timerBox.y, timerBox.w, timerBox.h, 21, '#0B1437');
      icon(g, 'timer', timerBox.x + 28, timerBox.y + 21, 22, C.yellow, { lw: 2.4 });
      text(g, fmt(secs), timerBox.x + 50, timerBox.y + 31, { font: MONO(700, 25), color: C.yellow });
    };
    drawTimer(ctx);

    // section bar
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 70, SW, 56);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(0, 125, SW, 1);
    const tabs = [['Physics', 32], ['Chemistry', 150], ['Mathematics', 290]];
    tabs.forEach(([l, x], i) => {
      text(ctx, l, x, 105, { font: F(i ? 600 : 800, 20), color: i ? '#64748B' : C.blue });
      if (!i) fillRR(ctx, x, 120, textW(ctx, l, F(800, 20)), 5, 2, C.blue);
    });
    const markChip = (g) => pill(g, 'Marks  +4 / −1', SW - 24, 80, { font: F(800, 17), h: 36, padX: 16, bg: '#FEF3C7', color: '#92400E', align: 'right' });
    markChip(ctx);

    // question panel (Q14 → Q15 swap)
    const sw = P(lt, 3.12, 0.4, E.inOutCubic);
    [0, 1].forEach((qi) => {
      const off = qi === 0 ? -sw : 1 - sw;
      if (Math.abs(off) >= 1) return;
      const q = Q[qi];
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 126, 700, 508);
      ctx.clip();
      ctx.translate(off * 420, 0);
      ctx.globalAlpha = 1 - Math.abs(off);
      text(ctx, `Question ${q.n}`, 32, 176, { font: F(800, 26), color: C.ink });
      text(ctx, 'Single correct', 668, 175, { font: F(600, 17), color: '#64748B', align: 'right' });
      para(ctx, q.q, 32, 222, { font: F(500, 23), color: '#1E293B', lh: 35, maxW: 640 });
      q.o.forEach((o, k) => {
        const y = 330 + k * 70;
        const sel = qi === 0 && k === 0 ? P(lt, 2.36, 0.22) : 0;
        fillRR(ctx, 32, y, 636, 58, 14, sel > 0 ? rgba('#DBEAFE', sel) : '#fff');
        strokeRR(ctx, 32, y, 636, 58, 14, sel > 0.5 ? '#3B82F6' : '#CBD5E1', 2);
        circle(ctx, 66, y + 29, 12, sel > 0.5 ? '#3B82F6' : '#fff');
        ctx.strokeStyle = sel > 0.5 ? '#3B82F6' : '#94A3B8';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(66, y + 29, 12, 0, Math.PI * 2); ctx.stroke();
        if (sel > 0.5) circle(ctx, 66, y + 29, 5, '#fff');
        text(ctx, `(${'ABCD'[k]})  ${o}`, 92, y + 37, { font: F(600, 22), color: C.ink });
      });
      ctx.restore();
    });

    // palette panel
    const palPulse = E.outCubic(pulse(lt, tPal - 0.1, tPal + 1.7, 0.3));
    const drawPalette = (g) => {
      g.fillStyle = '#F1F5F9';
      g.fillRect(700, 126, 340, 508);
      g.fillStyle = '#E2E8F0';
      g.fillRect(700, 126, 1, 508);
      circle(g, 744, 168, 22, C.blue);
      text(g, 'AS', 744, 169, { font: F(800, 15), color: '#fff', align: 'center', baseline: 'middle' });
      text(g, 'Aarav Sharma', 778, 163, { font: F(700, 19), color: C.ink });
      text(g, 'Roll 2401 0117', 778, 186, { font: F(500, 15), color: '#64748B' });
      const states = [];
      for (let i = 0; i < 30; i++) {
        let s = 'V';
        if (i < 13) s = INIT[i];
        else if (i === 13) s = lt >= 3.1 ? 'A' : 'V';
        else if (lt >= tPal + (i - 14) * 0.045) s = WAVE[i - 14];
        states.push(s);
      }
      const cnt = { A: 0, N: 0, M: 0, V: 0 };
      states.forEach((s) => { cnt[s === 'AM' ? 'M' : s] += 1; });
      [['A', 'Answered', 722, 222], ['N', 'Not answered', 878, 222], ['M', 'Marked', 722, 258], ['V', 'Not visited', 878, 258]].forEach(([k, l, x, y]) => {
        const s = ST[k];
        if (s.round) circle(g, x + 13, y, 13, s.fill); else { fillRR(g, x, y - 13, 26, 26, 7, s.fill); if (s.border) strokeRR(g, x, y - 13, 26, 26, 7, s.border, 2); }
        text(g, String(cnt[k]), x + 13, y + 1, { font: F(800, 13), color: s.text, align: 'center', baseline: 'middle' });
        text(g, l, x + 34, y + 6, { font: F(600, 15), color: '#475569' });
      });
      for (let i = 0; i < 30; i++) {
        const at = i === 13 ? 3.1 : tPal + (i - 14) * 0.045;
        const pop = i >= 13 ? Math.sin(clamp((lt - at) / 0.22) * Math.PI) : 0;
        drawCell(g, i, states[i], i === 13 && lt < 3.1 || i === 14 && lt >= 3.1 && lt < tPal, pop);
      }
    };
    if (palPulse < 0.01) drawPalette(ctx);

    // bottom bar
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 634, SW, 86);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(0, 634, SW, 1);
    strokeRR(ctx, 24, 652, 280, 50, 12, '#7C3AED', 2);
    text(ctx, 'Mark for Review & Next', 164, 683, { font: F(700, 17), color: '#7C3AED', align: 'center' });
    strokeRR(ctx, 318, 652, 190, 50, 12, '#94A3B8', 2);
    text(ctx, 'Clear Response', 413, 683, { font: F(700, 17), color: '#475569', align: 'center' });
    const press = Math.sin(clamp((lt - 3.05) / 0.18) * Math.PI);
    ctx.save();
    about(ctx, 916, 677, { s: 1 - 0.06 * press });
    fillRR(ctx, 816, 652, 200, 50, 12, press > 0 ? '#15803D' : '#16A34A');
    text(ctx, 'Save & Next', 916, 684, { font: F(800, 19), color: '#fff', align: 'center' });
    ctx.restore();
    ctx.restore(); // clip

    // callouts that pop out of the screen
    ctx.save();
    ctx.translate(SX, SY);
    if (palPulse >= 0.01) {
      ctx.save();
      about(ctx, 870, 380, { s: 1 + 0.05 * palPulse });
      ctx.shadowColor = rgba(C.cyan, 0.7 * palPulse);
      ctx.shadowBlur = 50 * palPulse;
      fillRR(ctx, 700, 126, 340, 508, 18 * palPulse, '#F1F5F9');
      ctx.shadowBlur = 0;
      ctx.beginPath();
      rr(ctx, 700, 126, 340, 508, 18 * palPulse);
      ctx.clip();
      drawPalette(ctx);
      ctx.restore();
      strokeRR(ctx, 700 - 8 * palPulse, 126 - 8 * palPulse, 340 + 16 * palPulse, 508 + 16 * palPulse, 22, rgba(C.cyan, palPulse), 4);
    }
    const tp = E.outBack(clamp(pulse(lt, tTimer - 0.05, tTimer + 1.55, 0.32)));
    if (tp > 0.01) {
      ctx.save();
      ctx.translate(-30 * tp, -64 * tp);
      about(ctx, timerBox.x + timerBox.w / 2, timerBox.y + timerBox.h / 2, { s: 1 + 0.5 * tp });
      ctx.shadowColor = rgba(C.yellow, 0.8);
      ctx.shadowBlur = 40 * tp;
      drawTimer(ctx);
      ctx.restore();
    }
    const np = E.outBack(clamp(pulse(lt, tNeg - 0.05, tNeg + 1.3, 0.28)));
    if (np > 0.01) {
      ctx.save();
      ctx.translate(-20 * np, -50 * np);
      about(ctx, SW - 110, 98, { s: 1 + 0.55 * np });
      ctx.shadowColor = 'rgba(239,68,68,.75)';
      ctx.shadowBlur = 34 * np;
      markChip(ctx);
      ctx.restore();
      const fl = clamp((lt - tNeg) / 1.0);
      if (fl > 0 && fl < 1) text(ctx, '−1', SW - 70, 40 - 90 * E.outCubic(fl), { font: F(900, 46), color: '#EF4444', align: 'center', alpha: 1 - fl });
    }
    // submitted toast
    const toast = P(lt, tDay - 0.05, 0.6, E.outBack);
    if (toast > 0) {
      const tw = 700;
      ctx.save();
      ctx.globalAlpha = clamp(toast * 2);
      ctx.translate(0, (1 - toast) * 90);
      fillRR(ctx, SW / 2 - tw / 2, SH - 150, tw, 80, 40, '#0B1437', { color: 'rgba(0,0,0,.45)', blur: 40, y: 16 });
      circle(ctx, SW / 2 - tw / 2 + 42, SH - 110, 22, '#22C55E');
      icon(ctx, 'check', SW / 2 - tw / 2 + 42, SH - 110, 24, '#fff', { lw: 3.2 });
      text(ctx, 'Submitted — chapter-wise analysis ready', SW / 2 - tw / 2 + 80, SH - 102, { font: F(700, 23), color: '#fff' });
      text(ctx, '→', SW / 2 + tw / 2 - 40, SH - 101, { font: F(800, 28), color: C.yellow, align: 'center' });
      ctx.restore();
    }
    // cursor
    const cp = keyframes(CUR, lt);
    const ca = P(lt, 1.3, 0.25) * (1 - P(lt, 3.9, 0.35));
    ripple(ctx, 132, 368, lt, 2.36, { color: '#3B82F6', r: 46 });
    ripple(ctx, 918, 684, lt, 3.05, { color: '#16A34A', r: 56 });
    const pr = Math.max(Math.sin(clamp((lt - 2.3) / 0.16) * Math.PI), Math.sin(clamp((lt - 3.0) / 0.16) * Math.PI));
    cursor(ctx, cp.x, cp.y, { alpha: ca, scale: 1.25, press: pr });
    ctx.restore();
    ctx.restore(); // screen transform
  },
  cues(S) {
    const [, tTimer, tPal, tNeg, tDay] = S.sync.phrases;
    return [
      { t: 2.33, type: 'click', gain: 0.55, pan: -0.2 },
      { t: 3.03, type: 'click', gain: 0.55, pan: 0.3 },
      { t: 3.12, type: 'swoosh', dur: 0.35, gain: 0.22 },
      { t: 3.1, type: 'pop', midi: 76, gain: 0.3, pan: 0.3 },
      { t: tTimer - 0.05, type: 'pop', midi: 69, gain: 0.35, pan: 0.4 },
      { t: tTimer + 0.05, type: 'ticks', dur: 1.1, gain: 0.22, pan: 0.4 },
      { t: tPal, type: 'cascade', n: 16, step: 0.045, gain: 0.2, midi: 72, pan: 0.35 },
      { t: tNeg - 0.05, type: 'pop', midi: 64, gain: 0.35, pan: 0.5 },
      { t: tNeg + 0.05, type: 'buzz', gain: 0.25, pan: 0.5 },
      { t: tDay - 0.05, type: 'swoosh', dur: 0.4, gain: 0.25 },
      { t: tDay + 0.1, type: 'ding', gain: 0.35 },
      ...[tTimer, tPal, tNeg, tDay].map((t, i) => ({ t: t - 0.1, type: 'blip', midi: 84 + i * 2, gain: 0.14, pan: -0.6 })),
    ];
  },
};
