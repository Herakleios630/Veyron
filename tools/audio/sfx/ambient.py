"""Ambient-Ereignisse fuer Stadt, Asteroiden und Alienwelt."""
from __future__ import annotations

import numpy as np

from dsp import *  # noqa: F401,F403
from .helpers import *  # noqa: F401,F403


def make_city_clank(v: int) -> np.ndarray:
    dur = 1.7
    n = ns(dur)
    out = np.zeros((2, n))
    p = 1.0 + (v - 2) * 0.08
    modes = metal_modes([196 * p, 318 * p, 512 * p, 744 * p, 1130 * p], 1.0, [0.32, 0.26, 0.2, 0.13, 0.08], seed=801 + v)
    add_at(out, pan(modes, -0.35 + 0.3 * v), 0.0, 0.5)
    hit = band_noise(ns(0.08), 320, 2600, seed=811 + v, color="pink") * env_perc(ns(0.08), 0.001, 0.02)
    add_at(out, stereo(hit) * 0.42, 0.0, 1.0)
    sub = sine_osc(sweep(86, 46, ns(0.45)), n=ns(0.45)) * env_perc(ns(0.45), 0.004, 0.12)
    add_at(out, stereo(sub) * 0.42, 0.0, 1.0)
    add_at(out, crackles(0.5, 7, 500, 2600, seed=821 + v, start=0.06, gain=0.2, decay=0.025, color="pink"), 0.0, 1.0)
    x = distant(out, 2400, 0.34, 2.3, 50 + v)
    return finalize_sfx(x, peak_db=-4.0, rms_target_db=-23.0, max_dur=1.65)


def make_city_steam(v: int) -> np.ndarray:
    dur = 2.0
    out = np.zeros((2, ns(dur)))
    en = ns(1.6)
    hiss = band_noise_st(en, 1800, 9500, seed=831 + v) * env_swell(en, 0.28, 0.95, 1.2)
    add_at(out, haas(hiss, 17, 0.45), 0.02, 0.34)
    body = band_noise_st(en, 260, 1500, seed=841 + v, color="pink") * env_swell(en, 0.22, 0.9, 1.3)
    add_at(out, body, 0.02, 0.3)
    x = distant(out, 3800, 0.22, 1.8, 51 + v)
    return finalize_sfx(x, peak_db=-4.5, rms_target_db=-25.0, max_dur=1.95)


def make_city_spark(v: int) -> np.ndarray:
    dur = 1.4
    out = np.zeros((2, ns(dur)))
    add_at(out, crackles(0.7, 20, 1400, 9000, seed=851 + v, start=0.01, gain=0.44, decay=0.011), 0.0, 1.0)
    add_at(out, stereo(fm_osc(120, 7.4, 3.0 * np.exp(-np.arange(ns(0.5)) / SR / 0.12), n=ns(0.5)) * env_perc(ns(0.5), 0.01, 0.16)) * 0.16, 0.0, 1.0)
    x = distant(out, 5200, 0.28, 2.0, 52 + v)
    return finalize_sfx(x, peak_db=-4.0, rms_target_db=-24.0, max_dur=1.35)


def make_city_horn(v: int) -> np.ndarray:
    dur = 2.6
    n = ns(dur)
    out = np.zeros((2, n))
    base = 82.41 if v == 1 else 73.42
    t = tt(dur)
    env = env_swell(n, 0.6, 1.2, 1.4)
    tone = super_saw(base, dur=dur, voices=5, detune=7, spread=0.6, seed=861 + v, wave="saw")
    tone += 0.5 * wt_osc(base * 2, wave="saw", dur=dur)
    tone = tv_filter(tone, 420, "low", q=1.2)
    add_at(out, sat(tone * env, 1.3, oversample=2) * 0.35, 0.0, 1.0)
    add_at(out, stereo(sine_osc(base * 0.5, dur=dur) * env) * 0.3, 0.0, 1.0)
    x = distant(out, 1100, 0.32, 3.0, 53 + v)
    return finalize_sfx(x, peak_db=-5.0, rms_target_db=-24.0, max_dur=2.55)


def make_asteroid_creak(v: int) -> np.ndarray:
    dur = 1.9
    n = ns(dur)
    out = np.zeros((2, n))
    t = tt(dur)
    env = env_swell(n, 0.3, 0.8, 1.5)
    f = sweep(108, 46, n) * (1.0 + 0.06 * np.sin(TWO_PI * 0.7 * t))
    creak = fm_osc(f, 1.32, 2.2 * env, n=n) * env
    creak = tv_filter(creak, sweep(520, 170, n), "low", q=2.2)
    add_at(out, sat(creak, 1.3, oversample=2) * 0.3, 0.0, 1.0)
    rub = band_noise_st(ns(1.0), 300, 1300, seed=871 + v, color="pink") * env_swell(ns(1.0), 0.3, 0.4, 1.6)
    add_at(out, rub, 0.2, 0.18)
    x = distant(out, 1300, 0.34, 2.8, 54 + v)
    return finalize_sfx(x, peak_db=-4.5, rms_target_db=-23.5, max_dur=1.85)


def make_asteroid_rumble(v: int) -> np.ndarray:
    dur = 2.9
    n = ns(dur)
    out = np.zeros((2, n))
    env = env_swell(n, 0.8, 1.2, 1.5)
    rum = band_noise_st(n, 28, 150, seed=881 + v, color="brown") * env
    add_at(out, rum, 0.0, 0.4)
    sub = sine_osc(42 if v == 1 else 37, dur=dur) * env
    add_at(out, stereo(sub) * 0.22, 0.0, 1.0)
    mid = band_noise_st(n, 150, 600, seed=891 + v, color="pink") * env_swell(n, 0.7, 1.1, 1.4)
    add_at(out, mid, 0.0, 0.14)
    x = distant(out, 700, 0.25, 2.6, 55 + v)
    return finalize_sfx(x, peak_db=-4.0, rms_target_db=-21.0, max_dur=2.85)


def make_asteroid_impact(v: int) -> np.ndarray:
    dur = 2.2
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 0.9 + v * 0.08
    th = band_noise(ns(0.5), 90, 1100, seed=902 + v, color="pink") * env_perc(ns(0.5), 0.003, 0.12)
    add_at(out, sat(th, 2.0, oversample=2) * 0.44, 0.0, 1.0)
    add_at(out, stereo(sine_osc(sweep(64 * pitch, 30, ns(1.2)), n=ns(1.2)) * env_perc(ns(1.2), 0.006, 0.36)) * 0.55, 0.0, 1.0)
    add_at(out, crackles(1.0, 10, 180, 1600, seed=912 + v, start=0.04, gain=0.32, decay=0.035, color="pink"), 0.0, 1.0)
    x = distant(out, 1500, 0.36, 3.0, 56 + v)
    return finalize_sfx(x, peak_db=-4.0, rms_target_db=-22.0, max_dur=2.15)


def make_asteroid_wind(v: int) -> np.ndarray:
    dur = 2.8
    out = np.zeros((2, ns(dur)))
    env = env_swell(ns(dur), 0.9, 1.2, 1.5)
    wind = band_noise_st(ns(dur), 180, 1400, seed=922 + v, color="pink") * env
    wind = wind * (0.65 + 0.35 * np.sin(TWO_PI * 0.35 * tt(dur) + v))
    add_at(out, haas(wind, 23, 0.55), 0.0, 0.34)
    high = band_noise_st(ns(dur), 1800, 5200, seed=932 + v) * env * 0.09
    add_at(out, high, 0.0, 1.0)
    x = distant(out, 2400, 0.22, 2.4, 57 + v)
    return finalize_sfx(x, peak_db=-4.5, rms_target_db=-25.0, max_dur=2.75)


def make_planet_chime(v: int) -> np.ndarray:
    dur = 2.8
    out = np.zeros((2, ns(dur)))
    notes = [f * [1.0, 1.0595, 0.8909][v - 1] for f in [523.25, 783.99, 1046.5, 1567.98]]
    r = rng(942 + v)
    for k, f in enumerate(notes):
        d = ns(1.7 - k * 0.16)
        t = np.arange(d) / SR
        sig = fm_osc(f, 2.76, 1.5 * np.exp(-t / 0.22), n=d) * env_perc(d, 0.004, 0.5 - k * 0.04)
        add_at(out, pan(sig, float(r.uniform(-0.6, 0.6)), 0.24), 0.05 + k * 0.16, 1.0)
    x = distant(out, 5200, 0.45, 3.2, 58 + v)
    return finalize_sfx(x, peak_db=-4.0, rms_target_db=-24.0, max_dur=2.75)


def make_planet_call(v: int) -> np.ndarray:
    dur = 2.2
    n = ns(dur)
    out = np.zeros((2, n))
    base = [440.0, 523.25, 392.0][v - 1]
    r = rng(952 + v)
    for k in range(3):
        st = 0.05 + k * 0.42 + float(r.uniform(0, 0.1))
        d = float(r.uniform(0.45, 0.75))
        dn = ns(d)
        t = np.arange(dn) / SR
        f = base * float(r.uniform(0.8, 1.25)) * (1.0 + 0.22 * np.sin(TWO_PI * 5.2 * t + k) * np.exp(-t * 1.5)) * np.exp(-t * 0.8)
        sig = fm_osc(f, 1.51, 2.0 * np.exp(-t / (0.18 + 0.05 * k)), n=dn) * env_adsr(dn, 0.05, 0.3, 0.25, 0.25)
        add_at(out, pan(sig, float(r.uniform(-0.6, 0.6)), 0.22), st, 1.0)
    x = distant(out, 3000, 0.48, 3.4, 59 + v)
    return finalize_sfx(x, peak_db=-4.5, rms_target_db=-24.5, max_dur=2.15)


def make_planet_pulse(v: int) -> np.ndarray:
    dur = 3.4
    n = ns(dur)
    out = np.zeros((2, n))
    env = env_swell(n, 0.8, 1.5, 1.5)
    root = 65.41 if v == 1 else 58.27
    for ratio, gain, det in [(1.0, 0.26, 10), (1.5, 0.18, 9), (2.0, 0.12, 8), (3.0, 0.07, 7)]:
        pad = super_saw(root * ratio, dur=dur, voices=5, detune=det, spread=0.85, seed=962 + v + int(ratio * 5), wave="saw")
        pad = tv_filter(pad, 380, "low", q=1.1) * env
        add_at(out, pad * gain, 0.0, 1.0)
    sub = sine_osc(root * 0.5, dur=dur) * env
    add_at(out, stereo(sub) * 0.26, 0.0, 1.0)
    x = distant(out, 900, 0.32, 3.2, 60 + v)
    return finalize_sfx(x, peak_db=-4.5, rms_target_db=-22.5, max_dur=3.35)


def make_planet_flutter(v: int) -> np.ndarray:
    dur = 1.8
    out = np.zeros((2, ns(dur)))
    pitch = 1.0 + (v - 2) * 0.12
    r = rng(972 + v)
    for k in range(5):
        d = float(r.uniform(0.16, 0.3))
        dn = ns(d)
        t = np.arange(dn) / SR
        f = float(r.uniform(900, 1700)) * pitch * (1.0 + 0.35 * np.sin(TWO_PI * float(r.uniform(5, 9)) * t))
        sig = fm_osc(f, 3.51, 1.8 * np.exp(-t / (d * 0.4)), n=dn) * env_perc(dn, 0.015, d * 0.35)
        add_at(out, pan(sig, float(r.uniform(-0.7, 0.7)), 0.18), float(r.uniform(0.02, 0.9)), 1.0)
    air = band_noise_st(ns(1.2), 1600, 6000, seed=982 + v) * env_swell(ns(1.2), 0.3, 0.5, 1.4)
    add_at(out, haas(air, 21, 0.6), 0.1, 0.1)
    x = distant(out, 4500, 0.44, 2.8, 61 + v)
    return finalize_sfx(x, peak_db=-4.5, rms_target_db=-25.0, max_dur=1.75)


# ===========================================================================
# Main
# ===========================================================================

