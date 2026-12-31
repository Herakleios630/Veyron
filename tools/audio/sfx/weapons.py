"""Waffen-SFX (Primaerwaffen, Flak, EMP)."""
from __future__ import annotations

import numpy as np

from dsp import *  # noqa: F401,F403
from .helpers import *  # noqa: F401,F403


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

