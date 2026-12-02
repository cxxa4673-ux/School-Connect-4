/**
 * Frame-accurate renderer for the School-Connect film.
 *
 *   node scripts/render.mjs                     → export/school-connect-ad-60s.mp4 (+ audio from build/mix.wav)
 *   node scripts/render.mjs --still 1.5,7,12    → build/stills/f_<t>.png
 *   node scripts/render.mjs --sheet 1,2,3,4     → build/stills/sheet_<first>.png (2×2 contact sheet)
 *   node scripts/render.mjs --from 10 --to 20   → partial render (no audio)
 *
 * FFMPEG env var may point at an ffmpeg binary (defaults to `ffmpeg` on PATH).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createCanvas, GlobalFonts, Path2D, loadImage } from '@napi-rs/canvas';
import { setEnv } from '../src/engine.js';
import { renderFrame, setImages, TL } from '../src/film.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
process.chdir(ROOT);

const FONT_DIR = 'assets/fonts';
for (const [file, fam] of [
  ['Inter_400Regular.ttf', 'Inter-400'], ['Inter_500Medium.ttf', 'Inter-500'], ['Inter_600SemiBold.ttf', 'Inter-600'],
  ['Inter_700Bold.ttf', 'Inter-700'], ['Inter_800ExtraBold.ttf', 'Inter-800'], ['Inter_900Black.ttf', 'Inter-900'],
  ['JetBrainsMono_500Medium.ttf', 'JBM-500'], ['JetBrainsMono_700Bold.ttf', 'JBM-700'],
]) GlobalFonts.registerFromPath(path.join(FONT_DIR, file), fam);

setEnv({ Path2D, createCanvas: (w, h) => createCanvas(w, h) });
setImages({ hero: await loadImage(fs.readFileSync('assets/img/hero.jpg')) });

const args = process.argv.slice(2);
const arg = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const W = TL.width, H = TL.height, FPS = TL.fps;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
fs.mkdirSync('build/stills', { recursive: true });

if (arg('--still')) {
  for (const t of arg('--still').split(',').map(Number)) {
    renderFrame(ctx, t);
    const f = `build/stills/f_${t.toFixed(2)}.png`;
    fs.writeFileSync(f, await canvas.encode('png'));
    console.log(f);
  }
  process.exit(0);
}

if (arg('--sheet')) {
  const times = arg('--sheet').split(',').map(Number);
  const sheet = createCanvas(W, H);
  const sc = sheet.getContext('2d');
  sc.fillStyle = '#000';
  sc.fillRect(0, 0, W, H);
  times.slice(0, 4).forEach((t, i) => {
    renderFrame(ctx, t);
    sc.drawImage(canvas, (i % 2) * (W / 2), Math.floor(i / 2) * (H / 2), W / 2, H / 2);
    sc.fillStyle = 'rgba(0,0,0,.6)';
    sc.fillRect((i % 2) * (W / 2), Math.floor(i / 2) * (H / 2), 120, 40);
    sc.fillStyle = '#fff';
    sc.font = '26px "Inter-700"';
    sc.fillText(`${t.toFixed(2)}s`, (i % 2) * (W / 2) + 12, Math.floor(i / 2) * (H / 2) + 29);
  });
  const f = `build/stills/sheet_${times[0].toFixed(2)}.png`;
  fs.writeFileSync(f, await sheet.encode('png'));
  console.log(f);
  process.exit(0);
}

const from = Number(arg('--from') ?? 0);
const to = Number(arg('--to') ?? TL.duration);
const full = from === 0 && to === TL.duration;
const out = arg('--out') ?? (full ? 'export/school-connect-ad-60s.mp4' : `build/part_${from}-${to}.mp4`);
fs.mkdirSync(path.dirname(out), { recursive: true });
const audio = full && fs.existsSync('build/mix.wav') ? 'build/mix.wav' : null;
const FF = process.env.FFMPEG || 'ffmpeg';
const ffArgs = [
  '-y', '-hide_banner', '-loglevel', 'error', '-stats',
  '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
  ...(audio ? ['-i', audio] : []),
  '-map', '0:v', ...(audio ? ['-map', '1:a'] : []),
  '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
  '-c:v', 'libx264', '-preset', arg('--preset') ?? 'slow', '-crf', arg('--crf') ?? '18', '-tune', 'animation',
  '-profile:v', 'high', '-level', '4.1', '-g', String(FPS * 2), '-bf', '3',
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  ...(audio ? ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000'] : []),
  '-movflags', '+faststart', '-t', String(to - from), out,
];
const ff = spawn(FF, ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
const n0 = Math.round(from * FPS), n1 = Math.round(to * FPS);
const t0 = performance.now();
for (let f = n0; f < n1; f++) {
  renderFrame(ctx, f / FPS);
  if (!ff.stdin.write(canvas.data())) await once(ff.stdin, 'drain');
  if ((f - n0) % 150 === 0) {
    const el = (performance.now() - t0) / 1000;
    process.stderr.write(`\nframe ${f}/${n1}  ${(el / Math.max(1, f - n0 + 1) * 1000).toFixed(0)} ms/frame  ${el.toFixed(0)}s\n`);
  }
}
ff.stdin.end();
const [code] = await once(ff, 'close');
if (code !== 0) { console.error('ffmpeg failed', code); process.exit(1); }
console.log(`\nwrote ${out} in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
