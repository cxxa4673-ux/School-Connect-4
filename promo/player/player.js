// Live preview: the exact same frame code as the MP4 renderer, clocked by the soundtrack.
import { setEnv } from '/src/engine.js';
import { renderFrame, setImages, SCENES, TL } from '/src/film.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
const audio = $('audio'), seek = $('seek'), timeEl = $('time'), playBtn = $('play'), overlay = $('overlay');
const ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>';
const LABELS = { coldopen: 'Cold open', logo: 'Logo', cbt: 'CBT mocks', loop: 'Mistake loop', pyq: 'PYQ explorer', ai: 'Connect AI', revise: 'Revise & track', portals: 'Portals', cta: 'Call to action' };

setEnv({ Path2D, createCanvas: (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }) });

let t = 7.2;            // poster frame: the logo lockup
let playing = false;
let clock0 = 0, t0 = 0; // fallback clock when audio is unavailable
let audioOK = true;

const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

async function boot() {
  const fams = ['Inter-400', 'Inter-500', 'Inter-600', 'Inter-700', 'Inter-800', 'Inter-900', 'JBM-500', 'JBM-700'];
  await Promise.all(fams.map((f) => document.fonts.load(`32px "${f}"`)));
  const img = new Image();
  img.src = '/assets/img/hero.jpg';
  await img.decode();
  setImages({ hero: img });
  audio.addEventListener('error', () => { audioOK = false; });
  fetch('/export/school-connect-ad-60s.mp4', { method: 'HEAD' }).then((r) => { if (r.ok) $('dl').hidden = false; }).catch(() => {});
  const chips = $('chips');
  SCENES.forEach((s) => {
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = LABELS[s.id] || s.id;
    b.dataset.id = s.id;
    b.onclick = () => jump(s.start + 0.001);
    chips.appendChild(b);
  });
  seek.max = String(TL.duration);
  $('loading').remove();
  overlay.classList.remove('hide');
  updateUI();
  requestAnimationFrame(loop);
}

function now() {
  if (playing) {
    if (audioOK && !audio.paused) return audio.currentTime;
    return t0 + (performance.now() - clock0) / 1000;
  }
  return t;
}

function play() {
  if (t >= TL.duration - 0.05) t = 0;
  playing = true;
  overlay.classList.add('hide');
  t0 = t; clock0 = performance.now();
  if (audioOK) {
    audio.currentTime = t;
    audio.play().catch(() => { audioOK = false; t0 = t; clock0 = performance.now(); });
  }
  updateUI();
}
function pause() {
  t = now();
  playing = false;
  audio.pause();
  updateUI();
}
function jump(s) {
  t = Math.max(0, Math.min(TL.duration, s));
  if (playing) { t0 = t; clock0 = performance.now(); if (audioOK) audio.currentTime = t; }
  overlay.classList.add('hide');
  updateUI();
}

function updateUI() {
  playBtn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
}

let lastScene = '';
function loop() {
  let cur = now();
  if (playing && cur >= TL.duration) { cur = TL.duration; t = cur; playing = false; audio.pause(); updateUI(); }
  if (playing) t = cur;
  renderFrame(ctx, Math.min(cur, TL.duration - 1 / TL.fps));
  if (document.activeElement !== seek) seek.value = String(cur);
  timeEl.textContent = `${fmt(cur)} / ${fmt(TL.duration)}`;
  const sc = SCENES.find((s) => cur >= s.start && cur < s.end) || SCENES[SCENES.length - 1];
  if (sc.id !== lastScene) {
    lastScene = sc.id;
    document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.dataset.id === sc.id));
  }
  requestAnimationFrame(loop);
}

playBtn.onclick = () => (playing ? pause() : play());
overlay.onclick = () => play();
seek.addEventListener('input', () => jump(Number(seek.value)));
$('mute').onclick = () => { audio.muted = !audio.muted; $('mute').textContent = audio.muted ? 'Sound off' : 'Sound on'; };
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); playing ? pause() : play(); }
  else if (e.code === 'ArrowRight') jump(now() + 1);
  else if (e.code === 'ArrowLeft') jump(now() - 1);
  else if (e.key === '.') { if (playing) pause(); jump(t + 1 / TL.fps); }
  else if (e.key === ',') { if (playing) pause(); jump(t - 1 / TL.fps); }
  else if (e.key === 'm' || e.key === 'M') $('mute').click();
});

boot().catch((err) => {
  $('loading').textContent = 'Preview failed to start: ' + err.message;
  console.error(err);
});
