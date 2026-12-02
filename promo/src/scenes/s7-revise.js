// 0:41.5 — "One bag. Everything inside." syllabus tracker + flashcards + mind maps
import { W, H, E, P, clamp, lerp, glow, rgba, about, blobs, rr, fillRR, strokeRR, circle, text, textW, F, MONO, icon, pill, formula, para, sampleCubic, polyProgress, burst, sparkle } from '../engine.js';
import { C, eyebrow, headline, books, bug } from '../brand.js';

const ROWS = [
  ['Laws of Motion', 'Done', 1.0],
  ['Work, Energy & Power', 'In progress', 0.62],
  ['Gravitation', 'In progress', 0.35],
  ['Thermodynamics', 'Not started', 0.0],
];
const STATUS = { Done: ['#DCFCE7', '#15803D', '#22C55E'], 'In progress': ['#FEF3C7', '#92400E', '#F59E0B'], 'Not started': ['#F1F5F9', '#475569', '#94A3B8'] };
const MAP = [['Laws', -118, -78], ['Entropy', 122, -80], ['Processes', -120, 76], ['Engines', 124, 78]];

function enter(ctx, lt, t0, dx, dy, fn) {
  const p = P(lt, t0, 0.75, E.outExpo);
  if (p <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp(p * 1.6);
  ctx.translate(dx * (1 - p), dy * (1 - p));
  fn(p);
  ctx.restore();
}

export default {
  id: 'revise',
  vignette: 0.3,
  draw(ctx, lt, S) {
    const ph = S.sync.phrases;
    const tFlip = ph[1] + 0.55, tMap = ph[1] + 1.05;

    ctx.fillStyle = C.blue;
    ctx.fillRect(0, 0, W, H);
    blobs(ctx, lt, [
      { x: 1500, y: 200, r: 800, c: '#2E55C7', a: 0.55, f: 0.3 },
      { x: 200, y: 1000, r: 700, c: C.navy, a: 0.7, f: 0.25, ph: 2 },
    ]);
    bug(ctx, '#fff', P(lt, 0.3, 0.5) * 0.9);
    const cam = 1 + 0.03 * E.inOutQuad(clamp(lt / S.dur));
    ctx.save();
    about(ctx, 960, 540, { s: cam });

    eyebrow(ctx, 120, 196, '05', 'REVISE & TRACK', C.yellow, lt, 0.0);
    headline(ctx, [[{ t: 'One' }, { t: 'bag.' }], [{ t: 'Everything' }, { t: 'inside.', c: C.yellow }]], 120, 300, lt, 0.05, { size: 82, stagger: 0.06, lineDelay: 0.12 });

    // A — syllabus tracker
    enter(ctx, lt, 0.0, -90, 0, () => {
      const x = 120, y = 448, w = 840, h = 486;
      fillRR(ctx, x, y, w, h, [40, 40, 40, 10], '#fff', { color: 'rgba(8,16,48,.35)', blur: 50, y: 22 });
      circle(ctx, x + 66, y + 66, 30, C.yellow);
      icon(ctx, 'list-checks', x + 66, y + 66, 30, C.ink, { lw: 2.3 });
      text(ctx, 'Syllabus tracker', x + 112, y + 64, { font: F(800, 32), color: C.ink, ls: -0.6 });
      text(ctx, 'Physics · Class 11 · JEE Main', x + 112, y + 94, { font: F(500, 19), color: C.slate });
      const ringP = P(lt, 0.5, 1.6, E.outCubic) * 0.68;
      const rx = x + w - 80, ry = y + 72;
      ctx.lineCap = 'round';
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath(); ctx.arc(rx, ry, 46, 0, Math.PI * 2); ctx.stroke();
      if (ringP > 0.002) { ctx.strokeStyle = C.blue; ctx.beginPath(); ctx.arc(rx, ry, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ringP); ctx.stroke(); }
      text(ctx, `${Math.round(ringP * 100)}%`, rx, ry + 9, { font: F(800, 25), color: C.ink, align: 'center' });
      ROWS.forEach(([name, st, val], i) => {
        const ry2 = y + 138 + i * 84;
        const rp = P(lt, 0.25 + i * 0.12, 0.5, E.outExpo);
        const fillP = P(lt, 0.55 + i * 0.32, 0.6, E.inOutCubic);
        const [bgc, tc, bar] = STATUS[st];
        ctx.save();
        ctx.globalAlpha *= rp;
        ctx.translate((1 - rp) * 40, 0);
        fillRR(ctx, x + 32, ry2, w - 64, 70, 18, '#F8FAFC');
        text(ctx, name, x + 58, ry2 + 31, { font: F(700, 24), color: C.ink, ls: -0.3 });
        fillRR(ctx, x + 58, ry2 + 46, 520, 10, 5, '#E2E8F0');
        if (val * fillP > 0.01) fillRR(ctx, x + 58, ry2 + 46, 520 * val * fillP, 10, 5, bar);
        const sp = P(lt, 0.55 + i * 0.32 + 0.45, 0.35, E.outBack);
        if (sp > 0) {
          ctx.save();
          about(ctx, x + w - 110, ry2 + 35, { s: sp });
          pill(ctx, st, x + w - 52, ry2 + 15, { font: F(800, 18), h: 40, padX: 16, bg: bgc, color: tc, align: 'right' });
          ctx.restore();
        }
        ctx.restore();
      });
    });

    // B — flashcard flip
    enter(ctx, lt, 0.08, 0, -80, () => {
      const x = 1000, y = 150, w = 390, h = 380;
      fillRR(ctx, x, y, w, h, [40, 40, 10, 40], C.cyan, { color: 'rgba(8,16,48,.3)', blur: 40, y: 18 });
      text(ctx, 'Flashcards', x + 30, y + 56, { font: F(800, 28), color: C.ink, ls: -0.5 });
      text(ctx, 'Spaced repetition', x + 30, y + 86, { font: F(600, 18), color: '#14304A' });
      const fp = clamp((lt - tFlip) / 0.45);
      const flipS = Math.abs(Math.cos(E.inOutCubic(fp) * Math.PI));
      const back = fp >= 0.5;
      const cx = x + w / 2, cy = y + 214;
      ctx.save();
      about(ctx, cx, cy, { sx: Math.max(0.03, flipS) * (1 + 0.06 * Math.sin(fp * Math.PI)), sy: 1 + 0.06 * Math.sin(fp * Math.PI) });
      fillRR(ctx, x + 28, y + 118, w - 56, 190, 24, '#fff', { color: 'rgba(20,48,74,.3)', blur: 20, y: 10 });
      if (!back) {
        pill(ctx, 'Q', x + 50, y + 138, { font: F(800, 16), h: 30, padX: 12, bg: C.ink, color: '#fff' });
        para(ctx, 'What is the lens formula?', x + 50, y + 214, { font: F(800, 27), color: C.ink, lh: 34, maxW: w - 100 });
      } else {
        formula(ctx, [{ n: '1', d: 'v' }, ' − ', { n: '1', d: 'u' }, ' = ', { n: '1', d: 'f' }], cx, cy - 6, 34, C.ink, { align: 'center' });
        text(ctx, 'Ray Optics', cx, y + 290, { font: F(700, 17), color: C.slate, align: 'center' });
      }
      ctx.restore();
      const rb = P(lt, tFlip + 0.35, 0.4, E.outBack);
      let bx = x + 28;
      [['Again', C.coral], ['Good', '#0B5A8A'], ['Easy', C.greenDeep]].forEach(([l, c]) => {
        const b = pill(ctx, l, bx, y + 322, { font: F(800, 17), h: 38, padX: 18, bg: '#fff', color: c, alpha: rb });
        bx += b.w + 10;
      });
      burst(ctx, cx, cy, lt, tFlip + 0.25, { n: 10, seed: 81, colors: ['#fff', C.yellow], speed: [160, 380], life: 0.6, size: [4, 8], gravity: 100, shape: 'sparkle' });
    });

    // C — mind map
    enter(ctx, lt, 0.16, 90, 0, () => {
      const x = 1410, y = 150, w = 390, h = 380;
      fillRR(ctx, x, y, w, h, [40, 10, 40, 40], C.lavSoft, { color: 'rgba(8,16,48,.3)', blur: 40, y: 18 });
      text(ctx, 'Mind maps', x + 30, y + 56, { font: F(800, 28), color: C.ink, ls: -0.5 });
      const cx = x + w / 2, cy = y + 232;
      // faint dashed scaffold so the card never looks empty
      ctx.save();
      ctx.setLineDash([3, 9]);
      ctx.strokeStyle = rgba(C.blue, 0.28);
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      MAP.forEach(([, dx, dy]) => polyProgress(ctx, sampleCubic([cx, cy], [cx + dx * 0.5, cy], [cx + dx * 0.5, cy + dy], [cx + dx, cy + dy], 24), P(lt, 0.6, 0.6, E.outCubic)));
      ctx.setLineDash([]);
      MAP.forEach(([, dx, dy]) => circle(ctx, cx + dx, cy + dy, 7 * P(lt, 0.9, 0.4, E.outBack), rgba(C.blue, 0.3)));
      ctx.restore();
      MAP.forEach(([label, dx, dy], i) => {
        const lp = P(lt, tMap + i * 0.08, 0.4, E.inOutCubic);
        if (lp <= 0) return;
        ctx.save();
        ctx.strokeStyle = C.blue;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        polyProgress(ctx, sampleCubic([cx, cy], [cx + dx * 0.5, cy], [cx + dx * 0.5, cy + dy], [cx + dx, cy + dy], 24), lp);
        ctx.restore();
        const np = P(lt, tMap + i * 0.08 + 0.25, 0.4, E.outBack);
        if (np > 0) {
          ctx.save();
          about(ctx, cx + dx, cy + dy, { s: np });
          pill(ctx, label, cx + dx, cy + dy - 21, { font: F(800, 17), h: 42, padX: 16, bg: '#fff', color: C.ink, align: 'center', shadow: { color: 'rgba(30,58,138,.25)', blur: 12, y: 4 } });
          ctx.restore();
        }
      });
      const cp = P(lt, 0.5, 0.5, E.outBack);
      ctx.save();
      about(ctx, cx, cy, { s: cp * (1 + 0.04 * Math.sin(lt * 4)) });
      pill(ctx, 'Thermodynamics', cx, cy - 25, { font: F(800, 19), h: 50, padX: 20, bg: C.blue, color: '#fff', align: 'center' });
      ctx.restore();
    });

    // D — formula sheets counters
    enter(ctx, lt, 0.24, 0, 90, () => {
      const x = 1000, y = 552, w = 390, h = 382;
      fillRR(ctx, x, y, w, h, [10, 40, 40, 40], C.pink, { color: 'rgba(8,16,48,.3)', blur: 40, y: 18 });
      text(ctx, 'Formula sheets', x + 30, y + 56, { font: F(800, 28), color: C.ink, ls: -0.5 });
      const cp = P(lt, 0.7, 1.4, E.outExpo);
      text(ctx, String(Math.round(39 * cp)), x + 30, y + 168, { font: F(900, 92), color: C.ink, ls: -4 });
      text(ctx, 'NCERT chapters', x + 34, y + 200, { font: F(700, 21), color: '#334155' });
      text(ctx, String(Math.round(304 * cp)), x + 30, y + 300, { font: F(900, 72), color: C.red, ls: -3 });
      text(ctx, 'formulas', x + 34, y + 330, { font: F(700, 21), color: '#334155' });
      books(ctx, x + 236, y + 238, 1.05 + 0.02 * Math.sin(lt * 3));
    });

    // E — daily goals & streak
    enter(ctx, lt, 0.32, 90, 90, () => {
      const x = 1410, y = 552, w = 390, h = 382;
      fillRR(ctx, x, y, w, h, [40, 40, 40, 10], C.yellow, { color: 'rgba(8,16,48,.3)', blur: 40, y: 18 });
      text(ctx, 'Daily goals', x + 30, y + 56, { font: F(800, 28), color: C.ink, ls: -0.5 });
      const fl = 1 + 0.08 * Math.sin(lt * 7);
      ctx.save();
      about(ctx, x + 58, y + 118, { s: fl });
      icon(ctx, 'flame', x + 58, y + 118, 46, C.red, { lw: 2.4, fill: '#FF8A3D' });
      ctx.restore();
      text(ctx, '12-day streak', x + 94, y + 130, { font: F(800, 30), color: C.ink, ls: -0.5 });
      [['1 PYQ set', 1.0], ['15-min revision', 1.5], ['5-min drill', 2.2]].forEach(([l, t0], i) => {
        const yy = y + 196 + i * 58;
        const cp = P(lt, t0, 0.35, E.outBack);
        fillRR(ctx, x + 28, yy - 24, w - 56, 48, 16, 'rgba(255,255,255,.55)');
        circle(ctx, x + 56, yy, 14, cp > 0.5 ? C.ink : '#fff');
        if (cp > 0) drawTick(ctx, x + 56, yy, cp);
        text(ctx, l, x + 82, yy + 8, { font: F(700, 21), color: C.ink });
      });
    });
    ctx.restore();
  },
  cues(S) {
    const ph = S.sync.phrases;
    const tFlip = ph[1] + 0.55, tMap = ph[1] + 1.05;
    return [
      ...[0.0, 0.08, 0.16, 0.24, 0.32].map((t, i) => ({ t, type: 'swoosh', dur: 0.4, gain: 0.12, pan: [-0.6, 0.2, 0.7, 0.2, 0.7][i] })),
      ...ROWS.map((_, i) => ({ t: 0.55 + i * 0.32 + 0.45, type: 'blip', midi: 76 + i * 2, gain: 0.16, pan: -0.4 })),
      { t: 0.7, type: 'counter', dur: 1.2, gain: 0.12, pan: 0.2 },
      ...[1.0, 1.5, 2.2].map((t, i) => ({ t, type: 'pop', midi: 79 + i * 3, gain: 0.18, pan: 0.7 })),
      { t: tFlip, type: 'flip', gain: 0.45, pan: 0.2 },
      ...MAP.map((_, i) => ({ t: tMap + i * 0.08 + 0.25, type: 'pop', midi: 81 + i * 2, gain: 0.16, pan: 0.7 })),
    ];
  },
};

function drawTick(ctx, x, y, p) {
  ctx.save();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  polyProgress(ctx, [[x - 6, y], [x - 1.5, y + 5], [x + 7, y - 5]], p);
  ctx.restore();
}
