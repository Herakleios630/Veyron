"""Rendert Veyron-Loops: Musik (5 Themen), Ambience (3 Zonen), Engine-Layer
und Low-Hull-Warnloop – nahtlos, stereo, als OGG Vorbis.

Aufruf:  python tools/audio/build_loops.py
"""
from __future__ import annotations

import json
import os
import sys
from functools import lru_cache

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from dsp import (  # noqa: E402
    SR, TWO_PI, add_at, band_noise, band_noise_st, bp, circ_filter, colored_noise, comb, compress, db,
    db_amp, db_rms, env_adsr, env_perc, env_swell, fade, fm_osc, haas, hp, lp, normalize,
    normalize_rms, ns, pan, peak, peak_eq, reverb_loop, reverb_st, rng, sat, sine_osc,
    soft_clip, stereo, stereo_width, super_saw, sweep, tone_shape, tt, tv_filter, wt_osc, write_ogg,
)

OUT_LOOPS = os.path.join("public", "audio", "loops")
OUT_MANIFEST = os.path.join("public", "audio", "manifest.json")
os.makedirs(OUT_LOOPS, exist_ok=True)

LOOPS: dict[str, str] = {}
INFO: dict[str, dict] = {}


def put(name: str, x: np.ndarray, rms_target: float | None = None, ceiling_db: float = -1.0, loop: bool = True) -> None:
    x = stereo(np.asarray(x, dtype=np.float64))
    x -= np.mean(x, axis=1, keepdims=True)
    if rms_target is not None:
        x = normalize_rms(x, rms_target, ceiling_db)
        p = peak(x)
        ceil = db(ceiling_db)
        if p > ceil:
            x *= ceil / p
    else:
        x = normalize(x, db(ceiling_db))
    path = os.path.join(OUT_LOOPS, f"{name}.ogg")
    info = write_ogg(path, x, quality=0.58, loop=loop)
    LOOPS[name] = f"audio/loops/{name}.ogg"
    INFO[name] = {"rms_target": rms_target, "seconds": round(x.shape[1] / SR, 3)}
    print(f"  {name}: {x.shape[1] / SR:.2f}s, peak {20 * np.log10(peak(x)):.1f} dBFS, rms {db_rms(x):.1f} dBFS")


# ===========================================================================
# Ambience-Loops (periodisch, nahtlos)
# ===========================================================================

def slow_lfo(n: int, loop_s: float, cycles: float, phase: float = 0.0) -> np.ndarray:
    t = (np.arange(n) / SR) % loop_s
    return 0.5 + 0.5 * np.sin(TWO_PI * cycles * t / loop_s + phase)


def build_ambience() -> None:
    L = 20.0
    n = ns(L)
    # --- Xenon-Stadt: Industrieller Maschinenraum unter der Plattenstadt ---
    out = np.zeros((2, n))
    rum = band_noise(n, 28, 130, color="brown", seed=101) * (0.65 + 0.2 * slow_lfo(n, L, 2) + 0.15 * slow_lfo(n, L, 5, 1.0))
    out += np.stack([rum, rum]) * 0.55
    mach = band_noise_st(n, 150, 620, color="pink", seed=102) * (0.55 + 0.25 * slow_lfo(n, L, 3, 0.5) + 0.2 * slow_lfo(n, L, 8, 2.0))
    out += mach * 0.22
    throb = band_noise_st(n, 280, 900, color="pink", seed=103) * (0.35 + 0.65 * slow_lfo(n, L, 10, 1.3) ** 2)
    out += throb * 0.08
    air = band_noise_st(n, 2600, 8000, color="white", seed=104) * (0.6 + 0.3 * slow_lfo(n, L, 4, 0.2))
    out += air * 0.045
    t = np.arange(n) / SR
    # Netzbrumm (ganzzahlige Zyklen über 20 s)
    hum = (np.sin(TWO_PI * 60.0 * t) * 0.6 + np.sin(TWO_PI * 120.0 * t + 0.4) * 0.3 + np.sin(TWO_PI * 180.0 * t + 1.1) * 0.12)
    hum *= 0.55 + 0.28 * slow_lfo(n, L, 2, 0.8) + 0.17 * slow_lfo(n, L, 7, 0.3)
    out += np.stack([hum, np.roll(hum, 37)]) * 0.075
    # Ferner metallischer Grundton
    ping = np.sin(TWO_PI * 220.0 * t + 0.2) * np.exp(-((t % 5.0) - 1.2) ** 2 / 0.15) * 0.018
    out += np.stack([ping, np.roll(ping, 430)])
    out = reverb_loop(out, wet=0.22, rt60=3.2, seed=110, tone=0.35, predelay=0.04, hi_cut=3600, dry=1.0, size=1.6)
    put("amb_city", out, rms_target=-24.0, ceiling_db=-3.0)

    # --- Asteroidengürtel: kalter Weltraumwind, tiefes Grollen, Staub ---
    out = np.zeros((2, n))
    rum = band_noise(n, 22, 95, color="brown", seed=121) * (0.6 + 0.25 * slow_lfo(n, L, 2, 0.4) + 0.15 * slow_lfo(n, L, 3, 2.1))
    out += np.stack([rum, np.roll(rum, 511)]) * 0.55
    wind1 = band_noise_st(n, 280, 1100, color="pink", seed=122) * (0.45 + 0.35 * slow_lfo(n, L, 3, 0.1) + 0.2 * slow_lfo(n, L, 5, 2.5))
    wind2 = band_noise_st(n, 700, 2200, color="pink", seed=123) * (0.3 + 0.4 * slow_lfo(n, L, 4, 1.4) + 0.3 * slow_lfo(n, L, 7, 0.6))
    out += wind1 * 0.2 + wind2 * 0.11
    dust = band_noise_st(n, 3200, 9000, color="white", seed=124) * (0.3 + 0.7 * slow_lfo(n, L, 9, 0.7) ** 2)
    out += dust * 0.035
    t = np.arange(n) / SR
    drone = np.sin(TWO_PI * 41.0 * t) * 0.5 + np.sin(TWO_PI * 61.5 * t + 0.4) * 0.3 + np.sin(TWO_PI * 82.0 * t + 1.2) * 0.16
    drone *= 0.6 + 0.3 * slow_lfo(n, L, 1, 0.2) + 0.1 * slow_lfo(n, L, 4, 1.1)
    out += np.stack([drone, np.roll(drone, 733)]) * 0.11
    out = reverb_loop(out, wet=0.26, rt60=3.8, seed=130, tone=0.3, predelay=0.05, hi_cut=3800, dry=1.0, size=1.8)
    put("amb_asteroid", out, rms_target=-25.0, ceiling_db=-3.0)

    # --- XEN-7: fremdartige Drone, Chorschimmer, organische Pulsation ---
    out = np.zeros((2, n))
    t = np.arange(n) / SR
    # Akkord auf 0,05-Hz-Raster (nahtlos über 20 s)
    for k, (f, g, det) in enumerate([(65.4, 0.26, 6), (98.0, 0.2, 8), (130.8, 0.17, 9), (164.9, 0.12, 10), (196.0, 0.09, 11), (262.0, 0.06, 12)]):
        for d in (-det, 0, det):
            ff = round((f * 2 ** (d / 1200)) * 20) / 20.0
            amp = (0.55 + 0.3 * slow_lfo(n, L, 2 + k, k * 0.7) + 0.15 * slow_lfo(n, L, 5 + k, k * 1.1)) * g * 0.5
            ph = (k * 1.3 + d * 0.1)
            lfo = 1.0 + 0.18 * np.sin(TWO_PI * (1 + k) * t / L + k)
            out[0] += np.sin(TWO_PI * ff * t + ph) * amp * lfo * 0.7 + wt_osc(ff, n=n, wave="triangle", harmonics=12) * amp * 0.18
            out[1] += np.sin(TWO_PI * ff * t + ph + 0.6) * amp * lfo * 0.7 + wt_osc(ff, n=n, wave="triangle", harmonics=12) * amp * 0.18
    choir = band_noise_st(n, 500, 1800, color="pink", seed=141) * (0.35 + 0.35 * slow_lfo(n, L, 3, 0.2) + 0.3 * slow_lfo(n, L, 6, 1.7))
    choir = peak_eq(choir, 880.0, 2.5, 4.0)
    out += choir * 0.12
    shimmer = band_noise_st(n, 3000, 9000, color="white", seed=142) * (0.25 + 0.75 * slow_lfo(n, L, 8, 0.9) ** 2)
    out += shimmer * 0.04
    sub = np.sin(TWO_PI * 32.7 * t) * (0.55 + 0.35 * slow_lfo(n, L, 2, 1.2)) * 0.22
    out += np.stack([sub, sub])
    # Weicher Puls alle 5 s
    for st in [1.2, 6.2, 11.2, 16.2]:
        nseg = ns(2.6)
        sw = np.sin(TWO_PI * 49.0 * tt(2.6)) * env_swell(nseg, 0.9, 1.4, 1.5) * 0.08
        add_at(out, np.stack([sw, np.roll(sw, 190)]), st, 1.0)
    out = reverb_loop(out, wet=0.3, rt60=4.2, seed=150, tone=0.5, predelay=0.05, hi_cut=4500, dry=1.0, size=1.9)
    put("amb_planet", out, rms_target=-24.0, ceiling_db=-3.0)


# ===========================================================================
# Engine- & Warn-Loops
# ===========================================================================

def build_engine() -> None:
    # --- Idle: tiefes Reaktorbrummen + Turbinenwhine ---
    L = 2.0
    n = ns(L)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    # Frequenzen auf 0.5-Hz-Raster (ganzzahlige Zyklen über 2 s)
    for f, g, det in [(55.0, 0.5, 0.0), (55.5, 0.3, 0.3), (82.5, 0.22, 0.8), (110.0, 0.16, 0.2), (165.0, 0.08, 0.6)]:
        s = wt_osc(f, n=n, wave="saw") * 0.55 + np.sin(TWO_PI * f * t) * 0.65
        s *= 0.6 + 0.25 * slow_lfo(n, L, 2, g * 5) + 0.15 * slow_lfo(n, L, 10, g * 3)
        out[0] += s * g * (1.0 + 0.2 * np.sin(TWO_PI * 3 * t + det))
        out[1] += s * g * (1.0 + 0.2 * np.sin(TWO_PI * 3 * t + det + 0.5))
    out = circ_filter(out, lambda z: lp(z, 420, order=2))
    rum = band_noise(n, 35, 240, color="brown", seed=201) * (0.7 + 0.2 * slow_lfo(n, L, 3)) * 0.35
    out += np.stack([rum, np.roll(rum, 417)])
    whine = np.sin(TWO_PI * 660.0 * t) * (0.55 + 0.45 * np.sin(TWO_PI * 16.0 * t) ** 2) * 0.045
    out += np.stack([whine, np.roll(whine, 53)])
    hiss = band_noise_st(n, 2400, 7000, color="white", seed=202) * (0.5 + 0.3 * slow_lfo(n, L, 7)) * 0.05
    out += hiss
    put("engine_idle", out, rms_target=-21.0, ceiling_db=-3.0)

    # --- Thrust: luftiger Jet + harmonischer Schub ---
    L = 2.0
    n = ns(L)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    jet1 = band_noise_st(n, 180, 1300, color="pink", seed=211) * (0.62 + 0.18 * slow_lfo(n, L, 11) + 0.2 * slow_lfo(n, L, 5, 0.7))
    jet2 = band_noise_st(n, 900, 4200, color="pink", seed=212) * (0.5 + 0.3 * slow_lfo(n, L, 9, 0.3) + 0.2 * slow_lfo(n, L, 13, 1.4))
    out += jet1 * 0.42 + jet2 * 0.24
    for f, g, det in [(110.0, 0.28, 0), (110.5, 0.2, 0.4), (165.0, 0.2, 0.9), (220.0, 0.12, 0.1), (330.0, 0.07, 0.5)]:
        s = wt_osc(f, n=n, wave="saw") * (0.6 + 0.2 * slow_lfo(n, L, 8, det * 3) + 0.2 * slow_lfo(n, L, 4, det))
        out[0] += s * g * (1.0 + 0.15 * np.sin(TWO_PI * 6 * t + det))
        out[1] += s * g * (1.0 + 0.15 * np.sin(TWO_PI * 6 * t + det + 0.6))
    out = circ_filter(out, lambda z: tv_filter(z, 900 + 380 * slow_lfo(z.shape[1], L, 3, 0.4), "low", q=0.9))
    sub = np.sin(TWO_PI * 55.0 * t) * (0.6 + 2 * 0.2 * slow_lfo(n, L, 2, 0.2)) * 0.3
    out += np.stack([sub, sub])
    out += band_noise_st(n, 3000, 9000, color="white", seed=213) * (0.3 + 0.7 * slow_lfo(n, L, 18, 0.6) ** 2) * 0.06
    out = reverb_loop(out, wet=0.06, rt60=0.8, seed=214, tone=0.5, predelay=0.01, hi_cut=4500, dry=1.0, size=0.5)
    put("engine_thrust", out, rms_target=-19.0, ceiling_db=-3.0)

    # --- Boost/Focus: hochenergetischer Stabilisator-Pfeifton ---
    L = 1.5
    n = ns(L)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    for f, g, vib in [(311.0, 0.22, 0.0), (466.5, 0.18, 0.3), (622.0, 0.14, 0.6), (933.0, 0.1, 0.9), (1244.0, 0.06, 1.2)]:
        fm = 1.0 + 0.012 * np.sin(TWO_PI * (8 + vib * 3) * t / L * L / 1.5 * 1.0 + vib * 5) * np.sin(TWO_PI * 3 * t / 1.5 * 2.0)
        s = np.sin(TWO_PI * f * t * fm) * g * (0.6 + 0.25 * slow_lfo(n, L, 6, vib * 2) + 0.15 * slow_lfo(n, L, 12, vib))
        out[0] += s * (1.0 + 0.2 * np.sin(TWO_PI * 4 * t + vib))
        out[1] += s * (1.0 + 0.2 * np.sin(TWO_PI * 4 * t + vib + 0.7))
    wh = band_noise_st(n, 800, 3600, color="pink", seed=221) * (0.55 + 0.3 * slow_lfo(n, L, 9) + 0.15 * slow_lfo(n, L, 15, 0.8))
    out += wh * 0.24
    air = band_noise_st(n, 3500, 10000, color="white", seed=222) * (0.4 + 0.6 * slow_lfo(n, L, 12, 0.2) ** 2) * 0.06
    out += air
    sub = np.sin(TWO_PI * 110.0 * t) * 0.16 * (0.7 + 0.3 * slow_lfo(n, L, 6, 0.3))
    out += np.stack([sub, sub])
    out = reverb_loop(out, wet=0.08, rt60=0.9, seed=223, tone=0.6, predelay=0.01, hi_cut=5200, dry=1.0, size=0.5)
    put("engine_boost", out, rms_target=-21.0, ceiling_db=-3.0)

    # --- Hull-Warning: pulsierender, gefilterter Alarm (Loop 2.0 s) ---
    L = 2.0
    n = ns(L)
    out = np.zeros((2, n))
    for k, st in enumerate([0.0, 0.5]):
        d = 0.34
        dn = ns(d)
        t = np.arange(dn) / SR
        env = env_adsr(dn, 0.015, 0.12, 0.45, 0.09)
        f = 329.63 if k == 0 else 261.63
        sig = wt_osc(f, n=dn, wave="saw") * 0.6 + wt_osc(f * 1.5, n=dn, wave="triangle") * 0.3
        sig = tv_filter(sig, 1200 * np.exp(-t * 3.0) + 420, "low", q=1.8) * env
        sig = sat(sig * 0.7, 1.3, oversample=2)
        p = -0.18 if k == 0 else 0.18
        add_at(out, pan(sig, p, 0.34), st, 1.0)
        add_at(out, stereo(sine_osc(f * 0.5, dur=d) * env) * 0.28, st, 1.0)
    beep = np.sin(TWO_PI * 1046.5 * tt(0.07)) * env_perc(ns(0.07), 0.002, 0.02) * 0.05
    add_at(out, pan(beep, 0.0, 1.0), 0.94, 1.0)
    put("hull_warning", out, rms_target=-21.0, ceiling_db=-4.0)


# ===========================================================================
# MUSIK: Instrumente & Sequencer
# ===========================================================================

def m2f(m: float) -> float:
    return 440.0 * 2.0 ** ((m - 69.0) / 12.0)


@lru_cache(maxsize=64)
def kick(style: str = "city") -> np.ndarray:
    dur = {"city": 0.42, "boss": 0.5, "planet": 0.55, "asteroid": 0.62, "title": 0.5}[style]
    n = ns(dur)
    out = np.zeros((2, n))
    t = np.arange(n) / SR
    if style == "city":
        f = sweep(172, 46, n)
        body = np.sin(TWO_PI * np.cumsum(f) / SR) * env_perc(n, 0.0015, 0.115)
        click = band_noise(ns(0.012), 2500, 9000, seed=301) * env_perc(ns(0.012), 0.0003, 0.0028)
        knock = np.sin(TWO_PI * 310 * t) * env_perc(n, 0.0008, 0.014) * 0.3
    elif style == "boss":
        f = sweep(190, 42, n)
        body = np.sin(TWO_PI * np.cumsum(f) / SR) * env_perc(n, 0.0015, 0.15)
        click = band_noise(ns(0.016), 2200, 10000, seed=302) * env_perc(ns(0.016), 0.0003, 0.0035)
        knock = np.sin(TWO_PI * 350 * t) * env_perc(n, 0.0008, 0.018) * 0.34
    elif style == "asteroid":
        f = sweep(132, 38, n)
        body = np.sin(TWO_PI * np.cumsum(f) / SR) * env_perc(n, 0.002, 0.2)
        click = band_noise(ns(0.02), 1200, 6500, seed=303, color="pink") * env_perc(ns(0.02), 0.0004, 0.005)
        knock = band_noise(n, 100, 380, seed=304, color="pink") * env_perc(n, 0.002, 0.045) * 0.24
    else:  # planet / title soft
        f = sweep(110, 44, n)
        body = np.sin(TWO_PI * np.cumsum(f) / SR) * env_perc(n, 0.004, 0.2)
        click = band_noise(ns(0.012), 1200, 4800, seed=305) * env_perc(ns(0.012), 0.0004, 0.004)
        knock = np.sin(TWO_PI * 190 * t) * env_perc(n, 0.001, 0.02) * 0.22
    body = sat(body, 1.7 if style in ("city", "boss") else 1.3, oversample=4) * 0.76
    out += stereo(body)
    add_at(out, stereo(click) * (0.5 if style in ("city", "boss", "asteroid") else 0.3), 0.0, 1.0)
    out += stereo(knock) * 0.62
    out = hp(out, 28, order=2)
    return normalize(out, 0.95)


@lru_cache(maxsize=32)
def snare(kind: str = "city") -> np.ndarray:
    n = ns(0.36)
    out = np.zeros((2, n))
    color = "white" if kind in ("city", "boss") else "pink"
    n1 = ns(0.3)
    noise = band_noise_st(n1, 900 if kind != "planet" else 1400, 6800, color=color, seed=311)
    noise *= env_perc(n1, 0.0008, 0.072 if kind != "boss" else 0.085)
    add_at(out, noise * (0.84 if kind != "planet" else 0.62), 0.0, 1.0)
    tone = np.sin(TWO_PI * (188 if kind != "boss" else 205) * np.arange(n1) / SR) * env_perc(n1, 0.001, 0.045)
    tone += np.sin(TWO_PI * 332 * np.arange(n1) / SR) * env_perc(n1, 0.001, 0.025) * 0.4
    add_at(out, stereo(tone) * 0.5, 0.0, 1.0)
    # Clap-artige Vorschläge
    for st in [0.011, 0.023, 0.036]:
        c = band_noise(ns(0.09), 1200, 5000, seed=312, color=color) * env_perc(ns(0.09), 0.0006, 0.018)
        add_at(out, pan(c, 0.06 if kind == "planet" else -0.05, 0.35), st, 1.0)
    out = sat(out, 1.25, oversample=2)
    return normalize(out, 0.9)


@lru_cache(maxsize=16)
def hat(open_: bool = False, variant: int = 0) -> np.ndarray:
    dur = 0.3 if open_ else 0.09
    n = ns(dur)
    noise = band_noise_st(n, 6500, 14500, color="white", seed=321 + variant)
    env = env_perc(n, 0.0006, 0.1 if open_ else 0.02, end_fade=0.006)
    x = noise * env
    x = hp(x, 5200, order=2)
    x = stereo_width(x, 1.25)
    return normalize(x, 0.85)


@lru_cache(maxsize=16)
def tom(freq: float, seed: int = 0) -> np.ndarray:
    n = ns(0.4)
    t = np.arange(n) / SR
    f = sweep(freq * 1.35, freq * 0.72, n)
    body = np.sin(TWO_PI * np.cumsum(f) / SR) * env_perc(n, 0.002, 0.15)
    body = sat(body, 1.5, oversample=2)
    click = band_noise(ns(0.02), 800, 4500, seed=330 + seed) * env_perc(ns(0.02), 0.0005, 0.006)
    out = stereo(body) * 0.9
    add_at(out, stereo(click) * 0.25, 0.0, 1.0)
    return normalize(out, 0.9)


@lru_cache(maxsize=8)
def crash(dur: float = 1.8, seed: int = 0) -> np.ndarray:
    n = ns(dur)
    noise = band_noise_st(n, 3200, 14000, color="white", seed=341 + seed) * env_perc(n, 0.003, dur * 0.22)
    noise = hp(noise, 2600, order=2)
    # inharmonische Metallplatten-Anteile
    r = rng(342 + seed)
    t = np.arange(n) / SR
    for _ in range(7):
        f = float(r.uniform(1800, 7800))
        noise += pan(np.sin(TWO_PI * f * t + r.random() * TWO_PI) * np.exp(-t / (dur * r.uniform(0.08, 0.2))) * 0.07, float(r.uniform(-0.7, 0.7)))
    return normalize(fade(stereo_width(noise, 1.2), 0.002, 0.02), 0.9)


@lru_cache(maxsize=16)
def rim(seed: int = 0) -> np.ndarray:
    n = ns(0.12)
    out = np.zeros((2, n))
    ping = (np.sin(TWO_PI * 1240 * np.arange(n) / SR) + 0.5 * np.sin(TWO_PI * 1890 * np.arange(n) / SR)) * env_perc(n, 0.0006, 0.02)
    add_at(out, pan(ping, 0.15, 0.55), 0.0, 1.0)
    tick = band_noise(ns(0.02), 2400, 8000, seed=351 + seed) * env_perc(ns(0.02), 0.0003, 0.004)
    add_at(out, stereo(tick) * 0.45, 0.0, 1.0)
    return normalize(out, 0.85)


@lru_cache(maxsize=128)
def bass_note(midi: int, dur_s: float, cutoff: float = 760.0, drive: float = 1.7, variant: int = 0, bright: float = 0.5) -> np.ndarray:
    f = m2f(midi)
    n = ns(dur_s + 0.12)
    t = np.arange(n) / SR
    env = env_adsr(n, 0.004, 0.16, 0.6, 0.085)
    saw = wt_osc(f, n=n, wave="saw") * 1.0 + wt_osc(f * 2, n=n, wave="square", harmonics=8) * 0.22
    fc = cutoff * (0.32 + 0.68 * np.exp(-t / 0.11)) + 90
    filt = tv_filter(saw, fc, "low", q=1.9)
    tone = sat(filt * env, drive, oversample=2) * 0.7
    sub = np.sin(TWO_PI * f * t) * env * 0.42
    mid = wt_osc(f * 2, n=n, wave="saw") * env * (0.3 + 0.35 * bright)
    mid = lp(mid, 2400, order=2)
    out = stereo(tone + sub + mid)
    return normalize(lp(out, 3200, order=2), 0.9)


@lru_cache(maxsize=96)
def pad_chord(midis: tuple[int, ...], dur_s: float, seed: int = 0, cutoff0: float = 1600.0, cutoff1: float = 520.0, attack: float = 0.7, release: float = 0.9, bright: float = 0.45) -> np.ndarray:
    cutoff0 = cutoff0 * 1.65
    cutoff1 = cutoff1 * 2.0
    n = ns(dur_s + release + 0.15)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    env = env_adsr(n, attack, max(1.2, dur_s * 0.6), 0.72, release)
    for k, m in enumerate(midis):
        f = m2f(m)
        for det, sp in [(0.0, 0.0), (8.0, -0.45), (-8.0, 0.45), (15.0, -0.8), (-15.0, 0.8)]:
            # pro Stimme ein Supersaw-Stimmenpaar wäre teuer; hier 5 verstimmte Wavetable-Stimmen
            s = wt_osc(f * 2 ** (det / 1200), n=n, wave="saw")
            s = s * (0.75 + 0.25 * np.sin(TWO_PI * (0.13 + 0.03 * k) * t + k + det * 0.1))
            ang = (sp + 1.0) * np.pi / 4.0
            out[0] += s * np.cos(ang) * 0.2
            out[1] += s * np.sin(ang) * 0.2
    fc = cutoff1 + (cutoff0 - cutoff1) * (0.5 + 0.5 * np.cos(np.pi * np.clip(t / max(dur_s, 0.2), 0, 1)))
    out = tv_filter(out, fc, "low", q=0.9)
    out = out * env
    out += stereo(np.sin(TWO_PI * m2f(midis[0]) * 0.5 * t) * env * 0.13)
    out = sat(out * (0.65 + 0.35 * bright), 1.15, oversample=2)
    return out * 1.0


@lru_cache(maxsize=128)
def pluck_note(midi: int, dur_s: float = 0.26, seed: int = 0, wave: str = "saw", cutoff: float = 3000.0, bright: float = 0.6) -> np.ndarray:
    f = m2f(midi)
    n = ns(dur_s + 0.18)
    t = np.arange(n) / SR
    env = env_perc(n, 0.003, dur_s * 0.42, end_fade=0.06)
    s = wt_osc(f, n=n, wave=wave) * 0.7 + wt_osc(f * 2.003, n=n, wave="triangle", harmonics=24) * 0.25
    fc = cutoff * (0.35 + 0.65 * np.exp(-t / (dur_s * 0.35))) + 300
    s = tv_filter(s, fc, "low", q=2.0)
    s = sat(s * env, 1.25, oversample=2)
    # dezente Breite über Haas
    out = pan(s, 0.0, 1.0)
    out = haas(out, 8 + (seed % 3) * 3, 0.22)
    return out * 0.85


@lru_cache(maxsize=96)
def lead_note(midi: int, dur_s: float, seed: int = 0, bright: float = 0.6, wave: str = "saw") -> np.ndarray:
    f = m2f(midi)
    n = ns(dur_s + 0.25)
    t = np.arange(n) / SR
    env = env_adsr(n, 0.006, 0.22, 0.55, 0.12)
    vib = 1.0 + 0.0035 * np.sin(TWO_PI * 5.4 * t + (seed % 5)) * np.clip(t / 0.18, 0, 1)
    s1 = wt_osc(f * 1.004 * vib, n=n, wave=wave)
    s2 = wt_osc(f * 0.996 * vib, n=n, wave="saw")
    s3 = wt_osc(f * 2.0 * vib, n=n, wave="square", harmonics=10) * 0.25
    s = s1 + s2 + s3
    fc = 1900 * (0.45 + 0.55 * np.exp(-t / (dur_s * 0.5))) + 500
    s = tv_filter(s, fc, "low", q=1.7)
    s = sat(s * env, 1.4, oversample=2)
    return haas(pan(s * 0.5, 0.0, 1.0), 12, 0.25) * 0.8


def add_wrap(buf: np.ndarray, x: np.ndarray, start_s: float, gain: float = 1.0, p: float = 0.0) -> None:
    x = stereo(x) * gain
    if p != 0.0:
        ang = (float(np.clip(p, -1, 1)) + 1.0) * np.pi / 4.0
        x = np.stack([x[0] * np.cos(ang), x[1] * np.sin(ang)]) * 1.414
    N = buf.shape[1]
    s = int(round(start_s * SR)) % N
    pos = 0
    m = x.shape[1]
    while pos < m:
        chunk = min(N - s, m - pos)
        buf[:, s : s + chunk] += x[:, pos : pos + chunk]
        pos += chunk
        s = 0


def add_echo(buf: np.ndarray, x: np.ndarray, start_s: float, delay_s: float, feedback: float = 0.38, gain: float = 1.0, repeats: int = 3, pingpong: bool = True) -> None:
    add_wrap(buf, x, start_s, gain)
    g = gain
    for k in range(1, repeats + 1):
        g *= feedback
        p = (0.45 if k % 2 == 1 else -0.45) if pingpong else 0.0
        add_wrap(buf, x, start_s + k * delay_s, g, p)


def sidechain_env(N: int, loop_s: float, kick_times: list[float], depth: float = 0.5, release: float = 0.16) -> np.ndarray:
    t = np.arange(N) / SR
    env = np.ones(N)
    for kt in kick_times:
        d = (t - kt) % loop_s
        dip = depth * np.exp(-d / release) * (d < 1.2)
        env = np.minimum(env, 1.0 - dip)
    return env


def riser_noise(dur_s: float, seed: int, f0: float = 220.0, f1: float = 6500.0) -> np.ndarray:
    n = ns(dur_s)
    x = band_noise_st(n, 200, 10000, color="pink", seed=seed)
    x = tv_filter(x, sweep(f0, f1, n), "band", q=1.1)
    return x * env_swell(n, dur_s * 0.82, dur_s * 0.16, 2.0)


# ===========================================================================
# Musik-Tracks
# ===========================================================================

def finalize_music(drums: np.ndarray, bass: np.ndarray, harmony: np.ndarray, kick_times: list[float], loop_s: float,
                   bass_sc: float = 0.5, harm_sc: float = 0.32, reverb_wet: float = 0.35, rms_target: float = -14.5,
                   drum_gain: float = 1.0, bass_gain: float = 0.82, harm_gain: float = 0.8) -> np.ndarray:
    N = drums.shape[1]
    sc = sidechain_env(N, loop_s, kick_times, depth=max(bass_sc, harm_sc), release=0.16)
    sc_bass = 1.0 - (1.0 - sc) * (bass_sc / max(bass_sc, harm_sc, 1e-6))
    sc_harm = 1.0 - (1.0 - sc) * (harm_sc / max(bass_sc, harm_sc, 1e-6))
    bass_sc_bus = bass * sc_bass[None, :] * bass_gain
    harm_sc_bus = harmony * sc_harm[None, :] * harm_gain
    wet = reverb_loop(harm_sc_bus, wet=1.0, dry=0.0, rt60=2.6, seed=401, tone=0.5, predelay=0.024, hi_cut=4800, size=1.1)
    mix = drums * drum_gain + bass_sc_bus + harm_sc_bus + wet * reverb_wet
    # sanfte Bus-Kompression + Lautheit
    mix = circ_filter(mix, lambda z: hp(z, 28, order=2))
    mix = circ_filter(mix, lambda z: compress(z, threshold_db=-12.0, ratio=2.2, attack_ms=12.0, release_ms=180.0), pad_s=0.6)
    cur = db_amp(mix)
    mix *= db(rms_target) / max(cur, 1e-9)
    ceil = db(-1.0)
    if peak(mix) > ceil:
        mix = np.tanh(mix / ceil * 1.08) / np.tanh(1.08) * ceil
        # Lautheit nach sanfter Begrenzung grob nachziehen, ohne zu clippen
        cur = db_amp(mix)
        g = min(db(rms_target) / max(cur, 1e-9), ceil / max(peak(mix), 1e-9))
        mix *= g
    return mix


def build_music_title() -> None:
    bpm = 84.0
    bars = 8
    beats = bars * 4
    loop_s = beats * 60.0 / bpm
    N = ns(loop_s)
    sd = 60.0 / bpm / 4.0
    drums = np.zeros((2, N))
    bass = np.zeros((2, N))
    harm = np.zeros((2, N))

    chords = [
        (0, [45, 52, 55, 60, 64, 71], 0.0),   # Am(add9)
        (1, [45, 52, 55, 60, 64, 71], 0.0),
        (2, [41, 48, 52, 57, 60, 64], 1.0),   # Fmaj7
        (3, [41, 48, 52, 57, 60, 64], 1.0),
        (4, [36, 43, 48, 52, 55, 59], 2.0),   # Cmaj7
        (5, [36, 43, 48, 52, 55, 59], 2.0),
        (6, [43, 50, 55, 59, 62, 64], 3.0),   # G6
        (7, [43, 50, 55, 59, 62, 64], 3.0),
    ]
    for bar, midis, sd_seed in chords:
        st = bar * 16 * sd
        pad = pad_chord(tuple(midis), 4 * 60.0 / bpm * 0.96, seed=500 + bar, cutoff0=1250, cutoff1=480, attack=0.9, release=1.1, bright=0.35)
        add_wrap(harm, pad, st, 0.52)
        root = midis[0]
        for k in range(8):
            stp = bar * 16 + k * 2
            b = bass_note(root - 12 + (12 if k in (3, 7) else 0), 10 * sd, cutoff=340, drive=1.1, variant=bar, bright=0.15)
            add_wrap(bass, b, stp * sd, 0.28)
    # Glockenmotiv / Arp
    melody = [(4, 76, 4), (6, 72, 2), (7, 79, 5), (10, 76, 4), (12, 74, 2), (14, 71, 2),
              (16, 76, 5), (20, 79, 3), (22, 84, 4), (26, 81, 3), (28, 79, 2), (30, 76, 2),
              (32, 76, 4), (34, 72, 4), (38, 79, 4), (42, 76, 4), (46, 72, 2),
              (48, 76, 4), (50, 79, 2), (51, 84, 5), (56, 83, 4), (60, 79, 4), (64, 74, 5),
              (68, 79, 4), (72, 81, 4), (76, 79, 2), (78, 74, 2), (80, 76, 6), (88, 83, 3), (92, 86, 4),
              (96, 79, 6), (104, 74, 3), (108, 71, 3), (112, 76, 6), (120, 74, 4)]
    for stp, midi, dur_steps in melody:
        note = pluck_note(midi, dur_steps * sd * 0.9, seed=stp % 7, wave="triangle", cutoff=2600, bright=0.35)
        add_echo(harm, note, stp * sd, 3 * sd, feedback=0.42, gain=0.48, repeats=4)
    # Ganz sanfte Puls-Bass-Töne / Herzschlag
    for bar in range(bars):
        add_wrap(drums, kick("title"), bar * 16 * sd, 0.14)
        add_wrap(drums, hat(False, 1), (bar * 16 + 8) * sd, 0.08)
    # luftiges Rauschen
    for bar in (0, 4):
        add_wrap(harm, riser_noise(8 * sd, 520 + bar, 700, 3200), bar * 16 * sd, 0.12)
    kick_times = [bar * 16 * sd for bar in range(bars)]
    harm += band_noise_st(N, 2200, 8200, seed=577, color="pink") * (0.35 + 0.3 * slow_lfo(N, loop_s, 3, 0.4)) * 0.028
    mix = finalize_music(drums, bass, harm, kick_times, loop_s, bass_sc=0.25, harm_sc=0.18, reverb_wet=0.52, rms_target=-18.5, drum_gain=0.8, bass_gain=0.6, harm_gain=0.95)
    mix = circ_filter(mix, lambda z: tone_shape(z, 0.0, 160.0, 3.0, 1600.0, 0.6, 6.0, 5000.0))
    put("music_title", mix, rms_target=-18.5, ceiling_db=-1.5)


def build_music_city() -> None:
    bpm = 118.0
    bars = 8
    loop_s = bars * 4 * 60.0 / bpm
    N = ns(loop_s)
    sd = 60.0 / bpm / 4.0
    drums = np.zeros((2, N))
    bass = np.zeros((2, N))
    harm = np.zeros((2, N))
    # Am | F | C | G | Am | F | Dm | E
    chords = [
        [57, 60, 64, 69], [53, 57, 60, 65], [48, 55, 60, 64], [55, 59, 62, 67],
        [57, 60, 64, 69], [53, 57, 60, 65], [50, 57, 62, 65], [52, 56, 59, 64],
    ]
    roots = [33, 29, 36, 31, 33, 29, 38, 40]
    kick_times: list[float] = []
    for bar in range(bars):
        bar_st = bar * 16
        # Pad
        pad = pad_chord(tuple(chords[bar] + [chords[bar][-1] + 12]), 4 * 60.0 / bpm * 0.96, seed=600 + bar, cutoff0=1700, cutoff1=620, attack=0.35, release=0.5, bright=0.55)
        add_wrap(harm, pad, bar_st * sd, 0.46)
        # Bass: treibende 16tel mit Oktav-/Quintmuster
        root = roots[bar]
        bass_pattern = [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 7, 12, 0, 12]
        for k, off in enumerate(bass_pattern):
            accent = 1.0 if k % 4 == 0 else (0.82 if k % 2 == 0 else 0.66)
            b = bass_note(root + off, 0.72 * sd * 4, cutoff=820, drive=1.9, variant=bar, bright=0.55)
            add_wrap(bass, b, (bar_st + k) * sd, accent)
        # Arp 16tel
        tones = chords[bar] + [chords[bar][0] + 12, chords[bar][1] + 12, chords[bar][2] + 12]
        arp_pat = [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 3, 4, 5, 4, 3, 2]
        for k in range(16):
            midi = tones[(arp_pat[k] + bar) % len(tones)] + 12
            # in Bars 1-4 etwas zurückhaltender, 5-8 heller
            gain = 0.36 if bar < 4 else 0.45
            note = pluck_note(midi, 0.24, seed=k % 5, wave="saw", cutoff=3600 if bar >= 4 else 3000, bright=0.65)
            add_echo(harm, note, (bar_st + k) * sd, 3 * sd, feedback=0.34, gain=gain, repeats=3)
        # Drums
        for stp in [0, 4, 8, 12]:
            add_wrap(drums, kick("city"), (bar_st + stp) * sd, 0.95)
            kick_times.append((bar_st + stp) * sd)
        if bar in (3, 7):
            add_wrap(drums, kick("city"), (bar_st + 14) * sd, 0.6)
            kick_times.append((bar_st + 14) * sd)
        for stp in [4, 12]:
            add_wrap(drums, snare("city"), (bar_st + stp) * sd, 0.58)
        add_wrap(drums, snare("city"), (bar_st + 15) * sd, 0.26) if bar in (1, 3, 5) else None
        for stp in range(0, 16, 2):
            add_wrap(drums, hat(False, 0), (bar_st + stp) * sd, 0.24 if stp % 4 == 2 else 0.18)
        if bar >= 4:
            for stp in range(1, 16, 2):
                add_wrap(drums, hat(False, 1), (bar_st + stp) * sd, 0.11, p=0.25 if stp % 4 == 1 else -0.25)
        for stp in [2, 6, 10, 14]:
            add_wrap(drums, hat(True, 0), (bar_st + stp) * sd, 0.16, p=0.15)
        # Snare-Fill am Ende von Bar 8 (und kleiner in Bar 4)
        if bar in (3, 7):
            for j, stp in enumerate([10, 11, 12, 13, 14, 15]):
                add_wrap(drums, snare("city"), (bar_st + stp) * sd, 0.22 + 0.05 * j)
    # Crash + Lead ab Bar 5
    add_wrap(drums, crash(1.8, 0), 0.0, 0.34)
    add_wrap(drums, crash(1.5, 1), 64 * sd, 0.26)
    lead_bars = [
        [(0, 76, 4), (4, 72, 2), (6, 76, 2), (8, 79, 4), (12, 76, 2), (14, 74, 2)],
        [(0, 72, 4), (4, 69, 2), (6, 72, 2), (8, 77, 4), (12, 76, 2), (14, 72, 2)],
        [(0, 74, 4), (4, 77, 2), (6, 81, 2), (8, 79, 4), (12, 77, 2), (14, 74, 2)],
        [(0, 76, 4), (4, 79, 2), (6, 83, 2), (8, 84, 4), (12, 83, 2), (14, 79, 2)],
    ]
    for bi, pattern in enumerate(lead_bars):
        bar = 4 + bi
        for stp, midi, dur in pattern:
            lead = lead_note(midi, dur * sd * 0.95, seed=bi, bright=0.6)
            add_echo(harm, lead, (bar * 16 + stp) * sd, 3 * sd, feedback=0.3, gain=0.56, repeats=2)
    # Riser in die Loop-Naht
    add_wrap(harm, riser_noise(4 * sd, 611, 500, 5200), (128 - 8) * sd, 0.16)
    mix = finalize_music(drums, bass, harm, kick_times, loop_s, bass_sc=0.5, harm_sc=0.32, reverb_wet=0.32, rms_target=-14.2, drum_gain=1.0, bass_gain=0.86, harm_gain=0.86)
    mix = circ_filter(mix, lambda z: tone_shape(z, -5.0, 160.0, 6.0, 1600.0, 0.6, 5.0, 5000.0))
    put("music_city", mix, rms_target=-14.2, ceiling_db=-1.0)


def build_music_asteroid() -> None:
    bpm = 108.0
    bars = 8
    loop_s = bars * 4 * 60.0 / bpm
    N = ns(loop_s)
    sd = 60.0 / bpm / 4.0
    drums = np.zeros((2, N))
    bass = np.zeros((2, N))
    harm = np.zeros((2, N))
    # Dm | Dm | Bb | Bb | F | F | C | Dm
    chords = [
        [50, 53, 57, 62], [50, 53, 57, 62], [46, 50, 53, 58], [46, 50, 53, 58],
        [41, 48, 53, 57, 60], [41, 48, 53, 57, 60], [48, 52, 55, 60, 64], [50, 53, 57, 62],
    ]
    roots = [38, 38, 34, 34, 41, 41, 36, 38]
    kick_times: list[float] = []
    for bar in range(bars):
        bar_st = bar * 16
        pad = pad_chord(tuple(chords[bar]), 4 * 60.0 / bpm * 0.98, seed=700 + bar, cutoff0=1150, cutoff1=380, attack=0.55, release=0.7, bright=0.32)
        add_wrap(harm, pad, bar_st * sd, 0.54)
        root = roots[bar]
        # Schwere, synkopierte Bass-Linie
        pattern = [(0, 0, 3.4), (4, 0, 2.2), (7, 12, 2.0), (10, 0, 2.0), (12, 7, 1.4), (14, 12, 1.6)]
        if bar in (3, 7):
            pattern = [(0, 0, 2.3), (3, 0, 1.4), (5, 12, 2.0), (8, 0, 2.0), (10, 7, 1.8), (12, 12, 1.8), (14, 0, 1.6)]
        for stp, off, dur in pattern:
            b = bass_note(root + off, dur * sd, cutoff=610, drive=2.3, variant=bar, bright=0.42)
            add_wrap(bass, b, (bar_st + stp) * sd, 0.9)
        # Halftime-Drums: Kick auf 1 & 3(+), schwere Snare auf 3, Tom-Patterns
        for stp, g in [(0, 0.92), (8, 0.82)] + ([(11, 0.55)] if bar % 2 == 1 else []):
            add_wrap(drums, kick("asteroid"), (bar_st + stp) * sd, g)
            kick_times.append((bar_st + stp) * sd)
        add_wrap(drums, snare("asteroid"), (bar_st + 8) * sd, 0.62)
        add_wrap(drums, tom(92 if bar % 2 == 0 else 78, bar), (bar_st + 6) * sd, 0.28, p=-0.25)
        add_wrap(drums, tom(110, bar + 1), (bar_st + 14) * sd, 0.24, p=0.25)
        for stp in range(0, 16, 2):
            add_wrap(drums, hat(False, 1), (bar_st + stp) * sd, 0.16 if stp % 4 == 0 else 0.11, p=0.2)
        # metallische Industrialschläge
        if bar % 2 == 0:
            add_wrap(drums, rim(bar), (bar_st + 12) * sd, 0.22, p=-0.35)
        if bar in (0, 4):
            add_wrap(drums, crash(2.2, bar), bar_st * sd, 0.3)
        # dunkler FM-Arp (spärlich)
        if bar >= 2:
            tones = chords[bar] + [chords[bar][1] + 12]
            for k, stp in enumerate([0, 3, 6, 10, 13]):
                midi = tones[(k + bar) % len(tones)] + 12
                note = pluck_note(midi, 0.32, seed=k, wave="square", cutoff=2200, bright=0.35)
                add_echo(harm, note, (bar_st + stp) * sd, 5 * sd, feedback=0.42, gain=0.34, repeats=4)
    add_wrap(harm, riser_noise(6 * sd, 711, 180, 3000), (128 - 6) * sd, 0.15)
    mix = finalize_music(drums, bass, harm, kick_times, loop_s, bass_sc=0.46, harm_sc=0.28, reverb_wet=0.38, rms_target=-14.6, drum_gain=1.0, bass_gain=0.9, harm_gain=0.82)
    mix = circ_filter(mix, lambda z: tone_shape(z, -7.0, 160.0, 7.0, 1600.0, 0.6, 5.0, 5000.0))
    put("music_asteroid", mix, rms_target=-14.6, ceiling_db=-1.0)


def build_music_planet() -> None:
    bpm = 100.0
    bars = 8
    loop_s = bars * 4 * 60.0 / bpm
    N = ns(loop_s)
    sd = 60.0 / bpm / 4.0
    drums = np.zeros((2, N))
    bass = np.zeros((2, N))
    harm = np.zeros((2, N))
    # Em(add9) x2 | Cmaj7 x2 | Am7 x2 | Bm7 x2
    chords = [
        [52, 59, 62, 64, 67, 71], [52, 59, 62, 64, 67, 71],
        [48, 55, 59, 64, 67, 71], [48, 55, 59, 64, 67, 71],
        [45, 52, 55, 60, 64, 67], [45, 52, 55, 60, 64, 67],
        [47, 54, 57, 62, 66, 69], [47, 54, 57, 62, 66, 69],
    ]
    roots = [40, 40, 36, 36, 33, 33, 35, 35]
    kick_times: list[float] = []
    for bar in range(bars):
        bar_st = bar * 16
        pad = pad_chord(tuple(chords[bar]), 4 * 60.0 / bpm * 0.97, seed=800 + bar, cutoff0=1500, cutoff1=520, attack=0.7, release=0.9, bright=0.45)
        add_wrap(harm, pad, bar_st * sd, 0.52)
        root = roots[bar]
        # sanfter, runder Bass: 8tel-Puls mit Oktave
        for k in range(8):
            off = 12 if k in (2, 5) else 0
            b = bass_note(root + off, 2.7 * sd, cutoff=440, drive=1.2, variant=bar, bright=0.18)
            add_wrap(bass, b, (bar_st + k * 2) * sd, 0.82 if k % 2 == 0 else 0.6)
        # weicher Beat
        add_wrap(drums, kick("planet"), (bar_st + 0) * sd, 0.62)
        add_wrap(drums, kick("planet"), (bar_st + 10) * sd, 0.42)
        kick_times.append((bar_st + 0) * sd)
        kick_times.append((bar_st + 10) * sd)
        add_wrap(drums, rim(bar), (bar_st + 8) * sd, 0.34, p=0.12)
        add_wrap(drums, rim(bar + 1), (bar_st + 4) * sd, 0.16, p=-0.28)
        for stp in range(0, 16, 2):
            add_wrap(drums, hat(False, 0), (bar_st + stp) * sd, 0.11 if stp % 4 == 2 else 0.07, p=0.25 if stp % 4 == 0 else -0.25)
        for stp in [3, 6, 11, 14]:
            add_wrap(drums, hat(False, 1), (bar_st + stp) * sd, 0.055, p=-0.3)
        # glasklare Melodie (FM-Bell/Pluck) ab Bar 1
        melody = [
            (0, 76, 6), (6, 79, 4), (10, 83, 6),
            (16, 79, 4), (20, 76, 6), (26, 74, 4), (30, 76, 2),
            (32, 79, 6), (38, 83, 4), (42, 86, 6),
            (48, 83, 4), (52, 79, 6), (58, 76, 4), (62, 74, 2),
            (64, 76, 6), (70, 72, 4), (74, 69, 6),
            (80, 72, 4), (84, 76, 6), (90, 79, 4), (94, 81, 2),
            (96, 83, 6), (102, 86, 4), (106, 90, 6),
            (112, 86, 4), (116, 83, 4), (120, 81, 4), (124, 79, 4),
        ]
        for stp, midi, dur in melody:
            if stp // 16 == bar:
                note = pluck_note(midi, dur * sd * 0.92, seed=stp % 6, wave="triangle", cutoff=3400, bright=0.5)
                add_echo(harm, note, stp * sd, 4 * sd, feedback=0.45, gain=0.48, repeats=4)
        # Arp-Schimmer (8tel)
        if bar >= 2:
            tones = chords[bar] + [chords[bar][0] + 12]
            for k in range(8):
                midi = tones[(k * 2 + bar) % len(tones)] + 12
                note = pluck_note(midi, 0.42, seed=k, wave="sine", cutoff=2600, bright=0.25)
                add_echo(harm, note, (bar_st + k * 2) * sd, 6 * sd, feedback=0.5, gain=0.24, repeats=3)
    add_wrap(drums, crash(2.4, 3), 0.0, 0.2)
    add_wrap(harm, riser_noise(8 * sd, 811, 500, 4000), (128 - 12) * sd, 0.11)
    harm += band_noise_st(N, 2400, 8600, seed=877, color="pink") * (0.35 + 0.3 * slow_lfo(N, loop_s, 4, 0.7)) * 0.03
    mix = finalize_music(drums, bass, harm, kick_times, loop_s, bass_sc=0.35, harm_sc=0.22, reverb_wet=0.5, rms_target=-15.5, drum_gain=0.9, bass_gain=0.82, harm_gain=0.95)
    mix = circ_filter(mix, lambda z: tone_shape(z, -2.0, 160.0, 4.0, 1600.0, 0.6, 6.0, 5000.0))
    put("music_planet", mix, rms_target=-15.5, ceiling_db=-1.0)


def build_music_boss() -> None:
    bpm = 138.0
    bars = 8
    loop_s = bars * 4 * 60.0 / bpm
    N = ns(loop_s)
    sd = 60.0 / bpm / 4.0
    drums = np.zeros((2, N))
    bass = np.zeros((2, N))
    harm = np.zeros((2, N))
    # Dm | Dm | Bb | C | Dm | F | Gm | A
    chords = [
        [50, 53, 57, 62], [50, 53, 57, 62], [46, 50, 53, 58], [48, 52, 55, 60],
        [50, 53, 57, 62], [41, 48, 53, 57, 60], [43, 50, 55, 58], [45, 52, 57, 61],
    ]
    roots = [38, 38, 34, 36, 38, 41, 43, 45]
    kick_times: list[float] = []
    for bar in range(bars):
        bar_st = bar * 16
        # Stabbige dunkle Pad-Akkorde + Sustain
        stab = pad_chord(tuple(chords[bar] + [chords[bar][-1] + 12]), 0.5 * 4 * 60.0 / bpm, seed=900 + bar, cutoff0=2200, cutoff1=720, attack=0.05, release=0.35, bright=0.65)
        add_wrap(harm, stab, bar_st * sd, 0.42)
        add_wrap(harm, stab, (bar_st + 8) * sd, 0.3)
        root = roots[bar]
        # Aggressiver 16tel-Bass
        for k in range(16):
            off = [0, 0, 12, 0, 0, 12, 7, 0, 0, 0, 12, 0, 10, 12, 7, 12][k]
            accent = 1.0 if k % 4 == 0 else (0.85 if k % 2 == 0 else 0.7)
            b = bass_note(root + off, 0.65 * sd * 4, cutoff=980, drive=2.2, variant=bar, bright=0.62)
            add_wrap(bass, b, (bar_st + k) * sd, accent)
        # Drums: treibend, mit Double-Time-Elementen
        kick_steps = [0, 4, 8, 12, 14] + ([2, 6] if bar >= 4 else []) + ([10, 11, 15] if bar in (6, 7) else [])
        for stp in kick_steps:
            add_wrap(drums, kick("boss"), (bar_st + stp) * sd, 0.95 if stp % 4 == 0 else 0.55)
            kick_times.append((bar_st + stp) * sd)
        for stp in [4, 12]:
            add_wrap(drums, snare("boss"), (bar_st + stp) * sd, 0.62)
        if bar >= 4:
            for stp in [2, 6, 10, 14]:
                add_wrap(drums, snare("boss"), (bar_st + stp) * sd, 0.2)
        for stp in range(0, 16, 2):
            add_wrap(drums, hat(False, 0), (bar_st + stp) * sd, 0.2 if stp % 4 == 2 else 0.14)
        for stp in range(1, 16, 2):
            add_wrap(drums, hat(False, 1), (bar_st + stp) * sd, 0.1, p=0.22 if stp % 4 == 1 else -0.22)
        for stp in [2, 6, 10, 14]:
            add_wrap(drums, hat(True, 0), (bar_st + stp) * sd, 0.15, p=-0.15)
        # Snare-Roll/Fill am Ende von Bar 8
        if bar == 7:
            for j, stp in enumerate([8, 9, 10, 11, 12, 13, 14, 15]):
                add_wrap(drums, snare("boss"), (bar_st + stp) * sd, 0.22 + 0.055 * j)
                add_wrap(drums, tom(98 + (j % 3) * 14, j), (bar_st + stp) * sd, 0.12 + 0.02 * j, p=-0.3 + 0.08 * j)
        # Arp 16tel
        tones = chords[bar] + [chords[bar][0] + 12, chords[bar][1] + 12, chords[bar][2] + 12, chords[bar][3] + 12]
        arp_pat = [0, 2, 1, 3, 2, 4, 3, 5, 4, 6, 5, 7, 6, 4, 3, 2]
        for k in range(16):
            midi = tones[(arp_pat[k] + bar * 2) % len(tones)] + 12
            note = pluck_note(midi, 0.2, seed=k % 5, wave="square", cutoff=3800, bright=0.65)
            add_echo(harm, note, (bar_st + k) * sd, 3 * sd, feedback=0.32, gain=0.34, repeats=2)
    add_wrap(drums, crash(1.8, 4), 0.0, 0.34)
    add_wrap(drums, crash(1.5, 5), 64 * sd, 0.28)
    # Treibende Lead-Linie ab Bar 3
    lead_patterns = [
        (2, [(0, 74, 4), (4, 77, 2), (6, 79, 2), (8, 81, 4), (12, 77, 4)]),
        (3, [(0, 76, 4), (4, 79, 2), (6, 81, 2), (8, 84, 4), (12, 81, 4)]),
        (4, [(0, 74, 4), (4, 77, 2), (6, 81, 2), (8, 86, 4), (12, 81, 2), (14, 79, 2)]),
        (5, [(0, 77, 4), (4, 81, 2), (6, 84, 2), (8, 86, 4), (12, 84, 2), (14, 81, 2)]),
        (6, [(0, 79, 4), (4, 82, 2), (6, 86, 2), (8, 91, 4), (12, 86, 2), (14, 84, 2)]),
        (7, [(0, 81, 4), (4, 85, 2), (6, 88, 2), (8, 93, 4), (12, 88, 2), (14, 85, 2)]),
    ]
    for bi, pattern in lead_patterns:
        for stp, midi, dur in pattern:
            lead = lead_note(midi, dur * sd * 0.95, seed=bi, bright=0.62)
            add_echo(harm, lead, (bi * 16 + stp) * sd, 3 * sd, feedback=0.32, gain=0.56, repeats=2)
    # Riser + Impact in die Loop-Naht
    add_wrap(harm, riser_noise(6 * sd, 911, 300, 7000), (128 - 6) * sd, 0.2)
    add_wrap(drums, kick("boss"), 0.0, 0.3)
    mix = finalize_music(drums, bass, harm, kick_times, loop_s, bass_sc=0.5, harm_sc=0.34, reverb_wet=0.3, rms_target=-13.3, drum_gain=1.0, bass_gain=0.92, harm_gain=0.86)
    mix = circ_filter(mix, lambda z: tone_shape(z, -6.0, 160.0, 7.0, 1600.0, 0.6, 5.0, 5000.0))
    put("music_boss", mix, rms_target=-13.3, ceiling_db=-1.0)


def main() -> None:
    print("Ambience & Engine:")
    build_ambience()
    build_engine()
    print("Musik:")
    build_music_title()
    build_music_city()
    build_music_asteroid()
    build_music_planet()
    build_music_boss()

    os.makedirs(os.path.dirname(OUT_MANIFEST), exist_ok=True)
    old = {}
    if os.path.exists(OUT_MANIFEST):
        with open(OUT_MANIFEST, "r", encoding="utf-8") as f:
            old = json.load(f)
    old.setdefault("sfx", {})
    old.setdefault("loops", {})
    old.setdefault("info", {})
    old["loops"].update(LOOPS)
    old["info"]["loops"] = INFO
    old["version"] = 2
    with open(OUT_MANIFEST, "w", encoding="utf-8") as f:
        json.dump(old, f, indent=2)
    print(f"Loops fertig: {len(LOOPS)} Dateien")


if __name__ == "__main__":
    main()
