// 0:04.5 — logo reveal: "Meet School Connect. One workspace for JEE, NEET and your board exams."
import { W, H, E, P, clamp, lerp, glow, rgba, about, revealWords, textW, setFont, text, F, TAU, sparkle, pill } from '../engine.js';
import { C, drawCap, lockupMetrics, heroShapes } from '../brand.js';

const CHIPS = ['JEE Main', 'JEE Advanced', 'NEET UG', 'CUET UG', 'CBSE Boards', 'WBJEE', '+6 more'];

export default {
  id: 'logo',
  vignette: 0.3,
  draw(ctx, lt, S) {
    const ph = S.sync.phrases;
    ctx.fillStyle = C.blue;
    ctx.fillRect(0, 0, W, H);
    glow(ctx, 960, 450, 1050, '#3359CC', 0.55);
    heroShapes(ctx, lt, {
      pink: P(lt, 0.05, 0.9, E.outExpo),
      wave: P(lt, 0.1, 0.9, E.outExpo),
      cyan: P(lt, 0.45, 0.55, E.outBack),
      yellow: P(lt, 0.55, 0.5, E.outBack),
      lav: P(lt, 0.62, 0.5, E.outBack),
    }, { pinkScale: 0.84 });

    ctx.save();
    about(ctx, 960, 520, { s: 1 + 0.045 * E.inOutQuad(clamp(lt / S.dur)) });

    // shockwave rings from the impact
    for (let k = 0; k < 3; k++) {
      const tau = lt - k * 0.13;
      if (tau > 0 && tau < 1.15) {
        const p = tau / 1.15;
        ctx.strokeStyle = rgba('#ffffff', 0.32 * (1 - p));
        ctx.lineWidth = 2 + 12 * (1 - p);
        ctx.beginPath();
        ctx.arc(960, 430, 90 + 950 * E.outCubic(p), 0, TAU);
        ctx.stroke();
      }
    }

    const size = 128;
    const m = lockupMetrics(ctx, size);
    const x0 = 960 - m.total / 2;
    const cy = 430;
    const capIn = P(lt, 0.0, 0.75, E.outBackBig);
    const slide = P(lt, 0.62, 0.7, E.inOutCubic);
    const capX = lerp(960, x0 + m.cap / 2, slide);
    const capSize = m.cap * lerp(1.55, 1, slide) * Math.max(0, capIn);
    glow(ctx, capX, cy, 420 * clamp(capIn), C.yellow, 0.32 * (1 - slide * 0.55));
    drawCap(ctx, capX, cy, capSize, C.yellow, { rot: (1 - capIn) * -0.6, glowColor: 'rgba(255,201,51,.55)', glowBlur: 34 });

    // wordmark, letter by letter (positions from prefix widths keep kerning)
    const word = 'School-Connect';
    const wx = x0 + m.cap + m.gap;
    const base = cy + size * 0.36;
    for (let i = 0; i < word.length; i++) {
      const st = 1.02 + i * 0.028;
      const p = P(lt, st, 0.55, E.outExpo);
      if (p <= 0) continue;
      const px = wx + (i ? textW(ctx, word.slice(0, i), m.font, m.ls) : 0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(px - 20, base - size * 1.05, size, size * 1.4);
      ctx.clip();
      text(ctx, word[i], px, base + (1 - p) * size * 0.95, { font: m.font, color: '#fff', ls: m.ls, alpha: clamp(p * 3) });
      ctx.restore();
    }
    // warm glint travelling through the letters
    const sh = lt - 1.85;
    if (sh > 0 && sh < 0.8) {
      const gx = lerp(wx - 300, wx + m.tw + 300, E.inOutQuad(sh / 0.8));
      const g = ctx.createLinearGradient(gx - 160, 0, gx + 160, 0);
      g.addColorStop(0, 'rgba(255,233,163,0)');
      g.addColorStop(0.5, 'rgba(255,214,90,1)');
      g.addColorStop(1, 'rgba(255,233,163,0)');
      ctx.save();
      setFont(ctx, m.font, m.ls);
      ctx.fillStyle = g;
      ctx.fillText(word, wx, base);
      ctx.letterSpacing = '0px';
      ctx.restore();
    }
    // twinkles near the mark
    const tw = P(lt, 1.0, 0.4);
    if (tw > 0) {
      sparkle(ctx, x0 - 30, cy - 110, 34 * (0.6 + 0.4 * Math.sin(lt * 5)), '#fff', lt, tw);
      sparkle(ctx, x0 + m.total + 30, cy + 70, 26 * (0.6 + 0.4 * Math.sin(lt * 4 + 1)), C.yellow, -lt, tw);
      sparkle(ctx, x0 + m.total - 120, cy - 120, 18, C.pink, lt * 0.5, tw);
    }

    // tagline
    revealWords(ctx, [{ t: 'One' }, { t: 'workspace.' }, { t: 'Every', c: C.yellow }, { t: 'exam.', c: C.yellow }], 960, 588, lt, ph[1] - 0.08, { size: 52, weight: 700, color: C.sky, align: 'center', stagger: 0.09, ls: -1 });

    // exam chips, timed to the narration
    const jee = ph[1] + (ph[2] - ph[1]) * 0.62;
    const times = [jee, jee + 0.12, ph[2], ph[2] + 0.24, ph[3] + 0.3, ph[3] + 0.5, ph[3] + 0.68];
    const font = F(700, 28);
    const widths = CHIPS.map((c) => textW(ctx, c, font) + 48);
    const gap = 16;
    const total = widths.reduce((a, b) => a + b, 0) + gap * (CHIPS.length - 1);
    let cx = 960 - total / 2;
    CHIPS.forEach((c, i) => {
      const p = P(lt, times[i], 0.5, E.outBack);
      const hi = i === 4 ? P(lt, ph[3] + 0.3, 0.3) : 0;
      if (p > 0) {
        ctx.save();
        about(ctx, cx + widths[i] / 2, 690, { s: 0.6 + 0.4 * p });
        ctx.globalAlpha = clamp(p * 2);
        pill(ctx, c, cx, 661, { font, h: 58, padX: 24, bg: hi > 0.5 ? C.yellow : '#fff', color: C.ink, shadow: { color: 'rgba(10,20,60,.28)', blur: 18, y: 6 } });
        ctx.restore();
      }
      cx += widths[i] + gap;
    });
    ctx.restore();
  },
  cues(S) {
    const ph = S.sync.phrases;
    const jee = ph[1] + (ph[2] - ph[1]) * 0.62;
    const times = [jee, jee + 0.12, ph[2], ph[2] + 0.24, ph[3] + 0.3, ph[3] + 0.5, ph[3] + 0.68];
    return [
      { t: 0.62, type: 'swoosh', dur: 0.5, gain: 0.35 },
      { t: 0.8, type: 'cascade', n: 14, step: 0.03, gain: 0.12, midi: 79 },
      { t: 1.7, type: 'shimmer', gain: 0.35 },
      ...times.map((t, i) => ({ t, type: 'pop', midi: 72 + i * 2, gain: 0.32, pan: (i - 3) * 0.18 })),
    ];
  },
};
