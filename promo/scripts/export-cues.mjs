// Writes build/cues.json — every SFX cue (absolute seconds) + the scene/VO timeline for audio/score.py
import fs from 'node:fs';
import path from 'node:path';
import { allCues, TL } from '../src/film.js';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
const cues = allCues();
fs.writeFileSync(path.join(ROOT, 'build/cues.json'), JSON.stringify({ duration: TL.duration, bpm: TL.bpm, scenes: TL.scenes, vo: TL.vo, cues }, null, 1));
const byType = {};
for (const c of cues) byType[c.type] = (byType[c.type] || 0) + 1;
console.log(cues.length, 'cues', byType);
