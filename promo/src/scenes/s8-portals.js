// 0:46.5 — four portals, one platform: everyone connected
import { W, H, E, P, clamp, lerp, glow, rgba, about, dots, rr, fillRR, strokeRR, circle, text, textW, F, icon, pill, sampleCubic, polyProgress, pointOnPoly, TAU, revealWords } from '../engine.js';
import { C, drawCap, eyebrow, bug } from '../brand.js';

const HUB = [960, 600];
const CARDS = [
  { key: 'student', title: 'Student', sub: 'Mocks · revision · planner', ic: 'graduation-cap', col: C.cyan, x: 150, y: 352, side: -1 },
  { key: 'parent', title: 'Parent', sub: 'Reports · weak topics · alerts', ic: 'heart-handshake', col: C.pink, x: 150, y: 712, side: -1 },
  { key: 'teacher', title: 'Teacher', sub: 'Batches · tests · grading', ic: 'presentation', col: C.lav, x: 1300, y: 352, side: 1 },
  { key: 'institute', title: 'Institute', sub: 'Attendance · timetable · fees', ic: 'building-2', col: C.yellow, x: 1300, y: 712, side: 1 },
];
const CW = 470, CH = 160;
const FEATS = [['message-circle', 'Real-time chat'], ['video', 'Voice & video calls'], ['wifi-off', 'Works offline'], ['shield-check', 'Secure by design']];

function curveFor(c) {
  const ax = c.side < 0 ? c.x + CW : c.x;
  const ay = c.y + CH / 2;
  const ang = Math.atan2(ay - HUB[1], ax - HUB[0]);
  const hx = HUB[0] + Math.cos(ang) * 122, hy = HUB[1] + Math.sin(ang) * 122;
  const mx = (hx + ax) / 2;
  return sampleCubic([hx, hy], [mx, hy], [mx, ay], [ax, ay], 40);
}

export default {
  id: 'portals',
  vignette: 0.4,
  draw(ctx, lt, S) {
    const ph = S.sync.phrases; // [separate portals for students, parents, teachers & institutes, keep everyone connected]
    const times = [ph[0] + (ph[1] - ph[0]) * 0.6, ph[1], ph[2], ph[2] + 0.78];
    const tConn = ph[3];

    const g = ctx.createRadialGradient(HUB[0], HUB[1], 0, HUB[0], HUB[1], 1200);
    g.addColorStop(0, '#18286A');
    g.addColorStop(1, '#060B22');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    dots(ctx, { spacing: 46, r: 1.6, color: 'rgba(148,190,255,0.09)' });
    bug(ctx, '#fff', P(lt, 0.3, 0.5) * 0.85);
    ctx.save();
    about(ctx, 960, 560, { s: 1.02 + 0.03 * E.inOutQuad(clamp(lt / S.dur)) });

    // headline
    eyebrow(ctx, 960, 128, '06', 'FOUR PORTALS · ONE PLATFORM', C.cyan, lt, 0.0, { align: 'center' });
    revealWords(ctx, [{ t: 'Everyone.', at: 0.1 }, { t: 'Connected.', c: C.yellow, at: tConn + 0.1 }], 960, 232, lt, 0, { size: 84, align: 'center', ls: -2.4 });

    // orbit rings
    const hubIn = P(lt, -0.05, 0.7, E.outBack);
    ctx.save();
    ctx.globalAlpha = clamp(hubIn);
    ctx.translate(HUB[0], HUB[1]);
    ctx.rotate(lt * 0.4);
    ctx.setLineDash([6, 14]);
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 168, 0, TAU); ctx.stroke();
    ctx.rotate(-lt * 0.9);
    ctx.setLineDash([2, 10]);
    ctx.strokeStyle = rgba(C.yellow, 0.35);
    ctx.beginPath(); ctx.arc(0, 0, 214, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // connection lines with travelling data pulses
    CARDS.forEach((c, i) => {
      const t0 = times[i];
      const lp = P(lt, t0 + 0.1, 0.5, E.inOutCubic);
      if (lp <= 0) return;
      const pts = curveFor(c);
      ctx.save();
      ctx.strokeStyle = rgba(c.col, 0.55);
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.shadowColor = rgba(c.col, 0.8);
      ctx.shadowBlur = 12;
      polyProgress(ctx, pts, lp);
      ctx.restore();
      if (lp >= 1) {
        for (let k = 0; k < 3; k++) {
          const ph2 = ((lt - t0) * 0.75 + k / 3) % 1;
          const dir = i % 2 ? ph2 : 1 - ph2;
          const [px, py] = pointOnPoly(pts, dir);
          glow(ctx, px, py, 22, c.col, 0.7);
          circle(ctx, px, py, 4.5, '#fff');
        }
      }
    });

    // hub
    const pulseR = ((lt % 1.2) / 1.2);
    if (hubIn > 0.5) {
      ctx.save();
      ctx.strokeStyle = rgba(C.yellow, 0.45 * (1 - pulseR));
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(HUB[0], HUB[1], 110 + 140 * pulseR, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    const conn = P(lt, tConn, 0.6, E.outCubic);
    glow(ctx, HUB[0], HUB[1], 300 * hubIn * (1 + 0.25 * conn), C.yellow, 0.3 + 0.2 * conn);
    ctx.save();
    about(ctx, HUB[0], HUB[1], { s: hubIn * (1 + 0.06 * Math.sin(clamp((lt - tConn) / 0.4) * Math.PI)) });
    const hg = ctx.createRadialGradient(HUB[0] - 30, HUB[1] - 40, 10, HUB[0], HUB[1], 112);
    hg.addColorStop(0, '#FFE58A');
    hg.addColorStop(1, C.yellow);
    circle(ctx, HUB[0], HUB[1], 110, hg);
    drawCap(ctx, HUB[0], HUB[1] - 4, 128, C.blue);
    ctx.restore();

    // portal cards
    CARDS.forEach((c, i) => {
      const p = P(lt, times[i] - 0.08, 0.6, E.outExpo);
      if (p <= 0) return;
      const pop = P(lt, times[i] - 0.08, 0.5, E.outBack);
      ctx.save();
      ctx.globalAlpha = clamp(p * 1.6);
      ctx.translate(c.side * 90 * (1 - p), 0);
      about(ctx, c.x + CW / 2, c.y + CH / 2, { s: 0.85 + 0.15 * pop });
      const hot = conn * (0.5 + 0.5 * Math.sin(lt * 5 + i));
      fillRR(ctx, c.x, c.y, CW, CH, 30, 'rgba(255,255,255,.07)', { color: rgba(c.col, 0.25 + 0.25 * hot), blur: 40, y: 0 });
      strokeRR(ctx, c.x, c.y, CW, CH, 30, rgba(c.col, 0.45), 2);
      fillRR(ctx, c.x + 28, c.y + 38, 84, 84, 24, c.col);
      icon(ctx, c.ic, c.x + 70, c.y + 80, 42, C.ink, { lw: 2.2 });
      text(ctx, c.title, c.x + 136, c.y + 78, { font: F(800, 40), color: '#fff', ls: -0.8 });
      text(ctx, c.sub, c.x + 138, c.y + 116, { font: F(500, 23), color: '#A9B8DA' });
      ctx.restore();
    });

    // feature pills
    const fw = FEATS.map(([, l]) => textW(ctx, l, F(700, 21)) + 40 + 32);
    const total = fw.reduce((a, b) => a + b, 0) + 14 * (FEATS.length - 1);
    let fx = 960 - total / 2;
    FEATS.forEach(([ic, l], i) => {
      const p = P(lt, tConn + 0.25 + i * 0.12, 0.45, E.outBack);
      if (p > 0) {
        ctx.save();
        about(ctx, fx + fw[i] / 2, 968, { s: 0.6 + 0.4 * p });
        pill(ctx, l, fx, 944, { font: F(700, 21), h: 48, padX: 20, bg: 'rgba(255,255,255,.08)', color: '#fff', border: 'rgba(255,255,255,.16)', iconName: ic, iconColor: C.cyan, iconSize: 22, alpha: clamp(p * 2) });
        ctx.restore();
      }
      fx += fw[i] + 14;
    });
    ctx.restore();
  },
  cues(S) {
    const ph = S.sync.phrases;
    const times = [ph[0] + (ph[1] - ph[0]) * 0.6, ph[1], ph[2], ph[2] + 0.78];
    const tConn = ph[3];
    return [
      { t: 0.0, type: 'pop', midi: 62, gain: 0.35 },
      ...times.map((t, i) => ({ t: t - 0.08, type: 'swoosh', dur: 0.4, gain: 0.2, pan: CARDS[i].side * 0.6 })),
      ...times.map((t, i) => ({ t: t + 0.05, type: 'pop', midi: [74, 76, 79, 81][i], gain: 0.25, pan: CARDS[i].side * 0.6 })),
      ...times.map((t, i) => ({ t: t + 0.12, type: 'zap', gain: 0.12, pan: CARDS[i].side * 0.4 })),
      { t: tConn + 0.1, type: 'chime', midi: 86, gain: 0.35 },
      { t: tConn + 0.12, type: 'shimmer', gain: 0.3 },
      ...FEATS.map((_, i) => ({ t: tConn + 0.25 + i * 0.12, type: 'pop', midi: 79 + i * 2, gain: 0.14, pan: -0.45 + i * 0.3 })),
    ];
  },
};
