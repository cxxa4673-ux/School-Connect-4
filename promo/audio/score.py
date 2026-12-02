#!/usr/bin/env python3
"""
School-Connect 60 s promo — original score + sound design + VO mix.

Everything here is synthesised from scratch (no samples): a 120 BPM pop/future-bass bed whose
sections are locked to the picture cuts, one synth per UI cue type exported by the film
(build/cues.json), the processed voice-over (build/vo/*.wav), side-chain ducking and a
mastering chain (BS.1770 loudness → −14 LUFS, look-ahead peak limiter).

    node scripts/export-cues.mjs && /home/user/promo-venv/bin/python audio/score.py
    → build/mix.wav (48 kHz / 24-bit stereo, exactly 60.000 s) + build/stems/*.wav
"""
import json
import os
import sys

import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d

SR = 48000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
J = json.load(open('build/cues.json'))
DUR = float(J['duration'])
N = int(round(DUR * SR))
TAIL = 4 * SR
rng = np.random.default_rng(20261201)

# ----------------------------------------------------------------------------------- buses
def bus():
    return np.zeros((2, N + TAIL))

MUS, DRM, SFX, VOX = bus(), bus(), bus(), bus()
SEND_M, SEND_S = bus(), bus()          # reverb sends (music / sfx)
SC = np.ones(N + TAIL)                 # kick side-chain gain for MUS


def place(dst, x, t, gain=1.0, pan=0.0):
    x = np.asarray(x, dtype=np.float64)
    if x.ndim == 1:
        a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
        x = np.vstack([x * np.cos(a), x * np.sin(a)]) * np.sqrt(2)
    i0 = int(round(t * SR))
    if i0 < 0:
        x, i0 = x[:, -i0:], 0
    n = min(x.shape[1], dst.shape[1] - i0)
    if n > 0:
        dst[:, i0:i0 + n] += gain * x[:, :n]


def place_pan_sweep(dst, x, t, gain, p0, p1):
    n = len(x)
    pan = np.linspace(p0, p1, n)
    a = (pan + 1) * np.pi / 4
    place(dst, np.vstack([x * np.cos(a), x * np.sin(a)]) * np.sqrt(2), t, gain)


# ----------------------------------------------------------------------------- primitives
def ns(d):
    return int(round(d * SR))


def tt(d):
    return np.arange(ns(d)) / SR


def hz(m):
    return 440.0 * 2.0 ** ((np.asarray(m, dtype=float) - 69) / 12)


def noise(d):
    return rng.standard_normal(ns(d))


def _freq(f, n):
    return np.broadcast_to(np.asarray(f, dtype=float), (n,)).astype(float)


def sine(f, d, ph0=0.0):
    n = ns(d)
    return np.sin(2 * np.pi * (np.cumsum(_freq(f, n)) / SR + ph0))


def saw(f, d, ph0=0.0):
    """band-limited (polyBLEP) sawtooth"""
    n = ns(d)
    f = _freq(f, n)
    ph = (np.cumsum(f) / SR + ph0) % 1.0
    dt = np.maximum(f / SR, 1e-9)
    y = 2 * ph - 1
    m = ph < dt
    x = ph[m] / dt[m]
    y[m] -= x + x - x * x - 1
    m = ph > 1 - dt
    x = (ph[m] - 1) / dt[m]
    y[m] -= x * x + x + x + 1
    return y


def square(f, d, ph0=0.0):
    return 0.5 * (saw(f, d, ph0) - saw(f, d, ph0 + 0.5))


def filt(x, kind, fc, order=2):
    if kind == 'bp':
        sos = signal.butter(order, fc, 'bandpass', fs=SR, output='sos')
    else:
        sos = signal.butter(order, fc, {'lp': 'lowpass', 'hp': 'highpass'}[kind], fs=SR, output='sos')
    return signal.sosfilt(sos, x, axis=-1)


def sweep(x, f0, f1, kind='lp', order=2, bw=0.8, curve=1.0):
    """time-varying filter through STFT masking; cutoff glides exponentially f0 → f1"""
    x = np.asarray(x, dtype=float)
    n = x.shape[-1]
    nper, hop = 1024, 256
    f, tf, Z = signal.stft(x, fs=SR, nperseg=nper, noverlap=nper - hop)
    frac = np.clip(tf / max(n / SR, 1e-6), 0, 1) ** curve
    fc = f0 * (f1 / f0) ** frac
    F = np.maximum(f[:, None], 1.0)
    if kind == 'lp':
        M = 1 / np.sqrt(1 + (F / fc[None, :]) ** (2 * order))
    elif kind == 'hp':
        M = 1 / np.sqrt(1 + (fc[None, :] / F) ** (2 * order))
    else:
        M = np.exp(-0.5 * (np.log2(F / fc[None, :]) / bw) ** 2)
    _, y = signal.istft(Z * M, fs=SR, nperseg=nper, noverlap=nper - hop)
    out = np.zeros_like(x)
    m = min(n, y.shape[-1])
    out[..., :m] = y[..., :m]
    return out


def env_exp(n, tau, a=0.002):
    t = np.arange(n) / SR
    e = np.exp(-np.maximum(t - a, 0) / tau)
    if a > 0:
        e *= np.minimum(1.0, t / a)
    return e


def adsr(n, a=0.01, d=0.1, s=0.8, r=0.1):
    t = np.arange(n) / SR
    T = n / SR
    e = np.where(t < a, t / max(a, 1e-6), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-6)))
    rel = np.clip((T - t) / max(r, 1e-6), 0, 1)
    return e * rel


def fade(x, fi=0.002, fo=0.004):
    x = x.copy()
    a, b = ns(fi), ns(fo)
    if a:
        x[..., :a] *= np.linspace(0, 1, a)
    if b:
        x[..., -b:] *= np.linspace(1, 0, b)
    return x


def db(v):
    return 10 ** (v / 20)


def addl(*xs):
    """sum mono arrays of different lengths (zero-padded)"""
    n = max(len(x) for x in xs)
    out = np.zeros(n)
    for x in xs:
        out[: len(x)] += x
    return out


def rms(x):
    return float(np.sqrt(np.mean(np.square(x)) + 1e-20))


def norm_peak(x, p=1.0):
    return x * (p / (np.max(np.abs(x)) + 1e-12))


# --------------------------------------------------------------------------------- reverb
def make_ir(rt60=2.0, length=3.2, predelay=0.018, seed=3, dark=1800):
    r = np.random.default_rng(seed)
    n = ns(length)
    t = np.arange(n) / SR
    env = np.exp(-6.91 * t / rt60)
    nz = r.standard_normal((2, n))
    w = np.clip(t / (rt60 * 0.6), 0, 1)
    ir = (nz * (1 - w) + filt(nz, 'lp', dark) * w * 1.7) * env
    # a few early reflections
    for k, (dt_, g) in enumerate([(0.007, 0.5), (0.013, 0.35), (0.021, 0.3), (0.029, 0.22), (0.041, 0.18)]):
        i = ns(dt_)
        ir[k % 2, i] += g * 4
        ir[(k + 1) % 2, i + ns(0.0015)] += g * 3
    ir = filt(ir, 'hp', 180)
    ir = np.concatenate([np.zeros((2, ns(predelay))), ir], axis=1)
    return ir / np.sqrt(np.sum(ir ** 2) / 2)


def reverb(x, ir):
    out = np.vstack([signal.fftconvolve(x[c], ir[c])[: x.shape[1]] for c in range(2)])
    return out


# ================================================================================== DRUMS
def kick(punch=1.0):
    d = 0.55
    t = tt(d)
    f = 47 + 120 * np.exp(-t / 0.032) + 260 * np.exp(-t / 0.004)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(len(t), 0.26, 0.0008)
    click = filt(noise(0.008), 'hp', 2000) * np.linspace(1, 0, ns(0.008)) * 0.45 * punch
    body[: len(click)] += click
    return np.tanh(body * 1.8) / np.tanh(1.8)


def clap():
    d = 0.5
    n = ns(d)
    y = np.zeros(n)
    for k, off in enumerate([0.0, 0.009, 0.019, 0.028]):
        seg = noise(0.45)
        e = env_exp(len(seg), 0.0075 if k < 3 else 0.13, 0.0004)
        i = ns(off)
        m = min(len(seg), n - i)
        y[i:i + m] += seg[:m] * e[:m]
    y = filt(y, 'bp', [850, 3200], 2) + 0.25 * filt(y, 'hp', 6000)
    return norm_peak(y, 0.9)


def snare(tone=190):
    d = 0.3
    t = tt(d)
    body = np.sin(2 * np.pi * tone * t + 0.4 * np.sin(2 * np.pi * tone * 1.6 * t)) * env_exp(len(t), 0.045, 0.0005)
    nz = filt(noise(d), 'bp', [1600, 8000]) * env_exp(len(t), 0.075, 0.0005)
    return norm_peak(body * 0.55 + nz, 0.9)


_HAT_F = np.array([205.3, 304.4, 369.6, 522.7, 540.0, 800.0]) * 1.42


def metallic(d):
    return sum(square(f, d, ph0=k * 0.137) for k, f in enumerate(_HAT_F)) / 6


def hat(open_=False):
    d = 0.42 if open_ else 0.07
    y = metallic(d) * 0.55 + noise(d) * 0.45
    y = filt(filt(y, 'hp', 7200), 'lp', 15000)
    return norm_peak(y * env_exp(len(y), 0.16 if open_ else 0.018, 0.0005), 0.8)


def shaker():
    d = 0.11
    y = filt(noise(d), 'bp', [4500, 11000])
    e = np.sin(np.pi * np.clip(np.arange(ns(d)) / ns(0.05), 0, 1)) ** 2 * env_exp(ns(d), 0.04, 0)
    return norm_peak(y * e, 0.6)


def crash(d=2.8):
    y = metallic(d) * 0.35 + noise(d) * 0.65
    y = filt(y, 'hp', 3200)
    e = env_exp(len(y), 0.85, 0.001) * 0.8 + env_exp(len(y), 0.08, 0.0005) * 0.6
    st = np.vstack([y * e, np.roll(y, 97) * e])
    return norm_peak(st, 0.85)


def impact(d=2.6):
    t = tt(d)
    f = 30 + 70 * np.exp(-t / 0.10)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(len(t), 0.75, 0.002)
    thud = filt(noise(d), 'lp', 160) * env_exp(len(t), 0.10, 0.001) * 2.5
    crack = filt(noise(d), 'bp', [400, 2500]) * env_exp(len(t), 0.03, 0.0005) * 0.5
    return norm_peak(np.tanh((sub + thud + crack) * 1.5), 0.95)


def riser(d, f0=220, f1=9000, tone_from=45):
    t = tt(d)
    x = sweep(noise(d), f0, f1, kind='bp', bw=0.7, curve=1.4)
    tone = saw(hz(tone_from) * 2 ** (2.0 * (t / d) ** 1.3), d) + saw(hz(tone_from + 7.05) * 2 ** (2.0 * (t / d) ** 1.3), d)
    tone = sweep(tone, 300, 7000, 'lp', curve=1.5) * 0.35
    e = (t / d) ** 2.4
    y = (norm_peak(x, 1) + tone) * e
    return norm_peak(np.vstack([y, np.roll(y, 211)]), 0.8)


def downlifter(d=1.4):
    t = tt(d)
    x = sweep(noise(d), 7000, 250, 'bp', bw=0.8, curve=0.6)
    return norm_peak(x * np.exp(-t / (d * 0.45)) * np.minimum(1, t / 0.02), 0.6)


# ================================================================================== TONAL
def supersaw(midi, d, voices=7, detune=0.20, lp=4200, a=0.012, r=0.15, width=0.85):
    n = ns(d)
    L = np.zeros(n)
    R = np.zeros(n)
    half = (voices - 1) / 2
    for v in range(voices):
        k = (v - half) / half if half else 0
        y = saw(hz(midi + k * detune), d, ph0=rng.random())
        a_ = (k * width + 1) * np.pi / 4
        L += y * np.cos(a_)
        R += y * np.sin(a_)
    st = np.vstack([L, R]) * (1.4 / voices)
    st = filt(st, 'lp', lp, 2)
    return st * adsr(n, a, 0.25, 0.85, r)


def chord_pad(notes, d, **kw):
    return sum(supersaw(m, d, **kw) for m in notes) / np.sqrt(len(notes))


def pluck(midi, d=0.32, bright=4200):
    f = hz(midi)
    y = saw(f, d) * 0.7 + square(f * 2, d) * 0.15 + sine(f, d) * 0.4
    yb = filt(y, 'lp', bright)
    yd = filt(y, 'lp', 900)
    w = env_exp(len(y), 0.045, 0)
    return (yb * w + yd * (1 - w)) * env_exp(len(y), 0.12, 0.002)


def bell(midi, d=1.6, ratio=3.5, index=2.2, tau=0.6):
    t = tt(d)
    f = hz(midi)
    I = index * np.exp(-t / 0.22)
    y = np.sin(2 * np.pi * f * t + I * np.sin(2 * np.pi * f * ratio * t))
    y += 0.25 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / 0.3)
    return y * env_exp(len(t), tau, 0.0015)


def bass(midi, d, lp=520):
    f = hz(midi)
    y = saw(f, d) * 0.55 + sine(f, d) * 0.9 + sine(f / 2, d) * 0.25
    y = filt(y, 'lp', lp)
    return np.tanh(y * 1.3) * adsr(ns(d), 0.004, 0.12, 0.75, 0.03)


def sub(midi, d, a=0.05, r=0.3):
    return sine(hz(midi), d) * adsr(ns(d), a, 0.3, 0.9, r)


# ================================================================================= MUSIC
BEAT, BAR, GRID0 = 0.5, 2.0, 0.5          # 120 BPM; downbeats at 0.5 + 2k → every cut on a beat
CH = {                                       # voicing, bass root
    'F': ([53, 57, 60, 64], 41),             # Fmaj7
    'C': ([52, 55, 60, 67], 36),
    'G': ([50, 55, 59, 62], 43),
    'Am': ([52, 57, 60, 64], 45),
}
PROG = ['F', 'C', 'G', 'Am']
DROP1, BD0, DROP2, CTA, END = 4.5, 33.0, 41.5, 52.5, 58.5
GAPS = [(4.36, 4.5), (41.36, 41.5)]          # "suck-back" silences right before the drops


def chord_at(t):
    k = int(np.floor((t - DROP1) / BAR + 1e-9))
    return PROG[k % 4]


def grid(t0, t1, step, offset=0.0):
    k0 = int(np.ceil((t0 - GRID0 - offset) / step - 1e-9))
    out = []
    k = k0
    while True:
        t = GRID0 + offset + k * step
        if t >= t1 - 1e-9:
            break
        if t >= t0 - 1e-9:
            out.append(round(t, 6))
        k += 1
    return out


def beat_in_bar(t):
    return int(round((t - GRID0) / BEAT)) % 4


def in_groove(t):
    return DROP1 <= t < BD0 or DROP2 <= t < END


def pump(t0, depth=0.62, rel=0.11):
    i0 = ns(t0)
    n = min(ns(0.45), SC.shape[0] - i0)
    if n <= 0:
        return
    t = np.arange(n) / SR
    g = 1 - depth * np.exp(-t / rel) * np.minimum(1, t / 0.003 + 0.25)
    SC[i0:i0 + n] = np.minimum(SC[i0:i0 + n], g)


def build_music():
    # ---------------------------------------------------------------- intro 0 → 4.5
    am, _ = CH['Am']
    f_, _ = CH['F']
    p1 = chord_pad([m - 12 for m in am] + am[1:], 2.45, voices=5, detune=0.14, lp=6000, a=0.6, r=0.25)
    p1 = sweep(p1, 320, 1100, 'lp')
    place(MUS, p1, 0.0, db(-7))
    p2 = chord_pad([m - 12 for m in f_] + f_[1:], 2.3, voices=5, detune=0.16, lp=8000, a=0.08, r=0.15)
    p2 = sweep(p2, 900, 3600, 'lp', curve=0.8)
    place(MUS, p2, 2.2, db(-6))
    place(MUS, sub(33, 2.4, a=0.8, r=0.3), 0.0, db(-9))
    place(MUS, sub(29, 2.2, a=0.05, r=0.15), 2.2, db(-9))
    # heartbeat under the red crosses
    for t in (0.5, 1.5):
        place(DRM, filt(kick(0.4), 'lp', 900), t, db(-10))
    place(DRM, riser(1.75, tone_from=45), 2.61, db(-6))

    # ---------------------------------------------------------------- drops & accents
    for t, g in ((DROP1, -2), (DROP2, -2.5)):
        place(DRM, impact(), t, db(g))
        place(DRM, crash(), t, db(-9))
    for t in (18.5, 26.5, 46.5):
        place(DRM, crash(2.2), t, db(-15))
    place(DRM, crash(), CTA, db(-11))
    place(DRM, downlifter(1.6), BD0 - 0.1, db(-12))

    # ---------------------------------------------------------------- drums
    for t in grid(DROP1, END, BEAT):
        if not in_groove(t):
            continue
        b = beat_in_bar(t)
        place(DRM, kick(), t, db(-3.5))
        pump(t)
        if b in (1, 3):
            place(DRM, clap(), t, db(-9.5), pan=0.04)
            place(SEND_M, clap(), t, db(-20))
            if t >= CTA:
                place(DRM, snare(), t, db(-15))
        place(DRM, hat(True), t + 0.25, db(-17 if t < 18.5 else -15.5), pan=0.18)
    for t in grid(18.5, END, 0.125):
        pos = int(round((t - GRID0) / 0.125)) % 4      # 0 beat · 1 e · 2 and (open hat) · 3 a
        if not in_groove(t) or pos == 2:
            continue
        place(DRM, hat(False), t, db(-21) * (1.0 if pos == 0 else 0.6), pan=-0.25)
    # breakdown shaker + build
    for t in grid(36.5, 39.5, 0.25):
        place(DRM, shaker(), t, db(-20 if ((t - GRID0) / 0.25) % 2 else -24), pan=0.3)
    roll = grid(39.5, 40.5, 0.25) + grid(40.5, 41.0, 0.125) + grid(41.0, 41.36, 0.0625)
    for i, t in enumerate(roll):
        v = 0.25 + 0.75 * (i / len(roll)) ** 1.4
        place(DRM, snare(200 + 60 * i / len(roll)), t, db(-12) * v, pan=0.08 * np.sin(i))
    for t in (40.5, 41.0):
        place(DRM, kick(0.6), t, db(-7))
    place(DRM, riser(1.86, f0=200, f1=10000, tone_from=43), 39.5, db(-5))

    # ---------------------------------------------------------------- harmony
    bars = grid(DROP1, END, BAR)
    for t in bars:
        name = chord_at(t)
        notes, root = CH[name]
        if t < BD0:
            lp = 2600 if t < 18.5 else 3800
            t_end = min(t + BAR, BD0)
            place(MUS, chord_pad(notes, t_end - t, lp=lp), t, db(-11.5))
            for k, tb in enumerate(grid(t, t_end, 0.25)):
                place(MUS, bass(root + (12 if k % 4 == 2 else 0), 0.24), tb, db(-6.5 if k % 2 == 0 else -8.5))
            if t >= 18.5:
                arp = [notes[0] + 12, notes[1] + 12, notes[2] + 12, notes[3] + 12, notes[2] + 12, notes[1] + 12, notes[3] + 12, notes[2] + 12]
                for k, tb in enumerate(grid(t, t_end, 0.125)):
                    place(MUS, pluck(arp[k % 8]), tb, db(-19), pan=0.35 if k % 2 else -0.35)
                    place(SEND_M, pluck(arp[k % 8]), tb, db(-27))
        elif t >= DROP2 - BAR + 1e-6 and t < END:
            # bar 40.5 straddles the build/drop — harmony continues as pad, groove from 41.5
            lp = 4600 if t < CTA else 6200
            g0 = max(t, DROP2)
            dur = t + BAR - g0
            if dur <= 0:
                continue
            place(MUS, chord_pad(notes, dur, lp=lp), g0, db(-11))
            if t >= CTA:
                place(MUS, chord_pad([m + 12 for m in notes[1:]], dur, voices=5, lp=7500, detune=0.15), g0, db(-17))
            for k, tb in enumerate(grid(g0, t + BAR, 0.25)):
                place(MUS, bass(root + (12 if k % 4 == 2 else 0), 0.24), tb, db(-6.5 if k % 2 == 0 else -8.5))
            arp = [notes[0] + 12, notes[1] + 12, notes[2] + 12, notes[3] + 12, notes[2] + 12, notes[1] + 12, notes[3] + 12, notes[2] + 12]
            for k, tb in enumerate(grid(g0, t + BAR, 0.125)):
                place(MUS, pluck(arp[k % 8] + (12 if t >= CTA and k % 8 == 3 else 0)), tb, db(-18.5), pan=0.35 if k % 2 else -0.35)
                place(SEND_M, pluck(arp[k % 8]), tb, db(-26))
    # breakdown: soft pads, sub and midnight bells (33.0 → 41.5)
    for t0, t1 in ((33.0, 34.5), (34.5, 36.5), (36.5, 38.5), (38.5, 40.5), (40.5, 41.36)):
        notes, root = CH[chord_at(t0)]
        p = chord_pad(notes, t1 - t0 + 0.4, voices=3, detune=0.12, lp=1500, a=0.35, r=0.45)
        if t0 >= 40.5:
            p = sweep(p, 1500, 7000, 'lp')
        place(MUS, p, t0, db(-8))
        place(SEND_M, p, t0, db(-16))
        place(MUS, sub(root - 12 if root > 40 else root, t1 - t0 + 0.2, a=0.2, r=0.25), t0, db(-10))
    for k, t in enumerate(grid(33.5, 39.6, 0.5)):
        notes, _ = CH[chord_at(t)]
        m = notes[[1, 2, 3, 2][k % 4]] + 24
        b = bell(m, 1.8)
        place(MUS, b, t, db(-21), pan=[-0.4, 0.4, -0.2, 0.2][k % 4])
        place(SEND_M, b, t, db(-17))

    # ---------------------------------------------------------------- the ending (58.5)
    cn, _ = CH['C']
    end_pad = chord_pad([48] + cn + [72], 1.5, lp=6500, a=0.004, r=1.1)
    place(MUS, end_pad, END, db(-8))
    place(SEND_M, end_pad, END, db(-12))
    place(DRM, kick(), END, db(-2.5))
    place(DRM, impact(2.0), END, db(-5))
    place(DRM, crash(), END, db(-9))
    place(MUS, sub(36, 1.5, a=0.004, r=1.0), END, db(-7))
    for t, m in ((END - 0.25, 79), (END, 84)):
        b = bell(m, 1.5, index=1.6)
        place(MUS, b, t, db(-13))
        place(SEND_M, b, t, db(-13))


# ============================================================================= SOUND FX
def fx_slam(c):
    d = 0.6
    t = tt(d)
    thud = np.sin(2 * np.pi * np.cumsum(55 + 90 * np.exp(-t / 0.03)) / SR) * env_exp(len(t), 0.16, 0.0008)
    thwack = filt(noise(d), 'bp', [500, 2200]) * env_exp(len(t), 0.035, 0.0005)
    tick = filt(noise(d), 'hp', 4000) * env_exp(len(t), 0.006, 0.0002)
    return norm_peak(thud * 1.2 + thwack * 0.6 + tick * 0.25, 0.9)


def fx_pen(c):
    d = c.get('dur', 0.4) + 0.05
    t = tt(d)
    am = 0.55 + 0.45 * np.sin(2 * np.pi * 15 * t + 2 * np.sin(2 * np.pi * 3.5 * t)) ** 2
    y = filt(noise(d), 'bp', [2500, 7000]) * am * adsr(len(t), 0.02, 0.2, 0.9, 0.08)
    return norm_peak(y, 0.5)


def fx_chime(c):
    m = c.get('midi', 79)
    return norm_peak(addl(bell(m, 1.2, ratio=2.0, index=1.2, tau=0.35), 0.4 * bell(m + 12, 1.0, ratio=3.0, index=0.8, tau=0.25)), 0.7)


def fx_shimmer(c):
    d = 1.6
    y = np.zeros(ns(d))
    scale = [84, 86, 88, 91, 93, 96, 98, 100]
    for k in range(9):
        s = bell(scale[rng.integers(len(scale))], 1.0, ratio=4.0, index=0.6, tau=0.3) * (0.6 + 0.4 * rng.random())
        i = ns(k * 0.045)
        m = min(len(s), len(y) - i)
        y[i:i + m] += s[:m]
    return norm_peak(filt(y, 'hp', 1500), 0.55)


def fx_glitch(c):
    d = c.get('dur', 0.5)
    y = np.zeros(ns(d))
    tcur = 0.0
    while tcur < d:
        seg = rng.uniform(0.018, 0.05)
        f = rng.choice([180, 330, 660, 990, 1500, 2400])
        s = square(f, seg) * (rng.random() > 0.25)
        s = np.round(s * 4) / 4
        i = ns(tcur)
        m = min(len(s), len(y) - i)
        y[i:i + m] += s[:m] * rng.uniform(0.4, 1.0)
        tcur += seg + rng.uniform(0, 0.02)
    y += filt(noise(d), 'hp', 3000) * 0.15 * (rng.random(ns(d)) > 0.7)
    return norm_peak(filt(y, 'lp', 9000) * adsr(ns(d), 0.002, 0.2, 0.9, 0.05), 0.6)


def fx_whoosh(c):
    d = max(0.25, c.get('dur', 0.6)) + 0.25
    t = tt(d)
    peak = (d - 0.25) * 0.82
    e = np.where(t < peak, (t / peak) ** 2.2, np.exp(-(t - peak) / 0.12))
    x = noise(d)
    fc_up = sweep(x, 300, 5000 if not c.get('bright') else 9000, 'bp', bw=1.0, curve=0.9)
    y = norm_peak(fc_up, 1) * e
    if c.get('bright'):
        y += 0.3 * norm_peak(filt(noise(d), 'hp', 6000), 1) * e
    low = sine(55 + 40 * (t / d), d) * e * 0.35
    return norm_peak(y + low, 0.85)


def fx_swoosh(c):
    d = max(0.2, c.get('dur', 0.4)) + 0.12
    t = tt(d)
    pk = d * 0.45
    e = np.where(t < pk, (t / pk) ** 1.8, np.exp(-(t - pk) / 0.07))
    y = sweep(noise(d), 900, 6500, 'bp', bw=0.6) * e
    return norm_peak(y, 0.6)


def fx_pop(c):
    m = c.get('midi', 76)
    d = 0.16
    t = tt(d)
    f = hz(m) * (0.6 + 0.4 * (1 - np.exp(-t / 0.012)))
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(len(t), 0.035, 0.0008)
    y += filt(noise(d), 'hp', 5000) * env_exp(len(t), 0.003, 0.0001) * 0.3
    return norm_peak(y, 0.7)


def fx_click(c):
    d = 0.12
    y = np.zeros(ns(d))
    for off, g in ((0.0, 1.0), (0.055, 0.55)):
        s = filt(noise(0.012), 'bp', [1800, 6000]) * env_exp(ns(0.012), 0.0018, 0.0001)
        s += sine(2200, 0.012) * env_exp(ns(0.012), 0.002, 0.0001) * 0.5
        i = ns(off)
        y[i:i + len(s)] += s * g
    return norm_peak(y, 0.7)


def fx_blip(c):
    m = c.get('midi', 84)
    d = 0.09
    return norm_peak(sine(hz(m), d) * env_exp(ns(d), 0.025, 0.001) + 0.3 * sine(hz(m + 12), d) * env_exp(ns(d), 0.012, 0.001), 0.6)


def fx_ticks(c):
    d = c.get('dur', 1.0) + 0.05
    y = np.zeros(ns(d))
    k = 0
    while k * 0.125 < d - 0.05:
        f = 2600 if k % 2 == 0 else 2050
        s = filt(noise(0.02), 'bp', [f * 0.8, f * 1.25]) * env_exp(ns(0.02), 0.003, 0.0001) + sine(f, 0.02) * env_exp(ns(0.02), 0.004, 0.0001) * 0.4
        i = ns(k * 0.125)
        y[i:i + len(s)] += s
        k += 1
    return norm_peak(y, 0.5)


def fx_buzz(c):
    d = 0.32
    y = (square(110, d) + square(116.5, d)) * 0.5
    y = filt(y, 'lp', 1700) * adsr(ns(d), 0.004, 0.1, 0.85, 0.05)
    return norm_peak(np.tanh(y * 2), 0.6)


def fx_ding(c):
    return norm_peak(addl(bell(88, 1.4, ratio=2.0, index=1.0, tau=0.5), 0.6 * bell(95, 1.3, ratio=2.0, index=0.7, tau=0.4)), 0.7)


def fx_pluck(c):
    return norm_peak(pluck(c.get('midi', 74), 0.5, bright=5200), 0.7)


def fx_success(c):
    d = 1.2
    y = np.zeros(ns(d))
    for k, m in enumerate([72, 76, 79, 84]):
        s = bell(m + 12, 0.8, ratio=2.0, index=0.9, tau=0.28)
        i = ns(k * 0.07)
        mm = min(len(s), len(y) - i)
        y[i:i + mm] += s[:mm] * (0.7 + 0.1 * k)
    return norm_peak(y, 0.7)


def fx_counter(c):
    d = c.get('dur', 1.2)
    y = np.zeros(ns(d) + ns(0.03))
    tcur = 0.0
    k = 0
    while tcur < d:
        frac = tcur / d
        f = 1500 + 1500 * frac
        s = sine(f, 0.012) * env_exp(ns(0.012), 0.003, 0.0001)
        i = ns(tcur)
        y[i:i + len(s)] += s * (0.6 + 0.4 * (k % 2))
        tcur += 0.028 + 0.09 * frac ** 2.2
        k += 1
    return norm_peak(y, 0.45)


def fx_typing(c):
    d = c.get('dur', 0.8)
    y = np.zeros(ns(d) + ns(0.03))
    tcur = 0.0
    while tcur < d:
        s = filt(noise(0.018), 'bp', [rng.uniform(1500, 2500), rng.uniform(4500, 7000)]) * env_exp(ns(0.018), 0.0025, 0.0001)
        i = ns(tcur)
        y[i:i + len(s)] += s * rng.uniform(0.5, 1.0)
        tcur += rng.uniform(0.055, 0.11)
    return norm_peak(y, 0.5)


def fx_flip(c):
    d = 0.35
    t = tt(d)
    w = sweep(noise(d), 600, 3500, 'bp', bw=0.7) * np.sin(np.pi * np.clip(t / 0.28, 0, 1)) ** 2
    flap = filt(noise(d), 'bp', [900, 3000]) * env_exp(len(t), 0.02, 0.0005)
    y = norm_peak(w, 1) * 0.6
    i = ns(0.2)
    y[i:] += flap[: len(y) - i] * 0.5
    return norm_peak(y, 0.6)


def fx_zap(c):
    d = 0.12
    t = tt(d)
    f = 300 + 2800 * np.exp(-t / 0.025)
    return norm_peak(np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(len(t), 0.035, 0.001), 0.5)


def fx_confetti(c):
    d = 1.6
    t = tt(d)
    y = np.zeros(ns(d))
    pop_ = filt(noise(0.25), 'bp', [300, 3000]) * env_exp(ns(0.25), 0.03, 0.0005) * 1.2
    pop_ += np.sin(2 * np.pi * np.cumsum(70 + 80 * np.exp(-tt(0.25) / 0.02)) / SR) * env_exp(ns(0.25), 0.08, 0.0005)
    y[: len(pop_)] += pop_
    for _ in range(70):
        tc = 0.05 + rng.exponential(0.35)
        if tc > d - 0.02:
            continue
        s = filt(noise(0.006), 'hp', 6000) * env_exp(ns(0.006), 0.0012, 0.0001) * rng.uniform(0.1, 0.4)
        i = ns(tc)
        y[i:i + len(s)] += s
    return norm_peak(y, 0.8)


def fx_cascade(c):
    n_ = c.get('n', 12)
    step = c.get('step', 0.03)
    base = c.get('midi', 79)
    scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31]
    y = np.zeros(ns(n_ * step + 0.5))
    for k in range(n_):
        s = fx_blip({'midi': base + scale[k % len(scale)]})
        i = ns(k * step)
        y[i:i + len(s)] += s * (0.6 + 0.4 * k / n_)
    return norm_peak(y, 0.6)


FX = {k[3:]: v for k, v in globals().items() if k.startswith('fx_')}
REVERB_FX = {'chime', 'shimmer', 'ding', 'success', 'cascade', 'pluck', 'confetti', 'whoosh'}


def build_sfx():
    missing = set()
    for c in J['cues']:
        fn = FX.get(c['type'])
        if not fn:
            missing.add(c['type'])
            continue
        x = fn(c)
        g = float(c.get('gain', 0.3))
        if c['type'] == 'whoosh' and c.get('pan') == 1:
            place_pan_sweep(SFX, x, c['t'], g, 0.7, -0.7)
        else:
            place(SFX, x, c['t'], g, c.get('pan', 0.0) if c['type'] != 'whoosh' else 0.0)
        if c['type'] in REVERB_FX:
            place(SEND_S, x, c['t'], g * 0.5, c.get('pan', 0.0) if c['type'] != 'whoosh' else 0.0)
    if missing:
        print('WARNING: no synth for cue types', sorted(missing))


# ================================================================================ VOICE
def build_vo():
    for v in J['vo']:
        sr, x = wavfile.read(v['file'])
        if x.dtype.kind == 'i':
            x = x.astype(np.float64) / np.iinfo(x.dtype).max
        if x.ndim > 1:
            x = x.mean(axis=1)
        assert sr == SR, (v['file'], sr)
        place(VOX, x, v['start'], 1.0)


def deess(x, f0=5200, ratio=3.5, pct=88):
    """split-band de-esser: only the >f0 band is turned down when sibilants spike"""
    hf = filt(x, 'hp', f0, 2)
    env = np.sqrt(np.maximum(uniform_filter1d(np.max(hf ** 2, axis=0), ns(0.005)), 0))
    thr = np.percentile(env[env > 1e-4], pct)
    g = np.where(env > thr, (thr / np.maximum(env, 1e-12)) ** (1 - 1 / ratio), 1.0)
    g = minimum_filter1d(g, ns(0.004))
    g = uniform_filter1d(g, ns(0.004))
    return x - hf + hf * g[None, :]


# ============================================================================== MASTER
def k_weight(x):
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]
    b2, a2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]
    return signal.lfilter(b2, a2, signal.lfilter(b1, a1, x, axis=-1), axis=-1)


def lufs(x):
    z = k_weight(x)
    blk, hop = ns(0.4), ns(0.1)
    ms = np.array([np.mean(z[:, i:i + blk] ** 2, axis=1).sum() for i in range(0, z.shape[1] - blk + 1, hop)])
    lk = -0.691 + 10 * np.log10(ms + 1e-20)
    g = ms[lk > -70]
    if not len(g):
        return -99.0
    rel = -0.691 + 10 * np.log10(g.mean()) - 10
    g2 = ms[(lk > -70) & (lk > rel)]
    return float(-0.691 + 10 * np.log10(g2.mean()))


def limiter(x, ceiling_db=-1.3, look=0.0025, rel=0.06):
    c = db(ceiling_db)
    # 4× oversampled peak estimate (true-peak-ish)
    up = signal.resample_poly(x, 4, 1, axis=-1)
    pk = np.max(np.abs(up), axis=0).reshape(-1, 4).max(axis=1)[: x.shape[1]]
    g = np.minimum(1.0, c / (pk + 1e-12))
    L = ns(look)
    g = minimum_filter1d(g, size=2 * L + 1)
    g = uniform_filter1d(g, size=L)
    # release smoothing (only lets gain recover slowly)
    R = ns(rel)
    g = np.minimum(g, uniform_filter1d(minimum_filter1d(g, size=R), size=R))
    return x * g


def voice_env():
    m = np.abs(VOX).max(axis=0)
    e = np.sqrt(np.maximum(uniform_filter1d(m ** 2, size=ns(0.03)), 0))
    e = e / (np.percentile(e[e > 1e-3], 90) + 1e-9)
    e = np.clip(e * 2.2, 0, 1)
    # hold window covers [i − 320 ms, i + 60 ms]: duck slightly before a word, release after
    S = ns(0.38)
    e = maximum_filter1d(e, size=S, origin=S // 2 - ns(0.06))
    b, a = signal.butter(1, 6, fs=SR)
    return np.clip(signal.filtfilt(b, a, e), 0, 1)


def main():
    build_music()
    build_sfx()
    build_vo()
    # gaps before the drops: hard "suck-back" on music & drums
    gate = np.ones(N + TAIL)
    for a, b in GAPS:
        i, j = ns(a), ns(b)
        gate[i - ns(0.03):i] = np.linspace(1, 0, ns(0.03))
        gate[i:j] = 0
        gate[j:j + ns(0.004)] = np.linspace(0, 1, ns(0.004))
    mus = MUS * SC[None, :]
    ir_m, ir_s = make_ir(2.2, 3.4, seed=3), make_ir(1.4, 2.4, seed=5, dark=2600)
    mus = mus + 0.32 * reverb(SEND_M * gate[None, :], ir_m)
    music = (mus + DRM) * gate[None, :]
    music = filt(music, 'hp', 28, 2)
    # carve a little space for the voice (presence dip), then glue
    sos = signal.iirpeak(2800, 1.1, fs=SR)
    music = music - 0.22 * signal.sosfilt(signal.tf2sos(*sos), music, axis=-1)
    sfx = SFX + 0.35 * reverb(SEND_S, ir_s)

    VOX[:] = deess(VOX)
    ve = voice_env()
    duck_m = db(-9.5 * ve)
    duck_s = db(-3.0 * ve)
    # stem levels
    vo_l = lufs(VOX[:, :N])
    mu_l = lufs(music[:, :N])
    sf_l = lufs(sfx[:, :N])
    print(f'stems (pre-balance) LUFS  vo {vo_l:.1f}  music {mu_l:.1f}  sfx {sf_l:.1f}')
    vox = VOX * db(-16 - vo_l)
    music = music * db(-18.5 - mu_l)
    sfx = sfx * db(-23.5 - sf_l)
    mix = vox + music * duck_m[None, :] + sfx * duck_s[None, :]
    mix = mix[:, :N]
    # end: let the final chord ring, then a soft tail fade over the last 0.6 s
    i = ns(DUR - 0.6)
    mix[:, i:] *= np.linspace(1, 0, N - i) ** 1.5
    mix[:, :ns(0.02)] *= np.linspace(0, 1, ns(0.02))
    # master: soft saturation, loudness to −14 LUFS, true-peak limiting (iterate)
    mix = np.tanh(mix * 1.1) / 1.1
    target = -14.0
    for _ in range(4):
        cur = lufs(mix)
        mix = limiter(mix * db(target - cur))
    final = lufs(mix)
    peak = 20 * np.log10(np.max(np.abs(signal.resample_poly(mix, 4, 1, axis=-1))) + 1e-12)
    print(f'master: {final:.2f} LUFS integrated, true peak ≈ {peak:.2f} dBTP, {mix.shape[1] / SR:.3f} s')

    os.makedirs('build/stems', exist_ok=True)

    def w(path, x):
        wavfile.write(path, SR, np.ascontiguousarray(np.clip(x, -1, 1).T).astype(np.float32))

    w('build/mix.wav', mix)
    w('build/stems/vo.wav', (vox)[:, :N])
    w('build/stems/music.wav', (music * duck_m[None, :])[:, :N] * 0.9)
    w('build/stems/sfx.wav', (sfx * duck_s[None, :])[:, :N])
    # section loudness report
    for s in J['scenes']:
        a, b = ns(s['start']), ns(s['end'])
        print(f"  {s['id']:9s} {s['start']:5.1f}–{s['end']:5.1f}  {lufs(mix[:, a:b]):6.1f} LUFS")


if __name__ == '__main__':
    main()
