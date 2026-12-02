// 0:26.5 — PYQ explorer: 50,000+ real previous-year questions, filtered live
import { W, H, E, P, clamp, lerp, glow, rgba, about, dots, rr, fillRR, strokeRR, circle, text, textW, para, F, MONO, icon, pill, cursor, ripple, setFont } from '../engine.js';
import { C, eyebrow, bug } from '../brand.js';

const PX = 980, PY = 150, PW = 820, PH = 780;
const DIFF = { Easy: ['#DCFCE7', '#166534'], Medium: ['#FEF3C7', '#92400E'], Hard: ['#FFE4E6', '#9F1239'] };
const SETS = [
  [
    ['JEE Main', '2025', 'Rotational Motion', 'Medium', 'A solid sphere rolls without slipping down an incline. What fraction of its kinetic energy is rotational?'],
    ['NEET UG', '2024', 'Human Physiology', 'Easy', 'Which part of the nephron is impermeable to water but actively pumps out salts?'],
    ['JEE Advanced', '2023', 'Ray Optics', 'Hard', 'A thin prism of angle 6° deviates a ray by 3°. Find the refractive index of the prism material.'],
  ],
  [
    ['JEE Main', '2024', 'Ray Optics', 'Medium', 'An object is placed 30 cm from a convex lens of focal length 20 cm. Where is the image formed?'],
    ['WBJEE', '2023', 'Ray Optics', 'Easy', 'What is the power of a concave lens of focal length 25 cm? State the sign convention used.'],
    ['JEE Advanced', '2022', 'Ray Optics', 'Hard', 'A ray passes through an equilateral prism at a minimum deviation of 30°. Find the refractive index.'],
  ],
  [
    ['JEE Main', '2024', 'Ray Optics', 'Medium', 'An object is placed 30 cm from a convex lens of focal length 20 cm. Where is the image formed?'],
    ['WBJEE', '2024', 'Ray Optics', 'Easy', 'A person’s near point is 50 cm. What lens power lets them read comfortably at 25 cm?'],
    ['NEET UG', '2024', 'Ray Optics', 'Hard', 'A point source sits 40 cm below water (μ = 4/3). Find the radius of the circle of light at the surface.'],
  ],
  [
    ['NEET UG', '2024', 'Ray Optics', 'Hard', 'A point source sits 40 cm below water (μ = 4/3). Find the radius of the circle of light at the surface.'],
    ['JEE Main', '2024', 'Ray Optics', 'Hard', 'A glass sphere (μ = 1.5) of radius 10 cm has a bubble 4 cm from its centre. Where does it appear?'],
    ['JEE Advanced', '2024', 'Ray Optics', 'Hard', 'Two thin lenses in contact give a real image twice the object size. Find the focal length of each lens.'],
  ],
];
const RESULTS = [54348, 1126, 88, 17];
const CHIPS = [
  { idle: 'Chapter', on: 'Ray Optics', w: 220 },
  { idle: 'Year', on: '2024', w: 150 },
  { idle: 'Difficulty', on: 'Hard', w: 196 },
];
const EXAMS = [['JEE Main', 'JEE Advanced', 'NEET UG', 'WBJEE'], ['BITSAT', 'MHT CET', 'KCET', 'COMEDK', '+4 more']];

function card(ctx, c, x, y, alpha) {
  if (alpha <= 0) return;
  const [exam, year, chapter, diff, q] = c;
  ctx.save();
  ctx.globalAlpha *= alpha;
  fillRR(ctx, x, y, 760, 178, 22, '#F8FAFC');
  strokeRR(ctx, x, y, 760, 178, 22, '#E2E8F0', 2);
  let bx = x + 24;
  const b1 = pill(ctx, exam, bx, y + 20, { font: F(800, 17), h: 34, padX: 14, bg: C.blue, color: '#fff' });
  bx += b1.w + 8;
  const b2 = pill(ctx, year, bx, y + 20, { font: F(700, 17), h: 34, padX: 14, bg: '#E2E8F0', color: '#334155' });
  bx += b2.w + 8;
  const b3 = pill(ctx, chapter, bx, y + 20, { font: F(700, 17), h: 34, padX: 14, bg: '#E0F2FE', color: '#075985' });
  bx += b3.w + 8;
  pill(ctx, diff, bx, y + 20, { font: F(800, 17), h: 34, padX: 14, bg: DIFF[diff][0], color: DIFF[diff][1] });
  para(ctx, q, x + 24, y + 92, { font: F(600, 21), color: '#1E293B', lh: 31, maxW: 700 });
  icon(ctx, 'circle-check', x + 36, y + 152, 20, C.greenDeep, { lw: 2.4 });
  text(ctx, 'Answer & explanation', x + 54, y + 159, { font: F(700, 17), color: C.greenDeep });
  icon(ctx, 'bookmark', x + 728, y + 150, 22, '#94A3B8', { lw: 2.2 });
  ctx.restore();
}

export default {
  id: 'pyq',
  vignette: 0.14,
  draw(ctx, lt, S) {
    const ph = S.sync.phrases; // [0.3, filtered by chapter, year, difficulty]
    const tCh = ph[1] + 0.5, tYr = ph[2] + 0.02, tDf = ph[3] + 0.2;
    const fT = [tCh, tYr, tDf];

    ctx.fillStyle = C.yellow;
    ctx.fillRect(0, 0, W, H);
    glow(ctx, 520, 460, 900, '#FFE07A', 0.8);
    dots(ctx, { spacing: 40, r: 2, color: 'rgba(15,23,42,0.07)', ox: -lt * 12 });
    // giant outline "PYQ"
    ctx.save();
    setFont(ctx, F(900, 640), -20);
    ctx.strokeStyle = 'rgba(15,23,42,0.07)';
    ctx.lineWidth = 4;
    ctx.strokeText('PYQ', 40 - lt * 26, 1010);
    ctx.letterSpacing = '0px';
    ctx.restore();
    bug(ctx, C.ink, P(lt, 0.3, 0.5) * 0.85);

    // ---- left: counter
    eyebrow(ctx, 120, 230, '03', 'PYQ EXPLORER', C.ink, lt, 0.05);
    const cp = P(lt, 0.45, 1.3, E.outExpo);
    const val = Math.round(50000 * cp / 10) * 10;
    const num = val.toLocaleString('en-IN');
    const numFont = F(900, 184);
    const nIn = P(lt, 0.3, 0.4);
    text(ctx, num, 112, 422, { font: numFont, color: C.ink, ls: -8, alpha: nIn });
    const plus = P(lt, 1.72, 0.4, E.outBackBig);
    if (plus > 0) {
      const nw = textW(ctx, num, numFont, -8);
      ctx.save();
      about(ctx, 112 + nw + 50, 360, { s: plus });
      text(ctx, '+', 112 + nw + 8, 422, { font: numFont, color: C.blue, ls: -8 });
      ctx.restore();
    }
    const l1 = P(lt, 0.7, 0.6, E.outExpo);
    text(ctx, 'previous-year questions', 120, 502 + (1 - l1) * 30, { font: F(800, 54), color: C.ink, ls: -1.4, alpha: l1 });
    const l2 = P(lt, 1.0, 0.6, E.outExpo);
    text(ctx, 'from 12 exams · every one with answer & explanation', 122, 554 + (1 - l2) * 30, { font: F(600, 27), color: '#5B4500', alpha: l2 });
    let k = 0;
    EXAMS.forEach((row, r) => {
      let x = 120;
      row.forEach((ex) => {
        const p = P(lt, 1.9 + k * 0.07, 0.45, E.outBack);
        const w = textW(ctx, ex, F(800, 22)) + 40;
        if (p > 0) {
          ctx.save();
          about(ctx, x + w / 2, 640 + r * 66, { s: 0.5 + 0.5 * p });
          pill(ctx, ex, x, 616 + r * 66, { font: F(800, 22), h: 50, padX: 20, bg: C.ink, color: '#fff', alpha: clamp(p * 2) });
          ctx.restore();
        }
        x += w + 12;
        k++;
      });
    });

    // ---- right: explorer panel
    const pin = P(lt, 0.1, 0.85, E.outExpo);
    ctx.save();
    ctx.globalAlpha = clamp(pin * 1.5);
    ctx.translate((1 - pin) * 200, 0);
    about(ctx, PX + PW / 2, PY + PH / 2, { r: (1 - pin) * 0.04 });
    fillRR(ctx, PX, PY, PW, PH, 32, '#fff', { color: 'rgba(91,69,0,.28)', blur: 60, y: 26 });
    fillRR(ctx, PX + 30, PY + 30, PW - 60, 64, 32, '#F1F5F9');
    icon(ctx, 'search', PX + 70, PY + 62, 26, '#64748B', { lw: 2.4 });
    text(ctx, 'Search 54,348 questions…', PX + 100, PY + 70, { font: F(500, 22), color: '#64748B' });
    const stage = fT.filter((t) => lt >= t).length;
    let cx = PX + 30;
    CHIPS.forEach((c, i) => {
      const on = lt >= fT[i];
      const pop = Math.sin(clamp((lt - fT[i]) / 0.22) * Math.PI) * 0.08;
      ctx.save();
      about(ctx, cx + c.w / 2, PY + 143, { s: 1 + pop });
      fillRR(ctx, cx, PY + 118, c.w, 50, 25, on ? C.blue : '#fff');
      if (!on) strokeRR(ctx, cx, PY + 118, c.w, 50, 25, '#CBD5E1', 2);
      text(ctx, on ? c.on : c.idle, cx + 22, PY + 150, { font: F(800, 20), color: on ? '#fff' : C.ink });
      icon(ctx, on ? 'check' : 'chevron-down', cx + c.w - 28, PY + 143, 20, on ? C.yellow : '#64748B', { lw: 2.6 });
      ctx.restore();
      c.cx = cx + c.w / 2;
      cx += c.w + 12;
    });
    // result count ticks down with every filter: 54,348 → 1,126 → 88 → 17
    const rp = stage ? P(lt, fT[stage - 1], 0.45, E.outCubic) : 1;
    const rn = stage ? Math.round(lerp(RESULTS[stage - 1], RESULTS[stage], rp)) : RESULTS[0];
    text(ctx, `${rn.toLocaleString('en-IN')} results`, PX + PW - 30, PY + 150, { font: F(700, 19), color: stage === 3 && rp > 0.9 ? C.blue : '#64748B', align: 'right' });
    // cards — "results refresh": the old set fades & shrinks away fast, then the new set rises in
    // with a stagger. Clipped to the panel so nothing ever spills outside it.
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(PX + 12, PY + 178, PW - 24, PH - 190, 24);
    ctx.clip();
    for (let s = 0; s <= stage; s++) {
      const tIn = s === 0 ? 0.35 : fT[s - 1] + 0.14;
      const tOut = s < stage ? fT[s] : 99;
      SETS[s].forEach((c, j) => {
        const pIn = P(lt, tIn + j * 0.05, 0.5, E.outExpo);
        const pOut = P(lt, tOut + j * 0.03, 0.16, E.outQuad);
        if (pIn <= 0 || pOut >= 1) return;
        const x = PX + 30 + (s === 0 ? (1 - pIn) * 120 : 0);
        const y = PY + 192 + j * 192 + (s === 0 ? 0 : (1 - pIn) * 40) - pOut * 12;
        ctx.save();
        if (pOut > 0) about(ctx, x + 380, y + 89, { s: 1 - 0.04 * pOut });
        card(ctx, c, x, y, clamp(pIn * 2) * (1 - pOut));
        ctx.restore();
      });
    }
    ctx.restore();
    // cursor clicking the filters
    const pts = [{ t: 3.3, x: 1500, y: 1060 }, ...CHIPS.map((c, i) => ({ t: fT[i] - 0.06, x: c.cx + 10, y: PY + 152 })), { t: fT[2] + 0.5, x: CHIPS[2].cx + 140, y: PY + 300 }];
    let pos = pts[0];
    for (let i = 1; i < pts.length; i++) {
      if (lt <= pts[i].t) {
        const a = pts[i - 1], b = pts[i];
        const e = E.inOutCubic(clamp((lt - a.t) / (b.t - a.t)));
        pos = { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e) };
        break;
      }
      pos = pts[i];
    }
    CHIPS.forEach((c, i) => ripple(ctx, c.cx + 10, PY + 152, lt, fT[i], { color: C.blue, r: 50 }));
    const press = Math.max(...fT.map((t) => Math.sin(clamp((lt - t + 0.08) / 0.16) * Math.PI)));
    cursor(ctx, pos.x, pos.y, { alpha: P(lt, 3.3, 0.3) * (1 - P(lt, fT[2] + 0.5, 0.3)), scale: 1.2, press });
    ctx.restore();
  },
  cues(S) {
    const ph = S.sync.phrases;
    const fT = [ph[1] + 0.5, ph[2] + 0.02, ph[3] + 0.2];
    const out = [
      { t: 0.12, type: 'swoosh', dur: 0.45, gain: 0.25, pan: 0.5 },
      { t: 0.45, type: 'counter', dur: 1.25, gain: 0.2 },
      { t: 1.72, type: 'pop', midi: 79, gain: 0.4 },
    ];
    for (let k = 0; k < 9; k++) out.push({ t: 1.9 + k * 0.07, type: 'pop', midi: 72 + (k % 5) * 2, gain: 0.16, pan: -0.5 });
    fT.forEach((t, i) => {
      out.push({ t: t - 0.06, type: 'click', gain: 0.5, pan: 0.3 });
      out.push({ t: t + 0.02, type: 'swoosh', dur: 0.35, gain: 0.18, pan: 0.4 });
      out.push({ t: t + 0.12, type: 'blip', midi: 79 + i * 3, gain: 0.16, pan: 0.4 });
    });
    return out;
  },
};
