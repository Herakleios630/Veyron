"""SFX-Helfer (Bursts, Knistern, Metallmodi, Raeume, Distanz-Filter)."""
from __future__ import annotations

import numpy as np

from dsp import *  # noqa: F401,F403


def burst(buf, mono_sig, start=0.0, gain=1.0, p=0.0, width=None):
    x = stereo(mono_sig) * gain if width is None else width * gain
    if p != 0.0:
        x = np.stack([x[0] * np.cos((p + 1) * np.pi / 4), x[1] * np.sin((p + 1) * np.pi / 4)])
    add_at(buf, x, start, 1.0)


def crackles(dur, count, f_lo, f_hi, seed, start=0.0, spread=1.0, decay=0.012, gain=1.0, color="white", q=1.0):
    r = rng(seed)
    buf = np.zeros((2, ns(dur)))
    for _ in range(count):
        gdur = float(r.uniform(0.003, 0.016))
        n = ns(gdur)
        f = float(r.uniform(f_lo, f_hi))
        sig = band_noise(n, f * 0.6, f * 1.6, color, int(r.integers(1, 2 ** 30)))
        sig *= env_perc(n, 0.0004, decay * float(r.uniform(0.6, 1.4)), end_fade=0.001)
        t0 = start + float(r.random()) * dur * spread
        p = float(r.uniform(-0.75, 0.75))
        x = pan(sig, p, gain * float(r.uniform(0.45, 1.0)))
        add_at(buf, x, t0)
    return buf


def metal_modes(base_freqs, dur, decays, seed=0, gain=1.0, inharmonic=1.0):
    r = rng(seed)
    n = ns(dur)
    out = np.zeros(n)
    t = tt(dur)
    for i, f in enumerate(base_freqs):
        f = f * (1.0 + (r.random() - 0.5) * 0.02)
        d = decays[min(i, len(decays) - 1)]
        a = gain / (1.0 + i * 0.55)
        # zwei leicht verstimmte Teiltöne für realistische Metallresonanz
        out += a * np.sin(TWO_PI * f * t + r.random() * TWO_PI) * np.exp(-t / d)
        out += a * 0.45 * np.sin(TWO_PI * f * 1.011 * t + r.random() * TWO_PI) * np.exp(-t / (d * 0.7))
        out += a * 0.25 * np.sin(TWO_PI * f * 2.43 * t + r.random() * TWO_PI) * np.exp(-t / (d * 0.35))
    return out * env_perc(n, 0.001, max(decays) * 2.2, end_fade=0.004)


def small_room(x, wet=0.08, seed=3):
    return reverb_st(x, wet=wet, rt60=0.7, seed=seed, tone=0.55, predelay=0.008, hi_cut=5200, size=0.5)


def medium_hall(x, wet=0.16, seed=5):
    return reverb_st(x, wet=wet, rt60=1.5, seed=seed, tone=0.52, predelay=0.016, hi_cut=5000, size=0.9)


def big_hall(x, wet=0.24, seed=9):
    return reverb_st(x, wet=wet, rt60=2.7, seed=seed, tone=0.42, predelay=0.028, hi_cut=4200, size=1.4)


# ===========================================================================
# WEAPONS
# ===========================================================================


def distant(x, cutoff=2600.0, wet=0.4, rt=2.2, seed=1):
    y = lp(x, cutoff, order=2)
    return reverb_st(y, wet=wet, rt60=rt, seed=seed, tone=0.35, predelay=0.03, hi_cut=3200, size=1.3)


