// 0:33 — "Stuck at midnight?" Connect AI explains step by step and builds notes in seconds
import { W, H, E, P, clamp, lerp, pulse, glow, rgba, about, vGrad, stars, rr, fillRR, strokeRR, circle, text, textW, F, MONO, icon, pill, sparkle, burst, formula, wrap, revealWords } from '../engine.js';
import { C, eyebrow, headline, bug } from '../brand.js';

const PX = 900, PY = 140, PW = 900, PH = 800;
const QUESTION = 'Why is u negative in the lens formula?';
const STEP1 = 'Distances are measured from the optical centre. The object sits on the incoming side, so u is negative.';
const CHIPS = [['notebook-pen', 'Short notes'], ['sigma', 'Formula sheet'], ['layers', 'Flashcards'], ['target', 'Practice set'], ['brain', 'Mnemonics'], ['lightbulb', 'ELI5 mode']];

function streamWords(ctx, s, x, y, t, t0, t1, { font, color, lh, maxW }) {
  const lines = wrap(ctx, s, font, maxW);
  const words = s.split(' ').length;
  const shown = Math.floor(words * clamp((t - t0) / (t1 - t0)));
  let used = 0;
  lines.forEach((l, i) => {
    const lw = l.split(' ');
    const take = Math.max(0, Math.min(lw.length, shown - used));
    used += lw.length;
    if (take > 0) text(ctx, lw.slice(0, take).join(' '), x, y + i * lh, { font, color });
  });
  return shown < words && t >= t0;
}

export default {
  id: 'ai',
  vignette: 0.42,
  draw(ctx, lt, S) {
    const ph = S.sync.phrases; // [stuck, connect AI explains, step by step, builds notes…]
    const tAI = ph[1], tStep = ph[2], tBuild = ph[3];
    const tNotes = tBuild + 0.36, tSheet = tBuild + 0.8;

    vGrad(ctx, '#050920', '#170D3E');
    stars(ctx, lt, { n: 150, seed: 21, alpha: 0.7 });
    const ign = P(lt, tAI - 0.1, 0.8, E.outCubic);
    glow(ctx, 1350, 520, 900, '#5B3FD6', 0.18 + 0.12 * ign);
    // the AI orb, igniting on "Connect AI"
    const orbR = 150 * (0.55 + 0.45 * ign) * (1 + 0.04 * Math.sin(lt * 3.2));
    glow(ctx, PX + 10, PY + 30, orbR * 2.6, C.lav, 0.32 * (0.3 + 0.7 * ign));
    glow(ctx, PX + 10, PY + 30, orbR * 1.4, C.cyan, 0.35 * ign);
    const og = ctx.createRadialGradient(PX - 20, PY, 0, PX + 10, PY + 30, orbR * 0.55);
    og.addColorStop(0, rgba('#FFFFFF', 0.95 * ign));
    og.addColorStop(0.45, rgba(C.lav, 0.85 * ign));
    og.addColorStop(1, rgba('#6D5AE6', 0));
    ctx.fillStyle = og;
    ctx.beginPath(); ctx.arc(PX + 10, PY + 30, orbR * 0.55, 0, Math.PI * 2); ctx.fill();
    bug(ctx, '#fff', P(lt, 0.3, 0.5) * 0.85);

    // ---- left column
    eyebrow(ctx, 120, 214, '04', 'CONNECT AI', C.lav, lt, 0.05);
    const tc = P(lt, 0.15, 0.5, E.outExpo);
    pill(ctx, '12:47 AM', 120, 254, { font: MONO(700, 22), h: 46, padX: 18, bg: 'rgba(255,255,255,.07)', color: '#CBD5E1', border: 'rgba(255,255,255,.12)', iconName: 'moon', iconColor: C.yellow, iconSize: 20, alpha: tc });
    headline(ctx, [[{ t: 'Stuck' }, { t: 'at' }], [{ t: 'midnight?' }]], 120, 418, lt, 0.2, { size: 106 });
    const g = ctx.createLinearGradient(120, 0, 720, 0);
    g.addColorStop(0, C.lav);
    g.addColorStop(1, C.cyan);
    revealWords(ctx, [{ t: 'Ask', c: g }, { t: 'Connect', c: g }, { t: 'AI.', c: g }], 120, 640, lt, tAI - 0.05, { size: 80, ls: -2.2, stagger: 0.08 });
    burst(ctx, 640, 600, lt, tAI + 0.25, { n: 12, seed: 61, colors: [C.lav, C.cyan, '#fff'], speed: [180, 420], life: 0.9, size: [5, 10], gravity: 80, shape: 'sparkle' });
    const chipT = [tNotes, tSheet, tSheet + 0.27, tSheet + 0.42, tSheet + 0.57, tSheet + 0.72];
    CHIPS.forEach(([ic, l], i) => {
      const p = P(lt, chipT[i] - 0.05, 0.45, E.outBack);
      if (p <= 0) return;
      const col = i % 3, row = Math.floor(i / 3);
      const x = 120 + col * 232, y = 704 + row * 68;
      const hot = i < 2 ? pulse(lt, chipT[i], chipT[i] + 0.9, 0.2) : 0;
      ctx.save();
      about(ctx, x + 110, y + 26, { s: 0.6 + 0.4 * p });
      if (hot > 0) { ctx.shadowColor = rgba(C.lav, 0.9 * hot); ctx.shadowBlur = 30 * hot; }
      fillRR(ctx, x, y, 220, 52, 26, hot > 0.3 ? rgba(C.lav, 0.35) : 'rgba(255,255,255,.08)');
      ctx.shadowBlur = 0;
      strokeRR(ctx, x, y, 220, 52, 26, rgba(C.lav, 0.45), 2);
      icon(ctx, ic, x + 30, y + 26, 22, C.lav, { lw: 2.3 });
      text(ctx, l, x + 52, y + 34, { font: F(700, 21), color: '#fff' });
      ctx.restore();
    });

    // ---- chat panel
    const pin = P(lt, -0.1, 0.9, E.outExpo);
    ctx.save();
    ctx.globalAlpha = clamp(pin * 1.4);
    ctx.translate((1 - pin) * 160, 0);
    fillRR(ctx, PX, PY, PW, PH, 32, 'rgba(255,255,255,.055)', { color: 'rgba(0,0,0,.35)', blur: 60, y: 24 });
    const bg = ctx.createLinearGradient(PX, PY, PX + PW, PY + PH);
    bg.addColorStop(0, rgba(C.lav, 0.55 * (0.4 + 0.6 * ign)));
    bg.addColorStop(0.5, 'rgba(255,255,255,.10)');
    bg.addColorStop(1, rgba(C.cyan, 0.25));
    strokeRR(ctx, PX, PY, PW, PH, 32, bg, 2);
    // header
    const av = ctx.createLinearGradient(PX + 30, PY + 30, PX + 90, PY + 90);
    av.addColorStop(0, C.lav);
    av.addColorStop(1, C.cyan);
    circle(ctx, PX + 58, PY + 48, 26, av);
    sparkle(ctx, PX + 58, PY + 48, 28 * (1 + 0.15 * Math.sin(lt * 4) * ign), '#fff', lt * 0.6);
    text(ctx, 'Connect AI', PX + 98, PY + 42, { font: F(800, 27), color: '#fff', ls: -0.4 });
    circle(ctx, PX + 104, PY + 66, 5, '#4ADE80');
    text(ctx, 'Online · explains every step', PX + 116, PY + 72, { font: F(500, 17), color: '#94A3B8' });
    pill(ctx, 'Ray Optics · Class 12', PX + PW - 30, PY + 26, { font: F(700, 17), h: 40, padX: 16, bg: 'rgba(255,255,255,.08)', color: '#E2E8F0', border: 'rgba(255,255,255,.14)', align: 'right' });
    ctx.fillStyle = 'rgba(255,255,255,.10)';
    ctx.fillRect(PX + 28, PY + 100, PW - 56, 1);

    // composer (typing) — bottom of panel
    const cy = PY + PH - 78;
    fillRR(ctx, PX + 30, cy, PW - 60, 56, 28, 'rgba(255,255,255,.07)');
    strokeRR(ctx, PX + 30, cy, PW - 60, 56, 28, 'rgba(255,255,255,.12)', 2);
    const typed = Math.floor(QUESTION.length * clamp((lt - 0.35) / 0.85));
    const sent = lt >= 1.3;
    if (!sent && typed > 0) {
      const s = QUESTION.slice(0, typed);
      text(ctx, s, PX + 60, cy + 36, { font: F(500, 21), color: '#fff' });
      if (Math.floor(lt * 4) % 2 === 0) { ctx.fillStyle = C.lav; ctx.fillRect(PX + 62 + textW(ctx, s, F(500, 21)), cy + 16, 2.5, 26); }
    } else if (!sent || lt > 1.5) {
      text(ctx, 'Ask anything — any subject, any chapter…', PX + 60, cy + 36, { font: F(500, 21), color: '#64748B' });
    }
    const sp = Math.sin(clamp((lt - 1.25) / 0.2) * Math.PI);
    ctx.save();
    about(ctx, PX + PW - 58, cy + 28, { s: 1 + 0.2 * sp });
    circle(ctx, PX + PW - 58, cy + 28, 22, av);
    icon(ctx, 'send', PX + PW - 60, cy + 28, 20, '#fff', { lw: 2.4 });
    ctx.restore();

    // user bubble
    const ub = P(lt, 1.3, 0.45, E.outExpo);
    if (ub > 0) {
      const bw = textW(ctx, QUESTION, F(600, 22)) + 48;
      const bx = PX + PW - 30 - bw;
      const by = lerp(cy - 10, PY + 126, ub);
      const ug = ctx.createLinearGradient(bx, by, bx + bw, by);
      ug.addColorStop(0, '#3B82F6');
      ug.addColorStop(1, '#2563EB');
      ctx.save();
      ctx.globalAlpha = clamp(ub * 2);
      fillRR(ctx, bx, by, bw, 58, [26, 26, 6, 26], ug);
      text(ctx, QUESTION, bx + 24, by + 37, { font: F(600, 22), color: '#fff' });
      ctx.restore();
    }
    // thinking dots
    const th = pulse(lt, 1.6, 2.1, 0.08);
    if (th > 0) {
      ctx.save();
      ctx.globalAlpha = th;
      fillRR(ctx, PX + 30, PY + 206, 100, 50, [6, 25, 25, 25], 'rgba(255,255,255,.09)');
      for (let d = 0; d < 3; d++) circle(ctx, PX + 58 + d * 22, PY + 231 - Math.abs(Math.sin(lt * 8 - d * 0.7)) * 8, 6, C.lav);
      ctx.restore();
    }
    // answer card, growing step by step
    const AX = PX + 30, AY = PY + 206;
    const ah = 84 + 120 * P(lt, 2.0, 0.4, E.outCubic) + 152 * P(lt, 2.95, 0.4, E.outCubic) + 124 * P(lt, tStep - 0.08, 0.4, E.outCubic);
    const ap = P(lt, 2.0, 0.35);
    if (ap > 0) {
      ctx.save();
      ctx.globalAlpha = ap;
      fillRR(ctx, AX, AY, 820, ah, [6, 26, 26, 26], 'rgba(255,255,255,.08)');
      const ag = ctx.createLinearGradient(0, AY, 0, AY + ah);
      ag.addColorStop(0, C.lav);
      ag.addColorStop(1, C.cyan);
      fillRR(ctx, AX, AY + 14, 5, ah - 28, 3, ag);
      ctx.beginPath();
      rr(ctx, AX, AY, 820, ah, [6, 26, 26, 26]);
      ctx.clip();
      const badge = (n, label, y, t0) => {
        const p = P(lt, t0, 0.4, E.outBack);
        if (p <= 0) return;
        ctx.save();
        about(ctx, AX + 44, y, { s: p });
        circle(ctx, AX + 44, y, 17, C.lav);
        text(ctx, String(n), AX + 44, y + 1, { font: F(800, 18), color: C.ink, align: 'center', baseline: 'middle' });
        ctx.restore();
        text(ctx, label, AX + 74, y + 8, { font: F(800, 23), color: '#fff', alpha: clamp(p * 2) });
      };
      badge(1, 'Sign convention', AY + 42, 2.05);
      const typing1 = streamWords(ctx, STEP1, AX + 74, AY + 86, lt, 2.12, 2.9, { font: F(500, 21), color: '#CBD5E1', lh: 31, maxW: 720 });
      badge(2, 'Lens formula', AY + 164, 3.0);
      const fb = P(lt, 3.15, 0.45, E.outBack);
      if (fb > 0) {
        ctx.save();
        about(ctx, AX + 284, AY + 232, { s: 0.7 + 0.3 * fb });
        ctx.globalAlpha *= clamp(fb * 2);
        fillRR(ctx, AX + 74, AY + 190, 420, 88, 18, 'rgba(0,0,0,.28)');
        strokeRR(ctx, AX + 74, AY + 190, 420, 88, 18, rgba(C.lav, 0.4), 2);
        formula(ctx, [{ n: '1', d: 'v' }, '  −  ', { n: '1', d: 'u', c: C.yellow }, '  =  ', { n: '1', d: 'f' }], AX + 284, AY + 232, 36, '#fff', { align: 'center' });
        ctx.restore();
      }
      badge(3, 'Solve', AY + 316, tStep);
      const sl = P(lt, tStep + 0.1, 0.4);
      text(ctx, '1/60 − 1/u = 1/20   →   u = −30 cm', AX + 74, AY + 360, { font: MONO(700, 22), color: '#E2E8F0', alpha: sl });
      const ok = P(lt, tStep + 0.65, 0.4, E.outBack);
      if (ok > 0) {
        ctx.save();
        about(ctx, AX + 86, AY + 390, { s: ok });
        circle(ctx, AX + 86, AY + 390, 13, '#22C55E');
        icon(ctx, 'check', AX + 86, AY + 390, 16, '#fff', { lw: 3.4 });
        ctx.restore();
        text(ctx, 'The object is 30 cm in front of the lens.', AX + 110, AY + 398, { font: F(700, 21), color: '#4ADE80', alpha: clamp(ok * 2) });
      }
      ctx.restore();
      if (typing1) circle(ctx, AX + 760, AY + 42, 4 + Math.sin(lt * 12) * 1.5, C.lav);
    }
    // generated files land as attachments
    [[tNotes, 'notebook-pen', 'Short notes', 'Ray Optics · 1 page', PX + 30], [tSheet, 'sigma', 'Formula sheet', '12 formulas', PX + 445]].forEach(([t0, ic, title, sub, x], i) => {
      const p = P(lt, t0 - 0.05, 0.55, E.outBack);
      if (p <= 0) return;
      const y = PY + PH - 160;
      ctx.save();
      ctx.globalAlpha = clamp(p * 2);
      ctx.translate(0, (1 - p) * 40);
      fillRR(ctx, x, y, 395, 68, 18, '#fff', { color: rgba(C.lav, 0.45), blur: 26, y: 8 });
      fillRR(ctx, x + 12, y + 10, 48, 48, 14, i ? '#FFF1BF' : C.lavSoft);
      icon(ctx, ic, x + 36, y + 34, 24, C.ink, { lw: 2.3 });
      text(ctx, title, x + 74, y + 30, { font: F(800, 20), color: C.ink });
      text(ctx, sub, x + 74, y + 54, { font: F(500, 16), color: C.slate });
      circle(ctx, x + 362, y + 34, 13, '#22C55E');
      icon(ctx, 'check', x + 362, y + 34, 15, '#fff', { lw: 3.2 });
      ctx.restore();
      burst(ctx, x + 362, y + 34, lt, t0 + 0.2, { n: 10, seed: 70 + i, colors: [C.lav, C.cyan, C.yellow], speed: [150, 380], life: 0.7, size: [4, 8], gravity: 200, shape: 'sparkle' });
    });
    ctx.restore();
  },
  cues(S) {
    const ph = S.sync.phrases;
    const tAI = ph[1], tStep = ph[2], tBuild = ph[3];
    const tNotes = tBuild + 0.36, tSheet = tBuild + 0.8;
    return [
      { t: 0.35, type: 'typing', dur: 0.85, gain: 0.3, pan: 0.4 },
      { t: 1.27, type: 'swoosh', dur: 0.35, gain: 0.3, pan: 0.4 },
      { t: tAI - 0.1, type: 'shimmer', gain: 0.5 },
      { t: 1.62, type: 'blip', midi: 81, gain: 0.15, pan: 0.2 },
      { t: 2.05, type: 'pop', midi: 74, gain: 0.25, pan: 0.2 },
      { t: 2.12, type: 'typing', dur: 0.78, gain: 0.1, pan: 0.2, soft: true },
      { t: 3.0, type: 'pop', midi: 76, gain: 0.25, pan: 0.2 },
      { t: 3.15, type: 'swoosh', dur: 0.3, gain: 0.15, pan: 0.2 },
      { t: tStep, type: 'pop', midi: 79, gain: 0.25, pan: 0.2 },
      { t: tStep + 0.65, type: 'chime', midi: 86, gain: 0.32, pan: 0.2 },
      { t: tNotes, type: 'ding', gain: 0.28, pan: 0.1 },
      { t: tSheet, type: 'ding', gain: 0.28, pan: 0.4, up: 2 },
      ...[0.27, 0.42, 0.57, 0.72].map((d, i) => ({ t: tSheet + d, type: 'pop', midi: 76 + i * 2, gain: 0.15, pan: -0.5 })),
    ];
  },
};
