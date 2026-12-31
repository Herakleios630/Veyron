# VEYRON

**Veyron** ist eine moderne Neuinterpretation des C64-/PC-Klassikers **XENON** (The Bitmap Brothers, 1988) als vertikaler Shoot-’em-up – mit einer kompletten Kampagne aus **10 Welten × 10 Leveln = 100 Leveln**, einem **Mini-Boss am Ende jedes Levels 1–9**, einem **Welt-Endboss in jedem Level 10** und einem finalen Kampagnenboss. Die erste Welt – **Iron Frontier / Xenon-Stadt** – ist bewusst eine Retro-Hommage an das Original: blaue, genietete Metallplatten, graue Straßen und Octagon-Pads mit Kuppeln und Schächten, gelb-orange Dart-Jäger, graue Stahlgleiter, Chrom-Logo und ein Stahl-/Amber-HUD. Darunter steckt eine moderne Engine: PBR-Materialien, planare Reflexionen, Bloom, volumetrisches Licht, Color Grading und eine adaptive Qualitäts-/Performance-Pipeline.

Spielerisch bietet Veyron **6 Primärwaffen bis MK X** und **6 Sekundärsysteme** (Zielraketen, Flak-Geschütz, Begleitdrohnen, Phasenschild, Nano-Reparatur, EMP-Impuls). Es gibt **keine Waffenauswahl im Titelmenü**: Jeder Run beginnt mit **1 zufälligen Kern-Primärwaffe und 1 zufälligen Kern-Sekundärwaffe**; die übrigen Slots bis **3/3** sind frei. Waffen und Ausbaustufen kommen ausschließlich über **Upgrade-Kapseln** aus dem Spiel: Jede Kapsel bietet drei zufällige Karten – Ausbau einer Waffe (Waffenlevel +1) oder eine neue Waffe. Bei freien Slots wird die neue Waffe direkt angelegt; bist du bereits bei **3/3**, wird daraus ein **Waffentausch**: Du wählst aus, welche deiner drei alten Waffen (samt angezeigter Stufe) gegen die neue getauscht wird. So bleibt jeder Run anders, ohne dass du vor dem Start etwas konfigurierst. Jedes der zehn Level einer Welt dauert vor dem Boss etwa so lange wie früher der Weg zum Zwischenboss (30 s + 2 s pro Welt) und endet mit einem Boss. Jede Waffe hat ab MK II eigene **Level-Perks** (Krit, Markierung, Verlangsamung, Kill-Rush, Panzerbrecher, Splitter, Ketten-Fokus …) statt nur höherer Zahlen; das **Flak-Geschütz** baut ab MK II einen CIWS-Abfangschirm gegen gegnerische Projektile auf. Kleine Pickups liefern Leben, Schildladungen, Reparatur sowie **Credits** und Punkte; Credits gibt es zusätzlich am Ende jedes Levels und im **Shop** für Schiff-Lackierungen. Die Level-Auswahl erscheint im Menü erst, nachdem du Level freigeschaltet hast; beim ersten Start geht es zwingend mit **Welt 1, Level 1** los.

Das **HUD ist auf ein Minimum reduziert**: Score mit Kombo, Bestwert und Credits kompakt oben links, Welt/Level/Zone und zehn Level-Pips oben mittig, Hülle/Schild/Leben und winzige Sekundär-Chips oben rechts. Die Primärwaffen-Auswahl ist kein breites Dock mehr, sondern ein einzelner kompakter **Waffen-Umschalter** am unteren Bildschirmrand (Desktop unten mittig; Touch quer am unteren Rand links neben dem Pause-Knopf; Hochformat unten rechts oberhalb des Feuerknopfs), der per Klick/Tap weiterschaltet und die belegten von drei Slots als kleine Pips zeigt. Die Kombo ist in das Score-Feld integriert und verdeckt kein Spielfeld mehr. Dazu kommen kurze, dichte Level (~30–32 s + 2 s pro Welt plus Bossphase), mehr kleine Pickups, seltene Waffen-Kapseln (2–3 pro Level), Touch-Steuerung mit virtuellem Joystick + Feuerknopf, Hoch- und Querformat sowie eine komplett gebackene Audio-Engine mit 117 OGG-Soundclips und 12 Endlos-Loops.

Gebaut mit **TypeScript**, **Three.js** und **Vite**. Alle Modelle und Texturen werden zur Laufzeit prozedural erzeugt; die Audio-Assets werden offline mit Python-DSP gebacken und als OGG Vorbis in die App gebündelt. Es werden keine Original-Assets des Klassikers verwendet. Repository: <https://github.com/Herakleios630/Veyron>

![Titelbild](docs/screenshots/title.png)

| Gameplay (Welt 1, Start mit 1/1 + freien Slots) | Waffentausch bei 3/3: alte Waffe wählen |
| --- | --- |
| ![Gameplay](docs/screenshots/action.png) | ![Waffentausch](docs/screenshots/swap.png) |

| Upgrade-Kapsel: Ausbau oder neue Waffe | Shop: Schiff-Skins für Credits |
| --- | --- |
| ![Upgrade](docs/screenshots/upgrade.png) | ![Shop](docs/screenshots/shop.png) |

| Mini-Boss am Levelende (jedes Level 1–9) | Welt 2: Crimson Dunes |
| --- | --- |
| ![Mini-Boss](docs/screenshots/miniboss.png) | ![Crimson Dunes](docs/screenshots/world2.png) |

| Welten-Auswahl (anfangs gesperrt) |
| --- |
| ![Welten](docs/screenshots/worlds.png) |

| Touch: Gameplay (Querformat) | Touch: Bossleiste im Querformat |
| --- | --- |
| ![Touch-Gameplay](docs/screenshots/touch-landscape.png) | ![Touch-Boss](docs/screenshots/touch-landscape-boss.png) |

| Hochformat: Titel | Hochformat: Gameplay |
| --- | --- |
| ![Portrait-Titel](docs/screenshots/portrait-title.png) | ![Portrait-Gameplay](docs/screenshots/portrait-action.png) |

| Hochformat: Boss |
| --- |
| ![Portrait-Boss](docs/screenshots/portrait-boss.png) |

| Android (Release-APK, frischer Start) | Android-Gameplay (Release-APK) |
| --- | --- |
| ![Android-Titel](docs/screenshots/android-title.png) | ![Android-Gameplay](docs/screenshots/android-action.png) |

## Schnellstart

Voraussetzungen: Node.js ≥ 20.19 (entwickelt mit Node 24) und ein aktueller Browser mit WebGL 2.

```bash
npm install
npm run dev        # http://127.0.0.1:5173/
```

Weitere Skripte:

```bash
npm run build           # TypeScript-Check + Produktions-Build nach dist/
npm run preview         # Produktions-Build lokal ausliefern
npm run typecheck       # nur tsc --noEmit
npm run smoke           # E2E-Smoke-Test (151 Checks, startet eigenen Vite-Server)
npm run android:sync    # Web-Build + Sync der Assets ins Android-Projekt
npm run android:debug   # ... und Debug-APK bauen
npm run android:release # ... und Release-APK bauen
```

Der Smoke-Test benötigt einen lokalen Chrome, Chromium oder Edge. Der Pfad kann über `CHROME_PATH` gesetzt werden; mit `SMOKE_URL` kann ein bereits laufender Server verwendet werden.

## Versionierung

Aktueller Build: **1.1.0** (Anzeige im Pause-Menü unten, `debugState().version`, Android `versionName`).

- **Single Source of Truth:** `package.json` (`version`) wird in `vite.config.ts` als `__APP_VERSION__` ins Bundle eingesetzt und in `src/main.ts` in alle `[data-build-version]`-Elemente geschrieben.
- **Android:** `app/build.gradle.kts` nutzt `appVersionName` für `versionName` und die APK-Dateinamen (`Veyron-<version>-debug/release.apk`). `versionCode` folgt dem Schema `major * 10000 + minor * 100 + patch` (1.1.0 → `10100`), damit Updates monoton bleiben.
- **Release-Ablauf:** Version in `package.json` und `app/build.gradle.kts` (`appVersionName`, `versionCode`) gemeinsam erhöhen, `npm run smoke`, APK bauen, `README.md`-Version aktualisieren, committen und Tag `v<version>` pushen. Minor-Builds erhalten `+1` in der Minor-Stelle (1.0.3 → 1.1.0), größere Umbauten eine neue Major-Version.

## Android-Version

Die Android-App ist ein schlanker, offlinefähiger WebView-Wrapper: Der Vite-Produktionsbuild wird nach `app/src/main/assets/www` gebündelt und über eine lokale virtuelle `https://appassets.androidplatform.net/`-Origin ausgeliefert. Die App deklariert **keine Internet-Berechtigung** und lädt keine externen Ressourcen.

- **Hoch- & Querformat:** `sensor` – die App startet im Hochformat und wechselt beim Drehen live ins Querformat (bzw. zurück), ohne Neustart und ohne Zustandsverlust. Ausgeblendete Systemleisten, Keep-Screen-On und Padding für Display-Cutouts/Notches.
- **Touch-Steuerung:** linker Bildschirmbereich = dynamischer **virtueller Joystick**, rechter Bereich = **Feuerknopf** (halten), Pause-Button mittig unten. Mehrfingergesten (Joystick + Feuer gleichzeitig) werden unterstützt; der Waffen-Umschalter, Overlays, Upgrade-Karten, die Zielauswahl beim Waffentausch und der Shop werden angetippt. Die Web-Oberfläche erkennt Touch-Geräte automatisch (`pointer: coarse`) und tauscht Tastatur-Hinweise gegen Touch-Karten aus.
- **Kompaktes HUD:** oben Score + Bestwert + Credits (Kombo erscheint klein darunter, sobald sie läuft), mittig Welt/Level/Zone mit Level-Pips, rechts Hülle/Schild/Leben plus winzige Sekundär-Chips (`FREI` für offene Slots). Die Primärwaffen-Auswahl ist ein einzelner kompakter Umschalter (Symbol, Kürzel, Stufe, 3 Slot-Pips): im Querformat unten am Rand links neben dem Pause-Knopf, im Hochformat unten rechts oberhalb des Feuerknopfs – ohne Überschneidung mit Joystick, Feuerknopf oder Pause. Die Bossleiste erscheint kompakt unter dem oberen HUD.
- **Performance:** Die App meldet über die Host-Bridge `isLowRamDevice()`; zusammen mit GPU-/Kern-/RAM-Heuristiken wählt das Spiel automatisch die Qualitätsstufe (auf dem Emulator `NIEDRIG` mit Direct-Render). Die Renderauflösung passt sich zur Laufzeit an; im Pause-Menü kann die Grafikstufe manuell umgeschaltet werden (`AUTO → HOCH → MITTEL → NIEDRIG`).
- **Zurück-Taste:** im Spiel → Pause, in der Pause → Titel, im Game Over → Titel, im Titel → App beenden; im Upgrade-Menü wird sie bewusst ignoriert. Das Pause-Menü bietet zusätzlich „ZUM TITEL“.
- **Lifecycle:** Bei Home/App-Wechsel pausiert das Spiel, der WebView wird angehalten und der WebAudio-Kontext suspendiert. Beim Zurückkehren wird der Ton wieder aufgenommen, das Spiel bleibt bewusst pausiert.
- **Audio:** Volle Veyron-Audio-Engine auch im WebView: gebackene OGG-Assets (42 SFX-Banken, 117 Clips, 12 Endlos-Loops), Bus-Mixing, Ducking, Engine-/Warnungs-Layer, Zonen-Ambience und adaptive Musik (siehe „Audio-Engine“).
- **App-Icon:** Adaptives Veyron-Emblem – Chrom-V mit orange glühendem Energie-Kern auf dunkelblauem, gerastertem Xenon-Plattenhintergrund (`app/src/main/res/drawable/ic_launcher_foreground.xml` + `ic_launcher_background.xml`).
- **Paket:** `de.veyron.app`, App-Name **Veyron**, minSdk 26, targetSdk 37, Version **1.1.0** (versionCode 10100).
- **Signierung:** Die Release-APK wird mit dem lokalen Debug-Keystore signiert und ist für Sideloading gedacht, nicht für eine Play-Store-Veröffentlichung.

### Android bauen & installieren

Voraussetzungen: JDK 17, Android SDK (compileSdk 37, Build-Tools 36+) und eine `local.properties` mit `sdk.dir=...`.

```bash
npm run android:sync      # Web-Build + Assets nach app/src/main/assets/www
npm run android:debug     # Debug-APK bauen
npm run android:release   # Release-APK bauen
```

Alternativ nach dem Sync direkt mit Gradle (Windows):

```bat
.\gradlew.bat --no-daemon -Dkotlin.compiler.execution.strategy=in-process assembleDebug assembleRelease
```

APK-Ausgabe:

- `app/build/outputs/apk/debug/Veyron-1.1.0-debug.apk`
- `app/build/outputs/apk/release/Veyron-1.1.0-release.apk`

Installation auf einem Gerät mit USB-Debugging:

```bash
adb install -r app/build/outputs/apk/release/Veyron-1.1.0-release.apk
```

Hinweis: Auf älteren Geräten im Pause-Menü unter „GRAFIK“ ggf. auf `NIEDRIG` stellen – `AUTO` erledigt das normalerweise selbst.

## Steuerung

| Eingabe | Funktion |
| --- | --- |
| `W` `A` `S` `D` oder Pfeiltasten | Bewegen (X/Z-Ebene) |
| `Leertaste` oder `J` halten | Feuern (aktive Primärwaffe) |
| Maus: gedrückt halten und ziehen | Desktop-Maussteuerung: Schiff folgt dem Zeiger und feuert automatisch |
| `1` `2` `3` im Spiel | Belegten Primär-Slot 1/2/3 direkt wechseln (auch per Klick/Tap auf das untere Dock; freie Slots sind gesperrt) |
| `Q` / `E` | Primär-Slot nach links/rechts durchwechseln |
| Klick/Tap auf Waffen-Umschalter | Belegte Primär-Slots zyklisch durchwechseln |
| `Shift` halten | Präzisionsflug (langsamere, feinere Bewegung) |
| Touch links: Joystick | Virtueller Joystick im linken Bildschirmbereich – bewegt das Schiff relativ |
| Touch rechts: Feuerknopf (halten) | Feuert die aktive Primärwaffe; Multitouch mit Joystick |
| Touch: Waffen-Umschalter / Karten antippen | Primärwaffe zyklisch wechseln; Upgrade, Level oder Shop-Einträge antippen |
| Titel: **SHOP** | Hangar öffnen: Schiff-Skins mit Credits kaufen/ausrüsten (jederzeit, auch ohne Fortschritt) |
| `1` `2` `3` im Upgrade-Menü | Upgrade-Karte auswählen (alternativ Karte anklicken/antippen) |
| `1` `2` `3` im Waffentausch-Dialog | Alte Waffe aus Slot 1/2/3 wählen, die gegen die neue getauscht wird |
| `Esc` / `Backspace` im Waffentausch-Dialog | Tausch abbrechen und zu den 3 Karten zurückkehren |
| `P`, `Esc` oder Pause-Button | Pause / Fortsetzen bzw. Pause-Menü (auf Touch mittig unten) |
| Android-Zurück-Taste | Pause öffnen, aus Pause zum Titel, aus Game Over zum Titel, im Titel App beenden |
| `M` | Ton an/aus (wird gespeichert) |
| Pause-Menü → **GRAFIK** | `AUTO → HOCH → MITTEL → NIEDRIG` (wird gespeichert) |
| `Enter` | Start, Retry, Pause fortsetzen; fokussierte Upgrade-Karte bestätigen |
| `Tab` + `Enter`/`Leertaste` | Buttons und Karten per Tastatur bedienen |

Das Spiel unterstützt **Hoch- und Querformat**. Im Hochformat rückt die Kamera höher/weiter zurück, der Spielbereich wird schmaler (`fieldHalfWidth` ca. 9,3 statt 11,8) und das HUD wechselt in ein kompaktes dreizeiliges Layout (Score/Status, Welt/Level, Bossleiste); der Waffen-Umschalter sitzt unten rechts über dem Feuerknopf. Das Titel-Overlay zeigt beim ersten Start **EINSATZ STARTEN** und **SHOP**; **WELT WÄHLEN** erscheint erst, sobald mindestens ein Level über Welt 1, Level 1 hinaus freigeschaltet ist.

## Kampagne: 10 Welten × 10 Level

Jede Welt besteht aus 10 Leveln. **Jedes Level endet mit einem Boss:** Die Level 1–9 schließen mit dem Mini-Boss der Welt ab, **Level 10 mit dem Welt-Endboss** (das frühere Level-5-Schema gilt damit für alle Level). Nach dem Weltboss steigt man automatisch in Welt + 1, Level 1 auf; nach Level 100 (Omega Prime) endet die Kampagne mit Sieg und einem frischen Zyklus auf Welt 1.

| # | Welt | Mini-Boss (Lv 1–9) | Welt-Endboss (Lv 10) | Setting / Audio-Zone | Hülle / Feuer / Tempo |
| --- | --- | --- | --- | --- | --- |
| 1 | **IRON FRONTIER** | IRON CRUSHER | STEEL TYRANT | Xenon-Stadt (city) | ×1,00 / ×1,00 / ×1,00 |
| 2 | **CRIMSON DUNES** | DUNE DEVOURER | DESERT LEVIATHAN | Asteroiden, Mond (asteroid) | ×1,45 / ×1,03 / ×1,03 |
| 3 | **NEON MEGACITY** | SENTINEL X | CYBER OVERLORD | Stadt, Neon (city) | ×2,00 / ×1,06 / ×1,06 |
| 4 | **TOXIC ABYSS** | BIO EXPERIMENT 7 | PLAGUE MOTHER | Alienwelt (planet) | ×2,65 / ×1,09 / ×1,09 |
| 5 | **FROZEN DOMINION** | FROST SENTINEL | FROST TITAN | Alienwelt + Ringplanet (planet) | ×3,35 / ×1,11 / ×1,11 |
| 6 | **OCEANIC DEPTHS** | DEEP HUNTER | MECHANICAL KRAKEN | Alienwelt + Mond (planet) | ×4,10 / ×1,13 / ×1,13 |
| 7 | **BIOFORGE** | BIO COLOSSUS | THE LIVING MACHINE | Alienwelt (planet) | ×4,90 / ×1,15 / ×1,15 |
| 8 | **VOID ARMADA** | WAR CRUISER | VOID DREADNOUGHT | Asteroiden, Mond (asteroid) | ×5,70 / ×1,17 / ×1,17 |
| 9 | **QUANTUM RIFT** | PHASE GUARDIAN | QUANTUM ENTITY | Stadt + Ringplanet (city) | ×6,50 / ×1,19 / ×1,19 |
| 10 | **OMEGA PRIME** | OMEGA GUARDIAN | OMEGA PRIME | Stadt + Ringplanet (city) | ×7,30 / ×1,22 / ×1,22 |

**Level-Länge:** Alle 10 Level einer Welt dauern vor dem Boss `30 + Welt·2 + ((Level−1) mod 3)` Sekunden – also 30–32 s in Welt 1 und 48–50 s in Welt 10, „ungefähr so lang wie früher der Weg bis zum Zwischenboss (Level 5)“. Danach folgt der Bosskampf. Gegner kommen über Roster-basierte Beats (Darts, Lancer, Mantas, Saucer, Asteroiden je Welt gewichtet), die Dichte steigt zur Levelmitte hin an. Weil die Level kürzer sind, fühlt sich jeder einzelne Durchgang dichter und bosslastiger an.

**Bosse:** Mini-Bosse erscheinen in jedem Level 1–9, haben 2 Phasen (Phasenwechsel bei 50 % Hülle), Skalierung 0,72, HP `12.000 × (0,48 + 0,06·Welt + (Level−1)·0,032)` sowie ein reduziertes Angriffsset (weniger Fächer/Salven, langsamere Spirale, kleinere Eskorten). Welt-Endbosse in Level 10 haben 3 Phasen und HP `12.000 × (0,9 + 0,16·Welt)`; Angriffsdichte und Phasensprünge sind begrenzt (maximal +1 Phase pro Treffer). Phasenwechsel löschen feindliche Projektile, lösen eine Schockwelle aus und werden angekündigt; bei 0 Hülle folgt eine kurze Selbstzerstörung mit Slow-Motion.

**Freischaltung & Level-Auswahl:** Ein frischer Spielstand startet auf **Welt 1, Level 1**; die Level-Auswahl (`WELT WÄHLEN`) ist im Titelmenü verborgen, solange nichts weiter freigeschaltet ist. Beim Abschluss von Level N wird Level N+1 freigeschaltet, beim Abschluss von Level 10 die nächste Welt ab Level 1. Alle Level früherer Welten sowie das aktuelle Freischaltungs-Level sind wählbar; gesperrte Level und Welten sind in der Übersicht ausgegraut und nicht anklickbar. Nach dem Kampagnensieg (Level 100) wird der Fortschritt auf Welt 1, Level 1 zurückgesetzt, alle 100 Level bleiben aber dauerhaft für die Level-Auswahl freigeschaltet. `veyron-progress-v1` speichert `{ world, level, unlockedWorld, unlockedLevel }`; alte Spielstände ohne Freischaltungsfelder werden aus dem bisherigen Fortschritt migriert. Es gibt bewusst **keine** persistente Loadout-/Build-Datei: Jeder Start eines Runs (Titel-Start, Retry, Levelwahl) beginnt frisch mit ausgelosten Slots und Welten-Baseline; innerhalb eines Runs bleibt der Build über die Level hinweg erhalten.

## Spielmechaniken

### Bewegung, Schießen, Kollisionen

- Der Interzeptor bewegt sich in einem Korridor von `x ∈ [-11,8; 11,8]` und `z ∈ [-8,6; 5,4]`; die Kamera folgt horizontal mit sanfter Parallaxe.
- Kollisionen laufen in der X/Z-Spielebene: Spieler-Bolzen gegen Gegner, Gegner-Plasma gegen den Spieler (Hit-Radius 0,42 + Orb-Radius), Rumpf gegen Gegner, Pickups (Radius 1,5, Magnet ab 5,2).
- Schaden: 18 (Gegner-Bullet), 24 (Rumpf), 42 (Boss-Rumpf). Nach einem Hüllentreffer: 1,7 s Unverwundbarkeit. **Schildabsorb** gewährt 0,7 s Unverwundbarkeit; ein Schild-Ram zerstört Gegner **nicht** sofort, sondern verursacht nur 32 Schaden (gegen Manta/Lancer/Saucer also kein Instant-Kill).
- Startwerte: 3 Leben, 100 Hülle. Respawn nach 1,35 s bei `(0, 2)` mit 3 s Unverwundbarkeit; nur die **aktive** Primärwaffe verliert eine Stufe (Minimum MK I), alle übrigen Werte bleiben.

### Loadout: Start 1+1, Ausbau bis 3/3, danach Waffentausch (kein Menü-Loadout)

- **Run-Start:** Jeder Run beginnt mit genau **1 Primärwaffe** (zufällig aus `Puls-Kanone / Streufeuer / Laser-Lanze`) und **1 Sekundärsystem** (zufällig aus `Zielraketen / Begleitdrohnen / Phasenschild`). Die übrigen zwei Primär- und zwei Sekundär-Slots sind frei (`FREI`) und werden im HUD gedimmt angezeigt. Das Startniveau folgt der Welt: Primär `min(10, 1 + Welt)`, Sekundär `min(Max, 1 + floor(Welt/2))`, Overdrive `min(5, floor((Welt+1)/2))`, Panzerung `min(4, floor(Welt/3))`. Beispiel Welt 1: beide Startwaffen Stufe 1, alles andere 0.
- **Primär:** Insgesamt 3 Slots. Mit `1`/`2`/`3`, `Q`/`E` oder Klick/Tap auf das **untere Dock** wird zwischen belegten Slots gewechselt – kein Austausch, kein Verlust. Freie Slots sind deaktiviert und werden von `Q`/`E` übersprungen.
- **Sekundär:** Insgesamt 3 Slots, alle belegten Systeme sind **immer aktiv** und behalten ihre eigene Stufe. Raketen, Flak, EMP und Drohnen feuern automatisch; Schild und Nano wirken passiv. Die kleinen Chips oben rechts zeigen Symbol, Kürzel und Stufe; freie Slots stehen als `FREI` da.
- **Upgrade-Kapsel (Kartenwahl, zufällig):** Jede Kapsel zeigt drei Karten:
  1. **Primärwahl:** zufällig gewichtet entweder Ausbau einer ausgerüsteten Primärwaffe (aktive Waffe doppelt gewichtet) oder eine **neue/zurückgeholte Primärwaffe**.
  2. **Sekundärwahl:** analog für Sekundärsysteme (Ausbau oder neue/zurückgeholte Sekundärwaffe).
  3. Dritte Karte zufällig aus verbleibenden Waffenkarten, Feuerleitung, Panzerung, Reparatur oder Bonus.
  Ausbau-Karten erhöhen die Waffenstufe um 1 (bis MK X bzw. System-Maximum). Waffenkarten sind mit `NEUE PRIMÄRWAFFE / NEUE SEKUNDÄRWAFFE / WAFFE ZURÜCKHOLEN / SYSTEM ZURÜCKHOLEN` beschriftet.
- **Freier Slot (< 3/3):** Eine neue Waffe wird direkt in den nächsten freien Slot gelegt; Primärwaffen werden dabei automatisch aktiv, damit du sie sofort ausprobieren kannst. Es gibt keinen Tauschdialog, solange ein Slot frei ist.
- **3/3 → Waffentausch mit Zielauswahl:** Ist die Kategorie voll (3 Primär- bzw. 3 Sekundär-Slots belegt), wird eine neue Waffenkarte als `WAFFENTAUSCH` angeboten. Nach Auswahl der Karte öffnet sich der Tauschdialog: Er listet alle drei alten Waffen mit Symbol, Name und aktueller Stufe sowie die neue Waffe. Mit `1`/`2`/`3`, Klick oder Tap wählst du, welche alte Waffe gegen die neue getauscht wird; `Esc`/`Backspace` oder „ZURÜCK ZU DEN KARTEN“ bricht ab. Die neue Waffe übernimmt den gewählten Slot (bei Primär wird sie aktiv), die anderen Slots bleiben unverändert. Die ersetzte Waffe behält ihre Stufe im Hintergrund und kann später zurückgeholt werden; neue Waffen starten auf dem Welten-Baseline-Niveau, früher genutzte auf ihrer gespeicherten Stufe.
- **Kein Snowball über Runs:** Es wird nur der Kampagnenfortschritt gespeichert, nie das Loadout oder der Build. Jeder neue Run startet mit 1+1 und Welten-Baseline.

**Primärwaffen (6 × MK I–X): Identität & Level-Perks (1.1.0)**

Jede Waffe entwickelt sich nicht mehr nur über Schaden und Bolzenzahl: Ab MK II kommen **Verhaltens-Perks** dazu. Gemeinsame Statuswirkungen: **Markierung** erhöht allen Schaden auf das Ziel um 20 % (nur Auffrischung, kein Stapeln), **Verlangsamung** bremst reguläre Gegner (Standardfaktor 0,45; Bosse immun), **Krit** multipliziert den Direkttreffer, **Execute** wirkt unter 35 % Gegnerhülle, **Panzerbrecher** nur gegen Bosse, **Nahkampf-Bonus** innerhalb von 9 Einheiten. Rohwerte bleiben in einem engen Band; die Perks liefern den Spaß.

| Waffe | Identität | Level-Meilensteine (implementiert) |
| --- | --- | --- |
| **Puls-Kanone** | Feuerleitstand: präzise, markiert, kritisch | MK II–IV: Krit 8 → 12 % · MK V: **Markierung 1,6 s** + Krit 16 % · MK VI: Mark 2,0 s, Krit 20 % · MK VII: Impuls-Splitter (Splash 0,7 m) · MK VIII: Splash 0,8 m, Mark 2,2 s, Krit 22 % · MK IX: **Durchschlag 1**, Mark 2,4 s, Krit 24 % · MK X: Splash 0,9 m, Mark 2,8 s, Krit 28 % |
| **Streufeuer** | Nahkampf-Raserei mit Kill-Rush | MK II–IV: Nahkampf +30/+30/+40 % · MK V: **Kill-Rush 1,5 s** (Feuerrate ×0,78) · MK VI: Splash 0,6 m, Nahkampf +45 % · MK VII: Nahkampf +50 % · MK VIII: Splash 0,7 m, Kill-Rush 1,8 s, +55 % · MK IX: Splash 0,8 m, **Durchschlag 1**, +60 % · MK X: Splash 0,9 m, Krit 15 %, Kill-Rush 2,2 s |
| **Laser-Lanze** | Linien-Schneise mit Durchschlags-Rampe | MK II–III: **Durchschlags-Rampe +15 %** pro getroffenem Ziel · MK IV: Markierung 2,0 s, Rampe +18 % · MK V: Mark 2,2 s, Rampe +20 %, längerer Strahl · MK VI: **Durchschlag 3**, Mark 2,4 s, Krit 12 %, Rampe +22 % · MK VII: Rampe +24 %, Krit 15 % · MK VIII: **Durchschlag 4**, Mark 3,0 s, Krit 18 %, Rampe +28 % · MK IX: Rampe +30 %, Mark 3,2 s, Krit 20 % · MK X: **Durchschlag 5**, Mark 3,5 s, Krit 22 %, Rampe +35 % |
| **Nova-Werfer** | Kontrollzone: Slow, Splitter, Projektil-Druckwelle | MK II–III: **Verlangsamung 0,8 s** · MK IV: Slow 1,0 s, **Projektil-Druckwelle 45 %** des Splash-Radius · MK V: Slow 1,0 s · MK VI: Slow 1,1 s, Druckwelle 50 %, **3 Splitter** (40 % Schaden, Splash 1,0 m) · MK VII: Slow 1,2 s, 4 Splitter · MK VIII: Slow 1,4 s, Druckwelle 60 %, 4 Splitter (Splash 1,2 m) · MK IX: 5 Splitter · MK X: Slow 1,6 s, Druckwelle 70 %, 5 Splitter (Splash 1,3 m) |
| **Kettenblitz** | Gewitterkette mit Slow & Falloff | MK II: **Slow 0,35 s** · MK III: Ketten-Fokus (Falloff 0,75) · MK IV: 2 Bolzen, Falloff 0,78 · MK V: Slow 0,40 s, Falloff 0,82 · MK VI: **3 Sprünge**, Slow 0,45 s, Falloff 0,85 · MK VII: Slow 0,50 s, Falloff 0,85 · MK VIII: 4 Sprünge, Slow 0,55 s, Falloff 0,88 · MK IX: 3 Bolzen, Slow 0,60 s, Falloff 0,90 · MK X: **5 Sprünge**, Slow 0,70 s, **Markierung 2,0 s**, Falloff 0,92 |
| **Massentreiber** | Präzisionsbrecher gegen Bosse | MK I–II: Krit 10–15 % (×2,25) · MK III: **Panzerbrecher +25 %**, Durchschlag 3 · MK IV: Krit 18 % (×2,5), Mark 2,5 s · MK V: Panzerbrecher +30 %, **Execute +40 %** · MK VI: Mark 3,0 s, Panzerbrecher +35 % · MK VII: **Dublette** (2 Schüsse, je 66–78 Schaden, langsamer, Durchschlag 4) · MK VIII: Krit 24 %, +35 % · MK IX: **Durchschlag 5**, Panzerbrecher +40 %, Mark 3,2 s · MK X: Krit 26 % (×2,5), Panzerbrecher +40 %, Execute +50 %, Mark 3,5 s |

**Sekundärsysteme (6, max. Stufe je System, immer aktiv)**

| System | Max | Wirkung & Level-Meilensteine (implementiert) |
| --- | --- | --- |
| **Zielraketen** | MK VI | Salve 1/2/2/2/3/4 (Salven ab MK VI mit 4 Raketen), Schaden 26/24/25/27/28/29, Intervall 1,95→1,15 s, Splash 2,0→3,0 m. Ab **MK III Multi-Ziel** (jede Rakete sucht ein anderes Ziel), ab **MK IV Brandkopf-Markierung** (2,5–3,0 s). |
| **Flak-Geschütz** | MK VI | **CIWS-Punktverteidigung + Flächenschaden.** Hauptgeschütz: 2–4 Granaten, 9–20 Schaden, Radius 1,8–2,55 m, Intervall 1,50–0,98 s; bei Bedrohungen stattdessen Luftbursts auf Abfangpunkte (60 % Schaden). Jede Detonation löscht feindliche Projektile im Abfangradius (1,2 / 1,95 / 2,2 / 2,4 / 2,7 / 3,2 m). Ab **MK II** zusätzlich CIWS (Intervall 0,70→0,30 s, Radius 1,35→2,3 m, Reichweite 10,5→17 m, Zeitziel 0,65→1,15 s), ab **MK III Annäherungszünder**, ab **MK IV Markierung 2,0–3,0 s**, ab **MK VI 2 CIWS-Schüsse** pro Takt. CIWS-Schaden 50 %; Bedrohungsscan prüft nur Projektile auf Kollisionskurs (engster Vorbeiflug im Schiffsbreiten-Fenster). |
| **Begleitdrohnen** | MK III | MK I: 1 Drohne, 1 Bolzen, 4,5 Schaden, 0,55 s · MK II: 2 Drohnen, **Zwillingsläufe** (±9,2 seitlich), je 3,4 Schaden, 0,55 s · MK III: 3 Drohnen, 2 Bolzen, 3,5 Schaden, 0,50 s + **Kettenblitz** (1 Sprung, 4,5 m, Falloff 0,60, Markierung 1,4 s). |
| **Phasenschild** | MK III | 1/2/3 Ladungen, Nachladen 16/14/12 s, Absorb-Unverwundbarkeit 0,7/0,9/1,1 s. Ab **MK II Konterimpuls**: löscht gegnerische Projektile im Radius 2,2 m (MK III: 3,0 m). Die Schildaufladung profitiert ab Nano MK III von 20 % schnellerem Recharge. |
| **Nano-Reparatur** | MK VI | Regen 0,5/0,75/1,0/1,3/1,6/2,0 Hülle/s. **MK II Notfallprotokoll** (+15 Hülle unter 35 %, CD 18 s) · **MK III Schildkopplung** (Schild-Recharge 20 % schneller) · **MK IV Adrenalin** (3 s doppelte Regenrate nach Hüllentreffer) · **MK V Notfallprotokoll II** (+20, CD 15 s) · **MK VI Phönix** (1× pro 45 s: tödlicher Treffer → 25 % Hülle + 1,5 s Unverwundbarkeit). |
| **EMP-Impuls** | MK VI | Intervall 9,5/8,8/8,2/7,4/6,6/5,8 s, Radius 4,0/4,2/4,4/4,7/5,0/5,6 m, Schaden 16/20/23/30/40/54. **MK II Markierung 2,5 s** · **MK III Doppelimpuls** (2. Welle nach 0,24 s, 60 % Schaden) · **MK IV Slow 0,8 s (Faktor 0,65)** · **MK V Schild +1 Ladung** · **MK VI 2. Welle 70 % Schaden, Mark 3,5 s, Slow 1,0 s**. Jeder Impuls löscht Projektile und markiert/verlangsamt Gegner im Radius. |

- **Overdrive (Feuerleitung I–V):** +6 % Schaden und +4 % Feuerrate pro Stufe (multiplikativ) für Primärwaffen, Raketen, Flak, Drohnen und EMP (Sekundärsysteme zur Hälfte der Rate).
- **Hüllenpanzerung I–IV:** +20 maximale Hülle pro Stufe (bis 180) und +20 Hülle sofort.
- **Reparaturkapseln (`+`)** heilen 40 Hülle (bei voller Hülle +300 Punkte); Kapseln werden ab 5,2 Einheiten Nähe sanft angezogen und verschwinden am unteren Bildrand.

### Drops, kleine Pickups, Credits & Shop

**Waffen-Drops (2–3 pro Level):** Jedes Level hat ein Ziel von **2 oder 3 Upgrade-Kapseln** (50/50 zufällig). Gegner liefern höchstens Ziel−1 davon: die natürliche Upgrade-Chance wurde leicht auf 1,0 % × Elite-Multiplikator erhöht (Dart ×0,75, Asteroid ×0,8, Lancer ×1,6, Manta/Saucer ×2,4), zusätzlich greift bei Kill 8 (und bei Ziel 3 bei Kill 18) eine Pity-Kapsel. Der Boss gibt den Rest auf: **mindestens 1, insgesamt genau das Levelziel (2–3) Upgrade-Kapseln + 1 Reparaturkapsel** nahe beim Spieler. So sind pro Level verlässlich 2–3 Waffen-Drops garantiert, ohne dass Gegnerwellen Kapseln im Dutzend regnen.

**Kleine Pickups (häufiger):** Zusätzlich fällt mit 10 % × Elite-Multiplikator ein kleines Pickup (effektiv ca. 7,5–24 % je nach Gegnertyp). Verteilung: **55 % Credits, 22 % Schild, 13 % Reparatur, 10 % Leben**. Reparatur heilt 40 Hülle (voll: +300 Punkte), **Leben** gibt +1 Leben bis max. 5 (voll: +500), **Schild** gibt +1 Schildladung bis max. `max(1, Schildstufe)` – auch ohne Schildsystem als temporäre Ladung (voll: +400), **Credits** gibt 15–25 CR + 150 Punkte. Bosse geben weiterhin eine Reparaturkapsel.

**Credits & Level-Lohn:** Credits werden in `veyron-credits-v1` gespeichert. Am Ende jedes Levels gibt es zusätzlich `40 + Welt·10 + Level·4` Credits plus Bonus (Mini-Boss +15, Weltboss +60); die Gutschrift erscheint in der „LEVEL GESCHAFFT“-Ansage und im HUD (`CR`). Innerhalb des Runs zeigen Score-Feld und Titel den aktuellen Stand.

**Shop & Kosmetik (`veyron-shop-v1`):** Im Titel öffnet **SHOP** (immer sichtbar, unabhängig vom Level-Fortschritt) den Hangar mit sechs rein kosmetischen Schiff-Lackierungen. Kaufen zieht Credits ab und rüstet sofort aus; gekaufte Skins lassen sich beliebig wechseln. Die Lackierung färbt Rumpf, Flügel, Glow-Strips, Flammen, Halo, Engine-Licht und Drohnen um – kein Gameplay-Vorteil.

| Skin | Preis | Look |
| --- | --- | --- |
| **IRON VEYRON** | 0 CR (Standard) | Chrom-Stahl mit Cyan-Triebwerken |
| **ARCTIC SIGNAL** | 250 CR | Eisblau, weißglühende Triebwerke |
| **CRIMSON FANG** | 350 CR | Rote Jägerlackierung, orangefarbene Flammen |
| **TOXIC VENOM** | 400 CR | Grüne Bio-Lackierung, giftiges Leuchten |
| **NEON NEBULA** | 550 CR | Magenta-violetter Neonlook |
| **OMEGA GILDED** | 800 CR | Vergoldete Omega-Edition mit Sonnenglühen |

Credits und Shop-Besitz bleiben über Runs und Neustarts erhalten; Loadout und Build werden weiterhin **nicht** persistiert (jeder Run startet mit 1+1 und Welten-Baseline). Zusätzliche Storage-Keys: `veyron-credits-v1`, `veyron-shop-v1`.

### Gegner

| Gegner | Hülle | Punkte | Verhalten |
| --- | --- | --- | --- |
| **Dart** (intern Wasp) | 22 | 120 | Klassischer gelb-oranger Teardrop-Jäger; Formationen, Ketten, Sinus-Schwarm; keine Schüsse |
| **Lancer** | 54 | 320 | Grauer octagonaler Stahlgleiter mit orangem Kern; stationiert kurz, streift, feuert 3er-Zielsalven, stürzt dann |
| **Manta** | 92 | 520 | Grau-goldener schwerer Bomber; schwingt seitlich, feuert 5er-Fächer |
| **Saucer** | 74 | 390 | Untertasse: 7er-Zielfächer + 3 schnelle Schüsse, stürzt danach |
| **Asteroid** | 46 × Größe | 95 × Größe | Torkelnder Felsbrocken ohne Schüsse; Größe 0,74–1,32; Rumpftreffer 24 Hülle |
| **Mini-Boss** (Level 1–9) | 12.000 × (0,48 + 0,06·Welt + (Level−1)·0,032) | 12.000 | 2 Phasen, Skalierung 0,72, reduziertes Angriffsset – am Ende jedes Levels 1–9 |
| **Welt-Endboss** (Level 10) | 12.000 × (0,9 + 0,16·Welt) | 12.000 | 3 Phasen, volles Angriffsset (Fächer 5/7, Zielsalven 3/4, Spirale, Eskorten) |

Die Gegner-Roster pro Welt gewichten Darts, Lancer, Mantas, Saucer und Asteroiden unterschiedlich (z. B. Dünen viel Asteroiden, Neon Megacity viele Saucer, Omega Prime alles). Die Hülle skaliert mit `world.hpMul` (1,0 → 7,3), Feuer- und Gegnertempo mit `world.fireMul`/`speedMul` (1,0 → 1,22).

### HUD & Kombo

- **Oben links (`hud-score`):** Score groß, Bestwert und **Credits (`CR`)** klein daneben; die **Kombo** erscheint direkt darunter als kompakte Zeile (`×Multiplikator`, Combo-Zähler, kleiner Timer-Balken) im selben Block – kein schwebendes Overlay mehr im Spielfeld.
- **Oben mittig (`hud-wave`):** `WELT xx · LEVEL yy`, darunter der Weltname und zehn kurze Pips. Da jedes Level 1–9 einen Mini-Boss hat, sind diese neun Pips gelb markiert, Level 10 magenta als Weltboss; erledigte Level werden cyan gefüllt, das aktuelle ist hell.
- **Oben rechts (`hud-status`):** Schildladungen (◆) und Hülle mit Hüllenbalken, Leben (◆ ◆ ◆), darunter drei winzige Sekundär-Chips (Symbol, Kürzel, Stufe; `FREI` für leere Slots).
- **Waffen-Umschalter (`weapon-switch`, 1.1.0):** ersetzt das frühere breite Primär-Dock. Er zeigt Symbol, Kürzel und Stufe der aktiven Primärwaffe, drei kleine Slot-Pips (belegt/aktiv/leer) und ein Wechsel-Symbol; Klick/Tap schaltet zyklisch weiter, Tasten `1/2/3` wählen direkt, `Q/E` wechseln vor/zurück. Bei nur einer Primärwaffe ist er deaktiviert. Platzierung: Desktop unten mittig am Rand; Touch quer unten am Rand links neben dem Pause-Knopf; Hochformat unten rechts oberhalb des Feuerknopfs – kompakt und ohne Überschneidung mit den Touch-Zonen (in den Tests geprüft).
- **Bossleiste (`boss-bar`):** erscheint bei jedem Boss (also in jedem Level) kompakt unter dem oberen HUD (im Hochformat in eigener Zeile darunter), mit Name, Phase und Hüllenbalken inkl. Phasenmarken.
- Das HUD belegt damit im Desktop-Querformat ca. 7–8 % der Höhe oben (mit Bossleiste ca. 11 %), im Touch-Querformat ca. 15 % oben plus schmalem Umschalter am unteren Rand, im Hochformat ca. 10 % oben plus Umschalter unten rechts; der Großteil des Bildschirms bleibt Spielfeld.

### Audio-Engine (gebackene OGG-Assets)

Die Audio-Engine (`src/game/AudioSystem.ts`) lädt keine Runtime-Synthese mehr, sondern eine offline gebackene Bibliothek aus `public/audio/` (in der APK gebündelt):

- **42 SFX-Banken mit 117 OGG-Vorbis-Clips** (`public/audio/sfx/`): 6 Primärwaffen mit mehreren Schussvarianten, Gegner-/Saucer-/Boss-Schüsse, Treffer, 3 Explosionsgrößen, Asteroidenbruch, Spielertreffer, Schildimpact/-wiederaufbau, Rakete, Flak, EMP, Pickups, Reparatur, Alarm, Boss-Phase, Game Over, Klick u. a.
- **12 Endlos-Loops** (`public/audio/loops/`): 5 Musikstücke (`music_title`, `music_city`, `music_asteroid`, `music_planet`, `music_boss`), 3 Ambience-Betten (`amb_city`, `amb_asteroid`, `amb_planet`), 3 Engine-Layer (`engine_idle`, `engine_thrust`, `engine_boost`) und `hull_warning`.
- **LoopVoice:** Nahtloses Crossfade-Looping, `playbackRate`-Anpassung (Engine nach Geschwindigkeit, Bossmusik), Gain-Fades.
- **Busse & Mastering:** `weapons`, `explosions`, `ui`, `player`, `music`, `ambience`, `engine`, `warning` → Master mit Glue-Kompressor + Limiter; Hall ist in den Assets enthalten (kein Convolver zur Laufzeit).
- **Ducking:** Große Explosionen, Spielertreffer, Schildbruch, Alarm, Boss-Phase und Game Over ducken Musik/Ambience automatisch; Pause/Upgrade senken die Musik ab.
- **Adaptive Ebenen:** Engine-Layer folgt der Bewegung (Idle/Thrust/Boost), Hüllenwarnung unter 30 % Hülle, zufällige Zonen-Ambience-Events (Metall, Wind, Kristalle), Zonen-/Boss-Musikwechsel.
- **Pipeline:** `tools/audio/dsp.py` (Layer-DSP, Filter, Sättigung, Faltung, True-Peak-Guard, blockweises OGG-Schreiben), `build_sfx.py` (42 Gruppen, 117 Clips) und `build_loops.py` (12 Loops) erzeugen `public/audio/manifest.json` + OGG-Dateien reproduzierbar mit Python 3, numpy, scipy und soundfile.

### Score, Combo, Game Over

- Jeder Abschuss erhöht die Combo, solange innerhalb von **2,9 s** ein weiterer Abschuss folgt; Score-Multiplikator `1 + 0,05·(Combo−1)`, gedeckelt bei **×2,5** ab Combo 31. Ein Treffer setzt die Combo zurück. Die Kombo wird im Score-Feld angezeigt (`×Multiplikator`, `COMBO n`, Timer-Balken).
- Game Over bei 0 Leben zeigt Score, Rekord, Level, Abschüsse, Trefferquote, max. Combo und Bossstatus; `veyron-best-v1` speichert den Highscore. Im Titel läuft ein Attract-Mode in der Xenon-Stadt.
- Weitere Storage-Keys: `veyron-progress-v1` (Fortschritt + Freischaltung), `veyron-muted-v1`, `veyron-quality-v1`. Alte Keys `veyron-loadout-v1`/`veyron-build-v1` werden nicht mehr verwendet.

## Performance & Qualitätsstufen

Alte Smartphones (und Software-WebGL) können die volle HDR-Pipeline nicht flüssig darstellen. Deshalb gibt es drei Qualitätsstufen (`src/game/quality.ts`), die automatisch gewählt und zur Laufzeit angepasst werden:

| Stufe | Rendering | Reflexion | Bloom / Scatter | MSAA | DPR-Cap | Szenarie / Partikel |
| --- | --- | --- | --- | --- | --- | --- |
| **HOCH** | EffectComposer (HDR) + Color Grade | jeder Frame, 55 % Auflösung | Bloom + Volumetric Scatter | 4× | 1,6 | Chunk-Beams, Suchscheinwerfer, Motes, Partikel 100 %, anisotrop 8 |
| **MITTEL** | EffectComposer (HDR) + Color Grade | **aus** | Bloom, kein Scatter | aus | 1,05 | Suchscheinwerfer + Motes, Chunk-Beams aus, Partikel 68 %, anisotrop 4 |
| **NIEDRIG** | **Direct-Render** (kein Composer) | aus (prozeduraler Fallback) | aus | aus | 0,8 | Suchscheinwerfer/Beams/Motes aus, Partikel 42 %, anisotrop 1, DOM ohne `backdrop-filter`/Schatten |

**Automatische Erkennung (`AUTO`, Standard):** `isLowRamDevice()` → `NIEDRIG`; Software-Renderer (SwiftShader, llvmpipe, …) → `NIEDRIG`; ältere Mobile-GPUs, ≤ 4 Kerne oder ≤ 3 GB RAM → `NIEDRIG`; sonstige Touch-/Mobilgeräte → `MITTEL`; Desktop → `HOCH`. Alle 1,4 s wird die geglättete FPS ausgewertet: unter 42 FPS sinkt zuerst die Render-Skalierung (0,17-Schritte bis 0,65), dann die Stufe (`HOCH → MITTEL → NIEDRIG`, auf NIEDRIG bis Skalierung 0,5); über 56 FPS für fünf Fenster wird bis zur Basisstufe erhöht. Die manuelle Auswahl im Pause-Menü überschreibt die Automatik.

**Ruckler-Fixes (insbesondere Boss-Spawn & Low-End):**

- Boss-Modelle, Pools und Shader werden beim Boot vorgeladen (`renderer.compile`), damit der erste Boss-Spawn keine Shader-/Material-Kompilierung auslöst.
- Der Boss nutzt ein **persistentes Punktlicht** in der Szene (Intensität wird umgeschaltet), statt die Lichtanzahl zur Laufzeit zu ändern – das vermeidet einen kompletten Material-/Programm-Neubau aller Shader.
- `EnemySystem.clear()` gibt Pool-Objekte sauber frei; Boss-Eskorten und Gegner werden gepoolt.
- `ParticleSystem` arbeitet datenorientiert (SoA, vorallokierte Buffer, Update-Ranges, keine Allokationen pro Frame); `Effects` nutzt `emitRaw` mit reduzierten Partikelzahlen (Cap 78, Qualitätsdichte).
- `Hud` cacht DOM-Referenzen und Textwerte, vermeidet Reflows; das neue kompakte HUD entfernt außerdem die große schwebende Kombo und doppelte Statuszeilen aus dem Spielfeld.
- `RenderPipeline.applyQuality`/`setSize` sind gegen redundante Resizes/Reflexions-Resizes abgesichert; im Low-Modus werden direkt gerendert und Shader-Zweige (Detail/Reflexion) übersprungen.
- Wasser-/Stadt-Shader prüfen `uReflectionAmount` erst nach der UV-Berechnung; Low überspringt nur den Reflexions-Texture-Fetch.
- Weitere Details: Scratch-Objekte für Zielstrahl und Eingaben, Qualitäts-Overrides im CSS (`html[data-quality="low"]`).

## Grafik-Pipeline

Die Pipeline ist in `src/graphics/RenderPipeline.ts` verdrahtet. **HOCH** rendert HDR (HalfFloat, 4× MSAA) bis zum Output-Pass, **MITTEL** nutzt denselben Composer ohne Scatter/MSAA und ohne Planarreflexion, **NIEDRIG** umgeht den Composer komplett:

```
PlanarReflection (HDR-Target, 55 % Auflösung, max. 1440×900)
        │
        ▼
RenderPass (Szene, HalfFloat + 4× MSAA)
        │
        ▼
UnrealBloomPass (Strength 0.64, Radius 0.52, Threshold 0.80)
        │
        ▼
VolumetricScatterPass (Screen-Space-Lichtkeulen, 18 Samples × 2 Lichter)
        │
        ▼
OutputPass (ACES-Filmic-Tonemapping, sRGB)
        │
        ▼
ColorGradePass (LUT, CA, Vignette, Grain, Damage-Tint)
```

- **Szenarie & Instancing:** `ScenerySystem` baut 44 Einheiten lange Chunks (Stadt: PBR-Metallstraßen, Octagon-Pads, Kuppeln, Schächte, Warnstreifen, Beacons; Asteroiden: Felsen, Mond; Alienwelt: Kristalle, Ringplanet) aus seeded PRNG mit wenigen `InstancedMesh`-Batches; `CitySurface`/`WaterSurface` übernehmen den Boden (blaues Plattenraster mit Planarreflexion bzw. Wassershader). `InstancedMotes` (GPU-Billboards), `ParticleSystem` (bis 2600 additive Partikel in SoA-Buffern), `ProjectileSystem` (zwei Instanced-Batches), `ShockwaveSystem` (28 Ringe).
- **PBR-Texturen:** `src/graphics/textures.ts` erzeugt prozedurale 512²-PBR-Sets (Albedo, Normal aus Höhenfeld, ORM, Emissive) für `hull`, `xeno`, `deck`, `obsidian` sowie ein Stadt-Metallset; `environment.ts` backt eine Equirectangular-Umgebung per PMREM in die Env-Map.
- **Planare Reflexion:** `PlanarReflection.ts` spiegelt die Kamera an `y = 0`, rendert in ein HalfFloat-Target und projiziert per Bias-Matrix; Wasser und FX-Layer werden während des Passes ausgeblendet. `CitySurface` projiziert dieselbe Reflexion auf das Plattenraster; ohne Reflexion bleibt das Raster vollständig sichtbar.
- **Bloom, Volumetrik, Grading:** HDR-Emissives > 1 für Neon, Projektile, Kerne, Pickups; analytische Lichtkegel (Shader mit Dichte, FBM, Fade) plus Screen-Space-Scatter (18 Samples, max. 2 Lichter); `ColorGradePass` mit prozeduraler 16³-LUT (Lift/Gamma/Gain, Kontrast 1,13, Sättigung 1,16, Split-Toning), chromatischer Aberration, Vignette, Filmkorn und Schadens-Tint; ACES-Tonemapping über `OutputPass`.

## Projektstruktur

```
.
├─ index.html                  HTML-Shell: Canvas, kompaktes HUD, Kombo im Score-Feld, Waffen-Umschalter, Overlays (Welt/Shop/Upgrade), Touch-Steuerung
├─ package.json
├─ tsconfig.json
├─ vite.config.ts
├─ settings.gradle.kts / build.gradle.kts / gradle.properties / gradlew(.bat) / gradle/
├─ app/                        Android-App-Modul (applicationId de.veyron.app, minSdk 26, targetSdk 37)
│  └─ src/main/
│     ├─ AndroidManifest.xml   sensor (Hoch- & Querformat), Immersive, kein INTERNET
│     ├─ java/de/veyron/app/
│     │  ├─ MainActivity.kt    WebView-Wrapper, Host-Bridge (VeyronHost inkl. isLowRamDevice), Back-Taste, Rotation/Lifecycle
│     │  └─ web/LocalAssetServer.kt  lokale Asset-Origin inkl. MIME-Typen & Cache-Headern
│     ├─ res/                  Adaptives Veyron-Icon, Theme, Layout, Strings, Farben
│     └─ assets/www/           synchronisierter Vite-Produktionsbuild (generiert, in .gitignore)
├─ public/audio/
│  ├─ manifest.json            Manifest: Banken, Clip-Varianten, Loop-Namen
│  ├─ sfx/*.ogg                42 Banken, 117 SFX-Clips (OGG Vorbis)
│  └─ loops/*.ogg              12 Endlos-Loops (5 Musik, 3 Ambience, 3 Engine, Hull-Warning)
├─ tools/audio/
│  ├─ dsp.py                   Layer-DSP, Filter, Faltung, OGG-Export mit True-Peak-Guard
│  ├─ build_sfx.py             erzeugt 42 SFX-Banken / 117 Clips
│  └─ build_loops.py           erzeugt 12 Endlos-Loops
├─ scripts/
│  ├─ smoke.mjs                E2E-Smoke-Test (151 Checks, Desktop/Touch/Portrait)
│  └─ android-build.mjs        Web-Build → Asset-Sync → Gradle (debug/release/sync)
├─ docs/screenshots/           Screenshots für dieses README
└─ src/
   ├─ main.ts                  Bootstrap, WebGL-2-Prüfung, Touch-Erkennung, Native-Host-Bridge
   ├─ style.css                HUD, Kombo im Score-Block, Waffen-Umschalter, Sekundär-Chips, Shop, Bossleiste, Overlays, Joystick/Feuerknopf, Portrait-/Low-Layouts
   ├─ game/
   │  ├─ constants.ts          Welt-, Kamera-, Farb- und Layer-Konstanten
   │  ├─ quality.ts            Qualitätsprofile, Geräteerkennung (Low-RAM/GPU), Labels
   │  ├─ campaign.ts           10 Welten × 10 Level, Bosse, Roster, Themes, Skalierung
   │  ├─ zones.ts              Kompatibilitäts-Re-Export von campaign.ts
   │  ├─ Input.ts              Tastatur/Maus + Multitouch (linker Joystick, rechter Feuerknopf)
   │  ├─ AudioSystem.ts        OGG-Runtime: Banken, LoopVoice, Busse, Ducking, Engine/Warnung, Ambience, Musik, debugInfo
   │  ├─ Effects.ts            Explosionen, Funken, Trails, Flash-Licht, Shake (emitRaw)
   │  ├─ weapons.ts            6 Primärwaffen MK I–X mit Level-Perks, 6 Sekundärsysteme (Flak-CIWS, EMP-Doppelimpuls …), Kartenwahl inkl. Waffentausch
   │  ├─ cosmetics.ts          6 Schiff-Skins, Preise, Farbpaletten für den Hangar-Shop
   │  ├─ ProjectileSystem.ts   instanzierte Spieler-/Gegner-Projektile inkl. Pierce/Splash, Bullet-Clear-Radius
   │  ├─ MissileSystem.ts      zielsuchende Raketen (InstancedMesh, Homing, Partikelspur)
   │  ├─ PickupSystem.ts       Upgrade-/Repair-Kapseln inkl. Magnet & Pooling
   │  ├─ Player.ts             3+3 Slots (Start 1+1), Acquire/Replace, Slot-Wechsel, Waffen-/Sekundärlogik, Perks (Kill-Rush, Schild-Konterimpuls, Nano-Phönix), Skin-Materialien
   │  ├─ EnemySystem.ts        Gegner-KI, Mini-/Weltbosse (2/3 Phasen), Bosslicht, Pooling, Prewarm
   │  ├─ WaveDirector.ts       Kampagnen-Leveldirektor, Roster-Beats, Boss-Timing, Auto-Advance, Debug-Skip
   │  └─ Game.ts               Zustandsmaschine, Loop, Kollisionen & Perk-Auswertung, Flak-CIWS/EMP, Drops & Credits, Shop, Freischaltung/Persistenz, Qualität, HUD-Sync, Debug-API
   ├─ graphics/                (unverändert: Texturen, IBL, Materialien, Modelle, CitySurface, Scenery, Motes, Beams, Partikel, Schockwellen, Reflexion, Wasser, Scatter, Grading, Pipeline)
   └─ ui/
      └─ Hud.ts                Kompaktes DOM-HUD, Waffen-Umschalter, Sekundär-Chips, Welt-/Level-Auswahl, Shop, Upgrade-/Tausch-Overlays, Popups, Ansagen, Boss-Leiste
```

## Architekturhinweise

- **Kamera & Welt:** Die Kamera blickt schräg von oben; die Spielwelt scrollt nach oben, Partikel/Schüsse/Szenarie teilen den Welt-Scroll. Im Hochformat (`aspect < 0,92`) rückt die Kamera auf Höhe 48 / Distanz 24 / FOV 54 zurück; `fieldHalfWidth` wird aus dem Frustum berechnet (ca. 9,3 hoch, 11,8 quer) und an Player, Gegner, Pickups und Boss-Sway weitergereicht.
- **Kampagnen-Direktor:** `WaveDirector.begin(world, level)` plant die Leveldauer (~30 s + 2 s/Welt), setzt Roster-Beats und spawnt in jedem Level 1–9 den Mini-Boss sowie in Level 10 den Weltboss; `stageKind(level)` liefert `miniboss` (1–9) bzw. `boss` (10). `handleStageCleared` schaltet das nächste Level bzw. die nächste Welt frei und schreibt `veyron-progress-v1`; `handleStageStart` setzt Fortschritt, Freischaltung, Welten-Baseline, Theme und HUD. `debugJumpToWave(n)` springt global Level 1–100 an.
- **Zonen:** `WorldDef` bündelt Audio-Zone (`city`/`asteroid`/`planet`), Szenarie-Familie, Backdrop (Mond/Planet), Licht-/Wasser-/Stadtfarben, Gegner-Roster und Skalierung. `applyWorld()` schaltet `ScenerySystem`, `CitySurface`/`WaterSurface`, Lichter, Nebel, Audio-Ambience und HUD um.
- **Zwei Ebenen:** Die X/Z-Ebene ist die Gameplay-Ebene; Y dient der Darstellung (Schiffshöhe, Bob, Türme, Lichtkegel).
- **Pooling & Allokation:** Gegner (pro Typ), Pickups und Schockwellen werden gepoolt; Partikel und Projektile schreiben in vorallokierte Instanz-Buffer.
- **Run-Loadout & Karten:** `Game.rollStarterLoadout()` lost pro Run 1 Kern-Primärwaffe + 1 Kern-Sekundärwaffe samt Welten-Baseline aus; `Player.primarySlots/secondarySlots` führen drei Einträge mit `null` für freie Slots. `rollUpgradeChoices()` garantiert je eine Primär- und Sekundärwahl (Ausbau oder Acquire) plus eine Zufallskarte; Acquire-Karten tragen `acquire: true`. Bei freiem Slot legt `Player.acquirePrimary/acquireSecondary()` direkt an; bei 3/3 öffnet `Game.chooseUpgrade()` den Tauschdialog (`Hud.showSwapTarget()`), und `chooseSwapTarget(slot)` ersetzt den gewählten Slot. Gebenchte Waffen behalten ihre Stufe im Run; es gibt keine persistente Build-Datei.
- **Waffen-Perks & Status:** `weapons.ts` definiert pro Level `perks` (`crit`, `mark`, `slow`, `closeBonus`, `killRush`, `pierceGain`, `bossBonus`, `execute`, `chainFalloff`, `bulletClear`, `cluster`, `fragSplash`). `Player.fireWeapon` reicht sie an `ProjectileSystem` weiter; `Game.handlePlayerBulletHits` wertet Krit/Nahkampf/Boss/Execute/Durchschlags-Rampe/Splash/Splitter/Ketten-Falloff aus und setzt Gegnerstatus (`markTimer`, `slowTimer`, `slowFactor` in `EnemySystem`). `hitEnemy` multipliziert markierte Ziele ×1,2; reguläre Gegner laufen mit Slow-Faktor (Bosse immun). Nova-Splitter entstehen während der Bullet-Schleife (Initiallänge wird gecacht), Kettenblitz-Falloff kommt aus dem Perk.
- **Flak-CIWS & EMP:** `Game.updateSecondaries` scannt `projectiles.enemyBullets` über `collectFlakThreats()` auf Kollisionskurs (engster Vorbeiflug, Zeitziel, Envelope). Das Hauptgeschütz feuert bei Bedrohungen Luftbursts auf Abfangpunkte; ab Flak MK II feuert ein separater CIWS-Timer schnelle Schüsse auf die dringendsten Projektile. Jede Shell detoniert per Zeitzünder, Annäherungszünder (ab MK III) oder Fuse; die Detonation ruft `clearEnemyBulletsInRadius()` (aktualisiert jetzt auch Mesh-/Debug-Counts), schädigt Gegner (nächstes voll, weitere 50 %) und markiert. `Player.grantShieldCharge()` versorgt EMP-Schildbonus und Schild-Pickups; EMP-Doppelimpulse laufen über `pendingEmpPulses`.
- **Credits, Shop & Pickups:** `Game.registerKill()` steuert das Level-Waffenbudget (Ziel 2–3, Gegner max. Ziel−1, Pity bei Kill 8/18) und kleine Pickup-Drops; `handleBossDefeated()` füllt das Upgrade-Ziel mit 1+ Kapseln + Reparatur auf. `applyPickup()` behandelt Upgrade/Reparatur/Leben/Schild/Credits; `handleStageCleared()` zahlt Level-Credits aus. Skins/Materialien kommen aus `cosmetics.ts` und werden über `Player.applySkin()` auf geklonte Spieler-Materialien angewendet; Credits (`veyron-credits-v1`) und Shop (`veyron-shop-v1`) werden persistiert.
- **Freischaltung:** `Game.isStageUnlocked()` erlaubt alle Level vor der Freischaltungsfront sowie das aktuelle Front-Level; `handleStageCleared()` erhöht die Front (Level+1, bei Level 10 Welt+1 Level 1; Endboss schaltet Welt 10 komplett frei). `Hud.setProgress()` blendet `WELT WÄHLEN` erst ein, wenn `unlockedWorld > 0 || unlockedLevel > 1`; `openWorldSelect()` rendert gesperrte Level als `disabled` und markiert gesperrte Welten. Nach dem Kampagnensieg wird der Fortschritt auf Welt 1/Level 1 zurückgesetzt, die Freischaltung bleibt erhalten.
- **Upgrade-Modal:** Der Modus `upgrade` friert die Simulation ein, zeigt das Karten-Overlay und wird über `1`/`2`/`3`, Klick/Touch oder Enter auf der fokussierten Karte beendet. Die Kartenlogik liegt in `rollUpgradeChoices()` (`weapons.ts`).
- **Debug-API:** `window.__veyron` bietet u. a. `debugState()`, `debugJumpToWave(n)`, `debugJumpToStage(world, level)`, `debugStartRun(world, level)`, `debugSkipToBoss()`, `debugFinishStage()`, `debugSelectPrimary(slot)`, `debugSetLoadout(primaries, secondaries)`, `debugSetWeapon(id, level)`, `debugSetSecondary(id, level)`, `debugSetFlak/SetNano/SetEmp(level)`, `debugSetMissiles/Wings/Shield(level)`, `debugSetOverdrive/Armor`, `debugSetBossHpFraction(f)`, `debugSpawnEnemy(...)`, `debugSpawnPickup(kind, x)`, `debugAddCredits(amount)`, `debugSetQuality(...)`, `debugClearBullets()` und `debugGod`. `debugState()` liefert u. a. Welt/Level/Levelart/Leveldauer, Fortschritt und Freischaltung (`progressWorld`, `progressLevel`, `unlockedWorld`, `unlockedLevel`), Run-Baseline, Slots, aktive Waffen-Perks (`activePerks`), Waffen-/Sekundärstufen, Level-Waffenbudget (`levelUpgradeTarget`, `levelUpgradeDrops`, `levelKills`), Credits und Skin-Status, Flak-Abfangzähler, Bossname/-phase/-mini, Pickups, Qualitätsprofil, Render-Skalierung, Portrait-Flag und `fieldHalfWidth`; `audio.debugInfo()` meldet Engine-Typ, Banken/Clips/Loops, Voices, Failed, Zone, Ducking, Musik-/Ambience-Gain und Engine-Layer.
- **Audio-Architektur:** `AudioSystem.ensure()` initialisiert den AudioContext, lädt `manifest.json` und die OGG-Dateien asynchron (Dekodierung über `decodeAudioData`); `update()` steuert Busse, Ducking, Loop-Crossfades, Engine-/Hüllenwarnung, zufällige Ambience-Events und die Musikzielwahl. Alle Sounds sind gebacken; die Laufzeit erzeugt keine Oszillatoren.
- **Android-Host-Bridge:** `src/main.ts` registriert `window.__veyronHost` mit `handleBack()`, `onBackground()`, `onForeground()` und meldet `VeyronHost.onGameReady()`; `VeyronHost.isLowRamDevice()` liefert die Low-RAM-Erkennung an `quality.ts`.

## Tests & Verifikation

`npm run smoke` prüft in einem echten Headless-Chrome-/Chromium-/Edge-Fenster (Desktop 1440×900, Touch-/Landscape-Emulation 914×411 und Touch-/Portrait-Emulation 411×914) **151 Checks** – aktuell **151/151 bestanden**:

1. Titel, VEYRON-Branding, Build-Version 1.1.0, Attract-Mode, kein Loadout-Menü, keine Build-/Loadout-Keys, Level-Auswahl verborgen, **SHOP** sichtbar, Credits 0
2. Erster Start zwingend Welt 1/Level 1 mit Mini-Boss am Ende; Level 1 abschließen → Level 2 + Freischaltung in `localStorage`; Titel zeigt `WELT WÄHLEN`; Welten-Overlay mit 10 Welten/100 Leveln, aber nur 2 freigeschaltet und 98 gesperrt (9 gesperrte Weltkarten); Level 2 wählbar; zurück auf Level 1, Freischaltung bleibt
3. Credits & Shop: Anzeige in HUD/Titel, Shop-Overlay mit 6 Skin-Karten, Arctic kaufbar (250 CR), Gilded bei zu wenig Credits gesperrt, Classic aktiv; Kauf zieht Credits ab, rüstet aus und speichert `veyron-shop-v1`/`veyron-credits-v1`; Classic ausrüsten, Arctic kostenlos zurückrüsten; Shop schließen
4. Kompaktes HUD: oberes HUD < 16 % der Höhe, Waffen-Umschalter unten am Rand, Kombo im Score-Feld (kein Overlay, bleibt bei Combo-Anzeige unter 16 %), Sekundär-Chips im Statusfeld; Umschalter zeigt 3 Pips mit 1 belegten/2 freien Slots und ist bei nur 1 Primärwaffe deaktiviert; Run startet mit 1 Kern-Primär- & 1 Kern-Sekundärwaffe, Baseline Stufe 1; Schießen & Score; sechs Runs verlosen unterschiedliche 1+1-Startwaffen
5. Bewegung (D/A), freie Slots gesperrt; mit 3 Primärwaffen: Wechsel per Taste `2`, Klick auf den Waffen-Umschalter (zyklisch), Tastennummern bleiben erhalten
6. Upgrade-Kapsel: genau 3 Karten, Primär- & Sekundärwahl garantiert, Karten sind Ausbau (Stufe+1) oder neue Waffe; bei 1/1 füllt eine neue Waffe den freien Slot direkt (kein Tauschdialog); Ausbau erhöht Stufe um 1; bei **3/3** öffnet eine neue Primärwaffe den **Waffentausch-Dialog** (alle 3 alten Waffen mit Stufe), Abbrechen führt zu den 3 Karten zurück, gewählter Slot 2 wird getauscht (andere Slots & alte Stufe bleiben, neue Waffe wird aktiv); Sekundär-Tausch per Taste `3` ersetzt gezielt Slot 3; MK-X-Cap; kein persistenter Build/Loadout
7. Flak/EMP/Nano: Flak zerstört Gegner automatisch, EMP löscht Projektile, Nano heilt, Chips zeigen FLAK/EMP/NANO
8. Flak-CIWS & neue Drops: Flak MK IV fängt 8 auf Kollisionskurs fliegende Projektile ab (Schild/Hülle unberührt); kleine Pickups wirken einzeln (Reparatur +40, +1 Leben, +1 Schildladung, Credits 15–25 + 150 Score); jedes Level hat Waffen-Drop-Ziel 2–3, Boss füllt auf Ziel auf; Levelabschluss zahlt Credits; Übergang zu Level 2 trotz Kapsel-Dialogen; Primärwaffen-Perks (Puls Mark+Krit, Streufeuer Nahkampf+Kill-Rush, Blitz Slow+Ketten-Falloff, Nova Slow+Druckwelle, Rail Panzerbrecher+Execute, Lanze Durchschlags-Rampe+Mark) sind aktiv
9. Schild, Drohnen & Respawn: Drohnen feuern autonom (Zwillingsläufe ab MK II), HUD zeigt Ladungen & Overdrive, Schildabsorb, **Schild-MK-II-Konterimpuls löscht nahe Projektile**, Schild-Ram zerstört Gegner nicht sofort, Respawn-Downgrade der aktiven Waffe
10. Qualitätsstufen HOCH/MITTEL/NIEDRIG inkl. Profilen und Pause-Grafikschalter; Pause zeigt Build-Version 1.1.0
11. Audio-Engine: gebackene OGG-Assets geladen (`baked-ogg`), 42 Banken / 117 Clips, 12 Loops (5 Musik, 3 Ambience, 3 Engine, Warnung), keine Fehler, Ducking, Musik-/Ambience-Loop, Engine-Layer reagiert auf Bewegung
12. Mini-Boss Level 5: IRON CRUSHER (Phase I → II), kompakte Bossleiste unter dem oberen HUD, Übergang zu Level 6 (wieder Mini-Boss-Level), Fortschritt in `localStorage`
13. Welt-Endboss Level 10: STEEL TYRANT (3 Phasen), Übergang zu Welt 2 (CRIMSON DUNES) inkl. HUD, Audio-Zone `asteroid`, Fortschritt
14. Alle 10 Welten anspringbar; Welt 1 Level 1–9 sind Mini-Boss-Level, Level 10 Weltboss, alle 30–32 s; Level 1 wird pro Welt länger; Audio-Zonen city/asteroid/planet; Omega Prime als finaler Boss; Kampagnenende im Titel; Fortschritt auf W1/L1 zurückgesetzt, **alle 100 Level bleiben freigeschaltet**, kein persistenter Build
15. Game Over, Statistik, Highscore in `localStorage`, Retry per Enter mit Highscore-Erhalt
16. Touch & Landscape: Joystick/Feuerknopf/Multitouch, kompaktes oberes HUD, Waffen-Umschalter am unteren Rand ohne Überlappung mit Pause/Joystick/Feuerknopf, Bossleiste kompakt unter dem oberen HUD, UI-Zustände, Pause/Grafik/Fortsetzen
17. Hochformat: Touch-Erkennung, kein horizontaler Überlauf, Portrait-Kamera & schmaleres Feld, oberes HUD < 14 % Höhe, Waffen-Umschalter unten rechts oberhalb des Feuerknopfs ohne Überlappung mit Joystick/Feuer/Pause, Portrait-Bossleiste, Joystick & Feuerknopf funktionieren
18. Keine Console-Errors oder Page-Errors auf Desktop-, Touch- und Portrait-Seite

Die Screenshots des Tests (`01-title.png`, `02-upgrade.png`, `02b-swap-picker.png`, `02c-shop.png`, `03-worlds.png` … `11-portrait-boss.png`) landen unter `test-output/smoke/`; `results.json` enthält die Detailergebnisse.

### Balance-Prüfung

- **Leveltempo:** Jedes Level dauert 30–32 s (Welt 1) bis 48–50 s (Welt 10) vor dem Boss und liefert 2–3 Waffen-Drops; dadurch erreichen Waffen früh höhere MK-Stufen. Dem stehen Mini-Bosse in jedem Level 1–9 (HP skaliert mit Welt und Level), der Weltboss in Level 10 und die komprimierten Rohwerte entgegen.
- **Primärwaffen:** Roh-DPS bleibt in einem engen Band; die neuen Perks sind situativ (Markierung +20 % Team-Schaden, Slow nur gegen reguläre Gegner, Execute erst unter 35 %, Panzerbrecher nur gegen Bosse, Nahkampf nur innerhalb 9 Einheiten, Krit probabilistisch). Massentreiber MK VII ist als bewusster „Dublette“-Meilenstein mit reduziertem Schaden pro Schuss (66–78) ausgelegt.
- **Sekundärwaffen:** Flak ist die zentrale Defensividentität geworden (CIWS + Projektil-Abfang + Luftbursts), Raketen liefern Multi-Ziel-Fokus mit Mark, Drohnen Dauerfeuer/Kettenblitz, Schild Konterimpulse, Nano Sustain/Notfallrettung, EMP Doppelimpuls + Mark/Slow + Schildladung. Maximalstufen (3–6) sind schnell erreicht, bringen aber Utility statt reiner Skalierung.
- **Wirtschaft:** Upgrade-Kapseln sind pro Level auf 2–3 gedeckelt (Gegner max. Ziel−1, Boss füllt auf), kleine Pickups sind häufiger, aber klein (Credits 15–25, max. +1 Leben/Schild). Credits sind reine Kosmetikwährung (Skins 250–800 CR, kein Gameplay-Bonus) und werden am Levelende + durch Pickups verdient. Kein persistenter Build → kein Snowball über Runs.

### Android-Emulator-Test

Geprüft im Emulator **Medium_Phone** (Android 17 / API 37, 1080×2400 @ 420 dpi, Software-Renderer SwiftShader) mit dem Paket **`de.veyron.app`** (App-Name „Veyron“, adaptives Chrom-V-Icon), zuletzt mit dem aktuellen **Release-Build 1.1.0**:

- **Frischer Start:** Nach `pm clear` zeigt der Titel im Hochformat **EINSATZ STARTEN**, **SHOP** und Credits `0`; `WELT WÄHLEN` bleibt verborgen, Fortschritt `WELT 01 // IRON FRONTIER · LEVEL 01`. Die Titelkarten zeigen die neue 1.1.0-Beschreibung (1+1-Start, Kapseln, Boss in jedem Level). Screenshot `docs/screenshots/android-title.png`.
- **Gameplay:** Tippen auf `EINSATZ STARTEN` startet Welt 1/Level 1 mit 1 zufälligen Primär- und 1 zufälligen Sekundärwaffe; kompaktes HUD oben inkl. `CR 0`, Sekundär-Chips (`SCHILD I · FREI · FREI`), Waffen-Umschalter (`LANZE I`) unten rechts oberhalb des Feuerknopfs ohne Überlappung mit Joystick/Feuer/Pause. Keine `FATAL EXCEPTION`/`AndroidRuntime`-Fehler im Logcat. Screenshot `docs/screenshots/android-action.png`.
- **Qualität:** SwiftShader wird als `NIEDRIG` erkannt (Direct-Render, keine Reflexion/Bloom/Scatter/Motes); die adaptive Auflösung regelt wie vorgesehen herunter.
- **Touch, Pause, Zurück & Rotation:** Die Joystick-/Feuerknopf-Logik, Pause, Zurück-Kette und Live-Rotation wurden per CDP/Emulator verifiziert; der neue Waffen-Umschalter ist im Quer- und Hochformat an die Touch-Zonen angepasst und in den Web-Smoke-Tests auf Überlappung geprüft.
- **Release-APK (1.1.0):** Mit Debug-Keystore signiert, per `adb install -r` installiert und gestartet; Titel und Gameplay rendern, keine Crash-Logs. APKs: `app/build/outputs/apk/release/Veyron-1.1.0-release.apk` und `debug/Veyron-1.1.0-debug.apk`.

Hinweis: Ein physisches Altgerät stand nicht zur Verfügung. Die Low-/Auto-Stufe ist gezielt für solche Geräte ausgelegt; im Pause-Menü kann die Grafikstufe jederzeit manuell umgeschaltet werden. Eine akustische Hörprobe der gebackenen Audio-Assets auf einem realen Gerät steht noch aus (die technische Lade-/Loop-/Ducking-Kette ist per Smoke-Test und `audio.debugInfo()` verifiziert).

## Rechtliches / Inspiration

Dieses Projekt ist eine **Fan-Hommage** an die Idee und das Setting von *XENON* (The Bitmap Brothers, 1988) und eine eigenständige Neuinterpretation. Es enthält keine Grafiken, Sounds, Leveldaten oder Markeninhalte des Originals. Schriften: Orbitron und Rajdhani via `@fontsource` (SIL Open Font License). Three.js steht unter MIT-Lizenz.
