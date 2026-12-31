"""Rendert alle Veyron-SFX als hochwertige, mehrschichtige OGG-Dateien.

Aufruf:  python tools/audio/build_sfx.py
Ausgabe: public/audio/sfx/*.ogg + public/audio/manifest.json (SFX-Teil)
"""
from __future__ import annotations

import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from dsp import (  # noqa: E402
    SR, TWO_PI, add_at, band_noise, band_noise_st, bp, colored_noise, comb, compress, db, tone_shape,
    env_adsr, env_perc, env_swell, fade, finalize_sfx, fm_osc, haas, hp, lp, normalize, ns,
    pan, peak, peak_eq, reverb_loop, reverb_st, rng, sat, sine_osc, soft_clip, stereo,
    super_saw, sweep, tt, tv_filter, wt_osc, write_ogg, db_amp, db_rms,
)

OUT_SFX = os.path.join("public", "audio", "sfx")
OUT_MANIFEST = os.path.join("public", "audio", "manifest.json")
os.makedirs(OUT_SFX, exist_ok=True)

MANIFEST: dict = {"sfx": {}, "loops": {}, "info": {}}


def out(name: str, takes: list[np.ndarray], meta: dict | None = None) -> None:
    files = []
    for i, clip in enumerate(takes):
        info = write_ogg(os.path.join(OUT_SFX, f"{name}_{i + 1}.ogg"), clip, quality=0.62)
        files.append(f"audio/sfx/{name}_{i + 1}.ogg")
    MANIFEST["sfx"][name] = files
    if meta:
        MANIFEST["info"][name] = meta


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

def make_pulse(v: int) -> np.ndarray:
    r = rng(100 + v * 17)
    dur = 0.42
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.018
    # 1) Transient: harter Plasma-Snap
    snap = band_noise(ns(0.028), 2400, 9500, seed=11 + v) * env_perc(ns(0.028), 0.0003, 0.0045)
    burst(out, sat(snap, 1.3, oversample=2), 0.0, 0.78)
    # 2) Click-Chirp für Definition
    ch_n = ns(0.03)
    chirp = sine_osc(sweep(2200 * pitch, 820, ch_n), n=ch_n) * env_perc(ch_n, 0.0004, 0.006)
    burst(out, chirp, 0.0, 0.42)
    # 3) Körper: abfallender Plasma-Punch + FM-Textur
    b_n = ns(0.17)
    b_t = np.arange(b_n) / SR
    f_body = sweep(235 * pitch, 92, b_n)
    body = np.sin(TWO_PI * np.cumsum(f_body) / SR) * env_perc(b_n, 0.002, 0.052)
    fm = fm_osc(f_body, 2.01, 1.6 * np.exp(-b_t / 0.035), n=b_n) * env_perc(b_n, 0.001, 0.036)
    body = sat(body * 0.9 + fm * 0.42, 1.8, oversample=2)
    burst(out, body, 0.0, 0.62)
    # 4) Tonaler Saw-Body mit Filter-Hüllkurve
    s_n = ns(0.16)
    s_t = np.arange(s_n) / SR
    raw = wt_osc(sweep(360 * pitch, 142, s_n), wave="saw") * env_perc(s_n, 0.002, 0.047)
    filtered = tv_filter(raw, sweep(2300, 760, s_n), "low", q=1.3)
    burst(out, sat(filtered, 1.3, oversample=2), 0.0, 0.5)
    # 5) „Laser-Zung“-Layer (charakteristischer Puls)
    z_n = ns(0.085)
    z = wt_osc(sweep(1500 * pitch, 520 * pitch, z_n), wave="saw") * env_perc(z_n, 0.001, 0.022)
    z = bp(z, 1800, order=2)
    burst(out, sat(z, 1.4, oversample=2), 0.002, 0.48)
    # 6) Luft-/Plasma-Tail (breit)
    tail_n = ns(0.34)
    tail = band_noise_st(tail_n, 1400, 5200, seed=21 + v) * env_perc(tail_n, 0.004, 0.075)
    tail = hp(tail, 450, order=2)
    add_at(out, haas(tail, 9, 0.3), 0.012, 0.28)
    # 7) dezenter Sub-Punch
    sub = sine_osc(sweep(120, 58, ns(0.14)), n=ns(0.14)) * env_perc(ns(0.14), 0.003, 0.05)
    burst(out, sub, 0.0, 0.22)
    x = small_room(out, 0.075, 3 + v)
    return finalize_sfx(x, peak_db=-1.0, rms_target_db=-14.5, comp={"threshold_db": -15, "ratio": 2.5, "attack_ms": 3, "release_ms": 90}, max_dur=0.42)


def make_scatter(v: int) -> np.ndarray:
    dur = 0.55
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.02
    # 1) Breiter Blast
    bn = ns(0.16)
    blast = band_noise(bn, 320, 4800, seed=31 + v) * env_perc(bn, 0.0008, 0.026)
    burst(out, sat(blast, 2.4, oversample=2), 0.0, 0.95)
    # 2) Hochton-Crack
    cn = ns(0.05)
    crack = band_noise(cn, 4200, 12000, seed=41 + v) * env_perc(cn, 0.0003, 0.006)
    burst(out, crack, 0.0, 0.5)
    # 3) Mechanisches Shotgun-Clack (Metallmodi + Rauschimpuls)
    modes = metal_modes([1520 * pitch, 2380 * pitch, 3660 * pitch, 5100 * pitch], 0.12, [0.028, 0.022, 0.015, 0.01], seed=51 + v)
    burst(out, modes, 0.004, 0.34)
    clack = band_noise(ns(0.03), 900, 4200, seed=61 + v) * env_perc(ns(0.03), 0.0004, 0.008)
    burst(out, clack, 0.004, 0.36)
    # 4) Chassis-Thump
    tn = ns(0.3)
    thump = sine_osc(sweep(152 * pitch, 52, tn), n=tn) * env_perc(tn, 0.002, 0.085)
    thump = sat(thump, 2.0, oversample=2)
    burst(out, thump, 0.0, 0.78)
    body = wt_osc(sweep(205 * pitch, 82, ns(0.2)), wave="saw") * env_perc(ns(0.2), 0.002, 0.075)
    body = tv_filter(body, sweep(1100, 260, ns(0.2)), "low", q=0.8)
    burst(out, sat(body, 1.5, oversample=2), 0.0, 0.38)
    # 5) Splitter-/Tail-Layer
    tail = band_noise_st(ns(0.45), 800, 4600, seed=71 + v) * env_perc(ns(0.45), 0.012, 0.13)
    add_at(out, haas(tail, 13, 0.4), 0.02, 0.32)
    cr = crackles(0.28, 12, 900, 5200, seed=81 + v, gain=0.25, decay=0.01)
    add_at(out, cr, 0.015)
    x = small_room(out, 0.09, 4 + v)
    return finalize_sfx(x, peak_db=-0.9, rms_target_db=-13.5, comp={"threshold_db": -14, "ratio": 2.8, "attack_ms": 2, "release_ms": 100}, max_dur=0.52)


def make_lance(v: int) -> np.ndarray:
    dur = 0.9
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.016
    # 1) Fokussierter Hochton-Snap
    sn = ns(0.045)
    snap = band_noise(sn, 5200, 13000, seed=91 + v) * env_perc(sn, 0.0003, 0.007)
    burst(out, snap, 0.0, 0.55)
    chirp = sine_osc(sweep(4200 * pitch, 1900, ns(0.025)), n=ns(0.025)) * env_perc(ns(0.025), 0.0003, 0.005)
    burst(out, chirp, 0.0, 0.28)
    # 2) Strahl-Kern: engbandige, gesättigte Sägezahn-Stimmen mit Vibrato
    dn = ns(0.42)
    t = np.arange(dn) / SR
    f0 = (1480 * pitch) * (1.0 + 0.006 * np.sin(TWO_PI * 31 * t)) * np.exp(-t * 0.9)
    core = super_saw(f0, dur=dn / SR, voices=5, detune=9, spread=0.5, seed=101 + v, wave="saw")
    core = bp(core, 2100, order=2) * 0.8 + bp(core, 4600, order=2) * 0.35
    env = env_perc(dn, 0.004, 0.14, curve=0.9)
    core = sat(core * env, 1.8, oversample=2)
    add_at(out, core, 0.005, 0.6)
    # 3) Beam-Shimmer (FM)
    mn = ns(0.3)
    mt = np.arange(mn) / SR
    fm = fm_osc(2960 * pitch * np.exp(-mt * 1.2), 1.41, 2.2 * np.exp(-mt / 0.09), n=mn) * env_perc(mn, 0.003, 0.085)
    burst(out, fm, 0.006, 0.26)
    # 4) Druckvoller Low-Mid-Impuls
    ln = ns(0.22)
    low = sine_osc(sweep(150 * pitch, 68, ln), n=ln) * env_perc(ln, 0.003, 0.065)
    burst(out, sat(low, 1.7, oversample=2), 0.0, 0.55)
    # 5) Luftiger Sizzle-Tail + Hall
    tail = band_noise_st(ns(0.55), 4200, 10500, seed=111 + v) * env_perc(ns(0.55), 0.006, 0.17)
    add_at(out, haas(tail, 10, 0.35), 0.015, 0.26)
    x = medium_hall(out, 0.19, 6 + v)
    return finalize_sfx(x, peak_db=-1.0, rms_target_db=-14.5, comp={"threshold_db": -15, "ratio": 2.3, "attack_ms": 4, "release_ms": 120}, max_dur=0.86)


def make_nova(v: int) -> np.ndarray:
    dur = 1.1
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.025
    # 1) Druckwelle (Sub + Low-Mid, gesättigt für Handy-Lautsprecher)
    bn = ns(0.72)
    t = np.arange(bn) / SR
    f = sweep(152 * pitch, 42, bn, "exp")
    wave = np.sin(TWO_PI * np.cumsum(f) / SR) * env_perc(bn, 0.004, 0.22)
    wave = sat(wave, 2.2, oversample=4)
    burst(out, wave, 0.0, 1.0)
    lowmid = wt_osc(sweep(128 * pitch, 52, ns(0.42)), wave="saw") * env_perc(ns(0.42), 0.005, 0.13)
    lowmid = lp(sat(lowmid, 1.9, oversample=2), 520, order=2)
    burst(out, lowmid, 0.0, 0.52)
    # 2) Plasma-Whoosh (breit, auf- und abschwellend)
    wn = ns(0.7)
    wh = band_noise(ns(0.7), 260, 2200, seed=121 + v, color="pink")
    wh = tv_filter(wh, sweep(320, 1900, wn, "exp") * np.exp(-np.arange(wn) / SR * 1.8) + 280, "band", q=1.1)
    env = env_perc(wn, 0.05, 0.2, end_fade=0.08)
    whs = np.stack([wh, np.roll(wh, 211)]) * env
    add_at(out, whs, 0.012, 0.62)
    # 3) Plasma-Wobble (FM)
    fn = ns(0.36)
    t = np.arange(fn) / SR
    wob = fm_osc(285 * pitch * np.exp(-t * 0.8), 1.41, 2.6 * np.exp(-t / 0.1), n=fn) * env_perc(fn, 0.008, 0.12)
    wob = bp(wob, 650, order=2)
    burst(out, wob, 0.006, 0.36)
    # 4) Zünd-Transient
    cn = ns(0.04)
    burst(out, band_noise(cn, 1800, 7000, seed=131 + v) * env_perc(cn, 0.0005, 0.008), 0.0, 0.4)
    # 5) Brodelnder Tail
    gr = crackles(0.55, 14, 180, 900, seed=141 + v, start=0.08, gain=0.22, decay=0.025, color="pink")
    add_at(out, gr, 0.0)
    x = big_hall(out[:, : n] * 1.0, 0.2, 7 + v)
    return finalize_sfx(x, peak_db=-0.9, rms_target_db=-12.8, comp={"threshold_db": -13, "ratio": 2.6, "attack_ms": 5, "release_ms": 160}, max_dur=1.05)


def make_arc(v: int) -> np.ndarray:
    dur = 0.62
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.04
    r = rng(151 + v)
    # 1) Elektrischer Hochton-Crack
    sn = ns(0.03)
    burst(out, band_noise(sn, 5000, 14000, seed=161 + v) * env_perc(sn, 0.0002, 0.005), 0.0, 0.48)
    # 2) FM-Buzz mit instabilem Zappeln
    bn = ns(0.3)
    t = np.arange(bn) / SR
    wobble = 1.0 + 0.08 * np.sin(TWO_PI * 74 * t) * np.sin(TWO_PI * 23 * t + 1.0)
    gate = (np.sin(TWO_PI * 52 * t + 0.3) > -0.25).astype(float)
    gate = np.convolve(gate, np.ones(220) / 220, mode="same")
    buzz = fm_osc(138 * pitch * wobble, 7.3, 3.6 * gate, n=bn) * env_perc(bn, 0.002, 0.09) * (0.35 + 0.65 * gate)
    buzz = bp(buzz, 2600, order=2)
    burst(out, sat(buzz, 2.2, oversample=2), 0.0, 0.46)
    # 3) Zapper-Chirps (mehrere kurze Entladungen)
    for k in range(3):
        zn = ns(float(r.uniform(0.035, 0.075)))
        f = sweep(2800 * pitch * float(r.uniform(0.8, 1.3)), 700 * pitch, zn)
        z = fm_osc(f, float(r.uniform(1.8, 3.2)), 4.5 * np.exp(-np.arange(zn) / SR / 0.02), n=zn)
        z *= env_perc(zn, 0.001, float(r.uniform(0.015, 0.03)))
        burst(out, bp(z, 2100, order=2), float(r.uniform(0.005, 0.09)), 0.34, p=float(r.uniform(-0.35, 0.35)))
    # 4) Knisternder Funkenschauer (viele Körner)
    cr = crackles(0.52, 32, 1600, 9200, seed=171 + v, start=0.01, gain=0.5, decay=0.008)
    add_at(out, cr, 0.0, 0.8)
    # 5) Sub-Pop für Gewicht
    pn = ns(0.14)
    pop = sine_osc(sweep(150 * pitch, 66, pn), n=pn) * env_perc(pn, 0.002, 0.05)
    burst(out, sat(pop, 1.5, oversample=2), 0.0, 0.42)
    # 6) Sizzle-Tail
    tail = band_noise_st(ns(0.42), 3000, 9000, seed=181 + v) * env_perc(ns(0.42), 0.01, 0.13)
    add_at(out, haas(tail, 7, 0.5), 0.02, 0.2)
    x = small_room(out, 0.07, 8 + v)
    return finalize_sfx(x, peak_db=-1.2, rms_target_db=-15.5, comp={"threshold_db": -16, "ratio": 2.2, "attack_ms": 3, "release_ms": 80}, max_dur=0.6)


def make_rail(v: int) -> np.ndarray:
    dur = 1.65
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.015
    # 1) Überschall-Crack (mehrstufig)
    c1 = band_noise(ns(0.06), 1900, 14000, seed=191 + v) * env_perc(ns(0.06), 0.0003, 0.007)
    burst(out, sat(c1, 3.2, oversample=4), 0.0, 1.0)
    burst(out, crackles(0.16, 7, 1500, 8000, seed=201 + v, gain=0.36, decay=0.008), 0.012, 0.8)
    # 2) Gewaltiger Low-Mid-Körper
    bn = ns(0.62)
    t = np.arange(bn) / SR
    f = sweep(196 * pitch, 58, bn, "exp")
    doom = np.sin(TWO_PI * np.cumsum(f) / SR) * env_perc(bn, 0.003, 0.16)
    doom = sat(doom, 2.6, oversample=4)
    burst(out, doom, 0.0, 1.0)
    lowmid = wt_osc(sweep(166 * pitch, 55, ns(0.42)), wave="saw") * env_perc(ns(0.42), 0.003, 0.11)
    lowmid = lp(sat(lowmid, 2.2, oversample=2), 450, order=2)
    burst(out, lowmid, 0.0, 0.6)
    # 3) Tiefes Sub-Rollen
    sn = ns(1.1)
    sub = sine_osc(sweep(84 * pitch, 29, sn), n=sn) * env_perc(sn, 0.02, 0.36)
    sub = sat(sub, 2.0, oversample=4)
    burst(out, sub, 0.012, 0.72)
    # 4) Schienen-/Rahmenresonanz (kurz, gedämpft, nicht künstlich)
    modes = metal_modes([418 * pitch, 684 * pitch, 1130 * pitch, 1770 * pitch, 2590 * pitch], 0.55, [0.16, 0.12, 0.085, 0.055, 0.035], seed=211 + v)
    burst(out, modes, 0.002, 0.3, p=-0.08)
    # 5) Schockwellen-Whoosh (breit, lang)
    wn = ns(1.25)
    wh = band_noise_st(wn, 140, 5200, seed=221 + v, color="pink")
    wh = tv_filter(wh, sweep(4200, 190, wn), "low", q=0.85) * env_swell(wn, 0.04, 0.9, 1.4)
    add_at(out, wh, 0.008, 0.62)
    # 6) Metallischer Rail-Gliss (charakteristischer „Zing“)
    gn = ns(0.36)
    t = np.arange(gn) / SR
    gliss = fm_osc((3400 * pitch) * (0.25 + 0.75 * np.exp(-t * 5.0)), 1.5, 1.8 * np.exp(-t / 0.05), n=gn) * env_perc(gn, 0.001, 0.075)
    burst(out, bp(gliss, 2600, order=2), 0.004, 0.26)
    # 7) Nachbeben / Debris
    add_at(out, crackles(0.9, 16, 350, 2400, seed=231 + v, start=0.14, gain=0.24, decay=0.02, color="pink"), 0.0)
    x = big_hall(out, 0.23, 10 + v)
    return finalize_sfx(x, peak_db=-0.6, rms_target_db=-11.8, comp={"threshold_db": -12, "ratio": 2.5, "attack_ms": 4, "release_ms": 200}, max_dur=1.6)


# ===========================================================================
# ENEMY SHOTS
# ===========================================================================

def make_enemy_shoot(v: int) -> np.ndarray:
    dur = 0.42
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.05
    body = wt_osc(sweep(430 * pitch, 165 * pitch, ns(0.2)), wave="saw") * env_perc(ns(0.2), 0.003, 0.055)
    body = lp(sat(body, 1.6, oversample=2), 1200, order=2)
    burst(out, body, 0.0, 0.62)
    fm = fm_osc(sweep(190 * pitch, 78 * pitch, ns(0.22)), 2.3, 1.4 * np.exp(-np.arange(ns(0.22)) / SR / 0.04), n=ns(0.22)) * env_perc(ns(0.22), 0.002, 0.07)
    burst(out, fm, 0.0, 0.44)
    burst(out, sine_osc(sweep(96, 52, ns(0.18)), n=ns(0.18)) * env_perc(ns(0.18), 0.002, 0.06), 0.0, 0.42)
    burst(out, band_noise(ns(0.05), 700, 3200, seed=241 + v) * env_perc(ns(0.05), 0.0005, 0.01), 0.0, 0.3)
    tail = band_noise_st(ns(0.26), 500, 2400, seed=251 + v) * env_perc(ns(0.26), 0.008, 0.07)
    add_at(out, haas(tail, 9, 0.35), 0.01, 0.18)
    x = small_room(out, 0.12, 11 + v)
    return finalize_sfx(x, peak_db=-2.0, rms_target_db=-17.5, comp={"threshold_db": -18, "ratio": 2.2, "attack_ms": 3, "release_ms": 80}, max_dur=0.4)


def make_saucer_shoot(v: int) -> np.ndarray:
    dur = 0.62
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.06
    wn = ns(0.4)
    t = np.arange(wn) / SR
    warble_f = (620 * pitch) * (1.0 + 0.16 * np.sin(TWO_PI * 17 * t + v) * np.exp(-t * 2.2)) * np.exp(-t * 0.9)
    warble = fm_osc(warble_f, 2.74, 2.8 * np.exp(-t / 0.12), n=wn) * env_perc(wn, 0.006, 0.14)
    warble = bp(warble, 1200, order=2)
    burst(out, sat(warble, 1.4, oversample=2), 0.0, 0.6)
    low = sine_osc(sweep(142 * pitch, 84, ns(0.3)), n=ns(0.3)) * env_perc(ns(0.3), 0.005, 0.1)
    burst(out, low, 0.0, 0.42)
    sw = band_noise(ns(0.36), 900, 3600, seed=261 + v) * env_perc(ns(0.36), 0.01, 0.1)
    sw = tv_filter(sw, sweep(2600, 700, ns(0.36)), "band", q=1.6)
    add_at(out, haas(sw, 15, 0.5), 0.0, 0.32)
    x = medium_hall(out, 0.18, 12 + v)
    return finalize_sfx(x, peak_db=-2.0, rms_target_db=-17.8, max_dur=0.58)


def make_boss_shoot(v: int) -> np.ndarray:
    dur = 0.6
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.045
    bn = ns(0.3)
    t = np.arange(bn) / SR
    growl = fm_osc(sweep(172 * pitch, 64 * pitch, bn), 1.5, 2.4 * np.exp(-t / 0.1), n=bn) * env_perc(bn, 0.004, 0.1)
    growl = lp(sat(growl, 2.2, oversample=2), 1300, order=2)
    burst(out, growl, 0.0, 0.7)
    burst(out, sine_osc(sweep(84, 36, ns(0.42)), n=ns(0.42)) * env_perc(ns(0.42), 0.005, 0.14), 0.0, 0.62)
    burst(out, sat(band_noise(ns(0.08), 900, 6500, seed=271 + v) * env_perc(ns(0.08), 0.0006, 0.015), 2.0, oversample=2), 0.0, 0.42)
    tail = band_noise_st(ns(0.5), 400, 3000, seed=281 + v) * env_perc(ns(0.5), 0.01, 0.16)
    add_at(out, haas(tail, 12, 0.4), 0.02, 0.22)
    x = medium_hall(out, 0.2, 13 + v)
    return finalize_sfx(x, peak_db=-1.5, rms_target_db=-15.5, max_dur=0.58)


# ===========================================================================
# IMPACTS & DAMAGE
# ===========================================================================

def make_hit(v: int) -> np.ndarray:
    dur = 0.3
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 1) * 0.055
    # Metallischer Tick + kurzer Resonanz-Ping + Low-Mid-Thud
    tick = band_noise(ns(0.03), 2800, 11000, seed=301 + v) * env_perc(ns(0.03), 0.0003, 0.005)
    burst(out, tick, 0.0, 0.72)
    modes = metal_modes([960 * pitch, 1640 * pitch, 2670 * pitch, 4180 * pitch], 0.2, [0.045, 0.035, 0.025, 0.018], seed=311 + v)
    burst(out, modes, 0.001, 0.6, p=((v % 3) - 1) * 0.15)
    thud = sine_osc(sweep(185 * pitch, 78, ns(0.12)), n=ns(0.12)) * env_perc(ns(0.12), 0.0015, 0.038)
    burst(out, sat(thud, 1.8, oversample=2), 0.0, 0.34)
    z = band_noise(ns(0.12), 700, 2400, seed=321 + v) * env_perc(ns(0.12), 0.001, 0.03)
    burst(out, z, 0.002, 0.32)
    x = small_room(out, 0.07, 14 + v)
    return finalize_sfx(x, peak_db=-3.0, rms_target_db=-19.5, comp={"threshold_db": -20, "ratio": 2.0, "attack_ms": 2, "release_ms": 50}, max_dur=0.26)


def make_shield_impact(v: int) -> np.ndarray:
    dur = 0.5
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.05
    # Gläsernes Energieschild-Ping + phasiger Whoosh
    p1 = fm_osc(1460 * pitch, 1.5, 1.7 * np.exp(-np.arange(ns(0.35)) / SR / 0.06), n=ns(0.35)) * env_perc(ns(0.35), 0.001, 0.11)
    burst(out, p1, 0.0, 0.38)
    p2 = band_noise(ns(0.28), 2400, 8600, seed=331 + v) * env_perc(ns(0.28), 0.004, 0.07)
    p2 = tv_filter(p2, sweep(5200, 1200, ns(0.28)), "band", q=2.2)
    add_at(out, haas(p2, 13, 0.45), 0.0, 0.45)
    sub = sine_osc(sweep(118 * pitch, 52, ns(0.26)), n=ns(0.26)) * env_perc(ns(0.26), 0.002, 0.075)
    burst(out, sat(sub, 1.5, oversample=2), 0.0, 0.52)
    clock = band_noise(ns(0.025), 3200, 12000, seed=341 + v) * env_perc(ns(0.025), 0.0003, 0.004)
    burst(out, clock, 0.0, 0.34)
    x = medium_hall(out, 0.18, 15 + v)
    return finalize_sfx(x, peak_db=-2.2, rms_target_db=-17.2, max_dur=0.46)


def make_shield_break(v: int) -> np.ndarray:
    dur = 1.2
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.04
    # Zerbrechen: viele inharmonische Glas-Partialtöne + Rauschimpuls + Sub-Absturz
    r = rng(351 + v)
    for k in range(14):
        f = float(r.uniform(900, 5600)) * pitch
        d = float(r.uniform(0.05, 0.2))
        nseg = ns(min(0.5, d * 4))
        tone = np.sin(TWO_PI * f * np.arange(nseg) / SR + r.random() * TWO_PI) * env_perc(nseg, 0.0008, d)
        add_at(out, pan(tone, float(r.uniform(-0.6, 0.6)), 0.145), float(r.uniform(0.0, 0.06)))
    shatter = band_noise(ns(0.35), 2400, 12000, seed=361 + v) * env_perc(ns(0.35), 0.001, 0.065)
    shatter = sat(shatter, 1.8, oversample=2)
    add_at(out, np.stack([shatter, np.roll(shatter, 157)]) * 0.55, 0.0, 1.0)
    # Energie-Kollaps: absteigender FM-Kern
    cn = ns(0.55)
    t = np.arange(cn) / SR
    collapse = fm_osc(sweep(1150 * pitch, 150, cn), 1.41, 2.6 * np.exp(-t / 0.11), n=cn) * env_perc(cn, 0.002, 0.16)
    collapse = bp(collapse, 900, order=2)
    burst(out, sat(collapse, 1.6, oversample=2), 0.01, 0.48)
    sub = sine_osc(sweep(132, 36, ns(0.72)), n=ns(0.72)) * env_perc(ns(0.72), 0.004, 0.24)
    burst(out, sat(sub, 2.1, oversample=4), 0.0, 0.8)
    # Elektrisches Nachzucken
    add_at(out, crackles(0.75, 26, 1500, 9000, seed=371 + v, start=0.03, gain=0.4, decay=0.009), 0.0, 1.0)
    x = big_hall(out, 0.24, 16 + v)
    return finalize_sfx(x, peak_db=-1.0, rms_target_db=-13.8, comp={"threshold_db": -14, "ratio": 2.5, "attack_ms": 3, "release_ms": 160}, max_dur=1.15)


def make_shield_restore(v: int) -> np.ndarray:
    dur = 1.1
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.03
    t = tt(dur)
    # Aufbauender Energie-Sweep (breit) + sanfte Akkord-Schicht + kleines Funkeln
    rise = super_saw(sweep(180 * pitch, 460 * pitch, n), dur=dur, voices=5, detune=11, spread=0.7, seed=381 + v, wave="saw")
    rise = tv_filter(rise, sweep(380, 2400, n), "low", q=1.1)
    rise = rise * env_swell(n, 0.32, 0.36, 1.3) * 0.42
    add_at(out, rise, 0.0, 1.0)
    for f, g in [(220, 0.18), (330, 0.13), (440, 0.1), (659.25, 0.08)]:
        s = sine_osc(f * pitch, dur=dur) * env_swell(n, 0.3, 0.42, 1.2)
        add_at(out, pan(s, float(rng(382 + int(f)).uniform(-0.35, 0.35)), g), 0.0, 1.0)
    shimmer = band_noise_st(ns(0.8), 2800, 9000, seed=391 + v) * env_swell(ns(0.8), 0.3, 0.36, 1.2)
    add_at(out, haas(shimmer, 19, 0.5), 0.18, 0.22)
    chime = fm_osc(880 * pitch, 2.01, 1.5 * np.exp(-np.arange(ns(0.5)) / SR / 0.09), n=ns(0.5)) * env_perc(ns(0.5), 0.004, 0.14)
    add_at(out, pan(chime, 0.15, 0.35), 0.42, 1.0)
    x = medium_hall(out, 0.22, 17 + v)
    return finalize_sfx(x, peak_db=-2.0, rms_target_db=-18.0, max_dur=1.05)


def make_player_hit(v: int) -> np.ndarray:
    dur = 1.35
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.035
    # Harter Metall-Crunch + Rumpf-Dröhnen + Elektronik-Fizz + Sub
    cn = ns(0.34)
    crunch = band_noise(cn, 280, 4200, seed=401 + v, color="pink") * env_perc(cn, 0.001, 0.085)
    crunch = sat(crunch, 2.8, oversample=4)
    burst(out, crunch, 0.0, 0.8)
    modes = metal_modes([224 * pitch, 382 * pitch, 612 * pitch, 940 * pitch, 1480 * pitch], 0.65, [0.22, 0.17, 0.12, 0.085, 0.05], seed=411 + v)
    burst(out, modes, 0.002, 0.42, p=-0.1)
    dn = ns(0.75)
    t = np.arange(dn) / SR
    drop = wt_osc(sweep(260 * pitch, 48, dn), wave="saw") * env_perc(dn, 0.003, 0.22)
    drop = tv_filter(sat(drop, 2.5, oversample=4), sweep(1500, 180, dn), "low", q=1.0)
    burst(out, drop, 0.0, 0.62)
    sub = sine_osc(sweep(105, 32, ns(0.95)), n=ns(0.95)) * env_perc(ns(0.95), 0.004, 0.3)
    burst(out, sat(sub, 2.4, oversample=4), 0.0, 0.9)
    fizz = band_noise(ns(0.6), 2400, 9000, seed=421 + v) * env_perc(ns(0.6), 0.02, 0.14)
    fizz = tv_filter(fizz, sweep(6000, 1500, ns(0.6)), "band", q=1.2)
    add_at(out, haas(fizz, 14, 0.45), 0.01, 0.3)
    add_at(out, crackles(0.5, 14, 1200, 8000, seed=431 + v, start=0.04, gain=0.28, decay=0.012), 0.0, 1.0)
    x = big_hall(out, 0.2, 18 + v)
    return finalize_sfx(x, peak_db=-0.9, rms_target_db=-12.5, comp={"threshold_db": -13, "ratio": 2.8, "attack_ms": 3, "release_ms": 180}, max_dur=1.3)


def make_hull_critical(v: int) -> np.ndarray:
    dur = 1.1
    n = ns(dur)
    out = np.zeros((2, n))
    # Dringlicher, aber nicht kreischender Warnruf: zwei Sägezahn-Stöße + Sub + Metall-Filter
    for k, start in enumerate([0.0, 0.32]):
        d = 0.24
        dn = ns(d)
        t = np.arange(dn) / SR
        f = 640.0 if k == 0 else 520.0
        sig = wt_osc(f * (1.0 + 0.02 * np.sin(TWO_PI * 23 * t)), wave="saw") * env_adsr(dn, 0.008, 0.06, 0.55, 0.08)
        sig = tv_filter(sig, 1250 * np.exp(-t * 2.5) + 420, "low", q=1.6)
        sig = sat(sig * 0.7, 1.4, oversample=2)
        burst(out, sig, start, 0.42)
        burst(out, sine_osc(f * 0.5, dur=d) * env_adsr(dn, 0.006, 0.06, 0.6, 0.08), start, 0.34)
    sub = sine_osc(58, dur=0.5) * env_perc(ns(0.5), 0.01, 0.18)
    burst(out, sub, 0.0, 0.3)
    x = medium_hall(out, 0.14, 19 + v)
    return finalize_sfx(x, peak_db=-2.2, rms_target_db=-17.0, max_dur=1.05)


def make_asteroid_break(v: int) -> np.ndarray:
    dur = 1.15
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.07
    # Trockener Felsbruch: Crunch + Knirschen + tiefes Poltern, keine Metallresonanz
    cn = ns(0.42)
    crunch = band_noise(cn, 160, 1600, seed=441 + v, color="pink") * env_perc(cn, 0.0015, 0.1)
    crunch = sat(crunch, 2.6, oversample=2)
    burst(out, crunch, 0.0, 0.82, p=-0.12)
    crunch2 = band_noise(ns(0.3), 500, 3600, seed=451 + v, color="pink") * env_perc(ns(0.3), 0.004, 0.07)
    add_at(out, np.stack([crunch2, np.roll(crunch2, 173)]) * 0.48, 0.008, 1.0)
    add_at(out, crackles(0.7, 22, 180, 2800, seed=461 + v, start=0.02, gain=0.5, decay=0.022, color="pink"), 0.0, 1.0)
    thud = sine_osc(sweep(96 * pitch, 36, ns(0.6)), n=ns(0.6)) * env_perc(ns(0.6), 0.004, 0.19)
    burst(out, sat(thud, 2.0, oversample=4), 0.0, 0.8)
    rumble = band_noise_st(ns(0.9), 80, 480, seed=471 + v, color="brown") * env_perc(ns(0.9), 0.03, 0.28)
    add_at(out, rumble, 0.02, 0.4)
    x = medium_hall(out, 0.16, 20 + v)
    return finalize_sfx(x, peak_db=-1.0, rms_target_db=-13.5, comp={"threshold_db": -14, "ratio": 2.4, "attack_ms": 4, "release_ms": 150}, max_dur=1.1)


# ===========================================================================
# EXPLOSIONS
# ===========================================================================

def make_explosion(kind: str, v: int) -> np.ndarray:
    cfg = {
        "small": {"dur": 0.95, "max": 0.9, "sub": (105, 42, 0.26), "body": 0.8, "deb": 9, "wet": 0.14, "rms": -12.5, "secondaries": 0},
        "medium": {"dur": 1.85, "max": 1.75, "sub": (88, 34, 0.46), "body": 1.0, "deb": 16, "wet": 0.19, "rms": -11.2, "secondaries": 2},
        "large": {"dur": 3.3, "max": 3.1, "sub": (74, 28, 0.72), "body": 1.15, "deb": 28, "wet": 0.24, "rms": -10.0, "secondaries": 5},
        "boss_core": {"dur": 4.2, "max": 4.0, "sub": (66, 25, 0.9), "body": 1.25, "deb": 36, "wet": 0.28, "rms": -9.2, "secondaries": 7},
    }[kind]
    dur = cfg["dur"]
    n = ns(dur)
    out = np.zeros((2, n))
    r = rng(500 + v * 37 + len(kind) * 13 + int(cfg["sub"][0]))
    pitch = 1.0 + (v - 2) * 0.04
    # 1) Initialer Riss / Überschall-Transient
    crack = band_noise(ns(0.085), 1500, 13000, seed=501 + v) * env_perc(ns(0.085), 0.0003, 0.011)
    burst(out, sat(crack, 3.0, oversample=4), 0.0, 0.8)
    # 2) Breiter Feuerball (Pink/Brown, gefiltert)
    fn = ns(cfg["dur"] * 0.72)
    t = np.arange(fn) / SR
    fire = band_noise(ns(cfg["dur"] * 0.72), 70, 6800, seed=511 + v, color="pink")
    fire = tv_filter(fire, sweep(6400, 190, fn, "exp"), "low", q=0.75)
    fire *= env_perc(fn, 0.004, 0.13 * (0.8 + cfg["body"] * 0.35))
    fire = sat(fire * 1.0, 2.1, oversample=2)
    add_at(out, np.stack([fire, np.roll(fire, 191)]) * (0.55 + 0.12 * cfg["body"]), 0.004, 1.0)
    # 3) Massiver Sub-Bass (gesättigt, damit auch Handy-Lautsprecher den Punch spüren)
    sn = ns(cfg["dur"] * 0.66)
    f0, f1, stau = cfg["sub"]
    sub = sine_osc(sweep(f0 * pitch, f1, sn), n=sn) * env_perc(sn, 0.005, stau)
    sub = sat(sub, 2.8, oversample=4)
    burst(out, sub, 0.0, 0.98)
    # 4) Low-Mid-Punch / Druckwelle
    bn = ns(min(0.62, cfg["dur"] * 0.5))
    punch = wt_osc(sweep(168 * pitch, 52, bn), wave="saw") * env_perc(bn, 0.004, 0.11 * cfg["body"])
    punch = lp(sat(punch, 2.4, oversample=4), 520, order=2)
    burst(out, punch, 0.0, 0.58)
    # 5) Mittlerer Knall (300–1800 Hz)
    mn = ns(0.38 * cfg["body"])
    mid = band_noise(mn, 260, 2400, seed=521 + v, color="pink") * env_perc(mn, 0.002, 0.07 * cfg["body"])
    burst(out, sat(mid, 2.0, oversample=2), 0.0, 0.62)
    # 6) Sekundärexplosionen (versetzt, mit Pan)
    for k in range(cfg["secondaries"]):
        st = float(r.uniform(0.12, cfg["dur"] * 0.48))
        sd = float(r.uniform(0.35, 0.85)) * (0.8 + cfg["body"] * 0.3)
        sn2 = ns(sd)
        s2 = band_noise(sn2, 180, 3400, seed=531 + v * 5 + k, color="pink") * env_perc(sn2, 0.003, sd * 0.16)
        s2 = tv_filter(sat(s2, 2.0, oversample=2), sweep(3600, 220, sn2), "low", q=0.8)
        p = float(r.uniform(-0.65, 0.65))
        add_at(out, np.stack([s2, np.roll(s2, 97 + k * 13)]) * 0.5 * float(r.uniform(0.35, 0.7)), st, 1.0)
        add_at(out, pan(sine_osc(sweep(92 * pitch, 38, ns(sd * 0.7)), n=ns(sd * 0.7)) * env_perc(ns(sd * 0.7), 0.005, sd * 0.22), p, 0.55), st, 1.0)
    # 7) Debris / Trümmerregen (viele Körner, breit verteilt)
    add_at(out, crackles(cfg["dur"] * 0.78, cfg["deb"], 140, 3200, seed=541 + v, start=0.04, spread=0.95, gain=0.46, decay=0.024, color="pink"), 0.0, 1.0)
    add_at(out, crackles(cfg["dur"] * 0.65, cfg["deb"] // 2, 1800, 8500, seed=551 + v, start=0.05, spread=0.9, gain=0.26, decay=0.012), 0.0, 1.0)
    # 8) Langanhaltendes tiefes Grollen (Brown-Noise, langsam ausklingend)
    rn = ns(cfg["dur"] * 0.95)
    rumble = band_noise_st(rn, 32, 260, seed=561 + v, color="brown") * env_swell(rn, 0.05, cfg["dur"] * 0.65, 1.4)
    add_at(out, rumble, 0.02, 0.5)
    # 9) Heißes Nachzischen / Rauch
    hiss = band_noise_st(ns(cfg["dur"] * 0.65), 2600, 10500, seed=571 + v) * env_perc(ns(cfg["dur"] * 0.65), 0.06, cfg["dur"] * 0.16)
    add_at(out, hiss, 0.08, 0.17)
    # 10) Hall
    x = reverb_st(out, wet=cfg["wet"], rt60=1.6 + cfg["dur"] * 0.55, seed=30 + v + len(kind), tone=0.45, predelay=0.025, hi_cut=4200, size=1.0 + cfg["dur"] * 0.2)
    return finalize_sfx(
        x,
        peak_db=-0.5,
        rms_target_db=cfg["rms"],
        comp={"threshold_db": -11, "ratio": 2.4, "attack_ms": 5, "release_ms": 220},
        max_dur=cfg["max"],
    )


def make_player_death(v: int) -> np.ndarray:
    dur = 2.8
    n = ns(dur)
    out = np.zeros((2, n))
    scratch = make_explosion("large", v + 3)[:, : ns(2.4)] * 1.0
    add_at(out, scratch, 0.0, 0.65)
    # Abschmierender Energie-Kollaps
    cn = ns(1.3)
    t = np.arange(cn) / SR
    collapse = super_saw(sweep(520, 42, cn), dur=cn / SR, voices=5, detune=22, spread=0.8, seed=601 + v, wave="saw")
    collapse = tv_filter(collapse, sweep(2600, 160, cn), "low", q=1.3)
    collapse = collapse * env_perc(cn, 0.01, 0.48)
    add_at(out, sat(collapse, 2.0, oversample=2), 0.05, 0.42)
    sub = sine_osc(sweep(110, 26, ns(2.2)), n=ns(2.2)) * env_perc(ns(2.2), 0.01, 0.72)
    burst(out, sat(sub, 2.6, oversample=4), 0.05, 0.8)
    # Trauriger, kurzer absteigender Ton als emotionale Note
    for k, (f, st) in enumerate([(440, 0.25), (349.23, 0.48), (261.63, 0.72)]):
        seg = ns(1.1)
        tone = sine_osc(f, dur=seg / SR) + 0.35 * wt_osc(f, dur=seg / SR, wave="saw")
        tone = lp(tone, 1500, order=2) * env_adsr(seg, 0.02, 0.5, 0.3, 0.4)
        add_at(out, pan(tone, -0.2 + 0.2 * k, 0.24), st, 1.0)
    x = big_hall(out, 0.26, 40 + v)
    return finalize_sfx(x, peak_db=-0.8, rms_target_db=-11.0, comp={"threshold_db": -12, "ratio": 2.4, "attack_ms": 6, "release_ms": 250}, max_dur=2.75)


# ===========================================================================
# UI / PICKUPS / STINGERS
# ===========================================================================

def make_powerup(v: int) -> np.ndarray:
    dur = 1.1
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.02
    # Weicher, moderner Energie-Chime: FM-Glocke + aufsteigender Schimmer + Akkordfläche
    root = 523.25 * pitch
    for k, ratio in enumerate([1.0, 1.4983, 2.0]):
        dn = ns(0.75 - k * 0.08)
        t = np.arange(dn) / SR
        sig = fm_osc(root * ratio, 2.01, 1.25 * np.exp(-t / 0.12), n=dn) * env_perc(dn, 0.004, 0.24 - k * 0.03)
        add_at(out, pan(sig, -0.25 + 0.25 * k, 0.24 / (1 + k * 0.25)), 0.02 + 0.055 * k, 1.0)
    rise = super_saw(sweep(220, 880, ns(0.55)), dur=0.55, voices=5, detune=12, spread=0.75, seed=611 + v, wave="saw")
    rise = tv_filter(rise, sweep(450, 3200, ns(0.55)), "low", q=1.1) * env_swell(ns(0.55), 0.16, 0.24, 1.3)
    add_at(out, rise, 0.02, 0.28)
    shim = band_noise_st(ns(0.8), 3500, 11000, seed=621 + v) * env_perc(ns(0.8), 0.1, 0.24)
    add_at(out, haas(shim, 15, 0.55), 0.08, 0.13)
    sub = sine_osc(130.81 * pitch, dur=0.6) * env_swell(ns(0.6), 0.08, 0.35, 1.2)
    add_at(out, stereo(sub) * 0.2, 0.0, 1.0)
    x = medium_hall(out, 0.22, 22 + v)
    return finalize_sfx(x, peak_db=-2.0, rms_target_db=-17.0, comp={"threshold_db": -18, "ratio": 2.0}, max_dur=1.05)


def make_upgrade_open(v: int) -> np.ndarray:
    dur = 0.85
    n = ns(dur)
    out = np.zeros((2, n))
    # UI-Öffnen: trockener Klick + holografischer Aufzieh-Sweep + weicher Pad-Akkord
    click_n = ns(0.035)
    click = band_noise(click_n, 1800, 7500, seed=631 + v) * env_perc(click_n, 0.0004, 0.008)
    burst(out, click, 0.0, 0.38)
    latch = metal_modes([1180, 1840, 2760], 0.08, [0.02, 0.016, 0.01], seed=641 + v)
    burst(out, latch, 0.004, 0.3)
    sw = ns(0.5)
    sweep_sig = super_saw(sweep(330, 990, sw), dur=0.5, voices=4, detune=9, spread=0.6, seed=651 + v, wave="saw")
    sweep_sig = tv_filter(sweep_sig, sweep(700, 4200, sw), "low", q=1.0) * env_swell(sw, 0.14, 0.22, 1.2)
    add_at(out, sweep_sig, 0.02, 0.24)
    for k, f in enumerate([392, 587.33, 783.99]):
        s = fm_osc(f, 2.0, 0.6 * np.exp(-np.arange(ns(0.55)) / SR / 0.2), n=ns(0.55)) * env_adsr(ns(0.55), 0.015, 0.2, 0.35, 0.3)
        add_at(out, pan(s, -0.25 + 0.25 * k, 0.14), 0.07 + k * 0.03, 1.0)
    x = medium_hall(out, 0.17, 23 + v)
    return finalize_sfx(x, peak_db=-3.0, rms_target_db=-19.5, max_dur=0.82)


def make_repair(v: int) -> np.ndarray:
    dur = 1.05
    n = ns(dur)
    out = np.zeros((2, n))
    t = tt(dur)
    # Warmes, organisches Reparatur-Schimmern
    for k, f in enumerate([196.0, 293.66, 440.0, 587.33]):
        pad = (np.sin(TWO_PI * f * t) + 0.3 * wt_osc(f, wave="triangle", dur=dur)) * env_swell(n, 0.25, 0.42, 1.25)
        add_at(out, pan(pad, -0.3 + 0.2 * k, 0.32 / (1 + k * 0.35)), 0.0, 1.0)
    bub = crackles(0.65, 16, 700, 3600, seed=661 + v, start=0.06, gain=0.3, decay=0.02, color="pink")
    # Aufsteigende Tonhöhe der Bläschen via pitch-shift-ähnlichem FM
    add_at(out, bub, 0.0, 0.8)
    chime = fm_osc(880, 2.0, 1.0 * np.exp(-np.arange(ns(0.5)) / SR / 0.11), n=ns(0.5)) * env_perc(ns(0.5), 0.006, 0.15)
    add_at(out, pan(chime, 0.1, 0.24), 0.36, 1.0)
    x = medium_hall(out, 0.22, 24 + v)
    return finalize_sfx(x, peak_db=-2.5, rms_target_db=-18.5, max_dur=1.0)


def make_click(v: int) -> np.ndarray:
    dur = 0.2
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.04
    # Trockener, hochwertiger UI-Klick: Transient + kurzer Resonanzkörper + Low-Tick, KEIN Hall
    n1 = ns(0.02)
    t1 = band_noise(n1, 2400, 9000, seed=671 + v) * env_perc(n1, 0.0003, 0.004)
    burst(out, sat(t1, 1.2, oversample=2), 0.0, 0.7)
    n2 = ns(0.06)
    ping = fm_osc(1250 * pitch, 1.5, 1.2 * np.exp(-np.arange(n2) / SR / 0.012), n=n2) * env_perc(n2, 0.0006, 0.016)
    burst(out, ping, 0.001, 0.55)
    n3 = ns(0.05)
    tick = sine_osc(sweep(210 * pitch, 120, n3), n=n3) * env_perc(n3, 0.001, 0.016)
    burst(out, tick, 0.0, 0.18)
    return finalize_sfx(out, peak_db=-3.5, rms_target_db=-22.0, hp_hz=60, max_dur=0.16)


def make_alarm(v: int) -> np.ndarray:
    dur = 2.2
    n = ns(dur)
    out = np.zeros((2, n))
    base = 146.83 if v == 1 else 164.81
    # Filmische Boss-Warnung: tiefe Blech-/Sägezahn-Klänge mit Filter-Sweep + Sub-Puls + fernem Nachhall
    for k, start in enumerate([0.0, 0.62]):
        d = 0.58
        dn = ns(d)
        t = np.arange(dn) / SR
        env = env_adsr(dn, 0.02, 0.22, 0.55, 0.2)
        tone = super_saw(base * (1.0 if k == 0 else 1.0595) * (1.0 + 0.004 * np.sin(TWO_PI * 5.5 * t)), dur=d, voices=5, detune=14, spread=0.65, seed=681 + v + k, wave="saw")
        tone = tv_filter(tone, sweep(520, 1150, dn) * (0.6 + 0.4 * np.exp(-t * 2.0)), "low", q=1.4)
        tone = sat(tone * env, 1.7, oversample=2) * 0.38
        add_at(out, tone, start, 1.0)
        sub = sine_osc(base * 0.5 * (1.0 if k == 0 else 1.0595), dur=d) * env_adsr(dn, 0.012, 0.2, 0.5, 0.2)
        add_at(out, stereo(sub) * 0.42, start, 1.0)
    # Fernes Rauschen / Luft
    air = band_noise_st(ns(1.8), 180, 1600, seed=691 + v, color="pink") * env_swell(ns(1.8), 0.25, 0.9, 1.4)
    add_at(out, air, 0.05, 0.16)
    x = big_hall(out, 0.25, 25 + v)
    return finalize_sfx(x, peak_db=-2.0, rms_target_db=-16.5, comp={"threshold_db": -16, "ratio": 2.3, "attack_ms": 8, "release_ms": 200}, max_dur=2.15)


def make_boss_phase(v: int) -> np.ndarray:
    dur = 3.4
    n = ns(dur)
    out = np.zeros((2, n))
    root = 55.0 if v == 1 else 49.0
    # 1) Massiver Impact zu Beginn
    imp = make_explosion("large", v + 5)[:, : ns(2.2)] * 1.0
    add_at(out, imp, 0.0, 0.55)
    # 2) Riser (Noise + Tonhöhe)
    rn = ns(1.15)
    riser = band_noise_st(rn, 180, 4800, seed=701 + v, color="pink")
    riser = tv_filter(riser, sweep(260, 5200, rn), "band", q=1.0) * env_swell(rn, 0.95, 0.12, 2.0)
    add_at(out, riser, 0.05, 0.42)
    # 3) Dunkler Blech-Akkord (Supersaw) + Quinte + hoher Glanz
    for ratio, gain, det in [(1.0, 0.36, 16), (1.5, 0.24, 13), (2.0, 0.16, 11), (3.0, 0.1, 9)]:
        dn = ns(2.8)
        t = np.arange(dn) / SR
        pad = super_saw(root * ratio, dur=2.8, voices=5, detune=det, spread=0.85, seed=711 + v + int(ratio * 10), wave="saw")
        pad = tv_filter(pad, sweep(1200, 380, dn), "low", q=1.2)
        pad *= env_swell(dn, 0.25, 1.2, 1.3)
        add_at(out, sat(pad, 1.3, oversample=2) * gain, 0.04, 1.0)
    # 4) Sub-Drop
    sub = sine_osc(sweep(82, 24, ns(2.4)), n=ns(2.4)) * env_perc(ns(2.4), 0.008, 0.78)
    burst(out, sat(sub, 2.4, oversample=4), 0.02, 0.85)
    # 5) Kurzer Chor-/Formant-Schimmer („Bedrohung“)
    choir = band_noise_st(ns(2.2), 500, 2400, seed=721 + v, color="pink")
    choir = choir * (0.5 + 0.5 * np.sin(TWO_PI * 1.1 * tt(2.2)) ** 2) * env_swell(ns(2.2), 0.6, 0.9, 1.5)
    add_at(out, haas(choir, 21, 0.6), 0.25, 0.22)
    x = big_hall(out, 0.27, 26 + v)
    return finalize_sfx(x, peak_db=-0.8, rms_target_db=-11.5, comp={"threshold_db": -12, "ratio": 2.4, "attack_ms": 6, "release_ms": 250}, max_dur=3.3)


def make_game_over(v: int) -> np.ndarray:
    dur = 4.0
    n = ns(dur)
    out = np.zeros((2, n))
    notes = [220.0, 174.61, 146.83, 110.0] if v == 1 else [196.0, 155.56, 130.81, 98.0]
    # Dunkler, cinematischer Abgesang: langsame Pad-Akkorde, Glockenmotiv, Sub-Impact, Raum
    for k, f in enumerate(notes):
        dn = ns(2.6)
        t = np.arange(dn) / SR
        pad = super_saw(f, dur=2.6, voices=5, detune=11, spread=0.8, seed=731 + v * 3 + k, wave="saw")
        pad = tv_filter(pad, sweep(760, 240, dn), "low", q=1.0)
        pad *= env_adsr(dn, 0.12, 1.1, 0.45, 0.9)
        add_at(out, sat(pad, 1.1, oversample=2) * 0.22, 0.18 + k * 0.38, 1.0)
        bell = fm_osc(f * 2, 2.0, 1.0 * np.exp(-np.arange(ns(1.3)) / SR / 0.35), n=ns(1.3)) * env_perc(ns(1.3), 0.01, 0.42)
        add_at(out, pan(bell, -0.3 + 0.2 * k, 0.2), 0.2 + k * 0.38, 1.0)
    boom = make_explosion("large", v + 9)[:, : ns(2.0)]
    add_at(out, boom, 0.0, 0.42)
    sub = sine_osc(sweep(64, 26, ns(3.2)), n=ns(3.2)) * env_perc(ns(3.2), 0.01, 1.0)
    burst(out, sat(sub, 2.0, oversample=4), 0.05, 0.55)
    air = band_noise_st(ns(3.4), 200, 2400, seed=741 + v, color="pink") * env_swell(ns(3.4), 0.4, 1.8, 1.4)
    add_at(out, air, 0.05, 0.15)
    x = big_hall(out, 0.3, 27 + v)
    return finalize_sfx(x, peak_db=-1.2, rms_target_db=-13.0, comp={"threshold_db": -14, "ratio": 2.2, "attack_ms": 10, "release_ms": 300}, max_dur=3.95)


def make_flak(v: int) -> np.ndarray:
    dur = 0.55
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.05
    # Automatische Flak: trockener Verschluss-Knall + Metall-Clack + Druckwelle + Splitterschauer
    burst(out, sat(band_noise(ns(0.05), 1700, 11000, seed=2901 + v) * env_perc(ns(0.05), 0.0004, 0.008), 2.0, oversample=2), 0.0, 0.72)
    modes = metal_modes([338 * pitch, 612 * pitch, 1030 * pitch, 1720 * pitch], 0.22, [0.065, 0.05, 0.036, 0.025], seed=2911 + v)
    burst(out, modes, 0.003, 0.45)
    th = ns(0.24)
    thump = sat(sine_osc(sweep(164 * pitch, 52, th), n=th) * env_perc(th, 0.002, 0.075), 2.1, oversample=4)
    burst(out, thump, 0.0, 0.78)
    bn = ns(0.3)
    blast = band_noise(bn, 420, 4600, seed=2921 + v, color="pink") * env_perc(bn, 0.001, 0.06)
    blast = tv_filter(sat(blast, 1.9, oversample=2), sweep(4200, 600, bn), "low", q=0.9)
    add_at(out, np.stack([blast, np.roll(blast, 163)]) * 0.5, 0.0, 1.0)
    add_at(out, crackles(0.32, 10, 900, 5200, seed=2931 + v, start=0.03, gain=0.3, decay=0.012), 0.0, 1.0)
    x = small_room(out, 0.09, 31 + v)
    x = finalize_sfx(tone_shape(x, -3.0, 160.0, 5.0, 1200.0, 0.7, 3.0, 5000.0), peak_db=-1.0, rms_target_db=-15.2, max_dur=0.5, hp_hz=30.0)
    return x


def make_emp(v: int) -> np.ndarray:
    dur = 1.35
    n = ns(dur)
    out = np.zeros((2, n))
    pitch = 1.0 + (v - 2) * 0.04
    # EMP-Impuls: Druckwelle + aufsteigender Energiesog + gläserner Schimmer + Funken
    sn = ns(0.85)
    sub = sine_osc(sweep(122 * pitch, 31, sn), n=sn) * env_perc(sn, 0.004, 0.27)
    burst(out, sat(sub, 2.6, oversample=4), 0.0, 0.9)
    wn = ns(0.6)
    whoosh = band_noise_st(wn, 220, 5200, seed=3001 + v, color="pink")
    whoosh = tv_filter(whoosh, sweep(280, 4200, wn), "band", q=1.1) * env_swell(wn, 0.08, 0.26, 1.3)
    add_at(out, whoosh, 0.0, 0.62)
    fn = ns(0.75)
    t = np.arange(fn) / SR
    ring = fm_osc(sweep(880 * pitch, 220, fn), 1.41, 2.2 * np.exp(-t / 0.16), n=fn) * env_perc(fn, 0.003, 0.2)
    ring = bp(ring, 1300, order=2)
    burst(out, sat(ring, 1.5, oversample=2), 0.01, 0.42)
    shimmer = band_noise_st(ns(0.9), 2600, 10500, seed=3011 + v) * env_perc(ns(0.9), 0.02, 0.28)
    add_at(out, haas(shimmer, 17, 0.5), 0.02, 0.24)
    add_at(out, crackles(0.6, 22, 1400, 9000, seed=3021 + v, start=0.02, gain=0.36, decay=0.011), 0.0, 1.0)
    x = big_hall(out, 0.22, 32 + v)
    x = finalize_sfx(tone_shape(x, -4.0, 150.0, 5.0, 1300.0, 0.7, 4.0, 5000.0), peak_db=-0.9, rms_target_db=-13.8, comp={"threshold_db": -14, "ratio": 2.4, "attack_ms": 4, "release_ms": 150}, max_dur=1.3, hp_hz=25.0)
    return x


# ===========================================================================
# AMBIENT EVENTS (fern, räumlich, dezent)
# ===========================================================================

def distant(x, cutoff=2600.0, wet=0.4, rt=2.2, seed=1):
    y = lp(x, cutoff, order=2)
    return reverb_st(y, wet=wet, rt60=rt, seed=seed, tone=0.35, predelay=0.03, hi_cut=3200, size=1.3)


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

def main() -> None:
    groups = []

    def add(name: str, builder, takes: int, meta: dict | None = None):
        groups.append((name, builder, takes, meta))

    # Waffen
    for name, fn, n in [("pulse", make_pulse, 4), ("scatter", make_scatter, 4), ("lance", make_lance, 4), ("nova", make_nova, 4), ("arc", make_arc, 4), ("rail", make_rail, 4)]:
        add(name, fn, n, {"category": "weapon"})
    # Gegner-Schüsse
    add("enemyShoot", make_enemy_shoot, 3, {"category": "enemy"})
    add("saucerShoot", make_saucer_shoot, 3, {"category": "enemy"})
    add("bossShoot", make_boss_shoot, 3, {"category": "enemy"})
    # Treffer / Schaden
    add("hit", make_hit, 6, {"category": "impact"})
    add("shieldImpact", make_shield_impact, 3, {"category": "impact"})
    add("shieldBreak", make_shield_break, 2, {"category": "impact"})
    add("shieldRestore", make_shield_restore, 2, {"category": "player"})
    add("playerHit", make_player_hit, 2, {"category": "player"})
    add("hullCritical", make_hull_critical, 2, {"category": "warning"})
    add("asteroidBreak", make_asteroid_break, 3, {"category": "explosion"})
    # Explosionen
    add("explodeSmall", lambda v: make_explosion("small", v), 4, {"category": "explosion"})
    add("explodeMedium", lambda v: make_explosion("medium", v), 3, {"category": "explosion"})
    add("explodeLarge", lambda v: make_explosion("large", v), 3, {"category": "explosion"})
    add("explodeBoss", lambda v: make_explosion("boss_core", v), 2, {"category": "explosion"})
    add("playerDeath", make_player_death, 2, {"category": "explosion"})
    # UI / Pickups / Stinger
    add("powerup", make_powerup, 2, {"category": "ui"})
    add("upgradeOpen", make_upgrade_open, 2, {"category": "ui"})
    add("repair", make_repair, 2, {"category": "ui"})
    add("click", make_click, 3, {"category": "ui"})
    add("alarm", make_alarm, 2, {"category": "stinger"})
    add("bossPhase", make_boss_phase, 2, {"category": "stinger"})
    add("gameOver", make_game_over, 2, {"category": "stinger"})
    # Ambient Events
    add("cityClank", make_city_clank, 3, {"category": "ambient"})
    add("citySteam", make_city_steam, 2, {"category": "ambient"})
    add("citySpark", make_city_spark, 3, {"category": "ambient"})
    add("cityHorn", make_city_horn, 2, {"category": "ambient"})
    add("asteroidCreak", make_asteroid_creak, 2, {"category": "ambient"})
    add("asteroidRumble", make_asteroid_rumble, 2, {"category": "ambient"})
    add("asteroidImpact", make_asteroid_impact, 3, {"category": "ambient"})
    add("asteroidWind", make_asteroid_wind, 2, {"category": "ambient"})
    add("planetChime", make_planet_chime, 3, {"category": "ambient"})
    add("planetCall", make_planet_call, 3, {"category": "ambient"})
    add("planetPulse", make_planet_pulse, 2, {"category": "ambient"})
    add("planetFlutter", make_planet_flutter, 3, {"category": "ambient"})
    add("flak", make_flak, 3, {"category": "weapon"})
    add("empPulse", make_emp, 2, {"category": "weapon"})

    master_eq = {
        "pulse": (-7, 170, 6, 850, 0.7, 3, 4500),
        "scatter": (-3, 150, 5, 1200, 0.7, 2, 5000),
        "nova": (-5, 150, 6, 900, 0.7, 3, 4500),
        "arc": (6, 250, 9, 900, 0.8, -8, 6000),
        "rail": (-1, 150, 4, 1300, 0.7, 3, 4500),
        "lance": (0, 150, 1, 1800, 0.8, -3, 6000),
        "enemyShoot": (-2, 150, 4, 1000, 0.8, 4, 5000),
        "saucerShoot": (0, 150, 3, 1200, 0.8, 3, 5000),
        "bossShoot": (-2, 150, 5, 1000, 0.7, 3, 5000),
        "hit": (-8, 160, 5, 1100, 0.7, 7, 4500),
        "shieldImpact": (0, 150, 3, 1500, 0.8, 3, 5000),
        "shieldBreak": (-4, 150, 6, 1300, 0.7, 0, 5000),
        "shieldRestore": (0, 150, 2, 1800, 0.8, 3, 5000),
        "playerHit": (-7, 150, 7, 1300, 0.7, 3, 5000),
        "hullCritical": (3, 150, 2, 900, 0.8, 5, 5000),
        "asteroidBreak": (-4, 150, 3, 1400, 0.7, 2, 5000),
        "explodeSmall": (-5, 150, 5, 1400, 0.7, 5, 5000),
        "explodeMedium": (-5, 150, 5, 1400, 0.7, 5, 5000),
        "explodeLarge": (-5, 150, 5, 1400, 0.7, 5, 5000),
        "explodeBoss": (-5, 150, 5, 1400, 0.7, 5, 5000),
        "playerDeath": (-5, 150, 5, 1400, 0.7, 5, 5000),
        "powerup": (-4, 200, 3, 2000, 0.8, 4, 6000),
        "click": (-2, 250, -2, 2400, 0.9, 10, 4500),
        "alarm": (-3, 150, 4, 1000, 0.8, 3, 5000),
        "bossPhase": (-4, 150, 5, 1200, 0.7, 4, 5000),
        "gameOver": (-3, 150, 3, 1500, 0.7, 3, 5000),
        "upgradeOpen": (0, 150, 3, 1600, 0.7, 6, 5000),
        "repair": (-3, 150, 4, 1300, 0.7, 4, 5000),
    }
    rms_targets = {
        "pulse": -15.2, "scatter": -14.5, "lance": -14.8, "nova": -13.0, "arc": -14.8, "rail": -12.6,
        "enemyShoot": -18.0, "saucerShoot": -17.8, "bossShoot": -16.0,
        "hit": -18.0, "shieldImpact": -16.5, "shieldBreak": -13.5, "shieldRestore": -18.5,
        "playerHit": -13.2, "hullCritical": -16.5, "asteroidBreak": -14.0,
        "explodeSmall": -12.5, "explodeMedium": -11.6, "explodeLarge": -10.6, "explodeBoss": -10.0, "playerDeath": -10.6,
        "powerup": -15.8, "upgradeOpen": -19.0, "repair": -17.2, "click": -21.0,
        "alarm": -15.8, "bossPhase": -11.2, "gameOver": -12.5,
    }
    total = 0
    for name, builder, takes in [(g[0], g[1], g[2]) for g in groups]:
        clips = []
        for v in range(1, takes + 1):
            try:
                c = builder(v)
            except Exception as e:  # noqa: BLE001
                print(f"FEHLER {name} take {v}: {e}")
                raise
            if name in master_eq:
                bb, bf, md, mf, mq, ad, af = master_eq[name]
                c = finalize_sfx(tone_shape(c, bb, bf, md, mf, mq, ad, af), peak_db=-0.8, rms_target_db=rms_targets.get(name), hp_hz=25.0)
            clips.append(c)
        out(name, clips)
        total += len(clips)
        print(f"  {name}: {len(clips)} Takes, {clips[0].shape[1] / SR:.2f}s, peak {np.max(np.abs(clips[0])):.2f}, rms {db_rms(clips[0]):.1f} dB")

    os.makedirs(os.path.dirname(OUT_MANIFEST), exist_ok=True)
    if os.path.exists(OUT_MANIFEST):
        with open(OUT_MANIFEST, "r", encoding="utf-8") as f:
            old = json.load(f)
        old.setdefault("sfx", {}).update(MANIFEST["sfx"])
        old.setdefault("loops", {}).update(MANIFEST["loops"])
        old.setdefault("info", {}).update(MANIFEST["info"])
        MANIFEST_ALL = old
    else:
        MANIFEST_ALL = MANIFEST
    with open(OUT_MANIFEST, "w", encoding="utf-8") as f:
        json.dump(MANIFEST_ALL, f, indent=2)
    print(f"SFX fertig: {len(groups)} Gruppen, {total} Clips")


if __name__ == "__main__":
    main()
