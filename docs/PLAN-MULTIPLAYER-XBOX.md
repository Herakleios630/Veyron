# Festgelegter Plan: WLAN-Multiplayer & webbasierter Xbox-Port (noch nicht umgesetzt)

Status: **geplant, nicht implementiert**. Beide Vorhaben werden erst nach Abschluss der Gameplay-/Visual-Überarbeitung begonnen; dieser Plan fixiert Architektur, Rollen, Umfang und Abnahmekriterien.

## 1. WLAN-Multiplayer (je ein Android-Gerät, ein Spieler fliegt, einer am Boden)

### Festgelegte Spielform
- Zwei Android-Geräte im **selben WLAN/Hotspot**, je ein Spieler pro Gerät.
- **Rollen fest:** Host/Spieler 1 = Flugmodus (Luftziele, Arcs, Flugwaffen), Client/Spieler 2 = Bodenmodus (Türme, Panzer, Barrikaden, Bodenwaffen). Kein Moduswechsel im Co-op; Modus-Button wird zur Rollenanzeige.
- Gemeinsame Arena/Kamera, kein Splitscreen. Weiche Tether-Grenze zwischen beiden Spielern.
- **Scrolltempo an den Boden angepasst:** im Co-op `scrollBase` ca. 8,0–9,0 (statt 11,5), Bossfaktor ca. 0,8; Leveldauer bleibt 30–50 s, Gegner-`ownVz`/Spawn-Z/Beat-Abstände werden um ca. 15–25 % kompensiert. Einzelspieler bleibt unverändert bei 11,5.
- **Bosse:** geteilte Boss-HP; Phasen-Domänen bleiben (Phase I nur Boden, Phase II nur Flug, Phase III offen). Der jeweils nicht schadensfähige Spieler übernimmt Support (Flak/EMP/Schild, Eskorten abfangen) und der Boss erhält pro Phase zusätzlich ein Nebenziel für die andere Rolle (z. B. Luftdrohnen / Boden-Generator), damit beide beschäftigt bleiben. Boss-Schwachstelle (Frontkern, 2× Schaden) gilt für beide Rollen in ihrer Phase.
- **Pickups/Upgrades:** getrennte Loadouts und Upgrade-Auswahl pro Spieler; Boss-Drops je Spieler 1 Upgrade + 1 Repair (Gesamtbudget 2–4 Waffen-Drops/Level). Kapsel-Draft pausiert kurz beide (max. 8 s Auto-Pick, danach Standardauswahl); Pickups sind für beide einsammelbar, Magnet pro Spieler.
- **Leben/Score:** eigene Leben, Hülle und Combos; Game Over, wenn beide Spieler keine Leben mehr haben (der verbliebene Spieler kann weiterkämpfen). Score getrennt + gemeinsame Teamanzeige; Credits/Skins pro Gerät.
- **Balance:** Gegner-HP ×1,7–2,0, Boss-HP ×1,7–2,3, Wellendichte ×1,3–1,5; keine Friendly-Fire, keine Spieler-Spieler-Kollision.

### Technische Architektur (festgelegt)
- **Host-autoritativ, kein Lockstep:** Host simuliert die komplette Szene; Client sendet Eingaben (Joystick, Feuer, Fokus, Slot, Pause/Upgrade-Auswahl) mit 20 Hz; Host sendet Snapshots mit 15–20 Hz (Spieler, Gegner, Boss, Pickups, Enemy-Orbs/Ground-Shells kompakt binär) plus zuverlässige Ereignisse (Spawn, Kill, Explosion, Karte, Boss-Phase, Announce).
- **Client:** lokale Vorhersage für das eigene Schiff, Reconciliation mit Host; Interpolation der Gegner/Geschosse mit 80–120 ms Puffer; alle Partikel/Audio/Sound lokal aus Ereignissen; Host bestätigt Schaden/Kills.
- **Transport:** lokaler WebSocket über WLAN/Hotspot (Host-Gerät startet lokalen Server in Kotlin, Client verbindet per IP/QR-Code; binäre Frames). Kein externer Server, kein TURN; WebRTC-DataChannel bleibt optionale spätere Optimierung. Cleartext-LAN-Verbindung (`ws://`) wird per Network-Security-Config nur für lokale Adressen erlaubt.
- **Android-Berechtigungen:** `INTERNET`, `ACCESS_NETWORK_STATE`, ggf. `NEARBY_WIFI_DEVICES` (Android 13+) für Hotspot-/Netzwerkhilfe. Offline-Solo bleibt unverändert nutzbar.
- **Engine-Refactor:** `players[2]` mit Rollen und eigenem Input/HUD/Loadout; `EnemySystem`, `Hazards`, `Pickups`, `ProjectileSystem`, `Hud`, `AudioSystem` werden mehrspielerfähig; Zielsuche (nächster Spieler/Aggro) in `enemies/behaviors.ts` und `enemies/boss.ts`.
- **Lobby/Ablauf:** Host erstellt Session (4-stelliger Code + QR), Client tritt bei, Rollen bestätigen, Host wählt Level/Fortschritt; Disconnect pausiert Host, Reconnect innerhalb 30 s möglich; Fortschritt/Unlocks des Hosts; Client kann eigene freigeschaltete Level vorschlagen, falls Host sie freigeschaltet hat.
- **Nicht-Ziele:** Online-Matchmaking, Ranked, Cross-Play, Zuschauer, Chat.

### Umsetzungsphasen & Abnahme
1. **Phase M1 – Engine-Co-op lokal (2–4 Wochen):** Zwei Spieler in einer Instanz, geteilte Kamera, duales HUD, Rollen, Zielsuche, Boss-Support, Scrolltuning, Balance; Tests im Browser/Desktop mit 2 Eingaben. Abnahme: 20-minütiger Co-op-Durchlauf ohne Einzelspieler-Regression (alle bestehenden Smoke-Checks grün + neuer Co-op-Smoke).
2. **Phase M2 – Android gleiches Gerät (3–5 Tage):** 2 Bluetooth-Gamepads (Gamepad-API oder native Bridge), optional geteilte Touch-Zonen auf Tablet; Abnahme auf Medium_Phone/Tablet mit 2 Controllern.
3. **Phase M3 – WLAN zwei Geräte (2–4 Wochen):** Host-Server + Lobby/QR, Input-/Snapshot-Protokoll, Prediction/Interpolation, Reconnect, Android-Berechtigungen; Test mit 2 Geräten im selben WLAN und Hotspot. Abnahme: stabile 60 fps, Input-Latenz fühlbar < 100 ms im LAN, keine Desyncs über 30 Minuten, sauberer Disconnect.
4. **Phase M4 – Feinschliff:** Balancing, Netzwerk-Jitter, Akku/Thermal, Low-End-Qualität, Dokumentation.

Risiken: hoher Refactor-Aufwand für Einzelspieler-Annahmen, Snapshot-Bandbreite bei 520 Orb-Kugeln, Boss-Aggro/Lesbarkeit, Android-WLAN-Standby/Lifecycle, Testaufwand mit zwei echten Geräten. Gegenmaßnahmen: Host-autoritativ + Interpolation, Objekt-Caps, feste Rollen, umfangreicher Co-op-Smoke-Test.

## 2. Xbox Series X – webbasierter Port (privat, nur Planung)

### Festgelegter Weg
- **Kein nativer GDK-Port, keine Store-Veröffentlichung.** Ziel ist der bestehende Web-Build, ausgeführt im **Microsoft Edge auf Xbox Series X** (Chromium-basiert), geladen von einem lokalen LAN-Host (PC/Raspberry/Server) oder einer privaten HTTPS-Adresse im Heimnetz.
- **Voraussetzungen:** Xbox Series X mit Edge-Browser und Netzwerkzugang zum Host; kein Developer Mode zwingend nötig, solange Edge genutzt wird; keine unsignierten Pakete, kein Store. (Ein Dev-Mode-/GDK-Port bleibt Rückfalloption, falls der Browser-Weg an Gamepad/WebGL2 scheitert.)
- **Betriebsmodus:** Edge im Vollbild/Kiosk auf die Start-URL; Host liefert den Vite-Produktionsbuild inkl. Audio-Assets (37 MB) über HTTPS/WLAN; optional lokaler DNS-Name. Offline-Betrieb auf der Konsole ist nicht möglich (Host muss laufen).

### Technische Anpassungen (geplant, nicht umgesetzt)
- **Eingabe:** Gamepad-API im Xbox-Edge (Controller: linker Stick bewegen, A Feuer halten, X Moduswechsel, LB/RB Primär-Slot, Y Upgrade bestätigen, Menü Pause, B zurück); vollständige Fokus-Navigation für Titel, Shop, Level-/Loadout-Auswahl, Upgrade-/Tauschdialoge. Maus/Tastatur bleiben als Fallback.
- **UI:** Gamepad-Hinweise statt Touch/Desktop-Hinweise, größere Fokusringe, keine Portrait-/Touch-Elemente; 16:9/4K-Layout; Pause-/Gameover-Fokus.
- **Performance:** Series X ist für den Web-Build überdimensioniert; Ziel 4K/60 (120 Hz und HDR optional über Browser/Display), Qualitätsstufe HOCH, VRR. Ladezeit der MP3-/OGG-Assets über LAN optimieren (Preload, HTTP-Caching).
- **Kompatibilitätstest zuerst:** Kurzer Spike auf der Konsole: WebGL2/Three.js, Gamepad-API, AudioContext/MP3-Dekodierung, Vollbild, Performance, Netzwerk. Erst danach weitere Anpassungen.
- **Rückfallebenen:** Falls Xbox-Edge Gamepad/WebGL2 nicht ausreichend unterstützt → Xbox Dev-Mode mit UWP/WebView-Wrapper testen; falls auch das scheitert → nativer GDK-Port separat bewerten (nicht Teil dieses Plans).

### Umsetzungsphasen & Abnahme
1. **Phase X1 – Konsolen-Spike (1–2 Tage):** Web-Build im LAN starten, auf Xbox-Edge öffnen, WebGL2, Controller-API, Audio, FPS und Vollbild prüfen; Ergebnis dokumentieren (Go/No-Go).
2. **Phase X2 – Gamepad- & Kiosk-Layer (3–5 Tage):** Gamepad-Mapping, Fokus-Navigation, UI-Umschaltung, Kiosk-/Start-URL, LAN-Host-Anleitung.
3. **Phase X3 – Privatbetrieb (1–2 Tage):** Host-Setup, HTTPS/Startskript, Tests mit Controller, Qualitätsprofil, Abnahme: kompletter Welt-1-Durchlauf mit Controller, 60 fps, Audio und Speichern (LocalStorage im Edge-Profil).

Risiken: Gamepad-API im Xbox-Edge ggf. eingeschränkt, Browser-Neustarts/Fokus, kein Offline-Start, Host-Abhängigkeit, LocalStorage-Verhalten im Edge-Profil. Daher zuerst X1-Spike; keine Änderungen am Spielcode, bis dieser Spike bestanden ist.
