"""Gegner-/Spieler-/Explosions-/UI-Stinger-SFX."""
from __future__ import annotations

import numpy as np

from dsp import *  # noqa: F401,F403
from .helpers import *  # noqa: F401,F403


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


