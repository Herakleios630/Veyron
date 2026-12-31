"""Rendert alle Veyron-SFX als hochwertige, mehrschichtige OGG-Dateien.

Aufruf:  python tools/audio/build_sfx.py
Ausgabe: public/audio/sfx/*.ogg + public/audio/manifest.json (SFX-Teil)
Die eigentlichen Klangerzeuger liegen nach Kategorien getrennt unter tools/audio/sfx/.
"""
from __future__ import annotations

import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from dsp import SR, db_rms, finalize_sfx, tone_shape, write_ogg  # noqa: E402
from sfx.weapons import make_pulse, make_scatter, make_lance, make_nova, make_arc, make_rail, make_flak, make_emp  # noqa: E402
from sfx.combat import (  # noqa: E402
    make_enemy_shoot, make_saucer_shoot, make_boss_shoot, make_hit, make_shield_impact, make_shield_break,
    make_shield_restore, make_player_hit, make_hull_critical, make_asteroid_break, make_explosion,
    make_player_death, make_powerup, make_upgrade_open, make_repair, make_click, make_alarm, make_boss_phase,
    make_game_over,
)
from sfx.ambient import (  # noqa: E402
    make_city_clank, make_city_steam, make_city_spark, make_city_horn, make_asteroid_creak,
    make_asteroid_rumble, make_asteroid_impact, make_asteroid_wind, make_planet_chime, make_planet_call,
    make_planet_pulse, make_planet_flutter,
)

OUT_SFX = os.path.join("public", "audio", "sfx")
OUT_MANIFEST = os.path.join("public", "audio", "manifest.json")
os.makedirs(OUT_SFX, exist_ok=True)

MANIFEST: dict = {"sfx": {}, "loops": {}, "info": {}}


def out(name: str, takes: list[np.ndarray], meta: dict | None = None) -> None:
    files = []
    for i, clip in enumerate(takes):
        write_ogg(os.path.join(OUT_SFX, f"{name}_{i + 1}.ogg"), clip, quality=0.62)
        files.append(f"audio/sfx/{name}_{i + 1}.ogg")
    MANIFEST["sfx"][name] = files
    if meta:
        MANIFEST["info"][name] = meta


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
