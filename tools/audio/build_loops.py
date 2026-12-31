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
LEGACY_MUSIC = ("music_title", "music_city", "music_asteroid", "music_planet", "music_boss")
MUSIC_TRACKS = {
    "music_menu": "audio/music/Menue.mp3",
    "music_level_1": "audio/music/FirstContact.mp3",
    "music_level_2": "audio/music/MachineUprising.mp3",
    "music_level_3": "audio/music/NeonNebula.mp3",
    "music_level_4": "audio/music/BeyondTheStars.mp3",
    "music_boss_1": "audio/music/BossFight1.mp3",
    "music_boss_2": "audio/music/BossFight2.mp3",
}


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


def main() -> None:
    print("Ambience & Engine:")
    build_ambience()
    build_engine()
    # Musik kommt aus den gelieferten MP3-Tracks (Konzept und Ideen/Music).
    os.makedirs(os.path.dirname(OUT_MANIFEST), exist_ok=True)
    old = {}
    if os.path.exists(OUT_MANIFEST):
        with open(OUT_MANIFEST, "r", encoding="utf-8") as f:
            old = json.load(f)
    old.setdefault("sfx", {})
    old.setdefault("loops", {})
    old.setdefault("info", {})
    for key in LEGACY_MUSIC:
        old["loops"].pop(key, None)
        old.get("info", {}).get("loops", {}).pop(key, None)
    old["loops"].update(LOOPS)
    old["loops"].update(MUSIC_TRACKS)
    old["info"]["loops"] = INFO
    old["info"]["music"] = {k: {"path": v, "format": "mp3"} for k, v in MUSIC_TRACKS.items()}
    old["version"] = 3
    with open(OUT_MANIFEST, "w", encoding="utf-8") as f:
        json.dump(old, f, indent=2)
    print(f"Loops fertig: {len(LOOPS)} eigene + {len(MUSIC_TRACKS)} Musik-Tracks")


if __name__ == "__main__":
    main()
