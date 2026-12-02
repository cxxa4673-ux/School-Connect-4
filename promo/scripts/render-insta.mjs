/**
 * Instagram starter kit for School-Connect, rendered with the same engine and brand as the film.
 *
 *   node scripts/render-insta.mjs --stills               → instagram/ profile pictures, highlight covers,
 *                                                          reel cover, 6-slide launch carousel
 *   node scripts/render-insta.mjs --reel-still 3,20,58   → build/stills/reel_<t>.png (layout checks)
 *   node scripts/render-insta.mjs --reel                 → instagram/reel-9x16.mp4 (1080×1920, captions burned in)
 *
 * FFMPEG env var may point at an ffmpeg binary (defaults to `ffmpeg` on PATH).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createCanvas, GlobalFonts, Path2D, loadImage } from '@napi-rs/canvas';
import { setEnv, E, P, clamp, glow, rgba, about, fillRR, strokeRR, circle, text, F, MONO, icon, pill, setFont, dotPattern, rng } from '../src/engine.js';
import { C, drawCap, drawLockup, owl } from '../src/brand.js';
import { renderFrame, setImages, TL } from '../src/film.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
process.chdir(ROOT);
for (const [file, fam] of [
  ['Inter_400Regular.ttf', 'Inter-400'], ['Inter_500Medium.ttf', 'Inter-500'], ['Inter_600SemiBold.ttf', 'Inter-600'],
  ['Inter_700Bold.ttf', 'Inter-700'], ['Inter_800ExtraBold.ttf', 'Inter-800'], ['Inter_900Black.ttf', 'Inter-900'],
  ['JetBrainsMono_500Medium.ttf', 'JBM-500'], ['JetBrainsMono_700Bold.ttf', 'JBM-700'],
]) GlobalFonts.registerFromPath(path.join('assets/fonts', file), fam);
setEnv({ Path2D, createCanvas: (w, h) => createCanvas(w, h) });
const HERO = await loadImage(fs.readFileSync('assets/img/hero.jpg'));
setImages({ hero: HERO });

const OUT = 'instagram';
for (const d of [OUT, `${OUT}/highlights`, `${OUT}/carousel`, 'build/stills']) fs.mkdirSync(d, { recursive: true });

const film = createCanvas(1920, 1080);
const fctx = film.getContext('2d');
const filmFrame = (t) => { renderFrame(fctx, t); return film; };
const save = async (canvas, file) => { fs.writeFileSync(file, await canvas.encode('png')); console.log(file); };

// ------------------------------------------------------------------------------------ helpers
function dotsWH(ctx, w, h, { spacing = 44, r = 1.8, color = 'rgba(148,190,255,0.085)', ox = 0, oy = 0 } = {}) {
  ctx.save();
  ctx.translate(ox % spacing, oy % spacing);
  ctx.fillStyle = dotPattern(ctx, spacing, r, color);
  ctx.fillRect(-spacing, -spacing, w + spacing * 2, h + spacing * 2);
  ctx.restore();
}
let grainTile = null;
function grainWH(ctx, w, h, alpha = 0.035) {
  if (!grainTile) {
    grainTile = createCanvas(256, 256);
    const g = grainTile.getContext('2d');
    const id = g.createImageData(256, 256);
    const r = rng(4321);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = 128 + (r() - 0.5) * 255;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
      id.data[i + 3] = 255;
    }
    g.putImageData(id, 0, 0);
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(grainTile, 'repeat');
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
function bgBrand(ctx, w, h, t = 0) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0B1645');
  g.addColorStop(0.55, '#162A7C');
  g.addColorStop(1, C.blue);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  glow(ctx, w * 0.9 + Math.sin(t * 0.5) * 30, h * 0.14, w * 0.85, '#3D66DB', 0.42);
  glow(ctx, w * 0.06, h * 0.88 + Math.cos(t * 0.4) * 30, w * 0.95, '#2B4FC6', 0.34);
  dotsWH(ctx, w, h, { ox: -t * 8 });
}
/** film frame in a rounded "screen" card */
function filmCard(ctx, src, x, y, w, { r = 30, border = 'rgba(255,255,255,.16)' } = {}) {
  const h = (w * 9) / 16;
  fillRR(ctx, x, y, w, h, r, '#000', { color: 'rgba(3,8,30,.55)', blur: 60, y: 26 });
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, 1920, 1080, x, y, w, h);
  ctx.restore();
  strokeRR(ctx, x, y, w, h, r, border, 2);
  return h;
}
/** "**word**" → highlighted tokens; punctuation glued to the previous word stays on its line */
function tokenize(s) {
  const toks = [];
  let prevSpace = true;
  s.split('**').forEach((part, i) => {
    const hi = i % 2 === 1;
    const startsSpace = /^\s/.test(part);
    part.split(/\s+/).filter(Boolean).forEach((w, k) => toks.push({ w, hi, glue: k === 0 && !startsSpace && !prevSpace && toks.length > 0 }));
    if (part.length) prevSpace = /\s$/.test(part);
  });
  const units = [];
  for (const t of toks) {
    if (t.glue && units.length) units[units.length - 1].push(t);
    else units.push([t]);
  }
  return units;
}
function richText(ctx, s, cx, cy, { font, lh, maxW, color = '#fff', hi = C.yellow, ls = 0, align = 'center', shadow, measure = false } = {}) {
  // "\n" forces a line break; highlight markers may span it
  const units = [];
  const breaks = new Set();
  let hiOpen = false;
  for (const para of s.split('\n')) {
    const src = (hiOpen ? '**' : '') + para;
    hiOpen = (para.split('**').length - 1) % 2 === 1 ? !hiOpen : hiOpen;
    if (units.length) breaks.add(units.length);
    units.push(...tokenize(src));
  }
  setFont(ctx, font, ls);
  const sp = ctx.measureText(' ').width;
  const uw = units.map((u) => u.reduce((a, t) => a + ctx.measureText(t.w).width, 0));
  ctx.letterSpacing = '0px';
  const lines = [];
  let cur = [], cw = 0;
  units.forEach((u, i) => {
    const add = (cur.length ? sp : 0) + uw[i];
    if (cur.length && (cw + add > maxW || breaks.has(i))) { lines.push({ items: cur, w: cw }); cur = []; cw = 0; }
    cw += (cur.length ? sp : 0) + uw[i];
    cur.push(i);
  });
  if (cur.length) lines.push({ items: cur, w: cw });
  if (measure) return lines.length;
  const y0 = cy - ((lines.length - 1) * lh) / 2;
  ctx.save();
  if (shadow) { ctx.shadowColor = shadow.color; ctx.shadowBlur = shadow.blur; ctx.shadowOffsetY = shadow.y || 0; }
  lines.forEach((ln, li) => {
    let x = align === 'center' ? cx - ln.w / 2 : cx;
    ln.items.forEach((ui, k) => {
      if (k) x += sp;
      for (const t of units[ui]) {
        text(ctx, t.w, x, y0 + li * lh, { font, color: t.hi ? hi : color, ls });
        setFont(ctx, font, ls);
        x += ctx.measureText(t.w).width;
        ctx.letterSpacing = '0px';
      }
    });
  });
  ctx.restore();
  return lines.length;
}

// ------------------------------------------------------------------- reel captions (VO-synced)
// Phrase timings come from the narration analysis (src/timeline.gen.js); one caption per phrase.
const CAP_TEXT = {
  coldopen: ['Every **mistake**…', 'is a **mark** in disguise.'],
  logo: ['Meet **School Connect.**', 'One workspace for **JEE, NEET,**', '', 'and your **board exams.**'],
  cbt: ['Take full **mock tests** on a real **NTA-style** screen.', 'Live **timer,**', 'question **palette,**', 'negative **marking…**', 'just like **exam day.**'],
  loop: ['Every question you **miss**', "lands in **tomorrow's revision list,**", '**automatically.**', 'Revise for **15 minutes,**', 'then **test it again.**'],
  pyq: ['Practise over **50,000** real previous-year questions,', 'filtered by **chapter,**', '**year**', 'and **difficulty.**'],
  ai: ['Stuck at **midnight?**', '**Connect AI** explains every solution,', '**step by step,**', 'and builds **notes** and **formula sheets** in seconds.'],
  revise: ['Track your **syllabus** chapter by chapter,', 'and revise with **flashcards** and **mind maps.**'],
  portals: ['Separate portals for **students,**', '**parents,**', '**teachers** and **institutes**', 'keep everyone **connected.**'],
  cta: ['Attempt **one paper** today.', 'Fix what you missed **tomorrow.**', '**School Connect.**', '**Start free** · link in bio'],
};
const CAPS = [];
for (const sc of TL.scenes) {
  const sy = TL.sync[sc.id];
  CAP_TEXT[sc.id].forEach((s, i) => {
    let start = sc.start + sy.phrases[i], end = sc.start + sy.phraseEnds[i];
    if (!s) { CAPS[CAPS.length - 1].end = end; return; } // merged into the previous caption
    CAPS.push({ s, start, end });
  });
}
CAPS[CAPS.length - 1].end = TL.duration + 1; // final CTA holds to the end
CAPS.forEach((c, i) => {
  const next = CAPS[i + 1];
  const gap = next ? next.start - c.end : 9;
  c.hide = gap < 0.7 ? next.start - 0.06 : c.end + 0.35;
});

const RW = 1080, RH = 1920;
const CARD = { x: 24, y: 662, w: 1032 };
CARD.h = (CARD.w * 9) / 16;

function reelHeader(ctx) {
  drawLockup(ctx, RW / 2, 368, 58, { align: 'center' });
  text(ctx, 'JEE · NEET · Boards', RW / 2, 498, { font: F(900, 92), color: '#fff', align: 'center', ls: -2.6 });
  text(ctx, 'Mock tests · PYQs · AI doubt-solving', RW / 2, 566, { font: F(600, 34), color: '#AFC2F7', align: 'center' });
}
function reelFrame(ctx, t) {
  bgBrand(ctx, RW, RH, t);
  reelHeader(ctx);
  filmCard(ctx, filmFrame(t), CARD.x, CARD.y, CARD.w);
  // progress
  const py = CARD.y + CARD.h + 28;
  fillRR(ctx, CARD.x, py, CARD.w, 6, 3, 'rgba(255,255,255,.14)');
  fillRR(ctx, CARD.x, py, Math.max(6, CARD.w * clamp(t / TL.duration)), 6, 3, C.yellow);
  // caption
  const c = CAPS.find((k) => t >= k.start - 0.06 && t < k.hide);
  if (c) {
    const a = clamp((t - (c.start - 0.06)) / 0.08) * (1 - clamp((t - (c.hide - 0.1)) / 0.1));
    const s = 0.9 + 0.1 * P(t, c.start - 0.06, 0.2, E.outBack);
    ctx.save();
    ctx.globalAlpha = a;
    about(ctx, RW / 2, 1422, { s });
    richText(ctx, c.s, RW / 2, 1442, { font: F(800, 60), lh: 74, maxW: 840, ls: -0.8, shadow: { color: 'rgba(2,6,23,.45)', blur: 18, y: 6 } });
    ctx.restore();
  }
  grainWH(ctx, RW, RH, 0.03);
}

// ------------------------------------------------------------------------------------- stills
async function stills() {
  // 1. profile pictures (Instagram shows a circle crop; everything sits inside it)
  {
    const S = 1080, cv = createCanvas(S, S), ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(S * 0.42, S * 0.36, 40, S / 2, S / 2, S * 0.72);
    g.addColorStop(0, '#3157CC');
    g.addColorStop(1, '#13246B');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    glow(ctx, S / 2, S * 0.5, S * 0.46, C.yellow, 0.22);
    drawCap(ctx, S / 2, S * 0.5, 600, C.yellow, { glowColor: 'rgba(255,201,51,.45)', glowBlur: 40 });
    grainWH(ctx, S, S, 0.025);
    await save(cv, `${OUT}/profile-picture.png`);
  }
  {
    const S = 1080, cv = createCanvas(S, S), ctx = cv.getContext('2d');
    ctx.fillStyle = C.yellow;
    ctx.fillRect(0, 0, S, S);
    glow(ctx, S * 0.4, S * 0.35, S * 0.7, '#FFE08A', 0.7);
    drawCap(ctx, S / 2, S * 0.5, 600, C.blue);
    await save(cv, `${OUT}/profile-picture-alt.png`);
  }

  // 2. highlight covers (icon centred; Instagram crops a circle from the middle)
  const HL = [['mock-tests', 'timer'], ['pyqs', 'book-open'], ['connect-ai', 'sparkles'], ['revision', 'layers'], ['tips', 'lightbulb'], ['join-free', 'graduation-cap']];
  for (const [name, ic] of HL) {
    const cv = createCanvas(RW, RH), ctx = cv.getContext('2d');
    ctx.fillStyle = C.yellow;
    ctx.fillRect(0, 0, RW, RH);
    glow(ctx, RW / 2, RH / 2 - 60, 700, '#FFE493', 0.85);
    icon(ctx, ic, RW / 2, RH / 2, 500, C.navy, { lw: 2.5 });
    await save(cv, `${OUT}/highlights/${name}.png`);
  }

  // 3. reel cover (grid shows the centre 3:4 → keep everything between y≈240 and y≈1680)
  {
    const cv = createCanvas(RW, RH), ctx = cv.getContext('2d');
    bgBrand(ctx, RW, RH, 0);
    drawLockup(ctx, RW / 2, 352, 56, { align: 'center' });
    richText(ctx, 'Every mistake is a **mark** in disguise.', RW / 2, 640, { font: F(900, 118), lh: 128, maxW: 900, ls: -3.5 });
    filmCard(ctx, filmFrame(25.9), 60, 900, 960);
    pill(ctx, 'Watch the 60-sec tour', RW / 2, 1508, { font: F(800, 36), h: 82, padX: 36, bg: C.yellow, color: C.ink, align: 'center', iconName: 'play', iconSize: 30 });
    grainWH(ctx, RW, RH, 0.03);
    await save(cv, `${OUT}/reel-cover.png`);
  }

  // 4. launch carousel — 6 slides, 1080×1350 (4:5, ad-eligible; content kept clear of the 3:4 side trim)
  const CW = 1080, CH = 1350, N = 6;
  const base = (ctx, i) => {
    bgBrand(ctx, CW, CH, i * 0.9);
    drawLockup(ctx, 72, 1262, 34);
    for (let k = 0; k < N; k++) circle(ctx, 1008 - (N - 1 - k) * 24, 1262, k === i ? 7 : 5, k === i ? C.yellow : 'rgba(255,255,255,.32)');
  };
  const eyebrowC = (ctx, idx, label, y = 150) => {
    fillRR(ctx, 72, y - 22, 46, 6, 3, C.yellow);
    text(ctx, `${idx}  /  ${label}`, 136, y - 10, { font: MONO(700, 26), color: C.yellow, ls: 5 });
  };
  const bullets = (ctx, items, y) => items.forEach((s, k) => {
    circle(ctx, 98, y + k * 64 - 11, 19, rgba(C.yellow, 0.16));
    icon(ctx, 'check', 98, y + k * 64 - 11, 24, C.yellow, { lw: 3 });
    text(ctx, s, 136, y + k * 64, { font: F(700, 34), color: '#fff' });
  });

  // slide 1 — hook
  {
    const cv = createCanvas(CW, CH), ctx = cv.getContext('2d');
    base(ctx, 0);
    pill(ctx, 'JEE · NEET · CUET · BOARDS', 72, 118, { font: MONO(700, 24), h: 56, padX: 24, bg: C.yellow, color: C.ink, ls: 2 });
    text(ctx, 'One workspace.', 66, 316, { font: F(900, 112), color: '#fff', ls: -3.6 });
    text(ctx, 'Every exam.', 66, 436, { font: F(900, 112), color: C.yellow, ls: -3.6 });
    richText(ctx, 'Mock tests, **54,348 real PYQs**, a self-filling mistake notebook and an AI tutor. In one app, free to start.', 72, 520, { font: F(600, 36), lh: 50, maxW: 920, color: '#C9D6FB', align: 'left' });
    // hero illustration in the landing-page blob style
    const x = 72, y = 700, w = 936, h = 460;
    fillRR(ctx, x + 18, y + 18, w, h, 40, C.yellow);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 40);
    ctx.clip();
    ctx.fillStyle = '#46399A';
    ctx.fillRect(x, y, w, h);
    const sw = HERO.width, sh = (sw * h) / w;
    ctx.drawImage(HERO, 0, Math.max(0, (HERO.height - sh) / 2 - 20), sw, sh, x, y, w, h);
    ctx.restore();
    strokeRR(ctx, x, y, w, h, 40, '#fff', 6);
    pill(ctx, 'Swipe', 1008, 1084, { font: F(800, 28), h: 60, padX: 26, bg: '#fff', color: C.ink, align: 'right', iconName: 'arrow-right', iconSize: 26 });
    await save(cv, `${OUT}/carousel/01-hook.png`);
  }
  const FEATURES = [
    ['01', 'CBT MOCK TESTS', 'Mock tests that feel\nlike **exam day.**', 17.6, ['Real NTA-style screen and live timer', 'Question palette and negative marking', 'Chapter-wise analysis after every test']],
    ['02', 'THE MISTAKE LOOP', 'Wrong today.\n**Right tomorrow.**', 25.9, ["Every miss lands in tomorrow's revision list", '15-minute revision, then test again', 'Your mistake notebook fills itself']],
    ['03', 'PYQ EXPLORER', '**54,348** real\nprevious-year questions.', 32.66, ['JEE, NEET, WBJEE, MHT CET and 8 more', 'Filter by chapter, year and difficulty', 'Answer and explanation for every question']],
    ['04', 'CONNECT AI', 'Stuck at midnight?\n**Ask Connect AI.**', 40.6, ['Step-by-step solutions to any doubt', 'Short notes and formula sheets in seconds', 'Flashcards, mnemonics and practice sets']],
  ];
  for (let f = 0; f < FEATURES.length; f++) {
    const [idx, label, head, t, items] = FEATURES[f];
    const cv = createCanvas(CW, CH), ctx = cv.getContext('2d');
    base(ctx, f + 1);
    eyebrowC(ctx, idx, label, 150);
    // richText centres vertically → derive the centre from the line count to top-align the headline
    const HO = { font: F(900, 76), lh: 84, maxW: 940, ls: -2.4, align: 'left' };
    const n = richText(ctx, head, 70, 0, { ...HO, measure: true });
    richText(ctx, head, 70, 250 + ((n - 1) * 84) / 2, HO);
    const top = 250 + (n - 1) * 84 + 70;
    const ch = filmCard(ctx, filmFrame(t), 48, top, 984, { r: 26 });
    bullets(ctx, items, top + ch + 92);
    await save(cv, `${OUT}/carousel/0${f + 2}-${label.toLowerCase().replaceAll(' ', '-')}.png`);
  }
  // slide 6 — CTA
  {
    const cv = createCanvas(CW, CH), ctx = cv.getContext('2d');
    base(ctx, 5);
    glow(ctx, 540, 520, 620, C.yellow, 0.16);
    text(ctx, 'Start free', 66, 300, { font: F(900, 150), color: C.yellow, ls: -5 });
    richText(ctx, 'Attempt one paper today.\nFix what you missed **tomorrow.**', 72, 420, { font: F(800, 52), lh: 64, maxW: 900, align: 'left', ls: -1.2 });
    let px = 72;
    for (const [l, ic] of [['Google', 'user'], ['Email', 'send'], ['Mobile OTP', 'shield-check']]) {
      const b = pill(ctx, l, px, 560, { font: F(800, 30), h: 70, padX: 26, bg: 'rgba(255,255,255,.1)', color: '#fff', border: 'rgba(255,255,255,.22)', iconName: ic, iconColor: C.cyan, iconSize: 28 });
      px += b.w + 14;
    }
    text(ctx, 'No institute needed. Built by a B.Tech student.', 72, 702, { font: F(600, 32), color: '#C9D6FB' });
    fillRR(ctx, 72, 760, 936, 108, 28, 'rgba(2,6,23,.35)');
    strokeRR(ctx, 72, 760, 936, 108, 28, 'rgba(255,255,255,.14)', 2);
    text(ctx, 'school-connect-4-bvtv.vercel.app', 540, 828, { font: MONO(700, 36), color: '#fff', align: 'center' });
    pill(ctx, 'Link in bio', 72, 930, { font: F(900, 40), h: 96, padX: 40, bg: C.yellow, color: C.ink, iconName: 'arrow-right', iconSize: 36, shadow: { color: 'rgba(255,201,51,.35)', blur: 30, y: 8 } });
    owl(ctx, 880, 1180, 1.25, 0.3, { look: [-1, 0] });
    await save(cv, `${OUT}/carousel/06-start-free.png`);
  }
}

// --------------------------------------------------------------------------------------- reel
async function reel() {
  const FF = process.env.FFMPEG || 'ffmpeg';
  const out = `${OUT}/reel-9x16.mp4`;
  const audio = fs.existsSync('build/mix.wav') ? 'build/mix.wav' : null;
  if (!audio) console.warn('build/mix.wav missing → reel will be silent (run audio/score.py first)');
  const cv = createCanvas(RW, RH), ctx = cv.getContext('2d');
  const ff = spawn(FF, [
    '-y', '-hide_banner', '-loglevel', 'error', '-stats',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${RW}x${RH}`, '-r', String(TL.fps), '-i', '-',
    ...(audio ? ['-i', audio, '-map', '0:v', '-map', '1:a'] : []),
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-tune', 'animation', '-profile:v', 'high', '-level', '4.2',
    '-g', String(TL.fps * 2), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    ...(audio ? ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000'] : []),
    '-movflags', '+faststart', '-t', String(TL.duration), out,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round(TL.duration * TL.fps);
  const t0 = performance.now();
  for (let f = 0; f < n; f++) {
    reelFrame(ctx, f / TL.fps);
    if (!ff.stdin.write(cv.data())) await once(ff.stdin, 'drain');
    if (f % 150 === 0) process.stderr.write(`\nframe ${f}/${n}  ${((performance.now() - t0) / (f + 1)).toFixed(0)} ms/frame\n`);
  }
  ff.stdin.end();
  const [code] = await once(ff, 'close');
  if (code !== 0) { console.error('ffmpeg failed', code); process.exit(1); }
  console.log(`\nwrote ${out} in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
}

const args = process.argv.slice(2);
const arg = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] ?? '' : undefined; };
if (arg('--stills') !== undefined) await stills();
if (arg('--reel-still') !== undefined) {
  const cv = createCanvas(RW, RH), ctx = cv.getContext('2d');
  for (const t of arg('--reel-still').split(',').map(Number)) {
    reelFrame(ctx, t);
    await save(cv, `build/stills/reel_${t.toFixed(2)}.png`);
  }
}
if (arg('--reel') !== undefined) await reel();
