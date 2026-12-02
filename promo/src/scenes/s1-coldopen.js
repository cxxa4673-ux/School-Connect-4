// 0:00 — "Every mistake… is a mark in disguise."
import { W, H, E, P, clamp, lerp, glow, rgba, mix, about, stars, revealWords, drawCross, drawCheck, burst, textW, F, scrambleText, text } from '../engine.js';
import { C, swoosh } from '../brand.js';

const MARKS = [
  { x: 330, y: 235, s: 150, r: -0.22, at: 0.5 },
  { x: 1600, y: 250, s: 170, r: 0.2, at: 1.0 },
  { x: 370, y: 865, s: 130, r: 0.16, at: 1.5 },
  { x: 1565, y: 860, s: 150, r: -0.14, at: 1.75 },
];
const SIZE = 150;
const LS = -4.5;

export default {
  id: 'coldopen',
  vignette: 0.45,
  draw(ctx, lt, S) {
    const [m1, m2] = S.sync.phrases;
    const warm = P(lt, m2 - 0.05, 1.2, E.outCubic);

    ctx.fillStyle = C.night;
    ctx.fillRect(0, 0, W, H);
    glow(ctx, 960, 540, 1150, mix('#14245F', '#2E3270', warm), 0.6);
    glow(ctx, 960, 600, 760, C.yellow, 0.1 * warm);
    // ruled answer-sheet lines drifting upward
    const off = (lt * 14) % 64;
    ctx.fillStyle = rgba('#7C9CFF', 0.06 * (1 - warm * 0.5));
    for (let y = -off; y < H + 64; y += 64) ctx.fillRect(0, y, W, 2);
    ctx.fillStyle = rgba(C.coral, 0.14 * (1 - warm));
    ctx.fillRect(200, 0, 3, H);
    stars(ctx, lt, { n: 70, seed: 4, alpha: 0.35, color: '#9DB4FF' });

    // impact shake + slow push-in
    let sx = 0, sy = 0;
    for (const m of MARKS) {
      const d = lt - (m.at + 0.1);
      if (d > 0 && d < 0.35) {
        const a = (1 - d / 0.35) ** 2 * 16;
        sx += Math.sin(d * 95) * a;
        sy += Math.cos(d * 70) * a * 0.7;
      }
    }
    ctx.save();
    ctx.translate(sx, sy);
    about(ctx, 960, 540, { s: 1 + 0.05 * E.inOutQuad(clamp(lt / S.dur)) });

    // red crosses slam in, then flip into yellow ticks
    MARKS.forEach((m, i) => {
      const p = clamp((lt - m.at) / 0.14);
      if (p <= 0) return;
      const flipT = m2 + 0.08 + i * 0.09;
      const fp = clamp((lt - flipT) / 0.3);
      const settle = Math.sin(clamp((lt - m.at - 0.14) / 0.25) * Math.PI) * 0.08;
      const sc = lerp(2.6, 1, E.outCubic(p)) * (1 + settle);
      const flipS = Math.abs(Math.cos(fp * Math.PI));
      const check = fp >= 0.5;
      ctx.save();
      ctx.translate(m.x, m.y + (check ? Math.sin(lt * 2.2 + i) * 6 : 0));
      ctx.rotate(m.r * (check ? 0.4 : 1));
      ctx.scale(sc * Math.max(0.03, flipS), sc);
      ctx.globalAlpha = E.outCubic(p);
      ctx.shadowColor = check ? 'rgba(255,201,51,.9)' : 'rgba(255,77,61,.65)';
      ctx.shadowBlur = check ? 46 : 26;
      if (check) drawCheck(ctx, 0, 0, m.s, C.yellow, m.s * 0.15);
      else drawCross(ctx, 0, 0, m.s, '#FF4D3D', m.s * 0.15);
      ctx.restore();
      burst(ctx, m.x, m.y, lt, m.at + 0.12, { n: 12, seed: 10 + i, colors: ['#FF4D3D', '#FF6B57', '#B91C1C'], speed: [320, 720], life: 0.55, size: [3, 8], gravity: 900 });
      burst(ctx, m.x, m.y, lt, flipT + 0.15, { n: 11, seed: 20 + i, colors: [C.yellow, '#fff', C.yellowSoft], speed: [200, 540], life: 0.95, size: [5, 10], gravity: 160, shape: 'sparkle' });
    });

    // line 1 starts centred, then rises to make room
    const mv = P(lt, m2 - 0.15, 0.55, E.inOutCubic);
    const y1 = lerp(595, 410, mv);
    const r1 = revealWords(ctx, [{ t: 'Every', at: m1 - 0.08 }, { t: 'mistake', at: m1 + 0.28 }], 960, y1, lt, 0, { size: SIZE, align: 'center', ls: LS });

    // teacher's red-pen squiggle under "mistake"
    const mk = r1.boxes[1];
    const sq = P(lt, m1 + 0.72, 0.38, E.inOutQuad);
    const sqFade = 1 - P(lt, m2 - 0.1, 0.35);
    if (sq > 0 && sqFade > 0) {
      ctx.save();
      ctx.globalAlpha = sqFade;
      ctx.strokeStyle = '#FF4D3D';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const n = Math.floor(60 * sq);
      for (let k = 0; k <= n; k++) {
        const x = mk.x + (mk.w * k) / 60;
        const y = y1 + 34 + Math.sin(k * 0.95) * 9;
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // line 2 — "is a mark"
    const r2 = revealWords(ctx, [{ t: 'is', at: m2 }, { t: 'a', at: m2 + 0.14 }, { t: 'mark', at: m2 + 0.28, c: C.yellow }], 960, 575, lt, 0, { size: SIZE, align: 'center', ls: LS });
    const mark = r2.boxes[2];
    // anamorphic streak through "mark"
    const st = lt - (m2 + 0.32);
    if (st > 0 && st < 0.9) {
      const p = st / 0.9;
      const cx = mark.x + mark.w / 2, cy = 575 - 55;
      const half = 900 * E.outCubic(p);
      const g = ctx.createLinearGradient(cx - half, 0, cx + half, 0);
      g.addColorStop(0, 'rgba(255,233,163,0)');
      g.addColorStop(0.5, `rgba(255,240,200,${0.85 * (1 - p)})`);
      g.addColorStop(1, 'rgba(255,233,163,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - half, cy - 2, half * 2, 4);
      glow(ctx, cx, cy, 260, C.yellow, 0.35 * (1 - p));
    }
    swoosh(ctx, mark.x - 6, 575 + 30, mark.w + 12, P(lt, m2 + 0.5, 0.4, E.inOutQuad), C.yellow, 11);

    // line 3 — "in disguise." (the word itself is disguised: glitch-scramble)
    const font = F(800, SIZE);
    ctx.save();
    const wIn = textW(ctx, 'in', font, LS);
    const wSp = textW(ctx, ' ', font, LS);
    const wDis = textW(ctx, 'disguise.', font, LS);
    ctx.restore();
    const x3 = 960 - (wIn + wSp + wDis) / 2;
    revealWords(ctx, [{ t: 'in', at: m2 + 0.7 }], x3, 740, lt, 0, { size: SIZE, ls: LS });
    const dT = m2 + 0.84;
    const dDur = 0.55;
    if (lt > dT) {
      const glitch = lt < dT + dDur ? 1 - (lt - dT) / dDur : 0;
      if (glitch > 0) {
        scrambleText(ctx, 'disguise.', x3 + wIn + wSp - 7 * glitch, 740, lt, dT, { font, color: rgba(C.cyan, 0.7), dur: dDur, ls: LS, seed: 3 });
        scrambleText(ctx, 'disguise.', x3 + wIn + wSp + 7 * glitch, 740, lt, dT, { font, color: rgba('#FF4D3D', 0.7), dur: dDur, ls: LS, seed: 3 });
      }
      scrambleText(ctx, 'disguise.', x3 + wIn + wSp, 740, lt, dT, { font, color: '#fff', dur: dDur, ls: LS, seed: 3 });
    }
    ctx.restore();

    // whisper of the brand before the reveal
    const tag = P(lt, 3.0, 0.5) * (1 - P(lt, 3.9, 0.2));
    text(ctx, 'SCHOOL-CONNECT PRESENTS', 960, 980, { font: F(700, 20), color: rgba('#fff', 0.55), align: 'center', ls: 8, alpha: tag });
  },
  cues(S) {
    const [m1, m2] = S.sync.phrases;
    const out = [];
    MARKS.forEach((m, i) => out.push({ t: m.at + 0.08, type: 'slam', gain: 0.9 - i * 0.08, pan: (m.x - 960) / 1200 }));
    out.push({ t: m1 + 0.72, type: 'pen', dur: 0.38, gain: 0.5 });
    const notes = [74, 78, 81, 86];
    MARKS.forEach((m, i) => out.push({ t: m2 + 0.08 + i * 0.09 + 0.14, type: 'chime', midi: notes[i], gain: 0.42, pan: (m.x - 960) / 1200 }));
    out.push({ t: m2 + 0.3, type: 'shimmer', gain: 0.45 });
    out.push({ t: m2 + 0.84, type: 'glitch', dur: 0.5, gain: 0.35 });
    return out;
  },
};
