# VEYRON

**Veyron** ist eine moderne Neuinterpretation des C64-/PC-Klassikers **XENON** (The Bitmap Brothers, 1988) als vertikaler Shoot-’em-up – mit einer kompletten Kampagne aus **10 Welten × 10 Leveln = 100 Leveln**, einem **Zwischenboss in jedem Level 5**, einem **Welt-Endboss in jedem Level 10** und einem finalen Kampagnenboss. Die erste Welt – **Iron Frontier / Xenon-Stadt** – ist bewusst eine Retro-Hommage an das Original: blaue, genietete Metallplatten, graue Straßen und Octagon-Pads mit Kuppeln und Schächten, gelb-orange Dart-Jäger, graue Stahlgleiter, Chrom-Logo und ein Stahl-/Amber-HUD. Darunter steckt eine moderne Engine: PBR-Materialien, planare Reflexionen, Bloom, volumetrisches Licht, Color Grading und eine adaptive Qualitäts-/Performance-Pipeline.

Spielerisch bietet Veyron **6 Primärwaffen bis MK X** und **6 Sekundärsysteme** (Zielraketen, Flak-Geschütz, Begleitdrohnen, Phasenschild, Nano-Reparatur, EMP-Impuls). Es gibt **keine Waffenauswahl im Titelmenü**: Jeder Run beginnt mit **1 zufälligen Kern-Primärwaffe und 1 zufälligen Kern-Sekundärwaffe**; die übrigen Slots bis **3/3** sind frei. Waffen und Ausbaustufen kommen ausschließlich über **Upgrade-Kapseln** aus dem Spiel: Jede Kapsel bietet drei zufällige Karten – Ausbau einer Waffe (Waffenlevel +1) oder eine neue Waffe. Bei freien Slots wird die neue Waffe direkt angelegt; bist du bereits bei **3/3**, wird daraus ein **Waffentausch**: Du wählst aus, welche deiner drei alten Waffen (samt angezeigter Stufe) gegen die neue getauscht wird. So bleibt jeder Run anders, ohne dass du vor dem Start etwas konfigurierst. Die Level-Auswahl erscheint im Menü erst, nachdem du Level freigeschaltet hast; beim ersten Start geht es zwingend mit **Welt 1, Level 1** los.

Das **HUD ist auf ein Minimum reduziert**: Score mit Kombo und Bestwert kompakt oben links, Welt/Level/Zone und zehn kleine Level-Pips oben mittig, Hülle/Schild/Leben und winzige Sekundär-Chips oben rechts; die drei Primär-Slots sitzen als kompakte Umschalter unten am Bildschirmrand (auf Touch oberhalb des Pause-Knopfs); freie Slots sind als `FREI` markiert, bis du sie per Kapsel füllst. Die Kombo ist in das Score-Feld integriert und verdeckt kein Spielfeld mehr. Dazu kommen lange Level (56–76 s im Normalbetrieb plus Bossphasen), seltene Pickups, Touch-Steuerung mit virtuellem Joystick + Feuerknopf, Hoch- und Querformat sowie eine komplett gebackene Audio-Engine mit 117 OGG-Soundclips und 12 Endlos-Loops.

Gebaut mit **TypeScript**, **Three.js** und **Vite**. Alle Modelle und Texturen werden zur Laufzeit prozedural erzeugt; die Audio-Assets werden offline mit Python-DSP gebacken und als OGG Vorbis in die App gebündelt. Es werden keine Original-Assets des Klassikers verwendet. Repository: <https://github.com/Herakleios630/Veyron>

![Titelbild](docs/screenshots/title.png)

| Gameplay (Welt 1, Start mit 1/1 + freien Slots) | Waffentausch bei 3/3: alte Waffe wählen |
| --- | --- |
| ![Gameplay](docs/screenshots/action.png) | ![Waffentausch](docs/screenshots/swap.png) |

| Upgrade-Kapsel: Ausbau oder neue Waffe | Zwischenboss (Level 5) |
| --- | --- |
| ![Upgrade](docs/screenshots/upgrade.png) | ![Zwischenboss](docs/screenshots/miniboss.png) |

| Welten-Auswahl (anfangs gesperrt) | Welt 2: Crimson Dunes |
| --- | --- |
| ![Welten](docs/screenshots/worlds.png) | ![Crimson Dunes](docs/screenshots/world2.png) |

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
npm run smoke           # E2E-Smoke-Test (135 Checks, startet eigenen Vite-Server)
npm run android:sync    # Web-Build + Sync der Assets ins Android-Projekt
npm run android:debug   # ... und Debug-APK bauen
npm run android:release # ... und Release-APK bauen
```

Der Smoke-Test benötigt einen lokalen Chrome, Chromium oder Edge. Der Pfad kann über `CHROME_PATH` gesetzt werden; mit `SMOKE_URL` kann ein bereits laufender Server verwendet werden.

## Versionierung

Aktueller Build: **1.0.3** (Anzeige im Pause-Menü unten, `debugState().version`, Android `versionName`).

- **Single Source of Truth:** `package.json` (`version`) wird in `vite.config.ts` als `__APP_VERSION__` ins Bundle eingesetzt und in `src/main.ts` in alle `[data-build-version]`-Elemente geschrieben.
- **Android:** `app/build.gradle.kts` nutzt `appVersionName` für `versionName` und die APK-Dateinamen (`Veyron-<version>-debug/release.apk`). `versionCode` folgt dem Schema `major * 10000 + minor * 100 + patch` (1.0.3 → `10003`), damit Updates monoton bleiben.
- **Release-Ablauf:** Version in `package.json` und `app/build.gradle.kts` (`appVersionName`, `versionCode`) gemeinsam erhöhen, `npm run smoke`, APK bauen, `README.md`-Version aktualisieren, committen und Tag `v<version>` pushen.

## Android-Version

Die Android-App ist ein schlanker, offlinefähiger WebView-Wrapper: Der Vite-Produktionsbuild wird nach `app/src/main/assets/www` gebündelt und über eine lokale virtuelle `https://appassets.androidplatform.net/`-Origin ausgeliefert. Die App deklariert **keine Internet-Berechtigung** und lädt keine externen Ressourcen.

- **Hoch- & Querformat:** `sensor` – die App startet im Hochformat und wechselt beim Drehen live ins Querformat (bzw. zurück), ohne Neustart und ohne Zustandsverlust. Ausgeblendete Systemleisten, Keep-Screen-On und Padding für Display-Cutouts/Notches.
- **Touch-Steuerung:** linker Bildschirmbereich = dynamischer **virtueller Joystick**, rechter Bereich = **Feuerknopf** (halten), Pause-Button mittig unten. Mehrfingergesten (Joystick + Feuer gleichzeitig) werden unterstützt; Primär-Slots, Overlays, Upgrade-Karten und die Zielauswahl beim Waffentausch werden angetippt. Die Web-Oberfläche erkennt Touch-Geräte automatisch (`pointer: coarse`) und tauscht Tastatur-Hinweise gegen Touch-Karten aus.
- **Kompaktes HUD:** oben Score + Bestwert (Kombo erscheint klein darunter, sobald sie läuft), mittig Welt/Level/Zone mit Level-Pips, rechts Hülle/Schild/Leben plus winzige Sekundär-Chips. Die drei Primär-Slots liegen als kompakte Schaltflächen unten mittig – im Querformat über dem Pause-Knopf, im Hochformat über Joystick/Feuerknopf, ohne diese zu überlappen; anfangs ist nur einer belegt, die anderen zeigen `FREI`. Die Bossleiste erscheint kompakt unter dem oberen HUD.
- **Performance:** Die App meldet über die Host-Bridge `isLowRamDevice()`; zusammen mit GPU-/Kern-/RAM-Heuristiken wählt das Spiel automatisch die Qualitätsstufe (auf dem Emulator `NIEDRIG` mit Direct-Render). Die Renderauflösung passt sich zur Laufzeit an; im Pause-Menü kann die Grafikstufe manuell umgeschaltet werden (`AUTO → HOCH → MITTEL → NIEDRIG`).
- **Zurück-Taste:** im Spiel → Pause, in der Pause → Titel, im Game Over → Titel, im Titel → App beenden; im Upgrade-Menü wird sie bewusst ignoriert. Das Pause-Menü bietet zusätzlich „ZUM TITEL“.
- **Lifecycle:** Bei Home/App-Wechsel pausiert das Spiel, der WebView wird angehalten und der WebAudio-Kontext suspendiert. Beim Zurückkehren wird der Ton wieder aufgenommen, das Spiel bleibt bewusst pausiert.
- **Audio:** Volle Veyron-Audio-Engine auch im WebView: gebackene OGG-Assets (42 SFX-Banken, 117 Clips, 12 Endlos-Loops), Bus-Mixing, Ducking, Engine-/Warnungs-Layer, Zonen-Ambience und adaptive Musik (siehe „Audio-Engine“).
- **App-Icon:** Adaptives Veyron-Emblem – Chrom-V mit orange glühendem Energie-Kern auf dunkelblauem, gerastertem Xenon-Plattenhintergrund (`app/src/main/res/drawable/ic_launcher_foreground.xml` + `ic_launcher_background.xml`).
- **Paket:** `de.veyron.app`, App-Name **Veyron**, minSdk 26, targetSdk 37, Version **1.0.3** (versionCode 10003).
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

- `app/build/outputs/apk/debug/Veyron-1.0.3-debug.apk`
- `app/build/outputs/apk/release/Veyron-1.0.3-release.apk`

Installation auf einem Gerät mit USB-Debugging:

```bash
adb install -r app/build/outputs/apk/release/Veyron-1.0.3-release.apk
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
| `Shift` halten | Präzisionsflug (langsamere, feinere Bewegung) |
| Touch links: Joystick | Virtueller Joystick im linken Bildschirmbereich – bewegt das Schiff relativ |
| Touch rechts: Feuerknopf (halten) | Feuert die aktive Primärwaffe; Multitouch mit Joystick |
| Touch: unteres Primär-Dock / Karten antippen | Primär-Slot wechseln, Upgrade oder Level wählen |
| `1` `2` `3` im Upgrade-Menü | Upgrade-Karte auswählen (alternativ Karte anklicken/antippen) |
| `1` `2` `3` im Waffentausch-Dialog | Alte Waffe aus Slot 1/2/3 wählen, die gegen die neue getauscht wird |
| `Esc` / `Backspace` im Waffentausch-Dialog | Tausch abbrechen und zu den 3 Karten zurückkehren |
| `P`, `Esc` oder Pause-Button | Pause / Fortsetzen bzw. Pause-Menü (auf Touch mittig unten) |
| Android-Zurück-Taste | Pause öffnen, aus Pause zum Titel, aus Game Over zum Titel, im Titel App beenden |
| `M` | Ton an/aus (wird gespeichert) |
| Pause-Menü → **GRAFIK** | `AUTO → HOCH → MITTEL → NIEDRIG` (wird gespeichert) |
| `Enter` | Start, Retry, Pause fortsetzen; fokussierte Upgrade-Karte bestätigen |
| `Tab` + `Enter`/`Leertaste` | Buttons und Karten per Tastatur bedienen |

Das Spiel unterstützt **Hoch- und Querformat**. Im Hochformat rückt die Kamera höher/weiter zurück, der Spielbereich wird schmaler (`fieldHalfWidth` ca. 9,3 statt 11,8) und das HUD wechselt in ein kompaktes dreizeiliges Layout (Score/Status, Welt/Level, Bossleiste); das Primär-Dock bleibt unten. Das Titel-Overlay zeigt beim ersten Start nur **EINSATZ STARTEN**; **WELT WÄHLEN** erscheint erst, sobald mindestens ein Level über Welt 1, Level 1 hinaus freigeschaltet ist.

## Kampagne: 10 Welten × 10 Level

Jede Welt besteht aus 10 Leveln: Level 1–4 und 6–9 sind normale Level, **Level 5 ist ein Zwischenboss**, **Level 10 ist der Welt-Endboss**. Nach dem Weltboss steigt man automatisch in Welt + 1, Level 1 auf; nach Level 100 (Omega Prime) endet die Kampagne mit Sieg und einem frischen Zyklus auf Welt 1.

| # | Welt | Zwischenboss (Lv 5) | Welt-Endboss (Lv 10) | Setting / Audio-Zone | Hülle / Feuer / Tempo |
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

**Level-Länge:** Normale Level dauern `56 + Welt·2 + ((Level−1) mod 5)·2` Sekunden (Welt 1 Level 1: 56 s, Welt 10 bis 76 s), gefolgt von der Bossphase. Zwischenboss-Lead: `30 + Welt·2` s, Weltboss-Lead: `36 + Welt·2` s. Gegner kommen über Roster-basierte Beats (Darts, Lancer, Mantas, Saucer, Asteroiden je Welt gewichtet), die Dichte steigt zur Levelmitte hin an.

**Bosse:** Zwischenbosse haben 2 Phasen (Phasenwechsel bei 50 % Hülle), Skalierung 0,72, HP `12.000 × (0,6 + 0,06·Welt)` und ein reduziertes Angriffsset (weniger Fächer/Salven, langsamere Spirale, kleinere Eskorten). Welt-Endbosse haben 3 Phasen, HP `12.000 × (0,9 + 0,16·Welt)`; Angriffsdichte und Phasensprünge sind begrenzt (maximal +1 Phase pro Treffer). Phasenwechsel löschen feindliche Projektile, lösen eine Schockwelle aus und werden angekündigt; bei 0 Hülle folgt eine kurze Selbstzerstörung mit Slow-Motion.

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

**Primärwaffen (6 × MK I–X, Auszug)**

| Waffe | MK I–IV | Ausbau MK V–X | Rolle |
| --- | --- | --- | --- |
| **Puls-Kanone** | 1–4 Bolzen · 15–11 Schaden · 0,160–0,145 s | konstant 4 Bolzen, 11,4–13,9 Schaden, 0,144–0,137 s, ab VIII Splash 0,8 m, ab X Durchschlag 1 | ausgewogen, hohe Reichweite |
| **Streufeuer** | 3/5/7/9 Bolzen · 9–8 Schaden · 0,250–0,220 s | 9–12 Bolzen, 8,3–9,8 Schaden, ab IX Durchschlag 1 | Nahkampf-Fächer, kurze Reichweite |
| **Laser-Lanze** | 1 Strahl (27–32), ab III 2 Strahlen (28–33), Durchschlag 1–2 | 2 Strahlen, 34,2–40,6 Schaden, Durchschlag 2→4 (L6 3, L9 4), 0,298–0,286 s | durchbohrt mehrere Ziele |
| **Nova-Werfer** | 1 Orb (36–40), ab III 2 Orbs (36–38), Splash 1,9–2,4 m | 2 Orbs, 39,5–48,1 Schaden, Splash 2,5–3,0 m, 0,376–0,358 s | Flächenschaden (Splash 50 %) |
| **Kettenblitz** | 1 Bolzen, 8,5–9,3 Schaden, 1–2 Sprünge | 2 Bolzen ab V, 3 ab IX, 2–4 Sprünge, 9,6–11,1 Schaden, 0,232–0,223 s | springt auf nahe Ziele (72 % Schaden pro Sprung) |
| **Massentreiber** | 1 Schuss, 82–92 Schaden, Durchschlag 2–3, 0,640–0,621 s | 1 Schuss bis VI (95,9–99,8), ab VII 2 Schüsse (103,8–116,7), Durchschlag 3→5, 0,615–0,585 s | Railgun, hoher Einzelschaden, langsam |

**Sekundärsysteme (6, max. Stufe je System)**

| System | Max | Wirkung (Stufe 1 → Max) |
| --- | --- | --- |
| **Zielraketen** | MK VI | Automatische Salven: 1–3 Raketen, 26–42 Schaden (+ Overdrive), Splash 2,0–3,0 m, Nachladen 1,95–1,10 s |
| **Flak-Geschütz** | MK VI | 2–4 Granaten pro Salve auf den nächsten Gegner, 9–20 Schaden, Radius 1,8–2,55 m, Intervall 1,50–0,98 s; nächster Gegner 100 %, weitere im Radius 50 % |
| **Begleitdrohnen** | MK III | 1–3 Drohnen, 4,5–7,0 Schaden pro Bolzen, 0,55 s Takt, kreisen um das Schiff und feuern autonom |
| **Phasenschild** | MK III | 1–3 Ladungen absorbieren je einen Treffer (0,7 s Unverwundbarkeit); Nachladen 16/14/12 s |
| **Nano-Reparatur** | MK VI | Kontinuierliche Hüllenregeneration 0,5–2,0 Hülle/s |
| **EMP-Impuls** | MK VI | Alle 9,5–5,8 s Impuls mit Radius 4,0–5,5 m: löscht feindliche Projektile und verursacht 16–58 Schaden an nahen Gegnern |

- **Overdrive (Feuerleitung I–V):** +6 % Schaden und +4 % Feuerrate pro Stufe (multiplikativ) für Primärwaffen, Raketen, Flak, Drohnen und EMP (Sekundärsysteme zur Hälfte der Rate).
- **Hüllenpanzerung I–IV:** +20 maximale Hülle pro Stufe (bis 180) und +20 Hülle sofort.
- **Reparaturkapseln (`+`)** heilen 40 Hülle (bei voller Hülle +300 Punkte); Upgrade- und Reparaturkapseln werden ab 5,2 Einheiten Nähe sanft angezogen. Beide Kapselarten verschwinden, wenn sie den unteren Bildrand passieren.

### Drops & Wirtschaft

- **Upgrade-Kapseln sind der einzige Weg zu Waffen, neuen Slots und Ausbaustufen.** Die Basischance pro normalem Abschuss liegt bei 0,8 % (Upgrade) bzw. 0,5 % (Reparatur), gewichtet nach Gegnertyp: Dart ×0,75, Asteroid ×0,8, Lancer ×1,6, Manta/Saucer ×2,4. Effektiv sind das ca. 0,6–1,9 % Upgrade- und 0,4–1,2 % Reparaturchance pro Abschuss – selten genug, um nicht zu snowballen, aber häufig genug, dass Elite-Gegner spürbar Kapseln liefern. Zusätzlich garantiert jeder Zwischenboss und jeder Welt-Endboss **1 Upgrade-Kapsel + 1 Reparaturkapsel** nahe beim Spieler (z ≈ 0,9 / 1,6).
- **Pickups:** Upgrade-Kapseln öffnen die Kartenwahl (pausiert das Spiel); Reparaturkapseln heilen 40 Hülle (bei voller Hülle +300 Punkte). Beide werden ab 5,2 Einheiten magnetisch angezogen und verschwinden am unteren Rand.

### Gegner

| Gegner | Hülle | Punkte | Verhalten |
| --- | --- | --- | --- |
| **Dart** (intern Wasp) | 22 | 120 | Klassischer gelb-oranger Teardrop-Jäger; Formationen, Ketten, Sinus-Schwarm; keine Schüsse |
| **Lancer** | 54 | 320 | Grauer octagonaler Stahlgleiter mit orangem Kern; stationiert kurz, streift, feuert 3er-Zielsalven, stürzt dann |
| **Manta** | 92 | 520 | Grau-goldener schwerer Bomber; schwingt seitlich, feuert 5er-Fächer |
| **Saucer** | 74 | 390 | Untertasse: 7er-Zielfächer + 3 schnelle Schüsse, stürzt danach |
| **Asteroid** | 46 × Größe | 95 × Größe | Torkelnder Felsbrocken ohne Schüsse; Größe 0,74–1,32; Rumpftreffer 24 Hülle |
| **Zwischenboss** | 12.000 × (0,6 + 0,06·Welt) | 12.000 | 2 Phasen, Skalierung 0,72, reduziertes Angriffsset |
| **Welt-Endboss** | 12.000 × (0,9 + 0,16·Welt) | 12.000 | 3 Phasen, volles Angriffsset (Fächer 5/7, Zielsalven 3/4, Spirale, Eskorten) |

Die Gegner-Roster pro Welt gewichten Darts, Lancer, Mantas, Saucer und Asteroiden unterschiedlich (z. B. Dünen viel Asteroiden, Neon Megacity viele Saucer, Omega Prime alles). Die Hülle skaliert mit `world.hpMul` (1,0 → 7,3), Feuer- und Gegnertempo mit `world.fireMul`/`speedMul` (1,0 → 1,22).

### HUD & Kombo

- **Oben links (`hud-score`):** Score groß, Bestwert klein daneben; die **Kombo** erscheint direkt darunter als kompakte Zeile (`×Multiplikator`, Combo-Zähler, kleiner Timer-Balken) im selben Block – kein schwebendes Overlay mehr im Spielfeld.
- **Oben mittig (`hud-wave`):** `WELT xx · LEVEL yy`, darunter der Weltname und zehn kurze Pips (Level 5 gelb als Zwischenboss, Level 10 magenta als Endboss, erledigte cyan, aktuelles hell).
- **Oben rechts (`hud-status`):** Schildladungen (◆) und Hülle mit Hüllenbalken, Leben (◆ ◆ ◆), darunter drei winzige Sekundär-Chips (Symbol, Kürzel, Stufe). Die früheren Duplikate (Waffe, Raketen, Drohnen, Bonus) wurden entfernt – diese Infos stehen im unteren Dock bzw. in den Chips.
- **Unten mittig (`loadout-dock`):** Drei kompakte Primär-Slots mit Tastennummer, Symbol, Kürzel und Stufe; der aktive Slot ist farbig hervorgehoben und per Klick/Tap oder Tasten `1/2/3`/`Q/E` wechselbar. Noch nicht freigespielte Slots zeigen `FREI` und sind deaktiviert. Auf Desktop sitzt das Dock am unteren Rand, auf Touch oberhalb des Pause-Knopfs (im Hochformat über den Touch-Zonen, ohne Überlappung).
- **Bossleiste (`boss-bar`):** erscheint nur bei Bossen kompakt unter dem oberen HUD (im Hochformat in eigener Zeile darunter), mit Name, Phase und Hüllenbalken inkl. Phasenmarken.
- Das HUD belegt damit im Desktop-Querformat ca. 7–8 % der Höhe oben (mit Bossleiste ca. 11 %), im Touch-Querformat ca. 15 % oben (Dock zusätzlich unten über dem Pause-Knopf), im Hochformat ca. 10 % oben; der Großteil des Bildschirms bleibt Spielfeld.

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
├─ index.html                  HTML-Shell: Canvas, kompaktes HUD, Kombo im Score-Feld, unteres Primär-Dock, Overlays, Touch-Steuerung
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
│  ├─ smoke.mjs                E2E-Smoke-Test (135 Checks, Desktop/Touch/Portrait)
│  └─ android-build.mjs        Web-Build → Asset-Sync → Gradle (debug/release/sync)
├─ docs/screenshots/           Screenshots für dieses README
└─ src/
   ├─ main.ts                  Bootstrap, WebGL-2-Prüfung, Touch-Erkennung, Native-Host-Bridge
   ├─ style.css                HUD, Kombo im Score-Block, unteres Primär-Dock, Sekundär-Chips, Bossleiste, Overlays, Joystick/Feuerknopf, Portrait-/Low-Layouts
   ├─ game/
   │  ├─ constants.ts          Welt-, Kamera-, Farb- und Layer-Konstanten
   │  ├─ quality.ts            Qualitätsprofile, Geräteerkennung (Low-RAM/GPU), Labels
   │  ├─ campaign.ts           10 Welten × 10 Level, Bosse, Roster, Themes, Skalierung
   │  ├─ zones.ts              Kompatibilitäts-Re-Export von campaign.ts
   │  ├─ Input.ts              Tastatur/Maus + Multitouch (linker Joystick, rechter Feuerknopf)
   │  ├─ AudioSystem.ts        OGG-Runtime: Banken, LoopVoice, Busse, Ducking, Engine/Warnung, Ambience, Musik, debugInfo
   │  ├─ Effects.ts            Explosionen, Funken, Trails, Flash-Licht, Shake (emitRaw)
   │  ├─ weapons.ts            6 Primärwaffen MK I–X, 6 Sekundärsysteme, zufällige Kartenwahl (Ausbau, neue Waffe, Waffentausch)
   │  ├─ ProjectileSystem.ts   instanzierte Spieler-/Gegner-Projektile inkl. Pierce/Splash, Bullet-Clear-Radius
   │  ├─ MissileSystem.ts      zielsuchende Raketen (InstancedMesh, Homing, Partikelspur)
   │  ├─ PickupSystem.ts       Upgrade-/Repair-Kapseln inkl. Magnet & Pooling
   │  ├─ Player.ts             3+3 Slots mit freien Slots (Start 1+1), Acquire/Replace, Slot-Wechsel, Waffenlogik, Progression
   │  ├─ EnemySystem.ts        Gegner-KI, Mini-/Weltbosse (2/3 Phasen), Bosslicht, Pooling, Prewarm
   │  ├─ WaveDirector.ts       Kampagnen-Leveldirektor, Roster-Beats, Boss-Timing, Auto-Advance, Debug-Skip
   │  └─ Game.ts               Zustandsmaschine, Loop, Kollisionen, Flak/EMP, Drops, Freischaltung/Persistenz, Qualität, HUD-Sync, Debug-API
   ├─ graphics/                (unverändert: Texturen, IBL, Materialien, Modelle, CitySurface, Scenery, Motes, Beams, Partikel, Schockwellen, Reflexion, Wasser, Scatter, Grading, Pipeline)
   └─ ui/
      └─ Hud.ts                Kompaktes DOM-HUD, unteres Primär-Dock, Sekundär-Chips, freigeschaltete Welt-/Level-Auswahl, Karten-Overlays, Popups, Ansagen, Boss-Leiste
```

## Architekturhinweise

- **Kamera & Welt:** Die Kamera blickt schräg von oben; die Spielwelt scrollt nach oben, Partikel/Schüsse/Szenarie teilen den Welt-Scroll. Im Hochformat (`aspect < 0,92`) rückt die Kamera auf Höhe 48 / Distanz 24 / FOV 54 zurück; `fieldHalfWidth` wird aus dem Frustum berechnet (ca. 9,3 hoch, 11,8 quer) und an Player, Gegner, Pickups und Boss-Sway weitergereicht.
- **Kampagnen-Direktor:** `WaveDirector.begin(world, level)` plant die Leveldauer, setzt Roster-Beats und spawnt in Level 5/10 den Zwischen-/Weltboss; `stageKind(level)` klassifiziert das Level. `handleStageCleared` schaltet das nächste Level bzw. die nächste Welt frei und schreibt `veyron-progress-v1`; `handleStageStart` setzt Fortschritt, Freischaltung, Welten-Baseline, Theme und HUD. `debugJumpToWave(n)` springt global Level 1–100 an.
- **Zonen:** `WorldDef` bündelt Audio-Zone (`city`/`asteroid`/`planet`), Szenarie-Familie, Backdrop (Mond/Planet), Licht-/Wasser-/Stadtfarben, Gegner-Roster und Skalierung. `applyWorld()` schaltet `ScenerySystem`, `CitySurface`/`WaterSurface`, Lichter, Nebel, Audio-Ambience und HUD um.
- **Zwei Ebenen:** Die X/Z-Ebene ist die Gameplay-Ebene; Y dient der Darstellung (Schiffshöhe, Bob, Türme, Lichtkegel).
- **Pooling & Allokation:** Gegner (pro Typ), Pickups und Schockwellen werden gepoolt; Partikel und Projektile schreiben in vorallokierte Instanz-Buffer.
- **Run-Loadout & Karten:** `Game.rollStarterLoadout()` lost pro Run 1 Kern-Primärwaffe + 1 Kern-Sekundärwaffe samt Welten-Baseline aus; `Player.primarySlots/secondarySlots` führen drei Einträge mit `null` für freie Slots. `rollUpgradeChoices()` garantiert je eine Primär- und Sekundärwahl (Ausbau oder Acquire) plus eine Zufallskarte; Acquire-Karten tragen `acquire: true`. Bei freiem Slot legt `Player.acquirePrimary/acquireSecondary()` direkt an; bei 3/3 öffnet `Game.chooseUpgrade()` den Tauschdialog (`Hud.showSwapTarget()`), und `chooseSwapTarget(slot)` ersetzt den gewählten Slot. Gebenchte Waffen behalten ihre Stufe im Run; es gibt keine persistente Build-Datei.
- **Freischaltung:** `Game.isStageUnlocked()` erlaubt alle Level vor der Freischaltungsfront sowie das aktuelle Front-Level; `handleStageCleared()` erhöht die Front (Level+1, bei Level 10 Welt+1 Level 1; Endboss schaltet Welt 10 komplett frei). `Hud.setProgress()` blendet `WELT WÄHLEN` erst ein, wenn `unlockedWorld > 0 || unlockedLevel > 1`; `openWorldSelect()` rendert gesperrte Level als `disabled` und markiert gesperrte Welten. Nach dem Kampagnensieg wird der Fortschritt auf Welt 1/Level 1 zurückgesetzt, die Freischaltung bleibt erhalten.
- **Upgrade-Modal:** Der Modus `upgrade` friert die Simulation ein, zeigt das Karten-Overlay und wird über `1`/`2`/`3`, Klick/Touch oder Enter auf der fokussierten Karte beendet. Die Kartenlogik liegt in `rollUpgradeChoices()` (`weapons.ts`).
- **Debug-API:** `window.__veyron` bietet u. a. `debugState()`, `debugJumpToWave(n)`, `debugJumpToStage(world, level)`, `debugStartRun(world, level)`, `debugSkipToBoss()`, `debugFinishStage()`, `debugSelectPrimary(slot)`, `debugSetLoadout(primaries, secondaries)`, `debugSetWeapon(id, level)`, `debugSetSecondary(id, level)`, `debugSetFlak/SetNano/SetEmp(level)`, `debugSetMissiles/Wings/Shield(level)`, `debugSetOverdrive/Armor`, `debugSetBossHpFraction(f)`, `debugSpawnEnemy(...)`, `debugSpawnPickup(kind, x)`, `debugSetQuality(...)`, `debugClearBullets()` und `debugGod`. `debugState()` liefert u. a. Welt/Level/Levelart/Leveldauer, Fortschritt und Freischaltung (`progressWorld`, `progressLevel`, `unlockedWorld`, `unlockedLevel`), Run-Baseline, Slots, Waffen-/Sekundärstufen, Bossname/-phase/-mini, Pickups, Qualitätsprofil, Render-Skalierung, Portrait-Flag und `fieldHalfWidth`; `audio.debugInfo()` meldet Engine-Typ, Banken/Clips/Loops, Voices, Failed, Zone, Ducking, Musik-/Ambience-Gain und Engine-Layer.
- **Audio-Architektur:** `AudioSystem.ensure()` initialisiert den AudioContext, lädt `manifest.json` und die OGG-Dateien asynchron (Dekodierung über `decodeAudioData`); `update()` steuert Busse, Ducking, Loop-Crossfades, Engine-/Hüllenwarnung, zufällige Ambience-Events und die Musikzielwahl. Alle Sounds sind gebacken; die Laufzeit erzeugt keine Oszillatoren.
- **Android-Host-Bridge:** `src/main.ts` registriert `window.__veyronHost` mit `handleBack()`, `onBackground()`, `onForeground()` und meldet `VeyronHost.onGameReady()`; `VeyronHost.isLowRamDevice()` liefert die Low-RAM-Erkennung an `quality.ts`.

## Tests & Verifikation

`npm run smoke` prüft in einem echten Headless-Chrome-/Chromium-/Edge-Fenster (Desktop 1440×900, Touch-/Landscape-Emulation 914×411 und Touch-/Portrait-Emulation 411×914) **135 Checks** – aktuell **135/135 bestanden**:

1. Titel, VEYRON-Branding, Build-Version 1.0.3, Attract-Mode, kein Loadout-Menü (`#btn-loadout`/`#overlay-loadout`/`#title-loadout-summary` fehlen), keine Build-/Loadout-Keys, Level-Auswahl verborgen
2. Erster Start zwingend Welt 1/Level 1; Level 1 per Debug abschließen → Level 2 + Freischaltung in `localStorage`; Titel zeigt `WELT WÄHLEN`; Welten-Overlay mit 10 Welten/100 Leveln, aber nur 2 freigeschaltet und 98 gesperrt (9 gesperrte Weltkarten); Level 2 wählbar; zurück auf Level 1, Freischaltung bleibt
3. Kompaktes HUD: oberes HUD < 16 % der Höhe, Primär-Dock unten am Rand, Kombo im Score-Feld (kein Overlay, bleibt bei Combo-Anzeige unter 16 %), Sekundär-Chips im Statusfeld; HUD zeigt 1 belegten + 2 freie Primär-Slots und 1 belegtes + 2 freie Sekundär-Slots; Run startet mit 1 Kern-Primär- & 1 Kern-Sekundärwaffe, Baseline Stufe 1; Kombo-Anzeige im Score-Block; Schießen & Score; sechs Runs verlosen unterschiedliche 1+1-Startwaffen
4. Bewegung (D/A), freie Slots sind gesperrt (Taste 2 wechselt nicht); mit 3 belegten Slots: Slot-Wechsel per Taste `2` und Klick auf das untere Dock, Waffenstufen bleiben erhalten
5. Upgrade-Kapsel: genau 3 Karten, Primär- & Sekundärwahl garantiert, Karten sind Ausbau (Stufe+1) oder neue Waffe; bei 1/1 füllt eine neue Waffe den freien Slot direkt (kein Tauschdialog); **Ausbau** erhöht Stufe um 1 und aktualisiert ggf. das Dock; bei **3/3** öffnet eine neue Primärwaffe den **Waffentausch-Dialog** (alle 3 alten Waffen mit Stufe), Abbrechen führt zu den 3 Karten zurück, gewählter Slot 2 wird getauscht (andere Slots & alte Stufe bleiben, neue Waffe wird aktiv); Sekundär-Tausch per Taste `3` ersetzt gezielt Slot 3; MK-X-Cap; kein persistenter Build/Loadout
6. Flak/EMP/Nano: Flak zerstört Gegner automatisch, EMP löscht Projektile, Nano heilt, Chips zeigen FLAK/EMP/NANO
7. Schild, Drohnen & Respawn: Drohnen feuern autonom, Chips zeigen Stufe, Overdrive/HUD, Schildabsorb, **Schild-Ram zerstört Gegner nicht sofort**, Respawn-Downgrade der aktiven Waffe
8. Qualitätsstufen HOCH/MITTEL/NIEDRIG inkl. Profilen und Pause-Grafikschalter; Pause zeigt Build-Version 1.0.3
9. Audio-Engine: gebackene OGG-Assets geladen (`baked-ogg`), 42 Banken / 117 Clips, 12 Loops (5 Musik, 3 Ambience, 3 Engine, Warnung), keine Fehler, Ducking, Musik-/Ambience-Loop, Engine-Layer reagiert auf Bewegung
10. Zwischenboss Level 5: IRON CRUSHER (Mini, Phase I → II), kompakte Bossleiste unter dem oberen HUD, Übergang zu Level 6, Fortschritt in `localStorage`
11. Welt-Endboss Level 10: STEEL TYRANT (3 Phasen), Übergang zu Welt 2 (CRIMSON DUNES) inkl. HUD, Audio-Zone `asteroid`, Fortschritt
12. Alle 10 Welten anspringbar, Level 1 wird pro Welt länger, Audio-Zonen city/asteroid/planet, Omega Prime als finaler Boss, Kampagnenende im Titel, Fortschritt auf W1/L1 zurückgesetzt, **alle 100 Level bleiben freigeschaltet**, kein persistenter Build
13. Game Over, Statistik, Highscore in `localStorage`, Retry per Enter mit Highscore-Erhalt
14. Touch & Landscape: Joystick/Feuerknopf/Multitouch, kompaktes oberes HUD, Primär-Dock unten über dem Pause-Knopf ohne Überlappung mit Joystick/Feuerknopf, Bossleiste kompakt unter dem oberen HUD, UI-Zustände, Pause/Grafik/Fortsetzen
15. Hochformat: Touch-Erkennung, kein horizontaler Überlauf, Portrait-Kamera & schmaleres Feld, oberes HUD < 14 % Höhe, Dock unten ohne Überlappung mit Joystick/Feuer/Pause, Portrait-Bossleiste, Joystick & Feuerknopf funktionieren
16. Keine Console-Errors oder Page-Errors auf Desktop-, Touch- und Portrait-Seite

Die Screenshots des Tests (`01-title.png`, `02-upgrade.png`, `02b-swap-picker.png`, `03-worlds.png` … `11-portrait-boss.png`) landen unter `test-output/smoke/`; `results.json` enthält die Detailergebnisse.

### Balance-Prüfung

- Primär-DPS L10 (ohne Pierce-/Splash-Gewichtung): Puls ~661, Streufeuer ~769, Laser-Lanze ~681, Nova ~470 (plus 50 % Splash), Kettenblitz ~149 pro Ziel (bis 4 Kettenziele), Massentreiber ~1098 (langsam, 2 Schüsse, Durchschlag 5).
- Die früheren Ausreißer (z. B. Lancen-/Raketen-/Nova-Sprünge) wurden durch komprimierte Kurven geglättet; große Multiplikatoren gibt es nur noch bei klar definierten Meilensteinen (z. B. zweiter Schuss Massentreiber ab L7, dritter Kettenblitz-Bolzen ab L9).
- Boss-HP steigt von 10.800 (Welt 1) auf 28.080 (Welt 10); mit MK-X-Waffen ergeben sich Boss-TTK von ca. 10–26 s (Massentreiber) bzw. 14–43 s (Puls/Streufeuer). Die Welten-Baseline hebt Start- und frisch angebotene Waffen mit der Welt an, ohne einen Build über Runs zu übertragen.
- Welten-Hülle (`hpMul`) steigt von 1,0 auf 7,3, Feuer/Tempo auf 1,22. Drops sind selten und nach Gegnertyp gewichtet; Bosse liefern planbar 1 Upgrade + 1 Repair. Da jeder Run mit 1+1 Startwaffen beginnt, Waffentausch Slots ersetzt und Stufen nur innerhalb des Runs erhalten bleiben, entsteht kein dauerhafter Snowball.

### Android-Emulator-Test

Geprüft im Emulator **Medium_Phone** (Android 17 / API 37, 1080×2400 @ 420 dpi, Software-Renderer SwiftShader) mit dem Paket **`de.veyron.app`** (App-Name „Veyron“, adaptives Chrom-V-Icon), zuletzt mit dem aktuellen Release-Build:

- **Frischer Start:** Nach `pm clear` zeigt der Titel im Hochformat **nur** `EINSATZ STARTEN` (kein `WELT WÄHLEN`, kein Loadout-Menü), Fortschritt `WELT 01 // IRON FRONTIER · LEVEL 01` (Screenshot `docs/screenshots/android-title.png`).
- **Gameplay:** Tippen auf `EINSATZ STARTEN` startet Welt 1/Level 1 mit 1 zufälligen Primär- und 1 zufälligen Sekundärwaffe; das HUD zeigt die freien Slots als `FREI`, kompakt oben (Score/Best, Welt/Level, Hülle/Leben, winzige Sekundär-Chips) und die drei Primär-Slots unten über dem Pause-Knopf ohne Überlappung mit Joystick/Feuerknopf (Screenshot `docs/screenshots/android-action.png`). Keine `FATAL EXCEPTION`/`AndroidRuntime`-Fehler im Logcat.
- **Qualität:** SwiftShader wird als `NIEDRIG` erkannt (Direct-Render, keine Reflexion/Bloom/Scatter/Motes); die adaptive Auflösung regelt wie vorgesehen herunter.
- **Touch, Pause, Zurück & Rotation:** Die Joystick-/Feuerknopf-Logik, Pause, Zurück-Kette und Live-Rotation wurden per CDP/Emulator verifiziert; die nativen Pfade in `MainActivity`/`Input` blieben unverändert.
- **Release-APK (1.0.3):** Mit Debug-Keystore signiert, per `adb install -r` installiert und gestartet; Titel und Gameplay rendern, keine Crash-Logs.

Hinweis: Ein physisches Altgerät stand nicht zur Verfügung. Die Low-/Auto-Stufe ist gezielt für solche Geräte ausgelegt; im Pause-Menü kann die Grafikstufe jederzeit manuell umgeschaltet werden. Eine akustische Hörprobe der gebackenen Audio-Assets auf einem realen Gerät steht noch aus (die technische Lade-/Loop-/Ducking-Kette ist per Smoke-Test und `audio.debugInfo()` verifiziert).

## Rechtliches / Inspiration

Dieses Projekt ist eine **Fan-Hommage** an die Idee und das Setting von *XENON* (The Bitmap Brothers, 1988) und eine eigenständige Neuinterpretation. Es enthält keine Grafiken, Sounds, Leveldaten oder Markeninhalte des Originals. Schriften: Orbitron und Rajdhani via `@fontsource` (SIL Open Font License). Three.js steht unter MIT-Lizenz.
