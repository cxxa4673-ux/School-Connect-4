"""
Voice-over preparation + master timeline.

* trims each narration clip to its speech span (from assets/vo/analysis.json)
* tightens clips 2-9 by 7 % with Rubber Band (formant-preserving, pitch intact)
* broadcast chain: high-pass, presence lift, gentle compression, level match
* places every clip on the 60-second timeline and derives phrase sync points
  that the animation (src/timeline.gen.js) and the sound design both read.

Run from promo/:  python audio/prep_vo.py
"""
import json, os, subprocess, wave
import numpy as np
from scipy import signal
import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
SR = 48000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
os.makedirs('build/vo', exist_ok=True)

DURATION = 60.0
FPS = 30
# scene id, start (s). Cuts land on the 120 BPM beat grid.
SCENES = [
    ('coldopen', 0.0), ('logo', 4.5), ('cbt', 10.5), ('loop', 18.5), ('pyq', 26.5),
    ('ai', 33.0), ('revise', 41.5), ('portals', 46.5), ('cta', 52.5),
]
# absolute time where each clip's first syllable lands
VO_AT = {'coldopen': 0.6, 'logo': 5.0, 'cbt': 10.8, 'loop': 18.8, 'pyq': 26.8,
         'ai': 33.3, 'revise': 41.8, 'portals': 46.65, 'cta': 52.8}
FILES = {'coldopen': '01-coldopen', 'logo': '02-logo', 'cbt': '03-cbt', 'loop': '04-loop', 'pyq': '05-pyq',
         'ai': '06-ai', 'revise': '07-revise', 'portals': '08-portals', 'cta': '09-cta'}
SPEED = {k: (1.0 if k == 'coldopen' else 1.07) for k in FILES}
PRE, POST = 0.06, 0.16   # handles kept around the speech span (raw seconds)

analysis = json.load(open('assets/vo/analysis.json'))


def read_wav(path):
    with wave.open(path) as w:
        sr, n, ch, sw = w.getframerate(), w.getnframes(), w.getnchannels(), w.getsampwidth()
        raw = w.readframes(n)
    if sw == 2:
        x = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    elif sw == 4:
        x = np.frombuffer(raw, dtype=np.float32).copy()
    else:
        raise ValueError(sw)
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)
    return sr, x


def write_wav(path, x, sr=SR):
    x = np.clip(x, -1, 1)
    data = (x * 32767).astype(np.int16)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1 if data.ndim == 1 else data.shape[1])
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(data.tobytes())


def peaking(f0, gain_db, q, sr=SR):
    a = 10 ** (gain_db / 40)
    w0 = 2 * np.pi * f0 / sr
    alpha = np.sin(w0) / (2 * q)
    b = [1 + alpha * a, -2 * np.cos(w0), 1 - alpha * a]
    den = [1 + alpha / a, -2 * np.cos(w0), 1 - alpha / a]
    return np.array(b) / den[0], np.array(den) / den[0]


def compress(x, thr_db=-22, ratio=2.6, att=0.004, rel=0.09, sr=SR):
    env = np.abs(x)
    # one-pole attack/release follower (vectorised per block via lfilter on squared signal)
    a_r = np.exp(-1 / (rel * sr))
    pw = signal.lfilter([1 - a_r], [1, -a_r], env ** 2)
    lvl = 10 * np.log10(pw + 1e-10)
    over = np.maximum(0, lvl - thr_db)
    gr = -over * (1 - 1 / ratio)
    a_a = np.exp(-1 / (att * sr))
    gr = signal.lfilter([1 - a_a], [1, -a_a], gr)
    return x * 10 ** (gr / 20)


processed = {}
for sid, start in SCENES:
    a = analysis[FILES[sid] + '.wav']
    src = f'assets/vo/{FILES[sid]}.wav'
    t0 = max(0.0, a['onset'] - PRE)
    t1 = min(a['total'], a['offset'] + POST)
    sp = SPEED[sid]
    chain = f'atrim=start={t0:.3f}:end={t1:.3f},asetpts=PTS-STARTPTS'
    if sp != 1.0:
        chain += f',rubberband=tempo={sp}:pitchq=quality:formant=preserved:transients=mixed'
    chain += f',aresample={SR}:resampler=soxr'
    tmp = f'build/vo/{sid}.stretch.wav'
    subprocess.run([FF, '-y', '-hide_banner', '-loglevel', 'error', '-i', src, '-af', chain,
                    '-ac', '1', '-c:a', 'pcm_s16le', tmp], check=True)
    _, x = read_wav(tmp)
    os.remove(tmp)
    # broadcast-style polish
    b, an = signal.butter(2, 85 / (SR / 2), 'highpass')
    x = signal.lfilter(b, an, x)
    b, an = peaking(3200, 2.5, 0.9)
    x = signal.lfilter(b, an, x)
    b, an = peaking(180, 1.2, 0.8)
    x = signal.lfilter(b, an, x)
    x = compress(x)
    # 10 ms fades on the handles
    f = int(0.01 * SR)
    x[:f] *= np.linspace(0, 1, f)
    x[-f:] *= np.linspace(1, 0, f)
    processed[sid] = x.astype(np.float32)

# level-match on speech RMS (active frames only)
def speech_rms(x):
    hop = int(0.02 * SR)
    fr = x[: len(x) // hop * hop].reshape(-1, hop)
    r = np.sqrt((fr ** 2).mean(axis=1) + 1e-12)
    act = r > r.max() * 0.1
    return float(np.sqrt((r[act] ** 2).mean()))

target = 0.12
for sid in processed:
    g = target / speech_rms(processed[sid])
    processed[sid] = processed[sid] * g
peak = max(np.abs(x).max() for x in processed.values())
for sid in processed:
    processed[sid] = processed[sid] * (0.89 / peak)
    write_wav(f'build/vo/{sid}.wav', processed[sid])

# timeline -----------------------------------------------------------------
scenes = []
for i, (sid, start) in enumerate(SCENES):
    end = SCENES[i + 1][1] if i + 1 < len(SCENES) else DURATION
    scenes.append({'id': sid, 'start': start, 'end': end})

vo, sync = [], {}
for sid, start in SCENES:
    a = analysis[FILES[sid] + '.wav']
    sp = SPEED[sid]
    onset_abs = VO_AT[sid]
    file_start = onset_abs - PRE / sp          # where the trimmed file begins
    length = len(processed[sid]) / SR
    phrases_raw = [a['onset']] + [p[1] for p in a['pauses']]
    phrase_ends_raw = [p[0] for p in a['pauses']] + [a['offset']]
    to_abs = lambda r: round(onset_abs + (r - a['onset']) / sp, 3)
    phrases = [to_abs(r) for r in phrases_raw]
    ends = [to_abs(r) for r in phrase_ends_raw]
    vo.append({'id': sid, 'file': f'build/vo/{sid}.wav', 'start': round(file_start, 3),
               'end': round(file_start + length, 3), 'speechStart': phrases[0], 'speechEnd': ends[-1]})
    scene_start = dict(SCENES)[sid]
    sync[sid] = {
        'phrases': [round(p - scene_start, 3) for p in phrases],
        'phraseEnds': [round(e - scene_start, 3) for e in ends],
        'voStart': round(phrases[0] - scene_start, 3),
        'voEnd': round(ends[-1] - scene_start, 3),
    }
    # VO must never cross into the next scene
    nxt = [s for s in scenes if s['id'] == sid][0]['end']
    assert ends[-1] < nxt - 0.08, (sid, ends[-1], nxt)

tl = {'fps': FPS, 'duration': DURATION, 'width': 1920, 'height': 1080, 'bpm': 120,
      'scenes': scenes, 'vo': vo, 'sync': sync}
json.dump(tl, open('build/timeline.json', 'w'), indent=1)
with open('src/timeline.gen.js', 'w') as fh:
    fh.write('// Generated by audio/prep_vo.py from the narration analysis. Do not edit by hand.\n')
    fh.write('export const TL = ' + json.dumps(tl, indent=1) + ';\n')

for v in vo:
    print(f"{v['id']:9s} file {v['start']:6.2f}-{v['end']:6.2f}  speech {v['speechStart']:6.2f}-{v['speechEnd']:6.2f}")
for k, s in sync.items():
    print(k, s['phrases'], 'end', s['voEnd'])
