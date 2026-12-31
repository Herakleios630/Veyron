"""Offline-DSP-Toolkit für die Veyron-Audio-Produktion.

Alle Klänge werden auf Entwicklungsrechner-Seite mit bandbegrenzten
Wavetables, resonantem Block-SVF, Oversampling-Sättigung, Faltungshall und
Loudness-Normalisierung gerendert und als OGG Vorbis gebacken. Das Spiel lädt
die Assets nur noch und mischt sie zur Laufzeit – kein JS-Synth im Browser.
"""
from __future__ import annotations

import os
from functools import lru_cache

import numpy as np
import soundfile as sf
from scipy import signal
from scipy.ndimage import uniform_filter1d

SR = 44100
TWO_PI = 2.0 * np.pi


# ---------------------------------------------------------------------------
# Basics
# ---------------------------------------------------------------------------

def ns(dur: float, sr: int = SR) -> int:
    return max(1, int(round(dur * sr)))


def tt(dur: float, sr: int = SR) -> np.ndarray:
    return np.arange(ns(dur, sr), dtype=np.float64) / sr


def db(x: float) -> float:
    return 10.0 ** (x / 20.0)


def rng(seed: int) -> np.random.Generator:
    return np.random.default_rng(seed)


def db_amp(x: np.ndarray) -> float:
    return float(np.sqrt(np.mean(np.square(x))))


def db_rms(x: np.ndarray) -> float:
    return float(20.0 * np.log10(max(db_amp(x), 1e-9)))


def peak(x: np.ndarray) -> float:
    return float(np.max(np.abs(x))) if np.size(x) else 0.0


def stereo(x: np.ndarray) -> np.ndarray:
    """(n,) -> (2,n); (2,n) bleibt."""
    if x.ndim == 1:
        return np.stack([x, x])
    return x


def mono(x: np.ndarray) -> np.ndarray:
    return x.mean(axis=0) if x.ndim == 2 else x


def pan(mono_sig: np.ndarray, p: float = 0.0, gain: float = 1.0) -> np.ndarray:
    """Equal-Power-Panning, p in [-1,1]."""
    p = float(np.clip(p, -1.0, 1.0))
    ang = (p + 1.0) * np.pi / 4.0
    return np.stack([mono_sig * np.cos(ang) * gain, mono_sig * np.sin(ang) * gain])


def pad_to(x: np.ndarray, n: int) -> np.ndarray:
    x = stereo(x)
    if x.shape[1] >= n:
        return x[:, :n]
    out = np.zeros((2, n))
    out[:, : x.shape[1]] = x
    return out


def add_at(buf: np.ndarray, x: np.ndarray, start: float, gain: float = 1.0, wrap: bool = False) -> None:
    """Addiert x (mono/stereo) an Startzeit (Sekunden) in buf (2,n)."""
    if buf.ndim == 1:
        buf = stereo(buf)
    x = stereo(x) * gain
    s = int(round(start * SR))
    n = buf.shape[1]
    m = x.shape[1]
    if wrap:
        idx = (np.arange(m) + s) % n
        np.add.at(buf[0], idx, x[0])
        np.add.at(buf[1], idx, x[1])
    else:
        if s >= n:
            return
        e = min(n, s + m)
        buf[:, s:e] += x[:, : e - s]


def fade(x: np.ndarray, fin: float = 0.002, fout: float = 0.012) -> np.ndarray:
    out = x.copy()
    n = out.shape[-1]
    a = min(n, int(fin * SR))
    b = min(n, int(fout * SR))
    if a > 1:
        out[..., :a] *= np.linspace(0.0, 1.0, a) ** 1.2
    if b > 1:
        out[..., -b:] *= np.linspace(1.0, 0.0, b) ** 1.4
    return out


def stereo_width(x: np.ndarray, amount: float = 1.0) -> np.ndarray:
    """Mid/Side-Breite; amount 0 = mono, 1 = original, >1 breiter."""
    x = stereo(x)
    mid = 0.5 * (x[0] + x[1])
    side = 0.5 * (x[0] - x[1]) * amount
    return np.stack([mid + side, mid - side])


def haas(x: np.ndarray, delay_ms: float = 11.0, mix: float = 0.35) -> np.ndarray:
    x = stereo(x)
    d = int(delay_ms * 1e-3 * SR)
    left = x[0].copy()
    right = np.concatenate([np.zeros(d), x[1]])[: x.shape[1]] * mix + x[1] * (1.0 - mix)
    return np.stack([left, right])


# ---------------------------------------------------------------------------
# Wavetable-Oszillatoren (bandbegrenzt, anti-aliased)
# ---------------------------------------------------------------------------

@lru_cache(maxsize=256)
def wavetable(wave: str, harmonics: int, size: int = 2048) -> np.ndarray:
    x = TWO_PI * np.arange(size) / size
    out = np.zeros(size)
    H = max(1, int(harmonics))
    if wave == "sine":
        out = np.sin(x)
    elif wave == "saw":
        for h in range(1, H + 1):
            out += ((-1.0) ** (h + 1)) * np.sin(h * x) / h
        out *= 2.0 / np.pi
    elif wave == "square":
        for h in range(1, H + 1, 2):
            out += np.sin(h * x) / h
        out *= 4.0 / np.pi
    elif wave == "triangle":
        for k, h in enumerate(range(1, H + 1, 2)):
            out += ((-1.0) ** k) * np.sin(h * x) / (h * h)
        out *= 8.0 / (np.pi ** 2)
    elif wave == "pulse":
        # 25 % Puls via Differenz zweier bandbegrenzter Sägezähne
        a = wavetable("saw", H, size)
        shift = size // 4
        b = np.roll(a, -shift)
        out = a - b
    elif wave == "organ":
        for h, g in [(1, 1.0), (2, 0.42), (3, 0.25), (4, 0.16), (6, 0.1), (8, 0.06)]:
            if h <= H:
                out += g * np.sin(h * x)
    elif wave == "bell":
        for h, g in [(1, 1.0), (2.0, 0.45), (2.76, 0.32), (3.9, 0.18), (5.4, 0.1)]:
            hh = int(round(h))
            if hh <= H:
                out += g * np.sin(h * x) * (1.0 if h == hh else 0.8)
    else:
        out = np.sin(x)
    m = np.max(np.abs(out))
    return (out / m if m > 0 else out).astype(np.float64)


def pick_harmonics(fmax: float) -> int:
    return int(np.clip(np.floor(0.44 * SR / max(fmax, 20.0)), 1, 160))


def wt_osc(
    freq,
    dur: float | None = None,
    wave: str = "saw",
    n: int | None = None,
    phase0: float = 0.0,
    harmonics: int | None = None,
):
    """Bandbegrenzter Wavetable-Oszillator; freq darf Skalar oder Array sein."""
    if np.isscalar(freq):
        if n is None:
            n = ns(dur if dur is not None else 0.01)
        f = np.full(n, float(freq))
    else:
        f = np.asarray(freq, dtype=np.float64)
        n = len(f)
        if dur is not None and n == 1:
            f = np.full(ns(dur), float(f[0]))
    H = harmonics if harmonics is not None else pick_harmonics(max(float(np.max(f)), 20.0))
    table = wavetable(wave, H)
    phase = phase0 + np.cumsum(f) / SR
    pos = (phase % 1.0) * len(table)
    i0 = np.floor(pos).astype(np.int64) % len(table)
    frac = pos - np.floor(pos)
    return table[i0] * (1.0 - frac) + table[(i0 + 1) % len(table)] * frac


def sine_osc(freq, dur: float | None = None, n: int | None = None, phase0: float = 0.0):
    if np.isscalar(freq):
        if n is None:
            n = ns(dur if dur is not None else 0.01)
        f = np.full(n, float(freq))
    else:
        f = np.asarray(freq, dtype=np.float64)
        n = len(f)
    return np.sin(TWO_PI * phase0 + TWO_PI * np.cumsum(f) / SR)


def fm_osc(carrier, ratio: float, index, dur: float | None = None, n: int | None = None, phase0: float = 0.0):
    """FM: carrier/ratio/index dürfen Skalar oder Array sein."""
    if np.isscalar(carrier):
        if n is None:
            n = ns(dur if dur is not None else 0.01)
        car = np.full(n, float(carrier))
    else:
        car = np.asarray(carrier, dtype=np.float64)
        n = len(car)
    if np.isscalar(index):
        idx = np.full(n, float(index))
    else:
        idx = np.asarray(index, dtype=np.float64)
    ph_c = TWO_PI * phase0 + TWO_PI * np.cumsum(car) / SR
    ph_m = TWO_PI * np.cumsum(car * ratio) / SR
    return np.sin(ph_c + idx * np.sin(ph_m))


def sweep(f0: float, f1: float, n: int, curve: str = "exp") -> np.ndarray:
    u = np.linspace(0.0, 1.0, n)
    if curve == "lin":
        return f0 + (f1 - f0) * u
    return f0 * (max(f1, 1e-3) / max(f0, 1e-3)) ** u


def super_saw(freq, dur: float | None = None, voices: int = 7, detune: float = 16.0, spread: float = 0.85, seed: int = 1, wave: str = "saw"):
    n = ns(dur) if dur is not None else len(freq)
    f = np.full(n, float(freq)) if np.isscalar(freq) else np.asarray(freq, float)
    r = rng(seed)
    out = np.zeros((2, n))
    fmax = float(np.max(f)) * 2 ** (detune / 1200)
    H = pick_harmonics(fmax)
    for v in range(voices):
        d = (v / max(1, voices - 1) - 0.5) * 2.0 if voices > 1 else 0.0
        fv = f * 2 ** (d * detune / 1200.0)
        s = wt_osc(fv, wave=wave, phase0=r.random(), harmonics=H)
        p = d * spread
        ang = (p + 1.0) * np.pi / 4.0
        out[0] += s * np.cos(ang)
        out[1] += s * np.sin(ang)
    return out / np.sqrt(max(1, voices))


# ---------------------------------------------------------------------------
# Noise
# ---------------------------------------------------------------------------

def colored_noise(n: int, color: str = "white", seed: int = 0, lo: float = 20.0, hi: float = 18000.0) -> np.ndarray:
    """Periodische (FFT-geformte) Rauschquelle – nahtlos loopbar."""
    r = rng(seed)
    white = r.standard_normal(n)
    if color == "white":
        x = white
    else:
        X = np.fft.rfft(white)
        f = np.fft.rfftfreq(n, 1.0 / SR)
        fs = np.maximum(f, 15.0)
        if color == "pink":
            shape = 1.0 / np.sqrt(fs)
        elif color == "brown":
            shape = 1.0 / np.maximum(fs, 35.0)
        elif color == "blue":
            shape = np.sqrt(fs)
        else:
            shape = np.ones_like(fs)
        # Bandbegrenzung weich
        shape *= 1.0 / np.sqrt(1.0 + (lo / np.maximum(f, 1e-3)) ** 6)
        shape *= 1.0 / np.sqrt(1.0 + (f / hi) ** 8)
        X *= shape
        x = np.fft.irfft(X, n)
    x = x - np.mean(x)
    s = np.std(x)
    return x / (s if s > 0 else 1.0)


def band_noise(n: int, lo: float, hi: float, color: str = "white", seed: int = 0, slope: float = 0.0) -> np.ndarray:
    """Periodisches Bandrauschen mit weichen Flanken."""
    r = rng(seed)
    white = r.standard_normal(n)
    X = np.fft.rfft(white)
    f = np.fft.rfftfreq(n, 1.0 / SR)
    fm = np.maximum(f, 1e-3)
    lo = max(10.0, lo)
    hi = min(SR * 0.49, hi)
    # 2nd-order Butterworth-artige Bandform
    H = 1.0 / np.sqrt(1.0 + (lo / fm) ** 4) / np.sqrt(1.0 + (fm / hi) ** 4)
    if slope != 0.0:
        H *= (fm / max(lo, 1.0)) ** slope
    X *= H
    x = np.fft.irfft(X, n)
    x -= np.mean(x)
    s = np.std(x)
    return x / (s if s > 0 else 1.0)


def noise_st(n: int, color: str = "white", seed: int = 0, lo: float = 20.0, hi: float = 18000.0) -> np.ndarray:
    return np.stack([colored_noise(n, color, seed * 2 + 1, lo, hi), colored_noise(n, color, seed * 2 + 2, lo, hi)])


def band_noise_st(n: int, lo: float, hi: float, color: str = "white", seed: int = 0) -> np.ndarray:
    return np.stack([band_noise(n, lo, hi, color, seed * 2 + 1), band_noise(n, lo, hi, color, seed * 2 + 2)])


# ---------------------------------------------------------------------------
# Filter
# ---------------------------------------------------------------------------

def sos_filter(x: np.ndarray, kind: str, fc: float, order: int = 2, q: float | None = None) -> np.ndarray:
    nyq = SR * 0.5
    fc = float(np.clip(fc, 8.0, nyq * 0.95))
    if kind == "bandpass":
        b, a = signal.iirfilter(order, [max(8.0, fc * 0.55) / nyq, min(nyq * 0.97, fc * 1.75) / nyq], btype="bandpass", ftype="butter")
        return signal.lfilter(b, a, x, axis=-1)
    b, a = signal.iirfilter(order, fc / nyq, btype={"low": "lowpass", "high": "highpass"}[kind], ftype="butter")
    return signal.lfilter(b, a, x, axis=-1)


def lp(x, fc, order=2):
    return sos_filter(x, "low", fc, order)


def hp(x, fc, order=2):
    return sos_filter(x, "high", fc, order)


def bp(x, fc, order=2):
    return sos_filter(x, "bandpass", fc, order)


def peak_eq(x, fc: float, q: float, gain_db: float) -> np.ndarray:
    """RBJ-Peaking-EQ."""
    A = 10.0 ** (gain_db / 40.0)
    w0 = TWO_PI * float(np.clip(fc, 20.0, SR * 0.45)) / SR
    alpha = np.sin(w0) / (2.0 * max(0.1, q))
    b0 = 1 + alpha * A
    b1 = -2 * np.cos(w0)
    b2 = 1 - alpha * A
    a0 = 1 + alpha / A
    a1 = -2 * np.cos(w0)
    a2 = 1 - alpha / A
    return signal.lfilter([b0 / a0, b1 / a0, b2 / a0], [1.0, a1 / a0, a2 / a0], x, axis=-1)


def shelf(x: np.ndarray, fc: float, gain_db: float, kind: str = "low", q: float = 0.707) -> np.ndarray:
    """RBJ Low-/High-Shelf (Gain in dB)."""
    if abs(gain_db) < 1e-6:
        return x
    A = 10.0 ** (gain_db / 40.0)
    w0 = TWO_PI * float(np.clip(fc, 20.0, SR * 0.45)) / SR
    c = np.cos(w0)
    s = np.sin(w0)
    alpha = s / 2.0 * np.sqrt((A + 1.0 / A) * (1.0 / max(q, 0.1) - 1.0) + 2.0)
    if kind == "low":
        b0 = A * ((A + 1) - (A - 1) * c + 2 * np.sqrt(A) * alpha)
        b1 = 2 * A * ((A - 1) - (A + 1) * c)
        b2 = A * ((A + 1) - (A - 1) * c - 2 * np.sqrt(A) * alpha)
        a0 = (A + 1) + (A - 1) * c + 2 * np.sqrt(A) * alpha
        a1 = -2 * ((A - 1) + (A + 1) * c)
        a2 = (A + 1) + (A - 1) * c - 2 * np.sqrt(A) * alpha
    else:
        b0 = A * ((A + 1) + (A - 1) * c + 2 * np.sqrt(A) * alpha)
        b1 = -2 * A * ((A - 1) + (A + 1) * c)
        b2 = A * ((A + 1) + (A - 1) * c - 2 * np.sqrt(A) * alpha)
        a0 = (A + 1) - (A - 1) * c + 2 * np.sqrt(A) * alpha
        a1 = 2 * ((A - 1) - (A + 1) * c)
        a2 = (A + 1) - (A - 1) * c - 2 * np.sqrt(A) * alpha
    return signal.lfilter([b0 / a0, b1 / a0, b2 / a0], [1.0, a1 / a0, a2 / a0], x, axis=-1)


def tone_shape(x: np.ndarray, bass_db: float = 0.0, bass_fc: float = 150.0, mid_db: float = 0.0, mid_fc: float = 1800.0, mid_q: float = 0.8, air_db: float = 0.0, air_fc: float = 5600.0) -> np.ndarray:
    y = x
    if bass_db:
        y = shelf(y, bass_fc, bass_db, "low", 0.7)
    if mid_db:
        y = peak_eq(y, mid_fc, mid_q, mid_db)
    if air_db:
        y = shelf(y, air_fc, air_db, "high", 0.7)
    return y


def tv_filter(x: np.ndarray, fc, kind: str = "low", q: float = 0.707, block: int = 64) -> np.ndarray:
    """Zeitvarianter RBJ-Biquad (blockweise), fc Skalar oder Array."""
    x = np.asarray(x, float)
    single = x.ndim == 1
    if single:
        x = x[None, :]
    n = x.shape[1]
    fc_arr = np.full(n, float(fc)) if np.isscalar(fc) else np.asarray(fc, float)
    if len(fc_arr) != n:
        fc_arr = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(fc_arr)), fc_arr)
    out = np.empty_like(x)
    for ch in range(x.shape[0]):
        z = np.zeros(2)
        y = np.empty(n)
        for s in range(0, n, block):
            e = min(n, s + block)
            f = float(np.clip(fc_arr[s], 20.0, SR * 0.45))
            w0 = TWO_PI * f / SR
            alpha = np.sin(w0) / (2.0 * max(0.1, q))
            c = np.cos(w0)
            if kind == "low":
                b = [(1 - c) / 2, 1 - c, (1 - c) / 2]
                a = [1 + alpha, -2 * c, 1 - alpha]
            elif kind == "high":
                b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]
                a = [1 + alpha, -2 * c, 1 - alpha]
            else:
                b = [alpha, 0.0, -alpha]
                a = [1 + alpha, -2 * c, 1 - alpha]
            b = [v / a[0] for v in b]
            a = [1.0, a[1] / a[0], a[2] / a[0]]
            seg, z = signal.lfilter(b, a, x[ch, s:e], zi=z)
            y[s:e] = seg
        out[ch] = y
    return out[0] if single else out


def comb(x: np.ndarray, delay_ms: float, feedback: float = 0.5, mix: float = 0.5) -> np.ndarray:
    d = max(1, int(delay_ms * 1e-3 * SR))
    a = np.zeros(d + 1)
    a[0] = 1.0
    a[d] = -feedback
    wet = signal.lfilter([1.0], a, x, axis=-1)
    return x * (1.0 - mix) + wet * mix


# ---------------------------------------------------------------------------
# Envelopes & Sättigung
# ---------------------------------------------------------------------------

def env_perc(n: int, attack: float = 0.002, tau: float = 0.12, hold: float = 0.0, curve: float = 1.0, end_fade: float = 0.01) -> np.ndarray:
    t = np.arange(n) / SR
    a = max(attack, 1e-4)
    env = np.where(t < a, (t / a) ** 0.8, np.exp(-(t - a) / max(tau, 1e-3)))
    if hold > 0:
        env = np.where(t < a + hold, np.minimum(1.0, t / a), env)
    env = env ** max(curve, 0.05)
    f = int(min(n, end_fade * SR))
    if f > 1:
        env[-f:] *= np.linspace(1.0, 0.0, f) ** 1.3
    return env


def env_adsr(n: int, a: float, d: float, s: float, r: float, curve: float = 1.0) -> np.ndarray:
    t = np.arange(n) / SR
    dur = n / SR
    env = np.zeros(n)
    a = max(a, 1e-4)
    r = max(r, 1e-4)
    tt_rel = max(dur - r, a)
    for_start = t < a
    env[for_start] = (t[for_start] / a) ** 0.85
    dec = (t >= a) & (t < tt_rel)
    if np.any(dec):
        env[dec] = s + (1.0 - s) * np.exp(-(t[dec] - a) / max(d / 3.0, 1e-3))
    rel = t >= tt_rel
    if np.any(rel):
        start_val = env[np.where(dec)[0][-1]] if np.any(dec) else 1.0
        u = (t[rel] - tt_rel) / r
        env[rel] = start_val * (np.cos(np.clip(u, 0, 1) * np.pi) * 0.5 + 0.5) ** 1.2
    return env ** max(curve, 0.05)


def env_swell(n: int, rise: float = 0.3, fall: float = 0.4, power: float = 1.2) -> np.ndarray:
    t = np.arange(n) / SR
    dur = n / SR
    up = np.clip(t / max(rise, 1e-4), 0, 1) ** power
    down = np.clip((dur - t) / max(fall, 1e-4), 0, 1) ** power
    return up * down


def sat(x: np.ndarray, drive: float = 2.0, asym: float = 0.0, oversample: int = 2) -> np.ndarray:
    """Weiche Sättigung mit Oversampling gegen Aliasing."""
    x = np.asarray(x, float)
    d = max(1e-3, drive)
    if oversample > 1:
        up = signal.resample_poly(x, oversample, 1, axis=-1)
    else:
        up = x
    y = np.tanh(d * up + asym) / np.tanh(d)
    if asym != 0.0:
        y -= np.tanh(asym) / np.tanh(d)
    if oversample > 1:
        y = signal.resample_poly(y, 1, oversample, axis=-1)
    return y[..., : x.shape[-1]]


def soft_clip(x: np.ndarray, ceiling: float = 0.92) -> np.ndarray:
    p = peak(x)
    if p <= ceiling:
        return x
    y = np.tanh(x / ceiling * 1.1) / np.tanh(1.1) * ceiling
    return y


# ---------------------------------------------------------------------------
# Reverb / Hall
# ---------------------------------------------------------------------------

def make_ir(rt60: float = 1.8, seed: int = 7, predelay: float = 0.02, tone: float = 0.5, size: float = 1.0, hi_cut: float = 5200.0) -> np.ndarray:
    """Stereo-Impulsantwort mit frühen Reflexionen, Dämpfung & Energienormalisierung."""
    r = rng(seed)
    n = ns(rt60 * 1.1 + predelay + 0.05)
    tt_arr = np.arange(n) / SR - predelay
    tpos = np.maximum(tt_arr, 0.0)
    env = np.exp(-6.9078 * tpos / rt60) * (tt_arr >= 0)
    out = np.zeros((2, n))
    for ch in range(2):
        white = r.standard_normal(n)
        # Zwei Bänder: heller Anschlag + dunkler Ausklang
        H = np.fft.rfft(white)
        f = np.maximum(np.fft.rfftfreq(n, 1.0 / SR), 1.0)
        bright = np.fft.irfft(H / np.sqrt(1.0 + (f / (hi_cut * (0.55 + tone * 0.9))) ** 3), n)
        dark = np.fft.irfft(H / np.sqrt(1.0 + (f / 900.0) ** 3), n)
        mix_bd = np.clip(tpos / max(rt60 * 0.35, 1e-3), 0, 1)
        tail = bright * (1.0 - mix_bd) + dark * (0.75 + 0.25 * tone) * mix_bd
        tail[: int(predelay * SR)] = 0.0
        out[ch] = tail * env
        # Frühe diffuse Reflexionen
        for k, (ms, g) in enumerate([(9, 0.5), (17, 0.4), (27, 0.33), (39, 0.26), (53, 0.2), (71, 0.15)]):
            idx = int((predelay + (ms * size + ch * 3.1) * 1e-3) * SR)
            if 0 <= idx < n:
                out[ch, idx] += g * (1 if (k + ch) % 2 == 0 else -1)
    out = hp(out, 160.0, order=2)
    out = lp(out, hi_cut * 1.4, order=2)
    # Energie normalisieren
    e = np.sqrt(np.mean(np.sum(out ** 2, axis=1)))
    return out / max(e, 1e-9)


def reverb_st(x: np.ndarray, wet: float = 0.25, rt60: float = 1.8, seed: int = 7, tone: float = 0.5, predelay: float = 0.02, hi_cut: float = 5200.0, dry: float = 1.0, size: float = 1.0) -> np.ndarray:
    """Faltungshall für One-Shots (mit ausklingendem Tail)."""
    x = stereo(x)
    ir = make_ir(rt60, seed, predelay, tone, size, hi_cut)
    n = x.shape[1] + ir.shape[1] - 1
    out = np.zeros((2, n))
    out[:, : x.shape[1]] += x * dry
    # Kreuzweise Beimischung für räumliche Breite
    for ch in range(2):
        w = signal.fftconvolve(x[ch], ir[ch], mode="full")
        w2 = signal.fftconvolve(x[1 - ch], ir[ch], mode="full") * 0.28
        out[ch] += (w + w2) * wet
    return out


def reverb_loop(x: np.ndarray, wet: float = 0.25, rt60: float = 1.8, seed: int = 7, tone: float = 0.5, predelay: float = 0.02, hi_cut: float = 5200.0, dry: float = 1.0, size: float = 1.0) -> np.ndarray:
    """Zirkulärer Hall für nahtlose Loops: Tail wird an den Anfang gefaltet."""
    x = stereo(x)
    n = x.shape[1]
    ir = make_ir(rt60, seed, predelay, tone, size, hi_cut)
    wet_buf = np.zeros((2, n))
    for ch in range(2):
        w = signal.fftconvolve(x[ch], ir[ch], mode="full")
        w2 = signal.fftconvolve(x[1 - ch], ir[ch], mode="full") * 0.28
        w = (w + w2) * wet
        # Tail über die Loop-Länge hinaus in den Anfang falten
        for off in range(0, len(w), n):
            seg = w[off : off + n]
            wet_buf[ch, : len(seg)] += seg
    return x * dry + wet_buf


# ---------------------------------------------------------------------------
# Dynamik & Mastering
# ---------------------------------------------------------------------------

def compress(x: np.ndarray, threshold_db: float = -14.0, ratio: float = 3.0, attack_ms: float = 8.0, release_ms: float = 160.0, makeup_db: float = 0.0) -> np.ndarray:
    x = stereo(x) if x.ndim == 2 else x
    sig = np.max(np.abs(x), axis=0) if x.ndim == 2 else np.abs(x)
    env = np.sqrt(np.maximum(0.0, uniform_filter1d(sig ** 2, size=max(1, int(attack_ms * 1e-3 * SR) | 1))))
    env_db = 20.0 * np.log10(np.maximum(env, 1e-9))
    over = np.maximum(0.0, env_db - threshold_db)
    gain_db = -(over * (1.0 - 1.0 / max(1.0, ratio)))
    gain_db = uniform_filter1d(gain_db, size=max(1, int(release_ms * 1e-3 * SR) | 1))
    gain_db += makeup_db
    g = 10.0 ** (gain_db / 20.0)
    return x * g


def normalize(x: np.ndarray, target_peak: float = 0.95) -> np.ndarray:
    p = peak(x)
    return x * (target_peak / p if p > 0 else 1.0)


def finalize_sfx(x: np.ndarray, peak_db: float = -1.0, rms_target_db: float | None = None, comp: dict | None = None, hp_hz: float = 30.0, trim: bool = True, max_dur: float | None = None) -> np.ndarray:
    """Pegelkonsistenz & Aufräumen für One-Shots (Stereo, float64)."""
    x = stereo(np.asarray(x, float)).copy()
    x -= np.mean(x, axis=1, keepdims=True)
    if hp_hz > 0:
        x = hp(x, hp_hz, order=2)
    if comp:
        x = compress(x, **comp)
    if max_dur is not None:
        x = x[:, : ns(max_dur)]
    p = peak(x)
    if rms_target_db is not None:
        # Ziel-RMS, aber Peak-Budget beachten
        cur = db_amp(x)
        g = db(rms_target_db) / max(cur, 1e-9)
        x = x * g
        p = peak(x)
        ceil = db(peak_db)
        if p > ceil:
            # Sanft begrenzen statt hart abschneiden
            drive = 1.15
            x = np.tanh(x / ceil * drive) / np.tanh(drive) * ceil
            x = x * (ceil / max(peak(x), 1e-9))
    x = normalize(x, db(peak_db))
    if trim:
        x = fade(x, 0.0008, 0.018)
    return x


def normalize_rms(x: np.ndarray, rms_db: float, ceiling_db: float = -1.0) -> np.ndarray:
    x = stereo(np.asarray(x, float)).copy()
    cur = db_amp(x)
    x *= db(rms_db) / max(cur, 1e-9)
    ceil = db(ceiling_db)
    if peak(x) > ceil:
        x = np.tanh(x / ceil * 1.05) / np.tanh(1.05) * ceil
    return x


# ---------------------------------------------------------------------------
# IO
# ---------------------------------------------------------------------------

def circ_filter(x: np.ndarray, fn, pad_s: float = 0.75) -> np.ndarray:
    """Wendet eine (gedächtnisbehaftete) Funktion zirkulär auf einen Loop an."""
    x = stereo(np.asarray(x, dtype=np.float64))
    p = min(ns(pad_s), x.shape[1])
    ext = np.concatenate([x[:, -p:], x, x[:, :p]], axis=1)
    y = stereo(np.asarray(fn(ext), dtype=np.float64))
    return y[:, p : p + x.shape[1]]


def write_ogg(path: str, x: np.ndarray, quality: float = 0.62, loop: bool = False, target_peak: float = 0.9) -> dict:
    """Schreibt Stereo-OGG; loopt keine Fades, One-Shots bekommen Mini-Fades.

    Der Pegel wird NICHT angehoben – nur bei Bedarf auf target_peak begrenzt.
    Vorbis kann bei Transienten nach dem Dekodieren über den Eingangs-Peak
    hinausgehen. Deshalb wird nach dem Schreiben dekodiert und bei Bedarf mit
    mehr Headroom neu kodiert (True-Peak-Schutz).
    """
    x = stereo(np.asarray(x, dtype=np.float64))
    if not loop:
        x = fade(x, 0.0008, 0.015)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    scale = min(1.0, target_peak / max(peak(x), 1e-9))
    decoded_peak = 0.0
    for attempt in range(4):
        data = (x * scale).T.astype(np.float32)
        # Blockweise schreiben: libsndfiles Vorbis-Encoder bekommt bei sehr langen
        # Einzel-Writes unter Windows einen Stack-Overflow; Chunks umgehen das.
        with sf.SoundFile(
            path,
            mode="w",
            samplerate=SR,
            channels=2,
            format="OGG",
            subtype="VORBIS",
            compression_level=quality,
        ) as handle:
            for start in range(0, data.shape[0], 16384):
                handle.write(data[start : start + 16384])
        chk, _ = sf.read(path, always_2d=True)
        decoded_peak = float(np.max(np.abs(chk))) if chk.size else 0.0
        if decoded_peak <= 0.945 or attempt == 3:
            break
        scale *= (0.93 / decoded_peak) * 0.985
    info = {
        "file": path.replace("\\", "/"),
        "dur": round(x.shape[1] / SR, 3),
        "peak_db": round(20 * np.log10(max(decoded_peak, 1e-9)), 2),
        "rms_db": round(db_rms(x * scale), 2),
    }
    return info


def write_wav_preview(path: str, x: np.ndarray) -> None:
    x = stereo(np.asarray(x, dtype=np.float64))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sf.write(path, x.T.astype(np.float32), SR, subtype="FLOAT")
