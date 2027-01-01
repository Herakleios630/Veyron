# VEYRON

**Veyron** ist eine moderne Neuinterpretation des C64-/PC-Klassikers **XENON** (The Bitmap Brothers, 1988) als vertikaler Shoot-’em-up – mit einer kompletten Kampagne aus **10 Welten × 10 Leveln = 100 Leveln**, einem **Mini-Boss am Ende jedes Levels 1–9**, einem **Welt-Endboss in jedem Level 10** und einem finalen Kampagnenboss. Die erste Welt – **Iron Frontier / Xenon-Stadt** – ist bewusst eine Retro-Hommage an das Original: blaue, genietete Metallplatten, graue Straßen und Octagon-Pads mit Kuppeln und Schächten, gelb-orange Dart-Jäger, graue Stahlgleiter, Chrom-Logo und ein Stahl-/Amber-HUD. Darunter steckt eine moderne Engine: PBR-Materialien, planare Reflexionen, Bloom, volumetrisches Licht, Color Grading und eine adaptive Qualitäts-/Performance-Pipeline.

Spielerisch bietet Veyron **6 Primärwaffen bis MK X** und **6 Sekundärsysteme** (Zielraketen, Flak-Geschütz, Begleitdrohnen, Phasenschild, Nano-Reparatur, EMP-Impuls). Es gibt **keine Waffenauswahl im Titelmenü**: Jeder Run beginnt mit **1 zufälligen Kern-Primärwaffe und 1 zufälligen Kern-Sekundärwaffe**; die übrigen Slots bis **3/3** sind frei. Waffen und Ausbaustufen kommen ausschließlich über **Upgrade-Kapseln** aus dem Spiel: Jede Kapsel bietet drei zufällige Karten – Ausbau einer Waffe (Waffenlevel +1) oder eine neue Waffe. Bei freien Slots wird die neue Waffe direkt angelegt; bist du bereits bei **3/3**, wird daraus ein **Waffentausch**: Du wählst aus, welche deiner drei alten Waffen (samt angezeigter Stufe) gegen die neue getauscht wird. So bleibt jeder Run anders, ohne dass du vor dem Start etwas konfigurierst. Jedes der zehn Level einer Welt dauert vor dem Boss `48 + 3·Welt + 1,5·((Level−1) mod 3)` Sekunden (also 48–51 s in Welt 1 und 75–78 s in Welt 10) und endet mit einem Boss. Jede Waffe hat ab MK II eigene **Level-Perks** (Krit, Markierung, Verlangsamung, Kill-Rush, Panzerbrecher, Splitter, Ketten-Fokus …) statt nur höherer Zahlen; das **Flak-Geschütz** baut ab MK II einen CIWS-Abfangschirm gegen gegnerische Projektile auf. Kleine Pickups liefern Leben, Schildladungen, Reparatur sowie **Credits** und Punkte; Credits gibt es zusätzlich am Ende jedes Levels und im **Shop** für Schiff-Lackierungen. Mit **F** (oder dem Modus-Button) transformierst du zwischen **Flugmodus** und **Bodenmodus**: Bodenmodus ist langsamer, bekämpft Oberflächenziele (Türme, Panzer) und weicht Bodensperren aus; Flugmodus bekämpft Luftziele und überfliegt Bodenhindernisse, wird aber von Luftsperren getroffen. Boss-Phasen fordern gezielte Moduswechsel (Phase I Boden, Phase II Flug, Weltboss Phase III offen). **Vier Boss-Archetypen** mit eigenen 3D-Modellen, Phasenmechaniken und Welt-Paletten (BASTION, RAPTOR, HIVE, LEVIATHAN) rotieren in jedem Level; jeder Boss besitzt einen leuchtenden **Schwachpunkt-Kern (2× Schaden)** und kompaktere Hüllenwerte für kürzere, fairere Kämpfe. Pro Welt gethemte Gegner mit **Domänen-Ringen** (Luft cyan, Boden amber), Geschosse mit **Leucht-Halos** (Luft-Orbs rund, Boden-Tracer gestreckt), klar unterscheidbare Pickups (Waffenkiste, Münze, Kreuz, Hex-Schild, Herz) sowie die visuell überarbeitete **CIWS-Flak mit dichten Leuchtspursalven** und größeren, deutlicheren **Drohnen** verbessern die Lesbarkeit. Der Plan für WLAN-Multiplayer und einen webbasierten Xbox-Port liegt in [`docs/PLAN-MULTIPLAYER-XBOX.md`](docs/PLAN-MULTIPLAYER-XBOX.md) (noch nicht umgesetzt). Die Level-Auswahl erscheint im Menü erst, nachdem du Level freigeschaltet hast; beim ersten Start geht es zwingend mit **Welt 1, Level 1** los.

Das **HUD ist auf ein Minimum reduziert**: Score mit Kombo, Bestwert und Credits kompakt oben links, Welt/Level/Zone und zehn Level-Pips oben mittig, Hülle/Schild/Leben und winzige Sekundär-Chips oben rechts. Die Primärwaffen-Auswahl ist kein breites Dock mehr, sondern ein einzelner kompakter **Waffen-Umschalter** (Desktop unten mittig; auf Touch **rechts oberhalb des Feuerknopfs, oberer Button**), der per Klick/Tap weiterschaltet und die belegten von drei Slots als kleine Pips zeigt. Direkt darunter sitzt der **Modus-Button** (FLUG/BODEN, Taste F) mit Empfehlungs-Puls, sobald ein Oberflächenziel oder eine Boss-Phase den anderen Modus verlangt. Beide Buttons sind auf der rechten Seite beim Feuerknopf gebündelt und reagieren auf Touch sofort beim Pointerdown – auch gleichzeitig mit gehaltenem Joystick oder Feuerknopf. Die Kombo ist in das Score-Feld integriert und verdeckt kein Spielfeld mehr. Dazu kommen längere, dichte Level (48–78 s plus Bossphase), mehr kleine Pickups, seltene Waffen-Kapseln (2–3 pro Level), ein **Rüstungs- und Durchdringungssystem** (hyperbolische Schadensreduktion, Panzerbrecher/Overdrive/Overdrive-Penetration und doppelter Kernschaden), **CIWS-Flak-Bursts** mit Projektil-Abfang, Touch-Steuerung mit virtuellem Joystick + Feuerknopf, Hoch- und Querformat sowie eine Audio-Engine mit 117 gebackenen OGG-Soundclips, 7 gelieferten MP3-Musiktracks (Menü, 4 Level-Tracks, 2 Boss-Tracks) und 7 gebackenen Endlos-Loops (Ambience, Engine, Warnung). **Version 1.7.0** erweitert das Spiel um **Setpiece-Levelrezepte** (jedes Level 1–10 hat eine eigene Signaturfolge, z. B. Panzerkolonne, Luftüberlegenheit, Turmkreuzfeuer, Saucer-Zange), **eine Welten-Signaturgefahr pro Welt** mit Telegraph, **phasengekoppelte Boss-Arena-Hindernisse**, **Elite-Affixe**, **Support-Drohnen**, zwei neue Oberflächen-Archetypen (**Mörser**, **Strafenläufer**), **Mini-Boss-Protokolle** (Kern rotiert/Eskorte, Arena-Enrage), **Archetyp-Signaturangriffe** mit Welt-Modifikatoren, **Modi-Verteidigungsprofile**, **bedarfsgesteuertes EMP**, **Reroll-Token pro Level**, **Fokus-Hitbox + Graze-Bonus**, ein **Pause-Build-Panel**, **Bereitschaftsanzeigen** der Sekundär-Chips, **Schwachpunkt-Feedback**, **Karten-Deltas**, die **Anzeige bis zu 5 Leben**, **Steuerkarten für F/Shift/Touch** sowie dezente **Bodenschatten/Outlines statt greller Domänen-Ringe**.

Gebaut mit **TypeScript**, **Three.js** und **Vite**. Alle Modelle und Texturen werden zur Laufzeit prozedural erzeugt; die Audio-Assets werden offline mit Python-DSP gebacken und als OGG Vorbis in die App gebündelt. Es werden keine Original-Assets des Klassikers verwendet. Repository: <https://github.com/Herakleios630/Veyron>

![Titelbild](docs/screenshots/title.png)

| Gameplay (Flugmodus, 1/1 + freie Slots) | Bodenmodus: Panzer, Turm, Barrikade & Luftsperre |
| --- | --- |
| ![Gameplay](docs/screenshots/action.png) | ![Bodenmodus](docs/screenshots/ground-mode.png) |

| Waffentausch bei 3/3: alte Waffe wählen | Upgrade-Kapsel: Ausbau oder neue Waffe |
| --- | --- |
| ![Waffentausch](docs/screenshots/swap.png) | ![Upgrade](docs/screenshots/upgrade.png) |

| Shop: Schiff-Skins für Credits | Pickups: Waffe, Credits, Reparatur, Schild, Leben |
| --- | --- |
| ![Shop](docs/screenshots/shop.png) | ![Pickups](docs/screenshots/pickups.png) |

| Mini-Boss am Levelende (jedes Level 1–9) | Vier Boss-Archetypen mit Welt-Paletten |
| --- | --- |
| ![Mini-Boss](docs/screenshots/miniboss.png) | ![Boss-Varianten](docs/screenshots/boss-variants.png) |

| Schwachpunkt-Kern & Boss-Variante | CIWS-Flak-Leuchtspur & Drohnen |
| --- | --- |
| ![Boss-Schwachpunkt](docs/screenshots/boss-weakpoint.png) | ![Flak & Drohnen](docs/screenshots/flak-drones.png) |

| Welt 2: Crimson Dunes | Welten-Auswahl (anfangs gesperrt) |
| --- | --- |
| ![Crimson Dunes](docs/screenshots/world2.png) | ![Welten](docs/screenshots/worlds.png) |



| Touch: Gameplay (Querformat) | Touch: Bossleiste im Querformat |
| --- | --- |
| ![Touch-Gameplay](docs/screenshots/touch-landscape.png) | ![Touch-Boss](docs/screenshots/touch-landscape-boss.png) |

| Hochformat: Titel | Hochformat: Gameplay |
| --- | --- |
| ![Portrait-Titel](docs/screenshots/portrait-title.png) | ![Portrait-Gameplay](docs/screenshots/portrait-action.png) |

| Hochformat: Boss |
| --- |
| ![Portrait-Boss](docs/screenshots/portrait-boss.png) |

| Android (Release-APK, frischer Start) | Android: Flugmodus mit Modus-Button |
| --- | --- |
| ![Android-Titel](docs/screenshots/android-title.png) | ![Android-Gameplay](docs/screenshots/android-action.png) |

| Android: Bodenmodus per Tap aktiviert |
| --- |
| ![Android-Bodenmodus](docs/screenshots/android-ground.png) |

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
npm run smoke           # E2E-Smoke-Test (194 Checks, startet eigenen Vite-Server)
npm run android:sync    # Web-Build + Sync der Assets ins Android-Projekt
npm run android:debug   # ... und Debug-APK bauen
npm run android:release # ... und Release-APK bauen
```

Der Smoke-Test benötigt einen lokalen Chrome, Chromium oder Edge. Der Pfad kann über `CHROME_PATH` gesetzt werden; mit `SMOKE_URL` kann ein bereits laufender Server verwendet werden.

## Versionierung

Aktueller Build: **1.7.0** (Anzeige im Pause-Menü unten, `debugState().version`, Android `versionName`).

- **Single Source of Truth:** `package.json` (`version`) wird in `vite.config.ts` als `__APP_VERSION__` ins Bundle eingesetzt und in `src/main.ts` in alle `[data-build-version]`-Elemente geschrieben.
- **Android:** `app/build.gradle.kts` nutzt `appVersionName` für `versionName` und die APK-Dateinamen (`Veyron-<version>-debug/release.apk`). `versionCode` folgt dem Schema `major * 10000 + minor * 100 + patch` (1.7.0 → `10700`), damit Updates monoton bleiben.
- **Release-Ablauf:** Version in `package.json` und `app/build.gradle.kts` (`appVersionName`, `versionCode`) gemeinsam erhöhen, `npm run smoke`, APK bauen, `README.md`-Version aktualisieren, committen und Tag `v<version>` pushen. Minor-Builds erhalten `+1` in der Minor-Stelle (1.0.3 → 1.1.0), größere Umbauten eine neue Major-Version.

## Android-Version

Die Android-App ist ein schlanker, offlinefähiger WebView-Wrapper: Der Vite-Produktionsbuild wird nach `app/src/main/assets/www` gebündelt und über eine lokale virtuelle `https://appassets.androidplatform.net/`-Origin ausgeliefert. Die App deklariert **keine Internet-Berechtigung** und lädt keine externen Ressourcen.

- **Hoch- & Querformat:** `sensor` – die App startet im Hochformat und wechselt beim Drehen live ins Querformat (bzw. zurück), ohne Neustart und ohne Zustandsverlust. Ausgeblendete Systemleisten, Keep-Screen-On und Padding für Display-Cutouts/Notches.
- **Touch-Steuerung:** linker Bildschirmbereich = dynamischer **virtueller Joystick**, rechter Bereich = **Feuerknopf** (halten), Pause-Button mittig unten. Mehrfingergesten (Joystick + Feuer gleichzeitig) werden unterstützt; der Waffen-Umschalter, der Modus-Button (untere Ecke über Joystick/Feuer), Overlays, Upgrade-Karten, die Zielauswahl beim Waffentausch und der Shop werden angetippt. Die Web-Oberfläche erkennt Touch-Geräte automatisch (`pointer: coarse`) und tauscht Tastatur-Hinweise gegen Touch-Karten aus.
- **Kompaktes HUD:** oben Score + Bestwert + Credits (Kombo erscheint klein darunter, sobald sie läuft), mittig Welt/Level/Zone mit Level-Pips, rechts Hülle/Schild/Leben plus winzige Sekundär-Chips (`FREI` für offene Slots). **Waffen- und Modus-Button bilden eine kompakte Spalte rechts über dem Feuerknopf:** Waffen-Umschalter oben (Symbol, Kürzel, Stufe, 3 Slot-Pips), Modus-Button unten (▲ FLUG / ▼ BODEN, Taste F) – in Quer- und Hochformat, ohne Überschneidung mit Joystick, Feuerknopf oder Pause. Beide lösen schon beim Pointerdown aus und funktionieren daher parallel zu gehaltenem Joystick/Feuer. Die Bossleiste erscheint kompakt unter dem oberen HUD inkl. Modus-Anforderung (`PHASE I · BODEN`).
- **Performance:** Die App meldet über die Host-Bridge `isLowRamDevice()`; zusammen mit GPU-/Kern-/RAM-Heuristiken wählt das Spiel automatisch die Qualitätsstufe (auf dem Emulator `NIEDRIG` mit Direct-Render). Die Renderauflösung passt sich zur Laufzeit an; im Pause-Menü kann die Grafikstufe manuell umgeschaltet werden (`AUTO → HOCH → MITTEL → NIEDRIG`).
- **Zurück-Taste:** im Spiel → Pause, in der Pause → Titel, im Game Over → Titel, im Titel → App beenden; im Upgrade-Menü wird sie bewusst ignoriert. Das Pause-Menü bietet zusätzlich „ZUM TITEL“.
- **Lifecycle:** Bei Home/App-Wechsel pausiert das Spiel, der WebView wird angehalten und der WebAudio-Kontext suspendiert. Beim Zurückkehren wird der Ton wieder aufgenommen, das Spiel bleibt bewusst pausiert.
- **Audio:** Volle Veyron-Audio-Engine auch im WebView: 42 gebackene SFX-Banken (117 OGG-Clips), 7 MP3-Musiktracks (Menü, 4 Level-Tracks, 2 Boss-Tracks), 3 Ambience-/3 Engine-/1 Hull-Loop, Bus-Mixing, Ducking und adaptive Musikwahl (siehe „Audio-Engine“).
- **App-Icon:** Adaptives Veyron-Emblem – Chrom-V mit orange glühendem Energie-Kern auf dunkelblauem, gerastertem Xenon-Plattenhintergrund (`app/src/main/res/drawable/ic_launcher_foreground.xml` + `ic_launcher_background.xml`).
- **Paket:** `de.veyron.app`, App-Name **Veyron**, minSdk 26, targetSdk 37, Version **1.7.0** (versionCode 10700).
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

- `app/build/outputs/apk/debug/Veyron-1.7.0-debug.apk`
- `app/build/outputs/apk/release/Veyron-1.7.0-release.apk`

Installation auf einem Gerät mit USB-Debugging:

```bash
adb install -r app/build/outputs/apk/release/Veyron-1.7.0-release.apk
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
| `F` | **Transformation Flugmodus ↔ Bodenmodus** (Cooldown 1,2 s, kurze Unverwundbarkeit 0,5 s) |
| Klick/Tap auf Waffen-Umschalter | Belegte Primär-Slots zyklisch durchwechseln |
| `Shift` halten | Präzisionsflug (langsamere, feinere Bewegung) |
| Touch links: Joystick | Virtueller Joystick im linken Bildschirmbereich – bewegt das Schiff relativ |
| Touch rechts: Feuerknopf (halten) | Feuert die aktive Primärwaffe; Multitouch mit Joystick |
| Touch: Waffen-Umschalter (rechts über dem Feuerknopf, oben) | Primärwaffe zyklisch wechseln; reagiert sofort beim Pointerdown, auch parallel zu Joystick/Feuer |
| Touch: Modus-Button (rechts über dem Feuerknopf, unten) | Transformation zwischen Flug- und Bodenmodus; ebenfalls multitouch-fähig |
| Titel: **SHOP** | Hangar öffnen: Schiff-Skins mit Credits kaufen/ausrüsten (jederzeit, auch ohne Fortschritt) |
| `1` `2` `3` im Upgrade-Menü | Upgrade-Karte auswählen (alternativ Karte anklicken/antippen) |
| `R` im Upgrade-Menü | **Reroll-Token** einsetzen: alle drei Karten neu ziehen (1× pro Level, auch per Button) |
| `1` `2` `3` im Waffentausch-Dialog | Alte Waffe aus Slot 1/2/3 wählen, die gegen die neue getauscht wird |
| `Esc` / `Backspace` im Waffentausch-Dialog | Tausch abbrechen und zu den 3 Karten zurückkehren |
| `P`, `Esc` oder Pause-Button | Pause / Fortsetzen bzw. Pause-Menü mit **Build-Übersicht** (Primär, Sekundär, Systeme, Weltgefahr, Boss-Protokoll) (auf Touch mittig unten) |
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

**Level-Länge (1.6.0):** Alle 10 Level einer Welt dauern vor dem Boss `48 + Welt·3 + ((Level−1) mod 3)·1,5` Sekunden – also 48–51 s in Welt 1 und 75–78 s in Welt 10. Danach folgt der Bosskampf. Gegner kommen über Roster-basierte Beats (Darts, Lancer, Mantas, Saucer, Asteroiden je Welt gewichtet), die Dichte steigt zur Levelmitte hin an. Die Hülle wächst pro Level um 5 % (`hpPerLevel`).

**Bosse:** Mini-Bosse erscheinen in jedem Level 1–9, haben 2 Phasen (Phasenwechsel bei 50 % Hülle), Skalierung 0,72, HP `12.000 × (0,30 + 0,05·Welt + (Level−1)·0,020)` und ein reduziertes Angriffsset. Welt-Endbosse in Level 10 haben 3 Phasen und HP `12.000 × (0,65 + 0,14·Welt)`; Angriffsdichte und Phasensprünge sind begrenzt (maximal +1 Phase pro Treffer). Phasenwechsel löschen feindliche Projektile, lösen eine Schockwelle aus, geben eine **Schonfrist** (1,1 s Mini / 1,3 s Welt) ohne Bossfeuer und werden angekündigt; bei 0 Hülle folgt eine kurze Selbstzerstörung mit Slow-Motion.

**Schwachstellen (1.5.0):** Jeder Boss trägt einen deutlich sichtbaren, gold glühenden **Frontkern** (pulsierender Ring + Kern + Zielmarken). Direkttreffer von Bolzen, Raketen oder Flak-Shells auf diesen Kern im vorderen Bossbereich (`|Δx| ≤ 2,0`, Frontzone) verursachen **2× Schaden**, blitzen gold auf und verkürzen den Kampf bei gutem Zielen deutlich; Flächen-/Ketten-/EMP-Schaden auf die Bossmitte zählt normal. Die Boss-Hüllenwerte wurden zusätzlich um ca. 30–35 % gesenkt: Welt-1-Miniboss L1 hat 3.600 HP (effektiv ~1.800 mit Kern-Treffern), Weltboss L1 7.800 HP. Boss-Namen enthalten Level-Suffix und Archetyp (z. B. `IRON CRUSHER V · BASTION`).

**Boss-Archetypen & Welt-Individualisierung (1.3.0):** Es gibt vier eigenständige 3D-Modelle mit eigenen Angriffsmechaniken, die den 10 Welten zugeordnet sind:

| Archetyp | Modell / Silhouette | Mechanik-Schwerpunkt | Weltboss-Zuordnung (Welt) |
| --- | --- | --- | --- |
| **BASTION** | Breite Belagerungsplattform mit Flügel-Planform, Karapax, Seiten-Sponsons, Horn-Pods und zwei Ringen (bisheriges Kernmodell) | Zwillings-Salven, Zielschüsse, ab Phase II langsame Spiralen, in Phase III Lückenwände; ruhigster Einstieg | W1, W5, W8, W10 |
| **RAPTOR** | Schmale Delta-Form mit zwei Cone-Prongs, Nacellen, Visor/Auge und flankierenden Rotorringen | Phase I präzise Zielpaare, Phase II Fächer + Spirale, Phase III Zielsalven + Lückenwände | W3, W6, W9 |
| **HIVE** | Organischer Kern mit fünf kreisenden Icosaeder-Pods, Tentakeln, grüner Augenlinse | Phase I langsame Cluster, Phase II 2-armige Spirale + stationäre Sporen mit Warnring, Phase III Pod-Fächer + Zielschüsse; Pods schrumpfen pro Phase | W4, W7 |
| **LEVIATHAN** | Kopf mit Schnauze, Fangzähnen und 7-teiligem, wellenförmig schwingendem Schweif | Phase I Lückenwände mit sicherem Korridor + Einzelziele, Phase II 2-armige Spirale, Phase III schnellere rotierende Lückenwände | W2, W6, W9 |

**Mini-Bosse rotieren pro Level** durch alle vier Archetypen (`(Welt + Level − 1) % 4`): Welt 1 zeigt in Level 1–6 BASTION, LEVIATHAN, RAPTOR, HIVE, BASTION, LEVIATHAN – also vier klar unterschiedliche Modelle statt neunmal desselben Bosses; jeder Mini-Boss trägt zusätzlich einen Level-Suffix (`I`–`X`) und den Archetypnamen. Jede Welt färbt die Boss- und Gegnermaterialien über ihre eigene Palette (`applyWorldTheme` / `applyBossPalette`): Eisenfront bleibt klassisch, Crimson Dunes sand-orange, Neon Megacity magenta/cyan, Toxic Abyss grün, Frozen Dominion eisblau, Oceanic Depths tiefsee-türkis, Bioforge violett, Void Armada stahlblau, Quantum Rift violett/cyan, Omega Prime gold/weiß. Zusätzlich variieren Boss-Kadenz, Fächerzusatz, Wand- und Sporenfrequenz pro Welt moderat. **Fairness:** Jede Phase schenkt eine Schonfrist (1,1 s Mini / 1,3 s Welt) ohne Feuer, alle Boss-Geschwindigkeiten sind gedeckelt (Ziel ≤ 19, Fächer ≤ 17,5, Spirale ≤ 11,8, Wände ≤ 11,5), Fächer haben breitere Lücken (Step ≥ 0,20), Lückenwände besitzen einen 3-Slot-Korridor um die Spielerposition, Sporen werden mit Warnring angekündigt, und der Boss schießt nicht parallel mit allen Mustern außerhalb seines Archetyps.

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

### Transformation: Flug- & Bodenmodus (1.2.0)

Die klassische Xenon-Transformation ist als taktischer Kernmodus eingebaut – mit einer Kamera, einer X/Z-Spielebene und klaren Domänen statt einer 3D-Kamera-Schwenkung.

- **Wechsel:** `F` (Desktop) oder der Modus-Button (Touch/Desktop) transformiert zwischen **Flugmodus** und **Bodenmodus**. Der Wechsel hat **1,2 s Cooldown**, gewährt **0,5 s Unverwundbarkeit** (kürzer als der Cooldown, kein Dodge-Spam), spawnt Schockwelle/Funken und schaltet das Spielermodell zwischen fliegendem Interzeptor und kompaktem **Hover-Panzer** (eigene Materialkopien, damit Ship-Skins beide Formen umfärben). Ein kurzer Popup fordert bei immunen Treffern zum Moduswechsel auf; der Modus-Button pulsiert, sobald ein Oberflächenziel oder eine Boss-Phase den anderen Modus empfiehlt.
- **Bewegung:** Flug wie bisher 19,5 / 16,5 Einheiten/s (Fokus ×0,56), Boden 14,5 / 12,0 – träger, aber präzise. Die Trefferzone bleibt identisch (0,56), damit kein unsichtbarer Hitbox-Wechsel gelernt werden muss.
- **Ziel-Domänen:**
  - **Luftziele** (Dart, Lancer, Manta, Saucer, Asteroid): im Flugmodus 100 % Schaden, im Bodenmodus nur **35 %** (weiche Affinität, kein hartes Lockout).
  - **Oberflächenziele** (Turm, Panzer; `domain: 'surface'`): im Bodenmodus 100 %, im Flugmodus **immun** (0 Schaden, Funken + „NUR BODENMODUS“-Hinweis). Oberflächen-Gegner erscheinen in jedem Level: Beat 2 ist garantiert ein Oberflächen-Beat, zusätzlich Gewicht `2,2 + Welt·0,12` im Roster; Türme halten Position und feuern gezielte Schüsse, Panzer strafen und feuern 3er-Fächer.
  - **Bosse:** Mini-Bosse fordern **Phase I Bodenmodus, Phase II Flugmodus**; Weltbosse **Phase I Boden, Phase II Flug, Phase III beide Modi** (`weakDomains`). Falscher Modus = immun; Bossleiste zeigt die geforderte Domäne (`PHASE I · BODEN`), Phasenansagen nennen sie ebenfalls. Schaden durch Sekundärsysteme erbt den Modus beim Abfeuern; Raketen und Flak wählen keine Ziele, die im aktuellen Modus immun sind.
- **Modus-Hindernisse:** Während der Spawn-Phase erscheinen alle ~4,3 s abwechselnd:
  - **Barrikade** (Bodenhindernis, amber): trifft nur den Bodenmodus (12 Hüllenschaden), Flugmodus überfliegt sie.
  - **Luftsperre/Arc** (magenta Ring mit Kreuz): trifft nur den Flugmodus (12 Hüllenschaden), Bodenmodus fährt darunter hindurch.
  - Beide scrollen mit der Welt, sind visuell klar form-/farbcodiert und blockieren nie die ganze Breite; Treffer lösen Funken, Schockwelle und kurze Unverwundbarkeit aus.
  - **Welten-Signaturgefahren (1.7.0):** Zusätzlich spawnt alle ~7,6 s die Weltengefahr (Lasergitter, Sandböen, Säurefelder, Eisrutsch, Strömungsbahnen, Bio-Barrieren, Gravitationsfelder) mit 0,8 s Vorwarnung und 9 Schaden (Eisrutsch 6). Eine Übersicht steht in „Version 1.7.0“.
  - **Boss-Arena (1.7.0):** Während Bosskämpfen erscheinen phasengekoppelte Hindernisse (Bodenphase Barrikaden, Flugphase Arcs, Phase III offen, gelegentlich Weltgefahr), damit der erzwungene Moduswechsel räumliche Bedeutung bekommt.
- **Verteidigungsprofil (1.7.0):** Falscher Modus ist nicht mehr doppelt bestrafend: Im Flugmodus richten Oberflächengeschosse nur 60 % Schaden an, im Bodenmodus Luftgeschosse nur 75 % (Bosse ausgenommen); die Schadensaffinität bleibt unverändert.
- **Respawn (1.7.0):** Im Bosskampf startet der Respawn direkt im geforderten Modus der aktuellen Phase (Phase I Boden, Phase II Flug), sonst im zuletzt genutzten Modus.
- **HUD:** Der Modus-Button zeigt `▲ FLUG` (cyan) bzw. `▼ BODEN` (amber), F-Taste und Zustände `is-ground`, `is-cooling`, `is-required` (Puls bei Empfehlung). Die Bossleiste ergänzt die Phasenanzeige um `· BODEN / · FLUG / · OFFEN`.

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
| **Flak-Geschütz** | MK VI | **CIWS-Punktverteidigung + Flächenschaden (1.6.0: Burst-Flak).** Hauptgeschütz: 2–4 Granaten, 9–20 Schaden, Radius 1,8–2,55 m; die CIWS-Läufe feuern **2–5 s dauerhafte Leuchtspur-Bursts** (Cooldown 1,9 s, 10-Hz-Ticks, 11,2 Schaden pro Tick, Splash 50 %, Reichweiten-Envelope 18,5, Stream-Radius 0,94) mit Priorität auf Projektile im Kollisionskurs (Lead `min(0,45 s, dist/170)`) und sonst auf den nächsten verwundbaren Gegner. Jede Detonation/Tick löscht Projektile entlang der Schusslinie bzw. im Radius (1,2 / 1,95 / 2,2 / 2,4 / 2,7 / 3,2 m). Ab **MK II** CIWS aktiv, ab **MK III Annäherungszünder**, ab **MK IV Markierung 2,0–3,0 s**, ab **MK VI 2 CIWS-Schüsse** pro Takt; Overdrive verkürzt das Tick-Intervall. **Optik:** CIWS-Bursts erzeugen dichte Vulcan-Leuchtspursalven aus zwei Mündungen (±0,52) mit heißen Kernen, Amber-/Cyan-Trails, Mündungsfeuer, Mark-Effekt und Detonationsringen (`GameFlak` + `TracerSystem`). |
| **Begleitdrohnen** | MK III | MK I: 1 Drohne, 1 Bolzen, 4,5 Schaden, 0,55 s · MK II: 2 Drohnen, **Zwillingsläufe** (±9,2 seitlich), je 3,4 Schaden, 0,55 s · MK III: 3 Drohnen, 2 Bolzen, 3,5 Schaden, 0,50 s + **Kettenblitz** (1 Sprung, 4,5 m, Falloff 0,60, Markierung 1,4 s). **Optik (1.5.0):** ~1,5× größere Drohnen mit Flügeln, Nacellen, Linse, Halo, Orbit-Ring, Triebwerksspur und Mündungsblitz je Schuss. |
| **Phasenschild** | MK III | 1/2/3 Ladungen, Nachladen 16/14/12 s, Absorb-Unverwundbarkeit 0,7/0,9/1,1 s. Ab **MK II Konterimpuls**: löscht gegnerische Projektile im Radius 2,2 m (MK III: 3,0 m). Die Schildaufladung profitiert ab Nano MK III von 20 % schnellerem Recharge. |
| **Nano-Reparatur** | MK VI | Regen 0,5/0,75/1,0/1,3/1,6/2,0 Hülle/s. **MK II Notfallprotokoll** (+15 Hülle unter 35 %, CD 18 s) · **MK III Schildkopplung** (Schild-Recharge 20 % schneller) · **MK IV Adrenalin** (3 s doppelte Regenrate nach Hüllentreffer) · **MK V Notfallprotokoll II** (+20, CD 15 s) · **MK VI Phönix** (1× pro 45 s: tödlicher Treffer → 25 % Hülle + 1,5 s Unverwundbarkeit). |
| **EMP-Impuls** | MK VI | Intervall 9,5/8,8/8,2/7,4/6,6/5,8 s, Radius 4,0/4,2/4,4/4,7/5,0/5,6 m, Schaden 16/20/23/30/40/54. **MK II Markierung 2,5 s** · **MK III Doppelimpuls** (2. Welle nach 0,24 s, 60 % Schaden) · **MK IV Slow 0,8 s (Faktor 0,65)** · **MK V Schild +1 Ladung** · **MK VI 2. Welle 70 % Schaden, Mark 3,5 s, Slow 1,0 s**. Jeder Impuls löscht Projektile und markiert/verlangsamt Gegner im Radius. |

- **Overdrive (Feuerleitung I–V):** +6 % Schaden und +4 % Feuerrate pro Stufe (multiplikativ) für Primärwaffen, Raketen, Flak, Drohnen und EMP (Sekundärsysteme zur Hälfte der Rate).
- **Hüllenpanzerung I–IV:** +20 maximale Hülle pro Stufe (bis 180) und +20 Hülle sofort.
- **Reparaturkapseln (`+`)** heilen 40 Hülle (bei voller Hülle +300 Punkte); Kapseln werden ab 5,2 Einheiten Nähe sanft angezogen und verschwinden am unteren Bildrand.

### Rüstung, Durchdringung & Schwachpunkt (1.6.0)

Gegner besitzen jetzt eine Rüstung mit **hyperbolischer Schadensreduktion**: `DR = Rüstung / (Rüstung + 100)`, wirksamer Schaden `Schaden × (1 − DR_eff)` mit `Rüstung_eff = Rüstung × (1 − Penetration)`. Alle Werte liegen zentral in `src/game/combatMath.ts` (`COMBAT_CONFIG`):

- **Gegner-Rüstung:** Basiswerte je Typ (Dart 16, Lancer/Saucer 22, Asteroid 18, Manta 28, Turm 24, Panzer 36, Mörser 30, Strafenläufer 20, Support 18, Boss 46) × Skala `1 + Welt·0,06 + (Level−1)·0,025 + min(0,20; OverTier·0,05)`. OverTier misst den Ausrüstungsvorsprung gegenüber der Welten-Baseline (`computePlayerPowerLevel` aus aktiven Primär-/Sekundärstufen, max. 9 Stufen) und ist seit 1.7.0 auf **maximal +20 % Rüstung gedeckelt** – Aufrüsten macht Gegner nicht mehr unbegrenzt zäher.
- **Spieler-Penetration:** `Player.armorPenetration` aus Overdrive (`+6 %` pro Stufe, max. 30 %) plus Waffen-Perks (Panzerbrecher); **Schwachpunkt-Treffer** (Frontkern, `|Δx| ≤ 2,0` in der Frontzone) verdoppeln den Direktschaden und ignorieren die Rüstung vollständig (`weakPointArmorPen = 1`). Flächen-, Ketten- und EMP-Schaden auf die Bossmitte zählt normal.
- **Anzeige:** `debugState()` meldet Gegner-Rüstung/DR, Kern-Treffer und Penetration; Smoke-Tests prüfen Rüstungsskalierung, Penetration, Mitigation, Kern-Treffer und die begrenzte Kernfläche. Overdrive und Panzerbrecher-Waffen bleiben damit die Antwort auf gepanzerte Ziele, präzise Kernschüsse die Abkürzung.
- **Schwachpunktfläche (1.7.0):** Der 2×-Kern gilt nur noch auf der **sichtbaren Kernfläche** (`|Δx| ≤ 1,15` in der Frontzone statt bis 4 Einheiten breit) und wandert bei rotierenden Mini-Boss-Protokollen sichtbar mit; Kern-Treffer zeigen einen **Hitmarker**, ein **„KERN 2×“**-Popup, einen Sound und den Zustand **ENTBLÖSST / PANZERT** in der Bossleiste.

### Version 1.7.0: Setpieces, Weltgefahren, Elites, Protokolle & Komfort

**Leveldesign & Kampagne**

- **Levelnamen als Setpiece-Rezepte:** Jedes Level 1–10 besitzt eine feste Signaturfolge (`LEVEL_RECIPES`) statt rein zufälliger Roster-Beats, zusätzlich zu deterministischen Setpieces: **Panzerkolonne** (L2/L7: Panzer + Strafenläufer + Turmkreuzfeuer), **Luftüberlegenheit** (L4: nur Luftziele, keine Oberfläche), **Saucer-Zange** (L3/L6/L8), **Turmkreuzfeuer + Mörser** (L5), **Erster Kontakt** (L1). Die Levelnamen der 100 Level bleiben erhalten und werden über die Rezepte erlebbar.
- **Welt 1 als Onboarding (L1–3):** Kontextprompts beim ersten Oberflächenziel (`F → BODEN`), bei der ersten Luftsperre (`F → FLUG`) und bei der ersten Kapsel (`MODUL WÄHLEN · R = Reroll`); danach übernehmen HUD und Bossleiste.
- **Zweites Kapitel pro Welt (L6–10):** `applyChapterTint()` variiert Nebel (+16 % Dichte), Hintergrund/Fog-Tint, Lichtintensität und Rim-Licht für die zweite Hälfte jeder Welt. `debugState()` meldet `chapter` und `fogDensity`.
- **Signaturgefahr pro Welt:** Zusätzlich zu Barrikade/Arc erscheint alle ~7,6 s die Weltgefahr – W1/W3/W10 **Lasergitter** (Luft), W2 **Sandböen** (Luft), W4 **Säurefelder** (Boden), W5 **Eisrutsch** (Boden, 6 Schaden), W6 **Strömungsbahnen** (beide), W7 **Bio-Barrieren** (Boden), W8/W9 **Gravitationsfelder** (Luft). Signaturgefahren haben eine **0,8 s Vorwarnung** (Objekt wächst sichtbar an) und richten 9 Schaden an; Barrikade/Arc bleiben sofort scharf (12 Schaden). `HazardSystem` unterstützt jetzt 9 Gefahrenarten mit Pools.
- **Boss-Arenen mit phasengekoppelten Hindernissen:** Während eines Bosskampfs spawnt `GameCombat` alle 3,4 s (max. 5 aktiv) Hindernisse passend zur geforderten Phase – Barrikaden in der Bodenphase, Arcs in der Flugphase, beide in Phase III, gelegentlich die Weltgefahr. Bei jedem Phasenwechsel (`phaseGrace`) startet ihr Timer neu.
- **Schwierigkeit über Muster statt Hüllenwerte:** Reguläre Hüllenkurve gedämpft (`1 + (hpMul−1)·0,72`, `hpPerLevel` 3,5 % statt 5 %), dafür mehr Druck durch Elite-Affixe, Support, Setpieces, Weltgefahren und Boss-Signaturen.

**Gegner**

- **Mini-Boss-Protokolle:** Level 1–3 **Standard**, Level 4–6 **Kern rotiert + Eskorte** (Schwachpunkt wandert sichtbar, mehr Eskorten, schnellere Eskortentimer), Level 7–9 **Modul-Arena/Enrage** (ab Phase II 0,84× schnellere Angriffe). Das Protokoll steht in der Boss-Ansage und in `debugState().bossProtocol`.
- **Archetyp-Signaturangriffe + Welt-Modifikatoren:** Jeder Boss führt zusätzlich alle ~6,8–8,8 s eine eigene Mechanik aus – **BASTION** Seitenturm-Zwillingsläufe, **RAPTOR** Dash nach vorn + Zielsalve, **HIVE** Brut-Pods (2 Eskorten + 2 Sporen), **LEVIATHAN** Schweif-Sweep von links/rechts. Jede Welt besitzt einen Boss-Modifikator (`BOSS_WORLD_MODS`: Kadenz und zusätzliche Seitenpaare je Welt, z. B. Omega-Kern mit 0,86× Kadenz und 2 Seitenpaaren); `debugState()` meldet `bossWorldMod`.
- **Elite-Affixe pro Welt (ab Level 4):** Elite-Gegner (1,35× Hülle, 1,12× Größe, sichtbare Leuchtkrone) tragen eine Welt-Fähigkeit: **Panzerkolonne** (Iron/Dunes: +50 % Rüstung), **Schildträger** (Neon/Void: 70 × Hüllenfaktor Schild, −45 % Schaden bis es bricht), **Regenerator** (Toxic/Oceanic/Bioforge: +1,2 % Hülle/s), **Cryo-Panzer** (Frozen: −22 % Schaden, slow-immun) und **Phasenversatz** (Quantum/Omega: 20 % Ausweichen ohne Markierung). Feste Elite-Schübe und Elite-Begleitung in späten Beats.
- **Support-Gegner (Aegis-Drohne/Reparaturtender):** Maximal einer pro Level; verbindet die zwei nächsten verbündeten Gegner im Umkreis von 8,5 Einheiten (sichtbare Funken-Tether), sie nehmen **35 % weniger Schaden** und regenerieren 1,2 % Hülle/s. Sein Tod bricht alle Links sofort. `debugState()` meldet `eliteEnemies`/`linkedEnemies`.
- **Oberflächen-Roster 2 → 4:** Neu sind der **Mörser** (markiert die Zielfläche per Warnring, feuert telegraphierte langsame Oberflächen-Shells, ab Welt 6 zwei) und der **Strafenläufer** (repositionierender Hoverläufer mit 3er-Salve schneller Bodentracer). Beide nutzen eigene 3D-Modelle (`createMortarModel`, `createStraferModel`) und sind nur im Bodenmodus verwundbar.
- **Dezente Sichtbarkeit:** Die grellen additiven Domänen-Ringe wurden durch **weiche Bodenschatten** (`EnemyGroundShadows`, NormalBlending) plus dünne, nicht-additive Domain-Outlines (`EnemyDomainOutline`, niedrige Alpha) ersetzt; Leucht-Halos der Projektile bleiben.

**Gameplay**

- **Rüstungs-Überhang entschärft:** `overTierArmorScale` 0,45 → 0,05 pro Stufe, gedeckelt auf +0,20 (`overTierArmorCap`).
- **Modi mit Verteidigungsprofil:** Flugmodus nimmt **40 % weniger Oberflächenbeschuss** (Faktor 0,6), Bodenmodus **25 % weniger Luftbeschuss** (Faktor 0,75), Bosse bleiben ausgenommen; die Schadensaffinität (Oberfläche im Flug immun, Luft im Boden 35 %) bleibt.
- **Respawn im geforderten Boss-Modus:** `Player.respawn(mode?)` übernimmt im Bosskampf die geforderte Domäne (Phase I Boden, Phase II Flug); sonst bleibt der zuletzt genutzte Modus erhalten.
- **EMP bedarfsgesteuert:** Die EMP-Ladung hält bei 0 s an, bis mindestens ein Gegner im Radius, zwei feindliche Projektile im Radius oder ein Boss aktiv ist – kein Verpuffen mehr zwischen den Beats.
- **Reroll-Token pro Level:** Jede Kapsel bietet **REROLL (1)** (Button oder Taste `R`), das alle drei Karten neu zieht und dabei ein identisches Angebot vermeidet; pro Level wird ein Token verdient.
- **Fokus & Graze:** `Shift` zeigt einen leuchtenden **Fokus-Kern** an der echten Trefferzone; knappe Near-Misses (0,42–1,14 Einheiten um die Trefferzone) geben einmal pro Projektil **+15 Punkte** und **+0,25 s Combo-Fenster** (`grazeScore` in `debugState()`).

**UI**

- **Status-HUD:** Leben werden als Herzen (**♥**, bis 5) getrennt vom Schild (**◆**) angezeigt; die Bossleiste zeigt phasengerechte Marken (Mini-Boss 1× bei 50 %, Weltboss 2× bei 66/33 %), den Kernzustand **KERN 2× PANZERT / KERN ENTBLÖSST** und das Protokoll im Tooltip.
- **Sekundär-Chips mit Bereitschaft:** Jeder belegte Chip zeigt **BEREIT / LÄDT / LEER** und einen dünnen Fortschrittsbalken (Schildladungen, EMP-/Flak-/Nano-Cooldowns; Raketen/Drohnen immer BEREIT).
- **Upgrade- & Tauschkarten:** Ausbaukarten zeigen `Vergleich: Bolzen/Schaden/Rate alt → neu` (bzw. System-Trait alt → neu); der Tauschdialog nennt die neue Stufe, warnt bei Downgrades (`⚠ Stufe alt → neu`) und weist darauf hin, dass die alte Waffe im Lager bleibt und zurückholbar ist.
- **Pause als Build-Übersicht:** Das Pause-Menü listet alle 3 Primär-Slots mit Stufe/Trait, alle 3 Sekundärsysteme, Feuerleitung, Panzerung, Hülle, Weltgefahr sowie Boss-Protokoll/-Modifikator.
- **Titel-Steuerkarten:** Desktop-Karten ergänzen `F` (Flug/Boden) und `SHIFT` (Fokus); Touch-Karten erklären Modus-Button und Waffenwechsel rechts über dem Feuerknopf.

### Drops, kleine Pickups, Credits & Shop

**Waffen-Drops (2–3 pro Level):** Jedes Level hat ein Ziel von **2 oder 3 Upgrade-Kapseln** (50/50 zufällig). Gegner liefern höchstens Ziel−1 davon: die natürliche Upgrade-Chance wurde leicht auf 1,0 % × Elite-Multiplikator erhöht (Dart ×0,75, Asteroid ×0,8, Lancer ×1,6, Manta/Saucer ×2,4), zusätzlich greift bei Kill 8 (und bei Ziel 3 bei Kill 18) eine Pity-Kapsel. Der Boss gibt den Rest auf: **mindestens 1, insgesamt genau das Levelziel (2–3) Upgrade-Kapseln + 1 Reparaturkapsel** nahe beim Spieler. So sind pro Level verlässlich 2–3 Waffen-Drops garantiert, ohne dass Gegnerwellen Kapseln im Dutzend regnen.

**Kleine Pickups (häufiger):** Zusätzlich fällt mit 10 % × Elite-Multiplikator ein kleines Pickup (effektiv ca. 7,5–24 % je nach Gegnertyp). Verteilung: **55 % Credits, 22 % Schild, 13 % Reparatur, 10 % Leben**. Reparatur heilt 40 Hülle (voll: +300 Punkte), **Leben** gibt +1 Leben bis max. 5 (voll: +500), **Schild** gibt +1 Schildladung bis max. `max(1, Schildstufe)` – auch ohne Schildsystem als temporäre Ladung (voll: +400), **Credits** gibt 15–25 CR + 150 Punkte. Bosse geben weiterhin eine Reparaturkapsel.

**Pickup-Sprache (1.3.0, klar unterscheidbar):** Jede Kapselart hat eine eigene Silhouette, Farbe, Label (Symbol + Beschriftung) und Animation – nicht nur eine andere Farbe:

| Pickup | 3D-Silhouette | Farbe / Label | Animation |
| --- | --- | --- | --- |
| **Waffen-Upgrade** | Amberfarbene **Waffenkiste** (Box mit Kern, Flossen, Doppelring) + senkrechtes Leuchtfeuer | Amber, Label „W WAFFE“ | Schwerer Spin, Größenpuls, Beam |
| **Credits** | Goldene **Münze** (flacher Zylinder mit Rand, dreht sich um X) | Gold, Label „$ CREDITS“ | Schneller Münz-Flip, kleiner Ring |
| **Reparatur** | Grünes **Kreuz** aus zwei gekreuzten Balken | Grün, Label „+ REPARATUR“ | Sanftes Nicken, Pulsring |
| **Schild** | Cyanfarbene **Hexagon-Scheibe** mit Emblem + Leuchtfeuer | Cyan, Label „◆ SCHILD“ | Doppelring, Orbit-Rotation |
| **Leben** | Rosa **3D-Herz** (zwei Kugeln + Kegelspitze + Glanzpunkt) | Rosa, Label „♥ LEBEN“ | Herzschlag-Puls (Scale), langsamer Spin |

Die Label-Sprites sind 2,25× größer als zuvor und zeigen zusätzlich eine Textbeschriftung; die Geometrien sind pro Art einmal erzeugt und werden gepoolt (keine Allokationen im Update, keine Materialänderung pro Instanz).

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
| **Mini-Boss** (Level 1–9) | 12.000 × (0,30 + 0,05·Welt + (Level−1)·0,020) | 12.000 | 2 Phasen (Boden → Flug), 4 Archetypen pro Level rotierend, Frontkern = 2× Schaden, Skalierung 0,72, reduzierte Dichte |
| **Welt-Endboss** (Level 10) | 12.000 × (0,65 + 0,14·Welt) | 12.000 | 3 Phasen (Boden → Flug → Offen), volles Archetyp-Muster, Frontkern = 2× Schaden |
| **Bodenturm** (surface) | 70 × Welt-Hülle | 300 | Stationärer Oberflächen-Turm: zielt mit 0,38 s Leucht-Telegraph, feuert **langsame gestreckte Tracer** (11,5 u/s × Weltfaktor, gelten als `surface`-Geschosse); **nur im Bodenmodus verwundbar** |
| **Panzer** (surface) | 120 × Welt-Hülle | 480 | Schwerer Oberflächenpanzer: strafend, 3er-Fächer (ab Welt 7: 5er), 0,42 s Telegraph, **langsame Tracer** (11,0 u/s); **nur im Bodenmodus verwundbar** |
| **Mörser** (surface, 1.7.0) | 84 × Welt-Hülle | 420 | Mobiler Oberflächenmörser: markiert die Zielfläche mit Warnring (0,55 s Telegraph), feuert dann langsame Oberflächen-Shells (9,5 u/s; ab Welt 6 zwei), danach Abtauchen; **nur im Bodenmodus verwundbar** |
| **Strafenläufer** (surface, 1.7.0) | 62 × Welt-Hülle | 360 | Schneller Hoverläufer: straft seitlich, 0,36 s Leucht-Telegraph, dann 3er-Salve schneller Bodentracer (13,2 u/s); **nur im Bodenmodus verwundbar** |
| **Support-Drohne** (air, 1.7.0) | 40 × Welt-Hülle | 380 | Aegis-/Reparaturdrohne: verbindet bis zu 2 Gegner im Umkreis von 8,5 Einheiten (−35 % Schaden, +1,2 % Hülle/s), fragil; Tod bricht alle Links. Maximal eine pro Level |
| **Elite-Gegner** (1.7.0) | 1,35 × Hülle | ×1,3 | Ab Level 4: Panzerkolonne, Schildträger, Regenerator, Cryo-Panzer oder Phasenversatz mit sichtbarer Leuchtkrone; Details in „Version 1.7.0“ |

Die Gegner-Roster pro Welt gewichten Darts, Lancer, Mantas, Saucer und Asteroiden unterschiedlich (z. B. Dünen viel Asteroiden, Neon Megacity viele Saucer, Omega Prime alles). Die Hülle skaliert mit `world.hpMul`, seit 1.7.0 gedämpft (`1 + (hpMul−1)·0,72`) plus 3,5 % pro Level, Feuer- und Gegnertempo mit `world.fireMul`/`speedMul` (1,0 → 1,22); die Schwierigkeit tragen zunehmend Elite-Affixe, Support, Setpieces, Weltgefahren und Boss-Signaturen. Jede Welt färbt die Gegnermaterialien (Dart-Gold, Orange, Stahl, Xeno-Akzente) über ihre Szenen-Palette; Welt 1 bleibt klassisch gelb-orange. **Fairness-Tuning 1.3.0:** Lancer-Salven 17 u/s (2 Schüsse in Welt 1–3, 3 danach, 0,14 s Abstand), Manta 15,8 u/s mit breiterem Fächer (Step 0,17) und späterem Feuern, Saucer 14,8 u/s mit 5+2 Fächern im Mindesttakt 1,5 s, Boss-Geschosse mit Geschwindigkeitsdeckeln. Alle Gegner- und Boss-Geschosse sind damit spürbar langsamer und besser ausweichbar; **Sichtbarkeit:** Luftziele bleiben runde Plasma-Orbs, Bodenziele feuern klar erkennbare gestreckte Tracer (`InstancedGroundShells`), beide mit additivem **Leucht-Halo** (`InstancedEnemyHalos`, `InstancedGroundShellHalos`). Seit 1.7.0 markieren statt greller Domänen-Ringe **weiche Bodenschatten** (`EnemyGroundShadows`) und dünne, nicht-additive **Domain-Outlines** (cyan = Luft, amber = Oberfläche) die Gegner; Elite-Gegner tragen eine farbige Leuchtkrone.

### HUD & Kombo

- **Oben links (`hud-score`):** Score groß, Bestwert und **Credits (`CR`)** klein daneben; die **Kombo** erscheint direkt darunter als kompakte Zeile (`×Multiplikator`, Combo-Zähler, kleiner Timer-Balken) im selben Block – kein schwebendes Overlay mehr im Spielfeld.
- **Oben mittig (`hud-wave`):** `WELT xx · LEVEL yy`, darunter der Weltname und zehn kurze Pips. Da jedes Level 1–9 einen Mini-Boss hat, sind diese neun Pips gelb markiert, Level 10 magenta als Weltboss; erledigte Level werden cyan gefüllt, das aktuelle ist hell.
- **Oben rechts (`hud-status`):** Schildladungen (◆) und Hülle mit Hüllenbalken, Leben als Herzen (**♥**, bis zu 5, getrennt vom Schild), darunter drei winzige Sekundär-Chips (Symbol, Kürzel, Stufe, **BEREIT / LÄDT / LEER** samt dünnem Fortschrittsbalken; `FREI` für leere Slots).
- **Modus-Button (`mode-switch`, 1.2.0):** zeigt `▲ FLUG` (cyan) bzw. `▼ BODEN` (amber) mit `F`-Taste, pulsiert bei Empfehlung durch Oberflächenziele/Boss-Phasen und ist während des 1,2-s-Cooldowns gedimmt. Platzierung: Desktop rechts neben dem Waffen-Umschalter; **Touch: rechts oberhalb des Feuerknopfs, unter dem Waffen-Umschalter** (in beiden Ausrichtungen).
- **Waffen-Umschalter (`weapon-switch`, 1.1.0):** ersetzt das frühere breite Primär-Dock. Er zeigt Symbol, Kürzel und Stufe der aktiven Primärwaffe, drei kleine Slot-Pips (belegt/aktiv/leer) und ein Wechsel-Symbol; Klick/Tap schaltet zyklisch weiter, Tasten `1/2/3` wählen direkt, `Q/E` wechseln vor/zurück. Bei nur einer Primärwaffe ist er deaktiviert. Platzierung: Desktop unten mittig am Rand; **Touch: rechts oberhalb des Feuerknopfs, oberhalb des Modus-Buttons** – kompakt, mit der rechten Daumenposition am Feuerknopf erreichbar und ohne Überschneidung mit Joystick, Pause oder Feuerknopf (in den Tests geprüft).
- **Bossleiste (`boss-bar`):** erscheint bei jedem Boss (also in jedem Level) kompakt unter dem oberen HUD (im Hochformat in eigener Zeile darunter), mit Name, Phase (`PHASE I · BODEN` usw.), **Kernzustand** (`KERN 2× PANZERT` / `KERN ENTBLÖSST`, Tooltip mit Protokoll und Welt-Modifikator) und Hüllenbalken mit phasengerechten Marken (Mini-Boss: eine bei 50 %, Weltboss: zwei bei 66/33 %).
- Das HUD belegt damit im Desktop-Querformat ca. 7–8 % der Höhe oben (mit Bossleiste ca. 11 %), im Touch-Querformat ca. 15 % oben plus schmalem Umschalter am unteren Rand, im Hochformat ca. 10 % oben plus Umschalter unten rechts; der Großteil des Bildschirms bleibt Spielfeld.

### Audio-Engine (gebackene OGG-Assets)

Die Audio-Engine (`src/game/AudioSystem.ts`) lädt keine Runtime-Synthese mehr, sondern eine offline gebackene Bibliothek aus `public/audio/` (in der APK gebündelt):

- **42 SFX-Banken mit 117 OGG-Vorbis-Clips** (`public/audio/sfx/`): 6 Primärwaffen mit mehreren Schussvarianten, Gegner-/Saucer-/Boss-Schüsse, Treffer, 3 Explosionsgrößen, Asteroidenbruch, Spielertreffer, Schildimpact/-wiederaufbau, Rakete, Flak, EMP, Pickups, Reparatur, Alarm, Boss-Phase, Game Over, Klick u. a.
- **Musik: 7 gelieferte MP3-Tracks** aus `Konzept und Ideen/Music/`, gebündelt unter `public/audio/music/` und im Manifest als Musik-Loops registriert:
  - `music_menu` → `Menue.mp3`
  - `music_level_1..4` → `FirstContact.mp3`, `MachineUprising.mp3`, `NeonNebula.mp3`, `BeyondTheStars.mp3` (pro Welt zyklisch: Welt 1/5/9 → 1, Welt 2/6/10 → 2, Welt 3/7 → 3, Welt 4/8 → 4)
  - `music_boss_1` → `BossFight1.mp3` (Mini-Bosse), `music_boss_2` → `BossFight2.mp3` (Weltbosse)
- **7 gebackene Endlos-Loops** (`public/audio/loops/`): 3 Ambience-Betten (`amb_city`, `amb_asteroid`, `amb_planet`), 3 Engine-Layer (`engine_idle`, `engine_thrust`, `engine_boost`) und `hull_warning`.
- **LoopVoice:** Nahtloses Crossfade-Looping (Musik-Xfade 0,12 s), `playbackRate`-Anpassung (Engine nach Geschwindigkeit), Gain-Fades; MP3s werden wie die OGGs über `decodeAudioData` geladen und in den Musik-Bus eingebunden.
- **Busse & Mastering:** `weapons`, `explosions`, `ui`, `player`, `music`, `ambience`, `engine`, `warning` → Master mit Glue-Kompressor + Limiter; Hall ist in den Assets enthalten (kein Convolver zur Laufzeit).
- **Ducking:** Große Explosionen, Spielertreffer, Schildbruch, Alarm, Boss-Phase und Game Over ducken Musik/Ambience automatisch; Pause/Upgrade senken die Musik ab.
- **Adaptive Ebenen:** Engine-Layer folgt der Bewegung (Idle/Thrust/Boost), Hüllenwarnung unter 30 % Hülle, zufällige Zonen-Ambience-Events (Metall, Wind, Kristalle), Zonen-/Boss-Musikwechsel.
- **Pipeline:** `tools/audio/dsp.py` (Layer-DSP, Filter, Sättigung, Faltung, True-Peak-Guard, blockweises OGG-Schreiben), `tools/audio/build_sfx.py` (42 Gruppen, 117 Clips; Klangerzeuger nach Kategorien unter `tools/audio/sfx/`), `tools/audio/build_loops.py` (7 gebackene Loops + Merge der 7 MP3-Musiktracks ins `public/audio/manifest.json`). Die Musikquellen bleiben unverändert unter `Konzept und Ideen/Music/`.

### Score, Combo, Game Over

- Jeder Abschuss erhöht die Combo, solange innerhalb von **2,9 s** ein weiterer Abschuss folgt; Score-Multiplikator `1 + 0,05·(Combo−1)`, gedeckelt bei **×2,5** ab Combo 31. Ein Treffer setzt die Combo zurück. Die Kombo wird im Score-Feld angezeigt (`×Multiplikator`, `COMBO n`, Timer-Balken). **Graze (1.7.0):** Ein knapper Near-Miss an einem gegnerischen Projektil (einmal pro Projektil) gibt +15 Punkte und verlängert das Combo-Fenster um 0,25 s; im Fokusmodus zeigt ein leuchtender Kern die Trefferzone.
- Game Over bei 0 Leben zeigt Score, Rekord, Level, Abschüsse, Trefferquote, max. Combo und Bossstatus; `veyron-best-v1` speichert den Highscore. **NEU VERSUCHEN** (Button oder Enter) startet den Run am **Run-Anfang** neu (z. B. Level 1, wenn der Run dort begann) – nicht ein Level später, auch wenn der Tod im Bosskampf mit gleichzeitigem Boss-Ableben auftrat; der Wellenfortschritt wird während der Game-Over-Verzögerung eingefroren. Im Titel läuft ein Attract-Mode in der Xenon-Stadt.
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

Seit **1.4.0** ist die Codebasis nach Aufgaben aufgeteilt; **keine Quelldatei (TS/CSS/MJS/PY) überschreitet 800 Zeilen**. Die Audio-Skripte, Spielschichten, Modelle, Styles und Tests sind in Themenordner geschnitten:

```
.
├─ index.html                      HTML-Shell: Canvas, HUD, Waffen-/Modus-Umschalter, Overlays, Touch-Steuerung
├─ package.json / tsconfig.json / vite.config.ts
├─ app/                            Android-Modul (de.veyron.app, minSdk 26, targetSdk 37)
│  └─ src/main/{AndroidManifest.xml, java/de/veyron/app/*, res/*, assets/www/}
├─ public/audio/
│  ├─ manifest.json                Banken, Clip-Varianten, 14 Loops inkl. 7 Musik-Tracks (Version 3)
│  ├─ sfx/*.ogg                    42 Banken, 117 SFX-Clips (OGG Vorbis)
│  ├─ loops/*.ogg                  7 gebackene Loops (3 Ambience, 3 Engine, Hull-Warning)
│  └─ music/*.mp3                  7 gelieferte Musiktracks (Menue, 4 Level, 2 Boss)
├─ tools/audio/
│  ├─ dsp.py                       Layer-DSP, Filter, Faltung, True-Peak-Guard, OGG-Writer
│  ├─ build_sfx.py                 SFX-Orchestrator (154 Zeilen) + Manifest-Merge
│  ├─ build_loops.py               baut Ambience/Engine/Hull + merged MP3-Musik ins Manifest
│  └─ sfx/{helpers,weapons,combat,ambient}.py   Klangerzeuger nach Kategorien
├─ scripts/
│  ├─ smoke.mjs                    E2E-Einstieg (Server, Browser, Helpers, Ergebnis)
│  ├─ smoke/sections/{runCore,runCombat,runCampaign,runUi}.mjs   Testabschnitte (195 Checks)
│  ├─ balance.mjs                  CLI für Balancing-Simulation & Parameter-Sweep
│  ├─ balance/harness.mjs          Vite + Chromium + In-Page-Simulator starten
│  ├─ balance/inpage-sim.js        deterministischer Bot, Hooks, Metriken (ohne Rendering)
│  ├─ balance/{stages,sim,sweep}.mjs   Stage-Korridore, Lauf-Aggregation, Sweep/Zielfunktion
│  └─ android-build.mjs            Web-Build → Asset-Sync → Gradle
├─ docs/screenshots/               Screenshots (Titel, Gameplay, Bodenmodus, Bosse + Schwachpunkt, Flak/Drohnen, Pickups, Shop, Android)
├─ docs/PLAN-MULTIPLAYER-XBOX.md   festgelegter Plan (nur Planung): WLAN-Co-op & webbasierter Xbox-Port
└─ src/
   ├─ main.ts                      Bootstrap, WebGL-2-Prüfung, Touch-Erkennung, Native-Host-Bridge
   ├─ style.css                    Aggregator (@import) der Stylesheets
   ├─ vite-env.d.ts
   ├─ styles/                      base, feedback, hud, touch, low-quality, overlays, upgrade,
   │                               landscape-guard, boot, responsive, portrait, campaign,
   │                               hud-compact, swap, shop, mode, mobile, v17
   ├─ graphics/
   │  ├─ models.ts                 Re-Export der Modellmodule
   │  ├─ models/{common,player,enemies,bosses,surface}.ts    Spieler Flug/Boden, normale Gegner, 4 Boss-Archetypen, Turm/Panzer/Mörser/Strafenläufer/Support-Drohne
   │  ├─ ScenerySystem.ts          Szenarie-Koordinator + Chunk-Pools
   │  ├─ scenery/{sceneryTypes,sceneryTextures,cityChunk}.ts  Typen, prozedurale Texturen, Stadt-Chunk-Builder
   │  ├─ textures.ts, materials.ts, environment.ts, CitySurface.ts, WaterSurface.ts,
   │  │  RenderPipeline.ts, PlanarReflection.ts, VolumetricBeams.ts, VolumetricScatterPass.ts,
   │  │  ColorGradePass.ts, ParticleSystem.ts, ShockwaveSystem.ts, InstancedMotes.ts
   ├─ ui/
   │  ├─ Hud.ts                    HUD-Zustand, Panels, Boss-/HUD-Sync (656 Zeilen)
   │  └─ hud/overlays.ts           Welten-, Shop-, Upgrade-Karten- & Waffentausch-DOM-Builder
   └─ game/
      ├─ Game.ts                   finale Klasse (Schichtkomposition)
      ├─ GameCore.ts               Felder, Konstruktor, Setup, Resize, abstrakte Verträge
      ├─ GameEnvironment.ts        Persistenz, Welt-Themes, Qualitätsstufen/Adaptive Auflösung
      ├─ GameRuntime.ts            Start/Stop, Host-Bridge, Frame-Tick, Attract/Ambient, Render
      ├─ GameFlow.ts               Titel/Run/Stage-Fluss, Freischaltung, Shop, Input, Pause
      ├─ GameFlak.ts               Flak-CIWS/EMP, Status-Helfer, Popups
      ├─ GameUpgrades.ts           Pickups, Upgrade-Karten & Waffentausch
      ├─ GameCombat.ts             updateRun, Kollsionen/Perks, Drops, Bossevents, HUD-Sync
      ├─ GameDebug.ts              Debug-API (Smoke-Test-Hooks)
      ├─ flakTypes.ts / gameConfig.ts  Flak-/EMP-Typen, Storage-Keys, Combo-Konstanten
      ├─ EnemySystem.ts            Pooling/Spawn/Domänen/Damage/Prewarm (Re-Export der Typen)
      ├─ combatMath.ts             Rüstungsformel, Armor-Pen, EHP, COMBAT_CONFIG/BASE_ARMOR
      ├─ enemies/types.ts          EnemyKind, Domänen, BossRuntime, DEFAULTS, DEATH_SCALE
      ├─ enemies/behaviors.ts      Wasp, Lancer, Manta, Saucer, Turret, Tank, Asteroid
      ├─ enemies/boss.ts           Boss-Update, Phasen, Angriffsmuster, Archetyp-Helfer
      ├─ Player.ts                 Spielerzustand, Slots, Waffen, Schaden, Progression
      ├─ player/loadout.ts         Slot-Typen, Defaults, Normalizer
      ├─ player/rig.ts             Flug-/Bodenmodell, Skin-Farben, Pose, Schild, Trail
      ├─ player/focus.ts           sichtbarer Fokus-Kern (Hitbox-Marker im Präzisionsflug)
      ├─ player/drones.ts          Begleitdrohnen (Orbit, Zwillingläufe, Kettenblitz)
      ├─ weapons.ts                Re-Export der Waffenmodule
      ├─ weapons/{types,primaries,secondaries,upgrades}.ts  Basis-Typen, 6 Primärwaffen/Perks, 6 Sekundärsysteme, Kartenlogik
      ├─ AudioSystem.ts            OGG/MP3-Runtime, Busse, Ducking, Loop-Steuerung, Musikwahl
      ├─ audio/types.ts            Sfx-, Loop-, Manifest-Typen (7 Musik-Loop-Namen)
      ├─ audio/config.ts           Bus-/Loop-Pegel, Zonen-Events, Waffen-Audio-Mapping
      ├─ audio/LoopVoice.ts        nahtloser Crossfade-Looper
      ├─ audio/busGraph.ts         Mastering-Kette & Bus-Graph
      ├─ campaign.ts               Re-Export der Kampagnenmodule
      ├─ campaign/types.ts         WorldDef, Roster, Scenery-/Audio-Zonen
      ├─ campaign/worlds.ts        10 Welten mit Leveln, Bossen, Paletten & Skalierung
      ├─ campaign/logic.ts         TOTAL_*, getWorld, stageKind, clampStage, worldForLevel
      ├─ WaveDirector.ts, camera/Scenery-unabhängige Systeme
      ├─ ProjectileSystem.ts       Player-Bullets, Enemy-Orbs + InstancedGroundShells + Leucht-Halos
      ├─ TracerSystem.ts           gepoolte Vulcan-/CIWS-Leuchtspursalven (Flak-Visualisierung)
      ├─ MissileSystem.ts, PickupSystem.ts, HazardSystem.ts (9 Gefahrenarten inkl. Welten-Signaturen), Effects.ts, Input.ts
      ├─ quality.ts, constants.ts, cosmetics.ts, zones.ts
```

## Architektur & Refactoring

- **Game-Schichten:** `Game` ist eine Komposition aus `GameCore → GameEnvironment → GameRuntime → GameFlow → GameFlak → GameUpgrades → GameCombat → GameDebug`. Alle Felder leben in `GameCore` (protected), jede Schicht ergänzt Methoden für ihre Aufgabe; abstrakte Verträge verbinden Konstruktor-Callbacks mit den späteren Schichten. `Game.ts` bleibt ein schlanker Einstiegspunkt.
- **Modelle & Szenarie:** `graphics/models.ts` re-exportiert `models/player` (Flug + Hover-Panzer), `models/enemies` (Dart, Lancer, Manta, Saucer, Asteroid), `models/bosses` (4 Archetypen inkl. Ref-Tintables) und `models/surface` (Turm/Panzer). `ScenerySystem` nutzt `scenery/sceneryTextures` und `scenery/cityChunk`; Typen/Konstanten liegen in `scenery/sceneryTypes`.
- **Waffen & Spieler:** `weapons/` trennt Typen/Helper, Primärwaffen inkl. Perk-Tabellen, Sekundärsysteme und Karten-/Acquisition-Logik. `Player` delegiert Loadout-Normalisierung (`player/loadout`), Modell-Rig/Pose/Skin/Trail (`player/rig`) und Drohnen (`player/drones`).
- **Gegner & Bosse:** `EnemySystem` kümmert sich um Pooling, Spawn, Domänen-/Mode-Schaden, Theme-Färbung und Lebenszyklus; reguläre Verhaltensweisen liegen in `enemies/behaviors`, Boss-Phasen und Archetyp-Muster in `enemies/boss`, Typen/DEFAULTs in `enemies/types`.
- **Audio:** `AudioSystem` lädt `manifest.json` und dekodiert SFX/Ambience/Engine als OGG sowie 7 Musikstücke als MP3. Die Musikwahl erfolgt über Welt (`music_level_1..4` zyklisch) und Bossart (`music_boss_1` Mini, `music_boss_2` Weltboss); im Titel läuft `music_menu`. `audio/busGraph`, `audio/LoopVoice` und `audio/config` sind separat test- und wartbar.
- **Kampagne:** `campaign/worlds.ts` enthält die reinen Weltdaten (Levelnamen, Bosse, Paletten, Roster); `campaign/logic.ts` die reinen Berechnungs-/Lookup-Funktionen; `campaign.ts` re-exportiert beides für bestehende Imports.
- **Styles:** `src/style.css` importiert 17 thematische CSS-Dateien (HUD, Touch, Shop, Upgrade, Kampagne, Responsive, Portrait, Low-Quality, Mobile-Buttons …), jeweils unter ~650 Zeilen.
- **Tests & Tools:** `scripts/smoke.mjs` startet Server/Browser und ruft vier Abschnittsmodule (`runCore`, `runCombat`, `runCampaign`, `runUi`) mit gemeinsamem Kontext auf. `scripts/balance.mjs` (mit `scripts/balance/*`) fährt deterministische Headless-Simulationen und Parameter-Sweeps (siehe „Balancing-Simulation“). `tools/audio/build_sfx.py` orchestriert die nach Kategorien getrennten SFX-Module; `build_loops.py` erzeugt Ambience/Engine/Hull und führt die MP3-Musiktracks im Manifest.
## Architekturhinweise

- **Kamera & Welt:** Die Kamera blickt schräg von oben; die Spielwelt scrollt nach oben, Partikel/Schüsse/Szenarie teilen den Welt-Scroll. Im Hochformat (`aspect < 0,92`) rückt die Kamera auf Höhe 48 / Distanz 24 / FOV 54 zurück; `fieldHalfWidth` wird aus dem Frustum berechnet (ca. 9,3 hoch, 11,8 quer) und an Player, Gegner, Pickups und Boss-Sway weitergereicht.
- **Kampagnen-Direktor:** `WaveDirector.begin(world, level)` plant die Leveldauer (`48 + 3·Welt + 1,5·((Level−1) mod 3)` s), wählt ein Setpiece-Rezept (`LEVEL_RECIPES`) mit festen Signaturfolgen, Elite-Schüben und Support-Beat und spawnt in jedem Level 1–9 den Mini-Boss (mit Protokoll `standard|rotating|arena`) sowie in Level 10 den Weltboss; `stageKind(level)` liefert `miniboss` (1–9) bzw. `boss` (10). `handleStageCleared` schaltet das nächste Level bzw. die nächste Welt frei und schreibt `veyron-progress-v1`; `handleStageStart` setzt Fortschritt, Freischaltung, Welten-Baseline, Theme und HUD. `debugJumpToWave(n)` springt global Level 1–100 an.
- **Zonen:** `WorldDef` bündelt Audio-Zone (`city`/`asteroid`/`planet`), Szenarie-Familie, Backdrop (Mond/Planet), Licht-/Wasser-/Stadtfarben, Gegner-Roster und Skalierung. `applyWorld()` schaltet `ScenerySystem`, `CitySurface`/`WaterSurface`, Lichter, Nebel, Audio-Ambience und HUD um.
- **Zwei Ebenen:** Die X/Z-Ebene ist die Gameplay-Ebene; Y dient der Darstellung (Schiffshöhe, Bob, Türme, Lichtkegel).
- **Pooling & Allokation:** Gegner (pro Typ), Pickups und Schockwellen werden gepoolt; Partikel und Projektile schreiben in vorallokierte Instanz-Buffer.
- **Run-Loadout & Karten:** `Game.rollStarterLoadout()` lost pro Run 1 Kern-Primärwaffe + 1 Kern-Sekundärwaffe samt Welten-Baseline aus; `Player.primarySlots/secondarySlots` führen drei Einträge mit `null` für freie Slots. `rollUpgradeChoices()` garantiert je eine Primär- und Sekundärwahl (Ausbau oder Acquire) plus eine Zufallskarte; Acquire-Karten tragen `acquire: true`. Bei freiem Slot legt `Player.acquirePrimary/acquireSecondary()` direkt an; bei 3/3 öffnet `Game.chooseUpgrade()` den Tauschdialog (`Hud.showSwapTarget()`), und `chooseSwapTarget(slot)` ersetzt den gewählten Slot. Gebenchte Waffen behalten ihre Stufe im Run; es gibt keine persistente Build-Datei.
- **Waffen-Perks & Status:** `weapons.ts` definiert pro Level `perks` (`crit`, `mark`, `slow`, `closeBonus`, `killRush`, `pierceGain`, `bossBonus`, `execute`, `chainFalloff`, `bulletClear`, `cluster`, `fragSplash`). `Player.fireWeapon` reicht sie an `ProjectileSystem` weiter; `Game.handlePlayerBulletHits` wertet Krit/Nahkampf/Boss/Execute/Durchschlags-Rampe/Splash/Splitter/Ketten-Falloff aus und setzt Gegnerstatus (`markTimer`, `slowTimer`, `slowFactor` in `EnemySystem`). `hitEnemy` multipliziert markierte Ziele ×1,2; reguläre Gegner laufen mit Slow-Faktor (Bosse immun). Nova-Splitter entstehen während der Bullet-Schleife (Initiallänge wird gecacht), Kettenblitz-Falloff kommt aus dem Perk.
- **Flak-CIWS & EMP:** `Game.updateSecondaries` scannt `projectiles.enemyBullets` über `collectFlakThreats()` auf Kollisionskurs (engster Vorbeiflug, Zeitziel, Envelope). Das Hauptgeschütz feuert bei Bedrohungen Luftbursts auf Abfangpunkte; ab Flak MK II feuert ein separater CIWS-Timer schnelle Schüsse auf die dringendsten Projektile. Jede Shell detoniert per Zeitzünder, Annäherungszünder (ab MK III) oder Fuse; die Detonation ruft `clearEnemyBulletsInRadius()` (aktualisiert jetzt auch Mesh-/Debug-Counts), schädigt Gegner (nächstes voll, weitere 50 %) und markiert. `Player.grantShieldCharge()` versorgt EMP-Schildbonus und Schild-Pickups; EMP-Doppelimpulse laufen über `pendingEmpPulses`.
- **Credits, Shop & Pickups:** `Game.registerKill()` steuert das Level-Waffenbudget (Ziel 2–3, Gegner max. Ziel−1, Pity bei Kill 8/18) und kleine Pickup-Drops; `handleBossDefeated()` füllt das Upgrade-Ziel mit 1+ Kapseln + Reparatur auf. `applyPickup()` behandelt Upgrade/Reparatur/Leben/Schild/Credits; `handleStageCleared()` zahlt Level-Credits aus. Skins/Materialien kommen aus `cosmetics.ts` und werden über `Player.applySkin()` auf geklonte Spieler-Materialien angewendet; Credits (`veyron-credits-v1`) und Shop (`veyron-shop-v1`) werden persistiert.
- **Freischaltung:** `Game.isStageUnlocked()` erlaubt alle Level vor der Freischaltungsfront sowie das aktuelle Front-Level; `handleStageCleared()` erhöht die Front (Level+1, bei Level 10 Welt+1 Level 1; Endboss schaltet Welt 10 komplett frei). `Hud.setProgress()` blendet `WELT WÄHLEN` erst ein, wenn `unlockedWorld > 0 || unlockedLevel > 1`; `openWorldSelect()` rendert gesperrte Level als `disabled` und markiert gesperrte Welten. Nach dem Kampagnensieg wird der Fortschritt auf Welt 1/Level 1 zurückgesetzt, die Freischaltung bleibt erhalten.
- **Upgrade-Modal:** Der Modus `upgrade` friert die Simulation ein, zeigt das Karten-Overlay und wird über `1`/`2`/`3`, Klick/Touch oder Enter auf der fokussierten Karte beendet. Die Kartenlogik liegt in `rollUpgradeChoices()` (`weapons.ts`).
- **Transformation & Domänen:** `Player.mode` (`'flight' | 'ground'`), `toggleMode()` (Cooldown 1,2 s, Invulnerabilität 0,5 s, Modellwechsel Flugteile ↔ `groundGroup`), Geschwindigkeiten 19,5/16,5 vs. 14,5/12,0; Primärbolzen, Drohnen, Raketen, Flak-Shells und EMP-Impulse tragen `sourceMode`. `EnemySystem.modeDamageMultiplier()` / `requiredMode()` / `effectiveDomain()` definieren: Luftziele 100 % im Flug / 35 % im Boden, Oberflächenziele (`domain='surface'`) 100 % im Boden / 0 % im Flug, Boss-Phasen über `weakDomains` (`['surface','air']` bzw. `['surface','air','any']`). `hitEnemy(..., mode)` liefert `'immune'` bei hartem Lockout; `Game.showImmuneHint()` zeigt den Modus-Hinweis. `HazardSystem` spawnt/aktualisiert Barrikaden und Arcs; `Game.updateRun` löst 12 Hüllenschaden nur im passenden Modus aus.
- **Boss-Archetypen & Welt-Themes:** `BossVariant` (`bastion | raptor | hive | leviathan`) wählt in `EnemySystem.acquire()` einen eigenen Boss-Pool; `createBossModel(lib, light, variant)` erzeugt vier prozedurale Modelle mit optionalen Refs (`pods`, `tail`, `tintables`). `BossRuntime` hält `variant`, `phaseGrace`, `wallTimer`, `sporeTimer`, `wallIndex`; `updateBossAttacks()` verzweigt archetyp- und phasenabhängig (Bastion-Fächer/Spiralen/Lückenwände, Raptor-Zielpaare/Sporen-freie Maschinenmuster, Hive-Pods/Sporen, Leviathan-Lückenwände/Schweif). `WaveDirector` mappt Welt → Archetyp für Mini- und Weltbosse. `applyWorldTheme()` färbt die geteilten Gegner-/Boss-Materialien aus der Welt-Palette (Welt 0 setzt die Originalfarben zurück), `applyBossPalette()` tintet die lokalen Glow-/Augen-Materialien; Welt-Parameter (`WORLD_BOSS_CADENCE`, `-FAN_BONUS`, `-WALL_FACTOR`, `-SPORE_FACTOR`) justieren Kadenz/Dichte pro Welt. `triggerBossPhase()` löscht Projektile und setzt `phaseGrace` (1,1/1,3 s) plus großzügige Angriffstimer.
- **Geschosse & Pickups:** `ProjectileSystem` führt neben `InstancedEnemyOrbs` ein zweites `InstancedGroundShells`-Mesh für gestreckte Boden-Tracer (`EnemyBullet.surface`); `renderEnemyBullets()` verteilt beide Typen und wird auch nach `clearEnemyBulletsInRadius()` neu aufgebaut. `PickupSystem` erzeugt pro Art eigene Geometrie-Gruppen (Kiste, Münze, Kreuz, Hex-Scheibe, Herz), Label-Sprites mit Symbol + Beschriftung, optionale Doppelringe/Beams und animiert sie ohne Allokationen. Modus-/Waffen-Buttons binden `pointerdown` (plus `click` nur für Tastatur), damit sie parallel zu Joystick/Feuer funktionieren.
- **Debug-API:** `window.__veyron` bietet u. a. `debugState()`, `debugJumpToWave(n)`, `debugJumpToStage(world, level)`, `debugStartRun(world, level)`, `debugSkipToBoss()`, `debugFinishStage()`, `debugSelectPrimary(slot)`, `debugSetLoadout(primaries, secondaries)`, `debugSetWeapon(id, level)`, `debugSetSecondary(id, level)`, `debugSetFlak/SetNano/SetEmp(level)`, `debugSetMissiles/Wings/Shield(level)`, `debugSetOverdrive/Armor`, `debugSetBossHpFraction(f)`, `debugSpawnEnemy(...)`, `debugSpawnPickup(kind, x)`, `debugAddCredits(amount)`, `debugSetPlayerMode(mode)`, `debugSpawnHazard(kind, x, z)`, `debugSetQuality(...)`, `debugClearBullets()` und `debugGod`. `debugState()` liefert u. a. Welt/Level/Levelart/Leveldauer, Fortschritt und Freischaltung (`progressWorld`, `progressLevel`, `unlockedWorld`, `unlockedLevel`), Run-Baseline, Slots, aktive Waffen-Perks (`activePerks`), Waffen-/Sekundärstufen, Level-Waffenbudget (`levelUpgradeTarget`, `levelUpgradeDrops`, `levelKills`), Credits und Skin-Status, Flak-Abfangzähler, Modus/Cooldown (`playerMode`, `modeCooldown`), Hazard-Anzahl, Bossname/-phase/-mini/-variante (`bossVariant`), Pickups, Qualitätsprofil, Render-Skalierung, Portrait-Flag und `fieldHalfWidth`; `audio.debugInfo()` meldet Engine-Typ, Banken/Clips/Loops, Voices, Failed, Zone, Ducking, Musik-/Ambience-Gain und Engine-Layer.
- **Audio-Architektur:** `AudioSystem.ensure()` initialisiert den AudioContext, lädt `manifest.json` und die OGG-Dateien asynchron (Dekodierung über `decodeAudioData`); `update()` steuert Busse, Ducking, Loop-Crossfades, Engine-/Hüllenwarnung, zufällige Ambience-Events und die Musikzielwahl. Alle Sounds sind gebacken; die Laufzeit erzeugt keine Oszillatoren.
- **Android-Host-Bridge:** `src/main.ts` registriert `window.__veyronHost` mit `handleBack()`, `onBackground()`, `onForeground()` und meldet `VeyronHost.onGameReady()`; `VeyronHost.isLowRamDevice()` liefert die Low-RAM-Erkennung an `quality.ts`.

## Geplante Vorhaben (nur Planung, nicht umgesetzt)

- **WLAN-Multiplayer (je ein Gerät, einer fliegt, einer am Boden):** Host-autoritativer Co-op im selben WLAN/Hotspot, lokaler WebSocket, feste Rollen, bodenangepasster Scroll (~8,0–9,0), geteilte Boss-HP mit Rollen-Support, duales HUD/Upgrades. Phasen M1–M4 und Abnahmekriterien stehen in [`docs/PLAN-MULTIPLAYER-XBOX.md`](docs/PLAN-MULTIPLAYER-XBOX.md).
- **Webbasierter Xbox-Series-X-Port (privat):** bestehender Web-Build im Xbox-Edge über LAN-Host, Gamepad-/Fokus-Layer, Kiosk-Start, zuerst X1-Kompatibilitätsspike (WebGL2/Gamepad/Audio). Kein nativer GDK-Port und keine Store-Veröffentlichung geplant; Details und Rückfallebenen im selben Plandokument.

## Tests & Verifikation

`npm run smoke` prüft in einem echten Headless-Chrome-/Chromium-/Edge-Fenster (Desktop 1440×900, Touch-/Landscape-Emulation 914×411 und Touch-/Portrait-Emulation 411×914) **195 Checks** – aktuell **195/195 bestanden**:

1. Titel, VEYRON-Branding, Build-Version 1.7.0, Attract-Mode, kein Loadout-Menü, keine Build-/Loadout-Keys, Level-Auswahl verborgen, **SHOP** sichtbar, Credits 0
2. Erster Start zwingend Welt 1/Level 1 mit Mini-Boss am Ende; Level 1 abschließen → Level 2 + Freischaltung; Titel zeigt `WELT WÄHLEN`; Welten-Overlay 10×10 mit 2 freigeschaltet/98 gesperrt; Level 2 wählbar; zurück auf Level 1
3. Credits & Shop: Anzeige in HUD/Titel, 6 Skin-Karten, Arctic kaufbar, Gilded gesperrt, Classic aktiv; Kauf zieht 250 CR ab, rüstet aus, speichert `veyron-shop-v1`/`veyron-credits-v1`; Classic ausrüsten, Arctic kostenlos zurückrüsten
4. Kompaktes HUD: oberes HUD < 16 % der Höhe, Waffen-Umschalter unten, Kombo im Score-Feld, Sekundär-Chips im Statusfeld; 3 Slot-Pips (1 belegt/2 frei), Umschalter bei 1 Primärwaffe deaktiviert; Run startet mit 1 Kern-Primär- & 1 Kern-Sekundärwaffe; Schießen & Score; sechs Runs verlosen unterschiedliche 1+1-Startwaffen
5. Bewegung (D/A), freie Slots gesperrt; mit 3 Primärwaffen Wechsel per Taste `2`, Klick auf den Waffen-Umschalter (zyklisch), Stufen bleiben erhalten
6. **Transformation:** Start Flugmodus + Modus-Button `FLUG`; Bodenmodus messbar langsamer; `F` wechselt in Bodenmodus (HUD `BODEN`, Hover-Panzer sichtbar, Flugteile verborgen, Unverwundbarkeit + Cooldown), sofortiges Zurückwechseln blockiert, nach 1,2 s zurück; Oberflächenziel im Flug immun / im Boden verwundbar; Luftziel im Boden 35 % / im Flug 100 %; Boss-Phasen (Phase I `surface`, Phase II `air`) mit Immunität im falschen Modus; **Boss-Frontkern verdoppelt den Schaden**; Oberflächen-Gegner erscheinen natürlich im Level + HUD empfiehlt Bodenmodus; Barrikade trifft nur Boden (12), Arc nur Flug (12)
7. **Bodengeschütze:** Turret feuert langsame, als gestreckter Tracer gerenderte `surface`-Geschosse (Speed ≤ 14,2, `InstancedGroundShells` belegt, keine Orbs)
8. Upgrade-Kapsel: 3 Karten, Primär- & Sekundärwahl garantiert, Ausbau oder neue Waffe; **Reroll-Token pro Level** zieht 3 neue Karten; **Vergleichszeile** auf Ausbaukarten; 1/1 füllt freien Slot direkt; Ausbau +1; bei 3/3 Waffentausch-Dialog mit allen 3 alten Waffen, neuer Stufe, Downgrade-Warnung, Rückhol-Hinweis, Abbrechen, Slot-Wahl per Klick; Sekundär-Tausch per Taste 3; MK-X-Cap; kein persistenter Build
9. Flak/EMP/Nano: Flak zerstört Gegner automatisch, **CIWS-Burst** (aktive Leuchtspur-Salve, Abfang-Ticks, Splash), EMP löscht Projektile, Nano heilt, Chips zeigen FLAK/EMP/NANO inkl. **Bereitschaftsstatus (BEREIT/LÄDT) und Balken**
10. Flak-CIWS & Drops: Flak MK IV fängt fliegende Projektile ab; kleine Pickups wirken einzeln (Reparatur, +1 Leben, +1 Schild, Credits+Score); Level-Waffenbudget 2–3 inkl. Boss-Auffüllung; Levelabschluss zahlt Credits; Übergang zu Level 2; Primärwaffen-Perks aktiv; **Rüstung/Mitigation/Penetration** (Rüstungsskala, DR-Formel, Overdrive-Pen, Schwachpunkt ignoriert Rüstung)
11. **Pickup-Silhouetten:** fünf Pickups gleichzeitig im Feld; Upgrade = Kiste mit Beam/Doppelring (4 Teile), Credits = Münze (3 Teile, Cylinder/Torus), Reparatur = Kreuz (3× Box), Schild = Hex-Scheibe mit Beam/Doppelring, Leben = Herz (4 Teile inkl. Cone); alle fünf Typ-Signaturen unterschiedlich, Labels ≥ 2,25×
12. **Sichtbarkeit:** Bodenschatten + dezente Domain-Outlines an Gegnern (Luft cyan, Oberfläche amber) plus Leucht-Halos für Luft-Orbs und Boden-Tracer (`enemyHaloMesh`/`shellHaloMesh` aktiv, Kerne/Shells gerendert)
13. Schild, Drohnen & Respawn: Drohnen-Zwillingsläufe, HUD-Ladungen/Overdrive, Schildabsorb, Schild-MK-II-Konterimpuls löscht nahe Projektile, Schild-Ram kein Instant-Kill, Respawn-Downgrade
14. Qualitätsstufen HOCH/MITTEL/NIEDRIG inkl. Profilen und Pause-Grafikschalter; Pause zeigt Build-Version 1.7.0 und **Build-Übersicht** (Primär, Sekundär, System, Weltgefahr)
15. Audio-Engine: gebackene OGG-Assets (`baked-ogg`), 42 Banken / 117 Clips, 14 Loops (7 MP3-Musiktracks inkl. Menü/Level/Boss + 7 gebackene Loops), keine Fehler, Ducking, Musik-/Ambience-Loop, Engine-Layer reagiert
16. Mini-Boss Level 5: IRON CRUSHER V · BASTION (Phase I → II), Bossleiste zeigt `PHASE I · BODEN` → `PHASE II · FLUG`, **Phasenwechsel gibt Schonfrist ohne Boss-Projektile**, Übergang zu Level 6, Fortschritt
17. Welt-Endboss Level 10: STEEL TYRANT (3 Phasen), Übergang zu Welt 2, Audio-Zone `asteroid`, Fortschritt
18. Alle 10 Welten anspringbar; Welt 1 Level 1–9 Mini-Boss, Level 10 Weltboss, Leveldauer 48–51 s (Welt 1) bis 75–78 s (Welt 10); Level 1 wird pro Welt länger; Audio-Zonen; Omega Prime; Kampagnenende; Fortschritt auf W1/L1 zurückgesetzt; alle 100 Level bleiben freigeschaltet; kein persistenter Build
19. **Boss-Archetypen, Rotation & Welt-Themes:** Mini-Bosse rotieren pro Level durch alle vier Archetypen, Weltbosse nutzen die erwartete Weltzuordnung (`bastion`, `leviathan`, `raptor`, `hive`); Gegner-/Boss-Paletten unterscheiden sich pro Welt (W1 klassisch); alle 4 Archetypen erzeugen in Phase I, II und III Angriffe ohne Fehler
20. Game Over, Statistik, Highscore in `localStorage`, Retry per Enter mit Highscore-Erhalt; **Tod im Boss-Level (Level 5) → Retry startet am Run-Anfang (Level 1)**
21. Touch & Landscape: Joystick/Feuerknopf/Multitouch; kompaktes HUD; **Waffen-Umschalter oben und Modus-Button unten rechts über dem Feuerknopf**, frei von Joystick/Pause/Feuerknopf; **Modus-Button schaltet gleichzeitig bei gehaltenem Joystick um (Multitouch)**; Bossleiste kompakt; Pause/Grafik/Fortsetzen
22. Hochformat: Touch-Erkennung, kein horizontaler Überlauf, Portrait-Kamera & schmaleres Feld, oberes HUD < 14 %; Buttons rechts über dem Feuerknopf (Waffen oben, Modus unten), frei von Joystick/Pause; Tap auf Modus-Button aktiviert Bodenmodus; Portrait-Bossleiste; Joystick & Feuerknopf funktionieren
23. Keine Console-Errors oder Page-Errors auf Desktop-, Touch- und Portrait-Seite
24. **v1.7.0-Details:** 5-Leben-Herzanzeige; **Schwachpunkt nur auf sichtbarer Kernfläche** (außen normal, Kern 2×); **Modi-Verteidigung** (Boden −25 % Luftbeschuss, Flug −40 % Oberflächenbeschuss); **Respawn im Boss** übernimmt Phase-I-Bodenmodus; **Elite-Affixe** (Schildträger −45 %) & **Support-Link** (−35 % Schaden) & neue Oberflächen-Archetypen (Mörser, Strafenläufer); **Fokus-Kern sichtbar + Graze-Bonus**; **Welten-Signaturgefahr mit Telegraph** (Säurefelder: erst Vorwarnung, dann 9 Schaden); **Mini-Boss-Protokoll** `rotating` (Kern rotiert) + Archetyp-Signatur feuert; **zweites Kapitel** (L6–10) mit dichterem Nebel; **Balancing-Tuning-API** (`debugSetBalanceTuning`/`debugResetBalanceTuning`) setzt und rücksetzt Werte zur Laufzeit

Die Screenshots des Tests (`01-title.png`, `02-upgrade.png`, `02b-swap-picker.png`, `02c-shop.png`, `03-worlds.png`, `04-action.png`, `04b-ground-mode.png` … `11-portrait-boss.png`) landen unter `test-output/smoke/`; `results.json` enthält die Detailergebnisse. Die aktualisierten Screenshots unter `docs/screenshots/` stammen aus diesem Lauf.

### Balancing-Simulation (Variante 1 & 2)

Zwei aufeinander aufbauende Werkzeuge automatisieren das Balancing, ohne das Spiel oder die Quellwerte zu verändern:

**Variante 1 – Deterministischer Simulations-Harness (`npm run balance`)**

- Lädt das echte Spiel in einem Headless-Chromium (Playwright) über Vite, stoppt die rAF-Schleife (`game.stop()`), stubbet HUD, Audio, Effekte, Szenery, Motes und Tracer als reine Visuals und fährt die Spiellogik synchron mit `game.tick(dt)` ohne Rendering. `Math.random` wird pro Run durch einen Mulberry32-Seed ersetzt; Bot und Spiel sind damit deterministisch und reproduzierbar.
- Der **Bot** spielt wie ein solider Spieler: Modus passend zu Boss-Anforderung/Oberflächenzielen, Zielauswahl (Boss-Schwachpunkt, Support/Elites priorisiert, Nahbedrohungen zuerst), Projektil-/Hindernis-/Körperausweichen, immer feuern, Kartenwahl nach Heuristik (aktive Primärwaffe > neue Slots > Overdrive > Panzerung > Reparatur), Reroll nur bei schwachem Angebot, Tausch wählt den schwächsten Slot.
- Pro Run werden Metriken erfasst: Clear (`clearedTarget`), Zeit, Schaden (roh), Tode, Leben, Bosskämpfe (Dauer, Rest-HP bei Tod), Upgrades/Rerolls, Kills, Score; pro Level zusätzlich Dauer und Schaden (`clearLog`).
- CLI:
  ```powershell
  npm run balance -- --stages "1:1,1:5,1:10,3:5,5:10,7:5,10:1,10:5,10:10" --runs 5 --json test-output/balance/baseline.json
  npm run balance -- --stages "1:1" --levels 10 --runs 3      # zusammenhängender Welt-Durchlauf L1→L10 inkl. Upgrades
  ```
  Optionen: `--stages` (Welt:Level, 1-basiert), `--runs` Seeds pro Stage, `--seed` Basis-Seed, `--levels` Anzahl aufeinanderfolgender Level ab Start-Stage, `--dt` (Default 1/30), `--max-seconds`, `--json`, `--port`. Standard-Stages und Zielkorridore (Clear-Rate je Stage, Bosskampf-Zielband 20–70 s) stehen in `scripts/balance/stages.mjs`.
- **Wichtig für die Einordnung:** Ein Stage-Run startet mit der Welten-Baseline (1+1 Kernwaffen, Overdrive/Panzerung nach Welt), nicht mit einem aus L1–L9 aufgebauten Build – er misst also den Einstieg in ein Level. Für progressionstreue Aussagen `--levels 10` ab Level 1 nutzen; der Bot ist ein fester Skill-Proxy (kein menschlicher Spieler).

**Variante 2 – Parameter-Sweep mit Zielfunktion (`npm run balance:sweep`)**

- Fährt Baseline plus Zufallsstichproben (Mulberry32, `--trial-seed`) über den Tuning-Raum und bewertet jeden Kandidaten mit derselben Seed-Menge (Common Random Numbers) über die Stage-Korridore und Bosskampf-Zielbänder. Ausgegeben wird eine Rangliste, die Metriktabelle des besten Kandidaten und ein `debugSetBalanceTuning({...})`-Vorschlag – **keine automatische Änderung an Quellwerten**.
- Zur Laufzeit überschreibbar (`src/game/combatMath.ts` → `BALANCE_TUNING`, API `debugSetBalanceTuning(partial)`, `debugGetBalanceTuning()`, `debugResetBalanceTuning()`): `worldHpScale`, `worldFireScale`, `worldSpeedScale`, `bossHpScaleMini`, `bossHpScaleWorld`, `eliteHpScale`, `supportLinkFactor`, `armorK`, `worldArmorScale`, `levelArmorScale`, `overTierArmorScale`, `overTierArmorCap`, `hpPerLevel`. Defaults entsprechen exakt dem ausgelieferten Balancing.
- CLI:
  ```powershell
  npm run balance:sweep -- --trials 12 --runs 2 --json test-output/balance/sweep.json
  npm run balance:sweep -- --trials 20 --runs 3 --param "worldHpScale=0.85..1.15;bossHpScaleMini=0.8..1.2;armorK=80..130"
  ```
  Standardraum (`scripts/balance/sweep.mjs`): `worldHpScale 0.85–1.15`, `worldFireScale 0.9–1.1`, `bossHpScaleMini 0.8–1.2`, `bossHpScaleWorld 0.8–1.2`, `armorK 80–130`, `eliteHpScale 1.2–1.5`, `hpPerLevel 0.025–0.045`. `--verbose` zeigt jeden Trial, `--json` schreibt Ranking + Aggregationen.
- Laufzeit: ein Default-Sim-Lauf (9 Stages × 5 Seeds = 45 Runs) braucht inkl. Browser-Start ~11 s; ein 12-Trial-Sweep (2 Runs/Stage) ~17 s. Wegen Bot-Rauschen gilt: für belastbare Empfehlungen `--runs 3+` und ggf. `--trials 20+`; Ergebnisse sind Vorschläge für manuelle Prüfung/Commit, kein Auto-Merge.
- Letzter Referenzlauf (1.7.0, 5 Seeds): Baseline-Zielwert 4,72; auffällig waren v. a. `1:10` (Weltboss mit Welten-Baseline: 0 % Clear, Tod bei ~23 % Boss-HP) und `10:10` (80 % Clear, über Korridor), während `10:1`/`10:5` mit starker W10-Baseline sehr leicht wirkten – genau die Art Kandidaten, die der Sweep gegen die Korridore abwägt.

### Balance-Prüfung

- **Welt-Hülle:** `hpMul` wurde auf 1,0 → 5,5 entschärft (vorher 7,3), damit Standardgegner im Spätspiel keine Kugelschwämme werden; Feuer-/Tempokurve bleibt 1,0 → 1,22. Bosse skalieren separat mit Welt und Level.
- **Gegnerische Geschosse:** Lancer 17,0 u/s (2 Schüsse in Welt 1–3, 3 ab Welt 4, 0,14 s Abstand), Manta 15,8 u/s mit Step 0,17 und Feuern erst ab z < 8, Saucer 14,8 u/s mit 5+2 Fächern (Mindesttakt 1,5 s), Bodenturm 11,5 u/s und Panzer 11,0 u/s (mit 0,38/0,42 s Leucht-Telegraph; ab Welt 7 5er-Panzerfächer). Alle Boss-Geschwindigkeiten sind gedeckelt (Ziel ≤ 19, Fächer ≤ 17,5, Spirale ≤ 11,8, Wände ≤ 11,5), Fächer/Lückenwände haben breitere Korridore, Phasenwechsel schenken 1,1–1,3 s Schonfrist. Ziel: bessere Ausweichbarkeit auf Touch und kleinem Display, ohne die Bedrohung zu entfernen.
- **Welt-Individualisierung:** Jede Welt färbt Gegner- und Bossmaterialien über ihre Palette und gewichtet Boss-Kadenz (+/−10–15 %), Fächerzusatz (+1 in Neon/Bioforge/Void/Quantum/Omega), Wand-/Sporenfrequenz sowie Gegner-Roster. Die vier Archetypen verteilen sich auf 10 Welten (Bastion 8, Raptor 4, Hive 4, Leviathan 4 Bossauftritte).
- **Transformation:** Weiche Affinität für Luftziele (35 % im Boden), harte Domänen für Oberflächenziele und Boss-Phasen, Modus-Cooldown (1,2 s) länger als Wechsel-Unverwundbarkeit (0,5 s); Barrikaden/Arcs (12 Schaden) bestrafen nur den jeweiligen Modus.
- **Bosse (1.5.0):** Mini-HP `12.000 × (0,30 + 0,05·Welt + (Level−1)·0,020)` (ca. −30–35 %), Weltboss `12.000 × (0,65 + 0,14·Welt)`, Frontkern-Schwachstelle ×2 für Direkttreffer (Bolzen/Raketen/Flak) – gutes Zielen verkürzt Kämpfe deutlich; Phasen-Schonfrist 1,1/1,3 s bleibt. Pro Level rotierende Archetypen (4 Modelle) und Level-Suffixe sorgen für sichtbare Varianz.
- **Wirtschaft:** Upgrade-Kapseln 2–3 pro Level (Gegner max. Ziel−1, Boss füllt auf); kleine Pickups häufiger, aber klein; Credits nur für Kosmetik (Skins 250–800 CR); kein persistenter Build.
- **Rüstung (1.6.0/1.7.0):** Hyperbolische DR `Rüstung/(Rüstung+100)`, Rüstungsskala `1 + 0,06·Welt + 0,025·(Level−1) + min(0,20; OverTier·0,05)` – der Ausrüstungs-Überhang ist auf +20 % Rüstung gedeckelt; Gegner-Hülle wächst gedämpft (`1 + (hpMul−1)·0,72`) und 3,5 % pro Level. Overdrive liefert bis 30 % Penetration, Schwachpunkt-Treffer (nur auf der sichtbaren Kernfläche `|Δx| ≤ 1,15`) ×2 und ignorieren Rüstung; so bleiben reguläre Gegner in späten Welten verwundbar, ohne die Panzerung wirkungslos zu machen.
- **Muster statt Hülle (1.7.0):** Elites (5 Affixe), Support-Links, Setpiece-Beats, phasengekoppelte Arena-Hindernisse und Weltengefahren tragen die späte Schwierigkeit; die reguläre Hülle wächst deutlich langsamer. Modi-Verteidigung (Flug −40 % Oberfläche, Boden −25 % Luft) macht den Wechsel zur Taktik statt zur Doppelbestrafung.
- **CIWS-Flak (1.6.0):** Burst-Dauer 2–5 s, Cooldown 1,9 s, 10-Hz-Ticks mit 11,2 Schaden, 50 % Splash und Projektilsäuberung entlang der Schusslinie; Priorität auf Projektile im Kollisionskurs. Zusammen mit den verlängerten Leveln (48–78 s) und 5 % Hüllenwachstum pro Level steigt die Kampfintensität, ohne die Ausweichbarkeit zu senken.

### Android-Emulator-Test

Geprüft im Emulator **Medium_Phone** (Android 17 / API 37, 1080×2400 @ 420 dpi, Software-Renderer SwiftShader) mit dem Paket **`de.veyron.app`**; der Emulator-Durchlauf mit Screenshots/Interaktion erfolgte mit dem **Release-Build 1.6.0**, der **Release-Build 1.7.0** wurde mit identischem Wrapper gebaut (`npm run android:sync` + Gradle `BUILD SUCCESSFUL`), ein erneuter Emulator-Durchlauf steht noch aus:

- **Frischer Start:** Nach `pm clear` zeigt der Titel **EINSATZ STARTEN**, **SHOP**, Credits `0`; `WELT WÄHLEN` bleibt verborgen, Fortschritt `WELT 01 // IRON FRONTIER · LEVEL 01`. Titelbeschreibung nennt 1+1-Start, Kapseln, Boss pro Level und F-/Modus-Button-Transformation. Screenshot `docs/screenshots/android-title.png`.
- **Gameplay Flugmodus:** `EINSATZ STARTEN` startet Welt 1/Level 1; kompaktes HUD; **Waffen- (`PULS I`) und Modus-Button (`▲ FLUG F`) stehen als Spalte rechts über dem Feuerknopf (Waffen oben, Modus unten)**, Joystick links, Pause mittig. Im Spielfeld erscheinen neue Pickup-Silhouetten (Waffenkiste, Münze, Kreuz, Hex-Schild, Herz), Oberflächen-Turm/-Panzer mit langsamen Tracer-Geschossen, Barrikade und Arc; bei Flugtreffern auf Oberflächenziele erscheint „NUR BODENMODUS“. Keine `FATAL EXCEPTION`/`AndroidRuntime`-Fehler. Screenshot `docs/screenshots/android-action.png`.
- **Bodenmodus per Touch:** Tippen auf den Modus-Button schaltet auf `▼ BODEN F` (amber), das Schiff wird zum Hover-Panzer mit Skin-Farben; Buttons bleiben erreichbar. Screenshot `docs/screenshots/android-ground.png`.
- **Qualität:** SwiftShader wird als `NIEDRIG` erkannt (Direct-Render, keine Reflexion/Bloom/Scatter/Motes); die adaptive Auflösung regelt wie vorgesehen herunter.
- **Release-APK (1.6.0/1.7.0):** Mit Debug-Keystore signiert. 1.6.0 wurde im Emulator installiert und gestartet (Titel, Flug- und Bodenmodus rendern, keine Crash-Logs); 1.7.0 wurde gebaut als `app/build/outputs/apk/release/Veyron-1.7.0-release.apk` (37.269.883 B) und `debug/Veyron-1.7.0-debug.apk` (38.034.051 B). Screenshots inkl. CIWS-Flak-Leuchtspur & Drohnen (`docs/screenshots/flak-drones.png`).

Hinweis: Ein physisches Altgerät stand nicht zur Verfügung. Die Low-/Auto-Stufe ist gezielt für solche Geräte ausgelegt; im Pause-Menü kann die Grafikstufe jederzeit manuell umgeschaltet werden. Eine akustische Hörprobe der gebackenen Audio-Assets auf einem realen Gerät steht noch aus (die technische Lade-/Loop-/Ducking-Kette ist per Smoke-Test und `audio.debugInfo()` verifiziert).

## Rechtliches / Inspiration

Dieses Projekt ist eine **Fan-Hommage** an die Idee und das Setting von *XENON* (The Bitmap Brothers, 1988) und eine eigenständige Neuinterpretation. Es enthält keine Grafiken, Sounds, Leveldaten oder Markeninhalte des Originals. Schriften: Orbitron und Rajdhani via `@fontsource` (SIL Open Font License). Three.js steht unter MIT-Lizenz.
