# VEYRON

**Veyron** ist die moderne Neuinterpretation des C64-/PC-Klassikers **XENON** (The Bitmap Brothers, 1988): ein vertikaler Shoot-’em-up, dessen erste Welt – die **Xenon-Stadt** – bewusst wie das Original aussieht: blaue, genietete Metallplatten, graue Straßen und octagonale Pads mit Kuppeln und dunklen Schächten, gelb-orange Dart-Jäger, graue Stahlgleiter mit orangem Kern, dazu ein Chrom-Logo und ein Stahl-/Amber-HUD. Darunter steckt moderne Technik: PBR-Materialien, planare Reflexionen, Bloom, volumetrisches Licht, Color Grading und eine adaptive Qualitäts-/Performance-Pipeline.

Inhaltlich bietet Veyron sechs Primärwaffen bis **MK XII**, zielsuchende Raketen (MK I–VIII), Begleitdrohnen, Phasenschild, Feuerleitung, Panzerung und Reparaturen, drei Sektoren (Xenon-Stadt, Asteroidengürtel, Alienwelt XEN-7), Touch-Steuerung mit virtuellem Joystick + Feuerknopf, Hoch- und Querformat sowie eine komplett überarbeitete Audio-Engine.

Gebaut mit **TypeScript**, **Three.js** und **Vite**. Alle Modelle, Texturen, Sounds und Musik werden zur Laufzeit prozedural erzeugt; es werden keine Original-Assets des Klassikers verwendet. Repository: <https://github.com/Herakleios630/Veyron>

![Titelbild](docs/screenshots/title.png)

| Gameplay | Bosskampf |
| --- | --- |
| ![Gameplay](docs/screenshots/action.png) | ![Bosskampf](docs/screenshots/boss.png) |

| Upgrade-Auswahl | Zielraketen |
| --- | --- |
| ![Upgrade-Auswahl](docs/screenshots/upgrade.png) | ![Zielraketen](docs/screenshots/rockets.png) |

| Boss Phase II | Game Over |
| --- | --- |
| ![Boss Phase II](docs/screenshots/boss-phase2.png) | ![Game Over](docs/screenshots/gameover.png) |

| Zone: Asteroidengürtel | Zone: Alienwelt XEN-7 |
| --- | --- |
| ![Asteroidengürtel](docs/screenshots/zone-asteroid.jpg) | ![Alienwelt XEN-7](docs/screenshots/zone-planet.png) |

| Touch links: Joystick + Feuerknopf | Touch: Bossleiste im Querformat |
| --- | --- |
| ![Touch-Gameplay](docs/screenshots/touch-landscape.png) | ![Touch-Boss](docs/screenshots/touch-landscape-boss.png) |

| Hochformat: Titel | Hochformat: Gameplay |
| --- | --- |
| ![Portrait-Titel](docs/screenshots/portrait-title.png) | ![Portrait-Gameplay](docs/screenshots/portrait-action.png) |

| Hochformat: Boss | Android (Portrait, Release-APK) |
| --- | --- |
| ![Portrait-Boss](docs/screenshots/portrait-boss.png) | ![Android-Titel](docs/screenshots/android-title.png) |

## Schnellstart

Voraussetzungen: Node.js ≥ 20.19 (entwickelt mit Node 24) und ein aktueller Browser mit WebGL 2.

```bash
npm install
npm run dev        # http://127.0.0.1:5173/
```

Weitere Skripte:

```bash
npm run build          # TypeScript-Check + Produktions-Build nach dist/
npm run preview        # Produktions-Build lokal ausliefern
npm run typecheck      # nur tsc --noEmit
npm run smoke          # E2E-Smoke-Test (startet einen eigenen Vite-Server)
npm run android:sync   # Web-Build + Sync der Assets ins Android-Projekt
npm run android:debug  # ... und Debug-APK bauen
npm run android:release # ... und Release-APK bauen
```

Der Smoke-Test benötigt einen lokalen Chrome, Chromium oder Edge. Der Pfad kann bei Bedarf über `CHROME_PATH` gesetzt werden; mit `SMOKE_URL` kann ein bereits laufender Server verwendet werden.

## Android-Version

Die Android-App ist ein schlanker, offlinefähiger WebView-Wrapper im Stil von Flappy Banana: Der Vite-Produktionsbuild wird nach `app/src/main/assets/www` gebündelt und über eine lokale virtuelle `https://appassets.androidplatform.net/`-Origin ausgeliefert. Die App deklariert **keine Internet-Berechtigung** und lädt keine externen Ressourcen.

- **Hoch- & Querformat:** `sensor` – die App startet im Hochformat und wechselt beim Drehen des Geräts live ins Querformat (bzw. zurück), ohne Neustart und ohne Zustandsverlust. Ausgeblendete Systemleisten, Keep-Screen-On und Padding für Display-Cutouts/Notches.
- **Touch-Steuerung:** linker Bildschirmbereich = dynamischer **virtueller Joystick** (dezent angedeutet, erscheint unter dem Finger), rechter Bereich = **Feuerknopf** (halten, ebenfalls nur angedeutet und beim Feuern hervorgehoben), Pause-Button mittig unten. Mehrfingergesten (Joystick + Feuer gleichzeitig) werden unterstützt; Upgrade-Karten werden angetippt. Die Web-Oberfläche erkennt Touch-Geräte automatisch (`pointer: coarse`) und tauscht Tastatur-Hinweise gegen Touch-Karten aus.
- **Performance:** Die App meldet über die Host-Bridge `isLowRamDevice()`; zusammen mit GPU-/Kern-/RAM-Heuristiken wählt das Spiel automatisch die Qualitätsstufe (auf dem Emulator z. B. `NIEDRIG` mit Direct-Render). Die Renderauflösung passt sich zur Laufzeit an; im Pause-Menü kann die Grafikstufe manuell umgeschaltet werden (`AUTO → HOCH → MITTEL → NIEDRIG`).
- **Zurück-Taste:** im Spiel → Pause, in der Pause → Titel, im Game Over → Titel, im Titel → App beenden; im Upgrade-Menü wird sie bewusst ignoriert, damit keine Auswahl verloren geht. Das Pause-Menü bietet zusätzlich „ZUM TITEL“.
- **Lifecycle:** Bei Home/App-Wechsel pausiert das Spiel, der WebView wird angehalten und der WebAudio-Kontext suspendiert. Beim Zurückkehren wird der Ton wieder aufgenommen, das Spiel bleibt bewusst pausiert.
- **Audio:** Volle Veyron-Audio-Engine auch im WebView: offline gerenderte Layer-Soundbank, Round-Robin, Stereo-Panning, Faltungshall, Busse, Zonen-Ambience und adaptive Musik (siehe „Audio-Engine & Soundoverhaul“).
- **App-Icon:** Adaptives Veyron-Emblem – Chrom-V mit orange glühendem Energie-Kern auf dunkelblauem, gerastertem Xenon-Plattenhintergrund (`app/src/main/res/drawable/ic_launcher_foreground.xml` + `ic_launcher_background.xml`).
- **Paket:** `de.veyron.app`, App-Name **Veyron**, minSdk 26, targetSdk 37, Version 1.0.0.
- **Signierung:** Die Release-APK wird – wie bei Flappy Banana – mit dem lokalen Debug-Keystore signiert und ist für Sideloading gedacht, nicht für eine Play-Store-Veröffentlichung.

| Android-Titel (Release-APK, Portrait) | Android-Gameplay (Release-APK, Portrait) |
| --- | --- |
| ![Android-Titel](docs/screenshots/android-title.png) | ![Android-Gameplay](docs/screenshots/android-action.png) |

### Android bauen & installieren

Voraussetzungen: JDK 17, Android SDK (compileSdk 37, Build-Tools 36+) und eine `local.properties` mit `sdk.dir=...` (legt Android Studio automatisch an).

```bash
npm run android:sync      # Web-Build + Assets nach app/src/main/assets/www
npm run android:debug     # Debug-APK bauen
npm run android:release   # Release-APK bauen
```

Alternativ nach dem Sync direkt mit Gradle:

```bash
./gradlew assembleDebug     # Windows: .\gradlew.bat assembleDebug
./gradlew assembleRelease
```

APK-Ausgabe:

- `app/build/outputs/apk/debug/Veyron-1.0.0-debug.apk`
- `app/build/outputs/apk/release/Veyron-1.0.0-release.apk`

Installation auf einem Gerät mit USB-Debugging:

```bash
adb install -r app/build/outputs/apk/release/Veyron-1.0.0-release.apk
```

Hinweis: Die App unterstützt Hoch- und Querformat aktiv; auf großen Displays (Tablets/Foldables) folgt sie der Systemorientierung. Für flüssiges Spielen auf älteren Geräten im Pause-Menü unter „GRAFIK“ ggf. auf `NIEDRIG` stellen – `AUTO` erledigt das normalerweise selbst.

## Steuerung

| Eingabe | Funktion |
| --- | --- |
| `W` `A` `S` `D` oder Pfeiltasten | Bewegen (X/Z-Ebene) |
| `Leertaste` oder `J` halten | Feuern |
| Maus: gedrückt halten und ziehen | Desktop-Maussteuerung: Schiff folgt dem Zeiger und feuert automatisch |
| Touch links: Joystick (Finger aufsetzen und ziehen) | Virtueller Joystick im linken Bildschirmbereich – bewegt das Schiff relativ zum Schiff (nicht sichtbar, nur dezent angedeutet) |
| Touch rechts: Feuerknopf (halten) | Feuert die Primärwaffe; gleichzeitig mit links bedienbar (Multitouch). Der Feuerknopf ist nur angedeutet und leuchtet beim Feuern auf |
| Touch: Upgrade-Karte antippen | Upgrade auswählen (statt `1`/`2`/`3`) |
| `Shift` halten | Präzisionsflug (langsamere, feinere Bewegung) |
| `P`, `Esc` oder der **Pause-Button im HUD** | Pause / Fortsetzen bzw. Pause-Menü öffnen (auf Touch mittig unten) |
| Android-Zurück-Taste | Pause öffnen, aus der Pause zum Titel, aus Game Over zum Titel, im Titel App beenden |
| `M` | Ton an/aus (wird gespeichert) |
| Pause-Menü → **GRAFIK** | Qualitätsstufe umschalten: `AUTO → HOCH → MITTEL → NIEDRIG` (wird gespeichert) |
| `1` `2` `3` im Upgrade-Menü | Upgrade-Karte auswählen (alternativ Karte anklicken/antippen) |
| `Enter` | Start, Retry, Pause fortsetzen; fokussierte Upgrade-Karte bestätigen |
| `Tab` + `Enter`/`Leertaste` | Buttons und Upgrade-Karten per Tastatur bedienen |

Das Spiel unterstützt **Hoch- und Querformat**. Im Hochformat rückt die Kamera höher/weiter zurück, der Spielbereich wird schmaler (`fieldHalfWidth` ca. 9,3 statt 11,8) und das HUD wechselt in ein zweizeiliges Layout mit voller Breite für Welle/Zone und Bossleiste. Auf Touch-Geräten zeigt die Titel- und HUD-Hilfe automatisch Touch- statt Tastatur-Hinweise; der frühere Dreh-Hinweis ist deaktiviert.

## Spielmechaniken

### Bewegung, Schießen, Kollisionen

- Der Interzeptor bewegt sich frei in einem Korridor von `x ∈ [-11,8; 11,8]` und `z ∈ [-8,6; 5,4]`; die Kamera folgt horizontal mit sanfter Parallaxe.
- Die Welt scrollt kontinuierlich von oben nach unten. Die Kollisionsprüfung läuft in der X/Z-Spielebene:
  - Spieler-Bolzen gegen Gegner (Kreis-Kreis),
  - Gegner-Plasmaorbs gegen den Spieler (kleiner, fairer Hit-Radius von 0,42 + Orb-Radius),
  - Rumpf-Kollisionen mit gegnerischen Jägern,
  - Pickups (Radius 1,5; zusätzlich sanfter Magnet ab 5,2 Einheiten Nähe).
- Bei Treffer: 18 Schaden (Gegner-Bullet), 24 (Rumpf), 42 (Boss-Rumpf). Nach einem Treffer greift 1,7 s Unverwundbarkeit (sichtbare Schildkugel).

### Xenon-1988-Retrodesign (Welt 1: Xenon-Stadt)

Die erste Welt ist eine bewusste Hommage an die ikonische erste Zone des Originals und soll sofort als „modernes Xenon“ erkennbar sein:

- **Blaues Plattenmeer:** `CitySurface` (`src/graphics/CitySurface.ts`) ersetzt in der Xenon-Stadt das Wasser durch ein endloses, scrollendes Raster aus blauen, genieteten Metallplatten mit dunklen Fugen, abgeschrägten Kanten, Verschmutzungen, wanderndem Glanzband und planarer Spiegelung. Die Platten sind leicht heller/dunkler variiert wie im 1988er-Original.
- **Graue Straßen, Octagon-Pads, Kuppeln & Schächte:** `ScenerySystem.buildCityChunk()` baut pro Chunk grey-metal Rounded-Box-Straßen und Querbrücken, octagonale Pads, dunkle Kugelkuppeln, runde Schächte mit schwarzem Kern, Warnstreifen und amberfarbene Beacons – mit eigenem prozeduralen **PBR-Set** (Albedo mit Plattenfugen/Nieten, Normal Map aus Höhenfeld, ORM-Map) und Instanzfarben.
- **Klassische Gegner:** Der Dart-Jäger (`createWaspModel`) ist jetzt ein gelb-oranger Teardrop-Dart mit orangem Rückenstreifen, grauen Flossen und Amber-Triebwerk wie in den Original-Screenshots. Der Lancer ist ein grauer, octagonaler Stahlgleiter mit orangem Sensorkern, Markierungsstreifen und zwei Kanonen; die Manta wurde zum grau-goldenen schweren Bomber. Die Gegner-Projektile sind warm (Gold, Amber, Orange, Rot).
- **Titel & HUD:** Chrom-metallisches **VEYRON**-Logo mit Extrusion und orangem Akzent (angelehnt an den silbernen XENON-Schriftzug), blaue Plattenstadt im Attract-Mode, Stahl-/Amber-HUD mit abgeschrägten Rahmen, Warnstreifen und orange-amberfarbenen Aktionen (Start-Button wie das orange „GAME OVER“-Panel des Originals). Die Feature-Chips nennen weiterhin die moderne Technik (PBR, Planarreflexion, Bloom, volumetrisches Licht, Color Grading).
- **Spieler & Waffen (kühl):** Der Interceptor bleibt cyan-weiß mit Halo und Bug-Beacon; Puls = Cyan, Streufeuer = Limegrün, Laser-Lanze = Eisweiß, Nova = Blauviolett, Kettenblitz = Teal, Massentreiber = Eisblau; Raketen = Amber. So bleiben Spieler, Gegner und Hintergrund trotz Retro-Look klar getrennt.
- **Spätere Zonen:** Asteroidengürtel (Mondhorizont, Felsen, Asteroiden) und XEN-7 (Ringplanet, Alien-Kristalle, Saucer) bleiben als modernere, eigene Erweiterungen erhalten und übernehmen die neuen klassischen Gegner-Silhouetten.

### Upgrade-Auswahl, Waffen & Raketen

Beim Einsammeln einer **Upgrade-Kapsel (`U`)** friert das Spiel ein und zeigt drei zufällige, aber garantiert sinnvolle Upgrade-Karten. Die Wahl erfolgt per `1`/`2`/`3`, Klick oder Touch und wird sofort installiert.

**Pool der Upgrade-Karten**

| Karte | Wirkung |
| --- | --- |
| **Aktive Primärwaffe** | +1 Stufe bis **MK XII** (12 Ausbaustufen) für die gerade genutzte Waffe |
| **Waffenwechsel** | Wechselt zu einer anderen der sechs Primärwaffen und erhöht deren eigene Stufe um 1 (jede Waffe speichert ihren Fortschritt separat) |
| **Zielraketen I–VIII** | Automatische Sekundärwaffe: Salven bis 4 Raketen, mehr Schaden, Radius und Feuerfolge |
| **Begleitdrohnen I–III** | +1 autonome Drohne, die um das Schiff kreist und im 0,42-s-Takt Cyan-Bolzen feuert |
| **Phasenschild I–III** | +1 Schildladung (max. 3); absorbiert je einen Treffer vollständig und lädt alle 9 s eine Ladung nach |
| **Feuerleitung I–VIII** | +8 % Schaden und +5 % Feuerrate pro Stufe für **alle** Primärwaffen und Drohnen |
| **Hüllenpanzerung I–IV** | +25 maximale Hülle und sofort +25 Hülle (bis 200) |
| **Notreparatur** | +50 Hülle (erscheint nur bei beschädigter Hülle) |
| **Sektor-Bonus** | +750 Punkte (nur als Fallback) |

Jede Auswahl enthält das aktive Primärwaffen-Upgrade (solange es unter MK XII ist) plus zufällige Waffenwechsel-Karten, garantiert ein Nicht-Waffen-Modul (zuerst Raketen, danach Drohnen, Schild, Feuerleitung, Panzerung, Reparatur) und eine dritte Karte aus dem verbleibenden Pool. Maximalstufen werden automatisch entfernt – durch die 12 Waffenstufen, 8 Raketenstufen, 8 Feuerleitungsstufen, 4 Panzerungsstufen sowie Drohnen/Schild bleibt der Ausbau lange abwechslungsreich.

**Primärwaffen (sechs Waffen, jeweils MK I–XII)**

| Waffe | MK I–IV (Kurzfassung) | Ausbau MK V–XII | Besonderheit |
| --- | --- | --- | --- |
| **Puls-Kanone** | 1–4 Bolzen · 12–15 Schaden · 0,160–0,125 s | 5–8 Bolzen, schneller, ab VIII mit kleinem Splash, ab X mit Durchschlag | ausgewogen, hohe Reichweite |
| **Streufeuer** | 3/5/7/9 Bolzen · 9–10 Schaden · 0,250–0,205 s | 10–17 Bolzen, breiterer Fächer, längere Lebensdauer, ab IX Durchschlag | Nahkampf-Fächer, kurze Reichweite |
| **Laser-Lanze** | 1/1/2/2 Strahlen · 27–39 Schaden · 0,340–0,280 s | 2–4 Strahlen, Durchschlag 4–7 Ziele, schneller und stärker | durchbohrt mehrere Ziele, Tempo 112–130 |
| **Nova-Werfer** | 1/1/2/3 Orbs · 36–44 Schaden · 0,420–0,370 s | 4–7 Orbs, Splash 2,5–3,2 m, mehr Schaden | Flächenschaden (50 % Splash), Tempo 64–74 |
| **Kettenblitz** | 1/1/2/2 Bolzen · 8,5–10 Schaden · 1–2 Sprünge | 3–6 Bolzen, 3–6 Sprünge, Sprungreichweite 4,7–6,1 | springt nach dem ersten Treffer auf nahe weitere Ziele (72 % Schaden pro Sprung) |
| **Massentreiber** | 1 Schuss · 82–100 Schaden · Durchschlag 2–3 Ziele · 0,64–0,58 s | ab V Zwillingsschuss, ab IX Drillingsschuss, Durchschlag bis 7, Tempo 156–178 | schwere Railgun, sehr hoher Einzelschaden, langsame Feuerfolge |

- **Streufeuer** tötet Gruppen im Nahbereich, verliert auf Distanz durch den breiten Fächer.
- **Laser-Lanze** durchschlägt mehrere Gegner mit einem einzigen Bolzen; bereits getroffene Ziele werden pro Bolzen nicht doppelt getroffen.
- **Nova-Werfer** detoniert beim Aufprall und verursacht Flächenschaden an allen Gegnern im Radius (ausgenommen das Direktziel).
- **Kettenblitz** sucht nach jedem Treffer das nächste noch nicht getroffene Ziel innerhalb der Sprungreichweite; jeder Sprung verursacht 72 % des vorherigen Schadens (Ideal gegen Schwärme und Asteroiden).
- **Massentreiber** ist die Präzisions-/Boss-Waffe: sehr schnelle, schwere Geschosse mit hohem Durchschlag, die viele Gegner in einer Linie durchbohren, dafür aber deutlich langsamer feuern.
- **Begleitdrohnen** kreisen um den Interzeptor (bis zu 3), feuern autonom – auch ohne gedrückte Feuertaste – und skalieren mit Feuerleitung. Ihre Bolzen zählen nicht zur Trefferquote der Primärwaffe.
- **Phasenschild**: Ein Treffer verbraucht eine Ladung, lässt die Hülle unverändert und gewährt 1,0 s Unverwundbarkeit; danach lädt sich alle 9 s eine Ladung nach. Im HUD erscheinen geladene/leere Ladungen als `◆`/`◇` neben dem Hüllenwert.

- **Zielraketen** feuern autonom (auch ohne gedrückte Feuertaste), suchen sich Ziele (Boss bevorzugt), kurven mit begrenzter Wendigkeit dorthin und explodieren mit Flächenschaden:

| Raketenstufe | Salve | Schaden | Splash-Radius | Nachladen |
| --- | --- | --- | --- | --- |
| MK I | 1 | 32 | 2,2 m | 1,70 s |
| MK II | 1 | 40 | 2,5 m | 1,35 s |
| MK III | 2 | 42 | 2,8 m | 1,35 s |
| MK IV | 2 | 50 | 3,1 m | 1,05 s |
| MK V | 3 | 56 | 3,3 m | 0,95 s |
| MK VI | 3 | 64 | 3,5 m | 0,90 s |
| MK VII | 4 | 70 | 3,8 m | 0,80 s |
| MK VIII | 4 | 82 | 4,1 m | 0,70 s |

- **Reparaturkapseln (`+`)** heilen 40 Hülle (bei voller Hülle +300 Punkte). Beide Kapselarten werden ab 5,2 Einheiten Nähe sanft zum Spieler gezogen.
- Nach einem Respawn verliert nur die aktive Primärwaffe eine Stufe (Minimum MK I); Raketen, Waffenwechsel-Fortschritt, Feuerleitung, Panzerung, Drohnen und Schildstufe bleiben erhalten (Schildladungen werden beim Respawn wieder aufgefüllt).

### Gegner

| Gegner | Hülle | Punkte | Verhalten |
| --- | --- | --- | --- |
| **Dart** (intern Wasp) | 22 | 120 | Klassischer gelb-oranger Teardrop-Jäger; V-Formationen, Rand-Ketten, Sinus-Schwarm; keine Schüsse |
| **Lancer** | 54 | 320 | Grauer octagonaler Stahlgleiter mit orangem Kern; stationiert 4–4,5 s, streift seitlich, feuert 3er-Zielsalven und stürzt dann nach unten |
| **Manta** | 92 | 520 | Grau-goldener schwerer Bomber; schwingt seitlich, feuert 5er-Fächer auf den Spieler |
| **Saucer** | 74 | 390 | Alien-Untertasse (XEN-7): schwebt 4–4,5 s, streift seitlich und feuert einen 7er-Zielfächer plus 3 schnelle Schüsse; stürzt danach |
| **Asteroid** | 46 × Größe | 95 × Größe | Torkelnder Felsbrocken ohne Schüsse; Größe 0,74–1,32, zerstörbar, Rumpftreffer kostet 24 Hülle; gelegentlich Reparatur-Drop |
| **Veyron-Kern (Boss)** | 1500 | 12.000 | 3 Phasen, siehe unten |

Auf je drei reguläre Wellen folgt ein Bosskampf. Danach steigt der Zyklus:

- reguläre Gegner: Hülle × `(1 + 0,22 · Zyklus)`, Punkte × `(1 + 0,18 · Zyklus)`
- Boss: Hülle × `(1 + 0,45 · Zyklus)`, Punkte × `(1 + 0,35 · Zyklus)`
- Gegner-Geschwindigkeit: +8 % pro Zyklus, Asteroiden werden mit steigendem Zyklus schneller

### Zonen / Sektoren

Die Sektoren wechseln im Drei-Zyklus und verändern nicht nur die Optik (Himmel, Horizont, Beleuchtung, Wasserfarbe, Szenarie-Tints), sondern auch die Gegnermischung:

| Zyklus | Wellen | Zone | Besonderheiten |
| --- | --- | --- | --- |
| 1 | 1–4 | **Xenon-Stadt** | **Retro-Hommage an XENON 1988:** blaues Plattenraster, graue Straßen/Brücken, Octagon-Pads, Kuppeln und dunkle Schächte, Warnstreifen & Amber-Beacons; klassische Dart-/Lancer-/Manta-Wellen |
| 2 | 5–8 | **Asteroidengürtel** | Großer Mond am Horizont, treibende Felsbrocken in der Szenarie, 4–6 zerstörbare Asteroiden pro Welle, mehr Asteroiden mit steigendem Zyklus; ab Zyklus 2 zusätzlich ein Saucer |
| 3 | 9–12 | **XEN-7 // Alienwelt** | Großer Ringplanet am Horizont, leuchtende Alien-Kristalle, 1–3 Saucer-Patrouillen pro Welle, teal-violette Beleuchtung |
| 4+ | 13+ | Wiederholung | Xenon-Stadt mit Trümmern und Saucern, danach Asteroidengürtel/Alienwelt mit weiter steigender Schwierigkeit |

Die aktuelle Zone steht im HUD unter der Wellennummer; Wellenansagen nennen Sektor, Zone und Welle. In der Xenon-Stadt reicht das Plattenmeer bis zum Horizont (kein Wasser); in Asteroiden-/Alienwelt-Zonen wird das Meer per `WaterSurface.setFarEdge()` nach hinten begrenzt, sodass Mond bzw. Ringplanet über der Wasserlinie sichtbar werden.

### Wellen

Wellenmuster wechseln sich innerhalb eines Zyklus ab und werden pro Zone ergänzt:

1. **Schwarmangriff** – V-Formationen, Rand-Ketten, mit steigendem Zyklus eine dritte Formation
2. **Lanzensperre** – Lancer-Paare mit Geleitschutz und seitlichen Dart-Ketten
3. **Manta-Schwadron** – zwei Mantas, Dart-Formationen, weitere Mantas
4. **Veyron-Kern** – Warnung, Einflug, Bosskampf

Zonenspezifische Ergänzungen: Asteroidengürtel mischt 4–6 (plus Zyklus) Asteroiden in jede reguläre Welle; XEN-7 entsendet 1–3 Saucer-Patrouillen; in der Xenon-Stadt tauchen ab Zyklus 2 vereinzelt Trümmer und ein Saucer auf.

### Boss: Veyron-Kern

- **Phase I (100–66 %)**: 5er-Fächer, 3er-Zielsalve, Wasp-Eskorten.
- **Phase II (66–33 %)**: 7er-Fächer, schnellere Zielsalven, eine Spirale, Eskorten.
- **Phase III (33–0 %)**: 9er-Fächer, 5er-Zielsalven, **zwei** gegenläufige Spiralarme, keine Eskorten.
- Phasenwechsel löschen alle Gegner-Bullets, lösen eine Schockwelle aus und werden angekündigt.
- Der Boss schwebt auf einer Sinusbahn, rotiert zwei Ringe (horizontal + gekippt) und pulsiert in Auge, Kern und Licht.
- Bei 0 Hülle startet eine 2,75 s lange Selbstzerstörung mit Slow-Motion, Explosionskette und Partikeln; danach gibt es vier Drops (2× Upgrade-Kapsel für aufeinanderfolgende Wahlen, 2× Reparatur) und der nächste Zyklus beginnt.

### Score, Combo, Leben, Game Over

- Jeder Abschuss erhöht die Combo, solange innerhalb von **2,9 s** ein weiterer Abschuss folgt.
- Score-Multiplikator: `1 + 0,05 · (Combo − 1)`, gedeckelt bei **×2,5** ab Combo 31.
- Ein Treffer setzt die Combo zurück.
- Der Spieler startet mit **3 Leben** und 100 Hülle. Bei 0 Hülle:
  - mit Reserve: 1,35 s später Respawn bei `(0, 2)`, 3 s Unverwundbarkeit, aktive Primärwaffe −1 Stufe,
  - ohne Reserve: 1,05 s später Game Over mit Statistik (Score, Rekord, Welle, Abschüsse, Trefferquote, max. Combo, Bossstatus).
- Highscore (`veyron-best-v1`), Mute-Zustand (`veyron-muted-v1`) und Qualitätswahl (`veyron-quality-v1`) liegen in `localStorage`.
- Im Titelbildschirm läuft ein Attract-Mode in der Xenon-Stadt mit fliegendem Interceptor, Feuerlinien, reflektierenden blauen Platten und animierten Lichtkegeln.

### Audio-Engine & Soundoverhaul

Die ursprüngliche Ein-Oszillator-/Rausch-Synthese wurde vollständig durch eine mehrschichtige, produzierte Audio-Engine ersetzt (`src/game/AudioSystem.ts` + `src/game/audio/sampleBank.ts`). Alle Sounds werden weiterhin vollständig zur Laufzeit aus prozeduralen Samples erzeugt – keine externen Audiodateien, keine Lizenzen, offline in der APK.

**1. Layer-Sounddesign (Offline-Synthese in Float32-Clips)**
- Jeder wichtige Sound besteht aus mehreren komplementären Layern: **Transient** (harter Anschlag, High-Pass/Noise-Crack), **Body** (Sinus-/Saw-/Triangle-Fundament mit Pitch-Hüllkurve, Sättigung), **Textur** (gefiltertes Rauschen in Weiß/Pink/Brown, Bandpass-Sweeps, FM-Buzz, Crackle-Grains) und **Tail** (ausklingende Rauschfahnen, Sub-Rumble, Resonanzen).
- Eigene Offline-DSP-Bausteine: Zustandsvariablen- und Einpol-Filter, Hüllkurven mit Attack/Exponent-Decay, tanh-Sättigung, Formant-/FM-Oszillatoren, grainbasierte Crackle-Texturen; anschließend Peak-Normalisierung und weiche Begrenzung.
- Sechs Waffen mit eigenständigem Klangcharakter: Pulse (runder Plasma-Punch), Scatter (breiter Blast + Chassis-Rattle), Laser-Lanze (fokussierter Zisch-Crack mit Sub), Nova (tiefer Plasma-Thump + Whoosh), Kettenblitz (elektrisches Knistern + FM-Buzz), Rail (magnetischer Thunk, Überschall-Crack, Shockwave-Tail).
- Explosionen in drei Größen (Small/Medium/Large) mit Transient, Sub-Boom, Debris-Crackle, Secondary-Booms und langem Rumble-Tail; separate Asteroiden-Zertrümmerung, Spielertreffer, Schildbruch/-aufbau, Raketenstart, Pickups, Reparatur, Alarm, Boss-Phasenwechsel und Game-Over-Trauermarsch.
- **Zufällige Variation:** Jede Bank hat 2–4 Round-Robin-Varianten mit anderem Seed, Timing, Noise und FM-Detail; beim Abspielen kommen kontrolliertes Pitch-Jitter (±3–7 %) und Gain-Jitter (±9–14 %) hinzu – keine Wiederholung klingt identisch.

**2. Raum, Mischpult & Dynamik**
- Bus-Architektur: `weapons`, `explosions`, `ui`, `player` → `sfxRoot`; dazu `music` und `ambience`; alle mit eigenem Send auf einen gemeinsamen **Faltungshall** (Convolver mit prozeduraler 1,9-s-Impulsantwort inkl. früher Reflexionen und schneller Höhendämpfung).
- Mastering: Bus-Glue-Kompressor + Brickwall-Limiter vor dem Ausgang, saubere Gain-Staging-Pegel pro Kategorie, Peak-Normalisierung der Clips auf 0,9.
- **Context-Ducking:** Große Explosionen, Spielertreffer, Schildbruch, Alarm, Boss-Phase und Game Over ducken Musik und Ambience für 0,3–2,8 s automatisch ab; die Musik bleibt in hektischen Momenten klar im Hintergrund.
- **Voice-Management:** Shot-/Treffer-Throttles pro Waffe, maximal 8 gleichzeitige Explosionen, Round-Robin-Cursor, keine unbegrenzten Stimmen.
- **Spatialisierung:** Gegner-Schüsse, Treffer und Explosionen werden anhand ihrer Welt-X-Position stereo gepannt (StereoPanner), Umgebungsereignisse zufällig links/rechts.

**3. Umgebungs-Ambience & adaptive Musik**
- Drei kontinuierliche Ambience-Betten mit Crossfade pro Zone: Stadt (tiefes Maschinenbrummen, Luftrauschen, Netzbrumm), Asteroidengürtel (Grollen, Staubwind, Sub-Drone), XEN-7 (fremdartiger Drone-Akkord, schimmernde Luft).
- Zufällige Umgebungsereignisse alle 4,5–11 s passend zur Zone: Metall-Clanks, Dampf, Funken, ferne Hörner (Stadt); Fels-Knarren, Rumbles, entfernte Einschläge, Wind (Asteroiden); Kristall-Chimes, Alien-Rufe, Pulse, Flutter (XEN-7) – dezent über den Ambience-Bus eingemischt.
- Musik: Live-Synth-Sequencer mit gefiltertem Bass + Sub, Pad-Akkorden (alle 8 Schritte), Arpeggiator, Kick/Snare/Hats, im Bosskampf zusätzlich Lead-Linie, Off-Beat-Kicks, Snare-Fills und Riser. Zonen transponieren die Tonart (Stadt 1,0 / Asteroid −1 Halbton / XEN-7 +2 Halbtöne), der Boss erhöht Tempo und Dichte. Musikbus wird beim Pausieren/Upgrade sanft abgesenkt.
- Start-Performance: Nur vier Kern-Banken (Pulse, Click, EnemyShoot, Hit) werden beim ersten Unlock synchron gerendert; die übrigen 32 Banken folgen gestaffelt in Idle-Zeit oder bei Bedarf on-demand. Auf dem Emulator war der erste Start-Klick inklusive Audio-Initialisierung nach ~220 ms abgeschlossen.

## Performance & Qualitätsstufen

Alte Smartphones (und Software-WebGL) können die volle HDR-Pipeline nicht flüssig darstellen. Deshalb gibt es drei Qualitätsstufen (`src/game/quality.ts`), die automatisch gewählt und zur Laufzeit angepasst werden:

| Stufe | Rendering | Reflexion | Bloom / Scatter | MSAA | DPR-Cap | Szenarie / Partikel |
| --- | --- | --- | --- | --- | --- | --- |
| **HOCH** | EffectComposer (HDR) + Color Grade | jeder Frame, 55 % Auflösung | Bloom + Volumetric Scatter | 4× | 1,6 | Chunk-Beams, Suchscheinwerfer, Motes, Partikel 100 %, anisotrop 8 |
| **MITTEL** | EffectComposer (HDR) + Color Grade | jeder 2. Frame, 36 % Auflösung | Bloom, **kein** Scatter | aus | 1,05 | Suchscheinwerfer + Motes, Chunk-Beams aus, Partikel 68 %, anisotrop 4 |
| **NIEDRIG** | **Direct-Render** (kein Composer, kein Color Grade) | aus (prozeduraler Wasser-Fallback) | aus | aus | 0,8 | Suchscheinwerfer/Beams/Motes aus, Partikel 42 %, anisotrop 1, DOM ohne `backdrop-filter`/Schatten |

**Automatische Erkennung (`AUTO`, Standard):**
- Native Android-Bridge `isLowRamDevice()` → sofort `NIEDRIG`,
- Software-Renderer (`SwiftShader`, `llvmpipe`, …) → `NIEDRIG`,
- ältere Mobile-GPUs (Adreno 3xx–5xx, Mali-T/4xx/G3x/G5x/G71, PowerVR), ≤ 4 Kerne oder ≤ 3 GB RAM → `NIEDRIG`,
- sonstige Touch-/Mobilgeräte → `MITTEL`, Desktop → `HOCH`.

**Adaptive Auflösung & Stufenwechsel (nur bei `AUTO`):** Alle 1,4 s wird die geglättete FPS ausgewertet. Unter 42 FPS sinkt zuerst die Render-Skalierung (in 0,17-Schritten bis 0,65), danach wird die Qualitätsstufe gesenkt (`HOCH → MITTEL → NIEDRIG`, auf `NIEDRIG` bis Skalierung 0,5). Über 56 FPS für fünf Messfenster wird bis zur automatisch erkannten Basisstufe wieder erhöht. Die manuelle Auswahl im Pause-Menü (`GRAFIK: AUTO → HOCH → MITTEL → NIEDRIG`) überschreibt die Automatik und wird unter `veyron-quality-v1` gespeichert.

## Grafik-Pipeline

Die Pipeline ist in `src/graphics/RenderPipeline.ts` verdrahtet. In der Stufe **HOCH** läuft sie vollständig in HDR (HalfFloat, 4× MSAA) bis zum Output-Pass; **MITTEL** nutzt denselben Composer ohne Scatter/MSAA und mit halbierter Reflexionsrate, **NIEDRIG** umgeht den Composer komplett:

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

### 1. Prozedurales Instancing

- **ScenerySystem** (`src/graphics/ScenerySystem.ts`)
  - Vier 44 Einheiten lange Chunks, die mit dem Scroll nach hinten wandern und hinter der Kamera mit neuem Seed recycelt werden.
  - Pro Chunk vier Basis-`InstancedMesh`-Batches: Decks, Blöcke/Gebäude, Pylone und additive Neonstreifen (plus zwei angehängte Lichtkegel) sowie optionale Batches für Felsbrocken (Asteroidengürtel) bzw. Alien-Kristalle (XEN-7).
  - Layouts werden pro Chunk aus einem seeded PRNG (`mulberry32`) erzeugt: Korridor-Decks, ferne Inseln, Gebäude, Pylone, Beacons, Leuchtstreifen und Lichtkegel-Ziele.
  - Instanzfarben variieren Deck-, Block-, Pylon-, Neon-, Fels- und Kristallfarben passend zur Zone (`src/game/zones.ts`) ohne zusätzliche Draw Calls.
  - Zonenspezifische Horizontkulissen (großer Ringplanet mit Ringen für XEN-7, Kratermond für den Asteroidengürtel) liegen als wenige zusätzliche Meshes hinter dem Spielfeld; das Meer wird dafür per `WaterSurface.setFarEdge()` nach hinten begrenzt. In der Stufe `NIEDRIG` werden Chunk-Beams und Suchscheinwerfer ausgeblendet.
- **InstancedMotes** (`src/graphics/InstancedMotes.ts`): 420 GPU-instanzierte Billboards; Bahnen, Scroll-Wrap, Schweben und Twinkle werden vollständig im Vertex-Shader aus Seed-Attributen berechnet.
- **ParticleSystem** (`src/graphics/ParticleSystem.ts`): bis zu 2600 additive Partikel als ein `InstancedBufferGeometry`-Batch (Positions-, Farb-, Größen- und Fade-Attribute werden pro Frame aktualisiert).
- **ProjectileSystem** (`src/game/ProjectileSystem.ts`): Spieler-Bolzen und Gegner-Orbs laufen als zwei InstancedMesh-Batches mit HDR-Instanzfarben.
- **ShockwaveSystem** (`src/graphics/ShockwaveSystem.ts`): 28 gepoolte Schockwellen-Ringe als InstancedMesh.

### 2. PBR-Texturen

- `src/graphics/textures.ts` generiert vier 512×512-PBR-Sets: `hull` (Schiffs-/Pylon-Panzerung), `xeno` (bio-organische Gegner/Boss), `deck` (Bühnen/Terrain) und `obsidian` (Boss-Rüstung/Ringe).
- Jedes Set enthält:
  - **Albedo** (sRGB) mit Platten, Fasen, Nieten, Hazard-Streifen, Pfützen, organischen Venen,
  - **Normal Map** aus einem Höhenfeld (periodischer Sobel/Finite-Differenzen-Operator),
  - **ORM-Map** (R = Ambient Occlusion, G = Roughness, B = Metalness),
  - **Emissive Map** (sRGB) für Glühfugen, Kriechspuren, Kühlkörper und Schaltkreis-Kerne.
- Alle Muster werden über periodische Value-Noise-/FBM-Funktionen und zellbasierte Plattengitter mathematisch erzeugt, sodass sie nahtlos kacheln.
- Materialien nutzen `MeshStandardMaterial` (bzw. `MeshPhysicalMaterial` fürs Cockpit) mit `map`, `normalMap`, `roughnessMap`, `metalnessMap`, `aoMap` und `emissiveMap`. Textur-Wiederholungen werden über `withRepeat()` geclont.
- **IBL:** `environment.ts` malt eine Equirectangular-Umgebung (neonfarbene Lichtflächen) und backt sie per `PMREMGenerator` in eine Env-Map. Dazu kommen Hemisphere-, Key-, Rim- und Fill-Licht sowie Punktlichter an Spieler, Boss und Explosionen.

### 3. Planare Reflexion

- `src/graphics/PlanarReflection.ts` spiegelt die Kamera an der Ebene `y = 0`:
  - virtuelle Kamera mit gespiegelter Position, Blickrichtung und Up-Vektor,
  - Clipping-Plane `y ≥ 0,03`,
  - eigenes HalfFloat-Render-Target (HOCH: 55 %, jeden Frame; MITTEL: 36 %, jeden 2. Frame; NIEDRIG: deaktiviert),
  - Projektionsmatrix `Bias · P · V` für projektives Sampling.
  - Bei deaktivierter Reflexion mischt der Wassershader einen prozeduralen Tiefen-/Farbverlauf ein (`uReflectionAmount`).
- Während des Reflexions-Passes werden Wasser und der FX-Layer (Lichtkegel, Motes) ausgeblendet; Partikel, Schiffe, Gegner, Projektile und Szenarie werden mitgespiegelt.
- `src/graphics/WaterSurface.ts` ist ein eigener Shader:
  - Summe gerichteter Wellen → Normalenvektor und UV-Distortion,
  - projektive Abtastung der HDR-Reflexion,
  - Fresnel-Mischung zwischen tiefem Ionenmeer und Reflexion,
  - gerade Energie-Linien, Caustic-Schein, Distanz-Fog.
- In der **Xenon-Stadt** übernimmt `CitySurface` (`src/graphics/CitySurface.ts`) dieselbe Planarreflexion: Der Shader projiziert die HDR-Reflexion auf ein prozedurales Raster aus blauen, genieteten Metallplatten (Fugen, Fasen, Nieten, Grime, Glanzband) und addiert sie fresnelgewichtet – so entsteht der klassische blaue Xenon-Boden mit modernen Spiegelungen von Schiff, Gegnern und Leuchtspuren. Bei deaktivierter Reflexion (Qualität `NIEDRIG`) bleibt das Plattenraster ohne Spiegelung vollständig sichtbar.
- In Asteroiden- und Alienwelt-Zonen liegt das Wasser als große Ebene unter dem Spielfeld; Decks und Inseln ragen aus dem Wasser und werfen sichtbare Spiegelungen.

### 4. Emissives Bloom

- Die Szene wird in ein HalfFloat-Target mit 4× MSAA gerendert (`EffectComposer`).
- **UnrealBloomPass** extrahiert nur Werte oberhalb der Luminanzschwelle 0,80 und addiert die Bloom-Mips zurück.
- Emissive Materialien arbeiten bewusst mit HDR-Farbwerten > 1:
  - `MeshBasicMaterial` mit linearen RGB-Werten wie `[0.28, 2.3, 3.2]` (Neon, Projektile, Augen, Ringe),
  - PBR-Materialien mit Emissive-Map und `emissiveIntensity` 1,5–2,9 (Fugen, Kühlkörper, Boss-Kern).
- Dadurch blühen gezielt Neonstreifen, Projektile, Schiffs-/Boss-Kerne, Pickups und Explosionen, während dunkle Panzerung scharf bleibt.

### 5. Volumetrisches Licht

Zwei komplementäre Verfahren:

- **Analytische Lichtkegel** (`src/graphics/VolumetricBeams.ts`, `ScenerySystem.ts`)
  - Jeder Kegel ist ein additives HDR-Mesh mit eigenem Shader.
  - Die Dichte wird entlang des Kegels modelliert: axiales Ein-/Ausblenden, blickwinkelabhängige optische Dicke (`pow(|N·V|, 2.35)`), driftendes FBM-Rauschen, Bänder, Staubflimmern, Wasser- und Distanz-Fade.
  - Jeder Scenery-Chunk hängt zwei an Pylonen montierte Suchscheinwerfer an; zusätzlich schwenken zwei große globale Scheinwerfer über das Spielfeld.
- **Screen-Space-Lichtstreuung** (`src/graphics/VolumetricScatterPass.ts`)
  - 18 radiale Abtastschritte pro Pixel und Licht (max. 2 Lichter) durch das geblühte HDR-Bild.
  - Lichtzentren werden pro Frame aus Weltpositionen projiziert: ein orbitales Licht oberhalb des Bildes und – im Bosskampf – der Boss-Kern.
  - Helle Pixel werden geclamped, mit exponentiellem Gewicht nahe der Quelle aufsummiert und mit einem weichen Streifenmuster moduliert; Dithering verhindert Banding.
- Kombination aus sichtbaren 3D-Kegeln und post-prozessualen Crepuscular Rays erzeugt Tiefe, ohne Shadow-Maps oder echtes Raymarching.

### 6. Color Grading

- `ColorGradePass.ts` läuft **nach** `OutputPass` im Display-Space.
- Eine prozedural erzeugte 16×16×16-3D-LUT (als 256×16-2D-Strip) enthält:
  - Lift/Gamma/Gain (angehobene, kühle Schatten; warme Lichter),
  - Kontrast (1,13 um Pivot 0,46),
  - Sättigung (1,16),
  - Split-Toning (Teal in Schatten, Amber in Highlights).
- Der Shader ergänzt:
  - chromatische Aberration zum Rand (bei Schaden verstärkt),
  - Vignette,
  - luminanzabhängiges Filmkorn,
  - dynamischen Schadens-Tint und Puls bei niedriger Hülle.
- `OutputPass` übernimmt ACES-Filmic-Tonemapping und sRGB-Konvertierung; die Belichtung liegt bei 1,12.

## Projektstruktur

```
.
├─ index.html                  HTML-Shell: Canvas, HUD, Overlays, Touch-Steuerung, Qualitäts-Button
├─ package.json
├─ tsconfig.json
├─ vite.config.ts
├─ settings.gradle.kts         Android-Gradle-Projekt (Root)
├─ build.gradle.kts
├─ gradle.properties / gradlew / gradlew.bat / gradle/
├─ app/                        Android-App-Modul
│  ├─ build.gradle.kts         applicationId, minSdk 26, targetSdk 37, versionierte APK-Namen
│  └─ src/main/
│     ├─ AndroidManifest.xml   sensor (Hoch- & Querformat), Immersive, kein INTERNET
│     ├─ java/de/veyron/app/
│     │  ├─ MainActivity.kt    WebView-Wrapper, Host-Bridge (VeyronHost inkl. isLowRamDevice), Back-Taste, Rotation/Lifecycle, Loading/Error-UI
│     │  └─ web/LocalAssetServer.kt  lokale Asset-Origin inkl. MIME-Typen & Cache-Headern
│     ├─ res/                  Adaptives Veyron-Icon (Chrom-V + oranger Kern auf Plattenraster), Theme, Layout, Strings, Farben
│     └─ assets/www/           synchronisierter Vite-Produktionsbuild (generiert, in .gitignore)
├─ scripts/
│  ├─ smoke.mjs                E2E-Smoke-Test (Playwright Core + lokaler Browser, Desktop & Touch)
│  └─ android-build.mjs        Web-Build → Asset-Sync → Gradle (debug/release/sync)
├─ docs/screenshots/           Screenshots für dieses README
└─ src/
   ├─ main.ts                  Bootstrap, WebGL-2-Prüfung, Touch-Erkennung, Native-Host-Bridge
   ├─ style.css                HUD, Bossleiste, Overlays, Joystick/Feuerknopf, Portrait- & Low-Quality-Layouts
   ├─ game/
   │  ├─ constants.ts          Welt-, Kamera-, Farb- und Layer-Konstanten
   │  ├─ quality.ts            Qualitätsprofile, Geräteerkennung (Low-RAM/GPU), Labels
   │  ├─ zones.ts              Zonendefinitionen (Xenon-Stadt, Asteroidengürtel, XEN-7) inkl. Paletten
   │  ├─ Input.ts              Tastatur/Maus + Multitouch (linker Joystick, rechter Feuerknopf)
   │  ├─ AudioSystem.ts        Bus-Mixing, Round-Robin, Reverb, Ducking, Ambience, adaptive Musik
   │  ├─ audio/sampleBank.ts   Offline-Layer-Synthese (36 Banken, 94 Clips, DSP-Bausteine)
   │  ├─ Effects.ts            Explosionen, Funken, Trails, Flash-Licht, Shake
   │  ├─ weapons.ts            6 Primärwaffen (MK I–XII), Raketen I–VIII, Drohnen/Schild, Upgrade-Pool
   │  ├─ ProjectileSystem.ts   instanzierte Spieler-/Gegner-Projektile inkl. Pierce/Splash
   │  ├─ MissileSystem.ts      zielsuchende Raketen (InstancedMesh, Homing, Partikelspur)
   │  ├─ PickupSystem.ts       Upgrade-/Repair-Kapseln inkl. Magnet & Pooling
   │  ├─ Player.ts             Bewegung, 6 Primärwaffen, Raketen, Drohnen, Phasenschild, Respawn
   │  ├─ EnemySystem.ts        Wasp/Lancer/Manta/Saucer/Asteroid/Boss-KI, Pooling, Bossphasen
   │  ├─ WaveDirector.ts       Wellenplan, Zonenwechsel, Difficulty-Skalierung, Boss-Timing
   │  └─ Game.ts               Zustandsmaschine, Loop, Kollisionen inkl. Kettenblitz, Upgrade-Modal, Qualitätssteuerung, Portrait-Kamera, HUD-Sync
   ├─ graphics/
   │  ├─ textures.ts           prozedurale PBR-Textursets
   │  ├─ environment.ts        prozedurale IBL-Umgebung (PMREM)
   │  ├─ materials.ts          Materialbibliothek, HDR-Glow-Materialien
   │  ├─ models.ts             Prozedurale Meshes: Spieler, klassische Darts/Lancer/Manta, Saucer, Asteroid, Boss, Schild
   │  ├─ CitySurface.ts        Xenon-Stadt-Plattenshader (blaue Platten, Fugen, Nieten, Planarreflexion)
   │  ├─ ScenerySystem.ts      Xenon-Stadt-Metallstraßen/Pads/Kuppeln/Schächte + Asteroiden-/Alienwelt-Chunks inkl. PBR-Metallset
   │  ├─ InstancedMotes.ts     GPU-instanzierte Ionen-Sporen
   │  ├─ VolumetricBeams.ts    analytische Lichtkegel
   │  ├─ ParticleSystem.ts     instanzierte additive Partikel
   │  ├─ ShockwaveSystem.ts    instanzierte Schockwellen
   │  ├─ PlanarReflection.ts   Spiegelkamera + HDR-Reflexionstarget
   │  ├─ WaterSurface.ts       Wassershader mit projektiver Reflexion
   │  ├─ VolumetricScatterPass.ts  Screen-Space-Lichtstreuung
   │  ├─ ColorGradePass.ts     LUT-Grading, CA, Vignette, Grain
   │  └─ RenderPipeline.ts     Qualitätsabhängige HDR-/Direct-Pipeline, Reflexionsintervall, Resize
   └─ ui/
      └─ Hud.ts                DOM-HUD, Overlays, Popups, Ansagen, Boss-Leiste
```

## Architekturhinweise

- **Kamera & Welt:** Die Kamera bleibt hinter dem Geschehen und blickt schräg nach unten. Die Spielwelt scrollt nach oben; Partikel, Schüsse und Szenarie teilen sich denselben Welt-Scroll. Im Hochformat (`aspect < 0,92`) rückt die Kamera auf Höhe 48 / Distanz 24 / FOV 54 zurück; der spielbare Korridor wird aus dem sichtbaren Frustum berechnet (`fieldHalfWidth ≈ 9,3`, quer 11,8) und an Player, Gegner, Pickups und Boss-Sway weitergereicht.
- **Touch-Eingabe:** `Input.ts` unterscheidet Maus (Ziehen → Zielposition + Auto-Feuer) und Touch (linke 48 % = dynamischer Joystick, rechte 52 % = Feuer halten). Pointer-IDs trennen Joystick und Feuer; die DOM-Elemente `#touch-stick`/`#touch-fire` werden nur auf Touch-Geräten während `is-playing` eingeblendet und über CSS-Variablen bewegt.
- **Zonen:** `WaveDirector` wählt die Zone über `cycle % 3`; `onWaveStart(wave, zone)` schaltet `ScenerySystem`, `CitySurface`/`WaterSurface`, Lichter, Nebel, Audio-Ambience und HUD um. Jede Zone bringt eigene Zusatzgegner in den Wellenplan ein. Welt 1 (`city`) nutzt die Xenon-Stadt mit `CitySurface`, grauen PBR-Plattformen und klassischen Gegnern.
- **Zwei Ebenen:** Die X/Z-Ebene ist die Gameplay-Ebene; Y dient nur der Darstellung (Schiffshöhe, Bob, Türme, Lichtkegel).
- **Pooling:** Gegner (pro Typ), Pickups und Schockwellen werden gepoolt; Partikel und Projektile schreiben in vorallokierte Instanz-Buffer.
- **Determinismus:** Scenery wird pro Chunk aus einem Seed erzeugt; ein Neustart wählt einen neuen Seed.
- **Rendering-Reihenfolge:** Alle Gameplay-Systeme aktualisieren zuerst; danach folgen Kamera, `water.update()`/`citySurface.update()`, Planarreflexion, Composer-Passes. In der Xenon-Stadt ist `WaterSurface` ausgeblendet und `CitySurface` übernimmt den Boden inklusive planarer Spiegelung; in den anderen Zonen umgekehrt.
- **Upgrade-Modal:** Der Modus `upgrade` friert die Simulation ein, zeigt das Karten-Overlay und wird über `1`/`2`/`3`, Klick/Touch oder Enter auf der fokussierten Karte beendet. Die Kartenlogik liegt in `rollUpgradeChoices()` (`weapons.ts`) und ist unabhängig von der Darstellung testbar.
- **Debug-API:** `window.__veyron` stellt u. a. `debugState()`, `debugJumpToWave(n)`, `debugSpawnEnemy(kind, x, z)`, `debugSetBossHpFraction(f)`, `debugSpawnPickup(kind, x)`, `debugSetWeapon(id, level)` (bis Stufe 12), `debugSetMissiles(level)`, `debugSetWings(level)`, `debugSetShield(level)`, `debugSetQuality('auto'|'high'|'medium'|'low')`, `debugClearBullets()` und `debugGod` bereit. `debugState()` liefert u. a. Zone, Waffenstände, Drohnen/Schild, Qualitätsprofil, Render-Skalierung, Portrait-Flag und `fieldHalfWidth`; `audio.debugInfo()` meldet Audio-Status, Banken/Clips, Zonen-Ambience, Ducking und Bus-Pegel. Der Smoke-Test nutzt diese API für deterministische Checks.
- **Audio-Architektur:** `AudioSystem.update()` steuert Gain-Staging, Ducking, Ambience-Crossfade, zufällige Umgebungsereignisse und den Musik-Sequencer; die Sound-Bank wird nur beim ersten Unlock (4 Kern-Banken) synchron gerendert, der Rest gestaffelt per `setTimeout` oder on-demand. Dadurch bleibt der Start-Klick responsiv und die Laufzeit-CPU niedrig.
- **Android-Host-Bridge:** `src/main.ts` registriert `window.__veyronHost` mit `handleBack()`, `onBackground()` und `onForeground()` und meldet `window.VeyronHost.onGameReady()`, sobald die ersten Frames gerendert sind. `VeyronHost.isLowRamDevice()` liefert die native Low-RAM-Erkennung an `quality.ts`. `MainActivity` (Paket `de.veyron.app`) ruft die Bridge über `evaluateJavascript` auf, behandelt die Zurück-Taste über den `OnBackPressedDispatcher`, setzt bei Rotation (`onConfigurationChanged`) Cutout-Insets/Immersive-Modus neu und hält den WebView-Lifecycle synchron zum Spiel.

## Tests & Verifikation

`npm run smoke` prüft in einem echten Headless-Chrome-/Chromium-/Edge-Fenster (Desktop 1440×900, Touch-/Landscape-Emulation 914×411 und Touch-/Portrait-Emulation 411×914) **141 Checks**:

1. Titelmodus, Boot, VEYRON-Branding (Titel, Logo, Boot-Mark), Sichtbarkeit von Overlay/HUD, Attract-Mode
2. Start, Welle 1, HUD (PULS I), Welt 1 = Xenon-Stadt (HUD-Zone), Gegner-Spawn, fliegende Spieler-Bolzen
3. Bewegung über `D`/`A`/`W`/`S`
4. Schießen, Abschuss, Score, HUD-Score
5. Upgrade-Auswahl: Overlay, 3 Karten, garantiertes Primärwaffen- und Raketen-Angebot, Wahl per Klick (Zielraketen) und per Taste `1` (Puls-Kanone II)
6. Repair-Pickup, Hüllenpanzerung (+25 Max-Hülle), Feuerleitung (+16 % Bonus) und HUD-Anzeigen
7. Waffenmechanik: Durchschlag der Laser-Lanze (2 Kills mit 1 Bolzen), Nova-Flächenschaden (3 Kills mit 1 Bolzen), 9-Bolzen-Streufeuer, automatischer Raketenstart + Raketentreffer
8. Gegner-Bullet-Schaden, Leben verlieren, Respawn, Waffen-Downgrade, HUD
9. Pause/Fortsetzen per `P`, HUD-Pause-Button, Pause → Titel, Host-Background/Foreground, Host-Back-Kette (Spiel → Pause → Titel → Exit), Mute
10. Waffen über MK IV: PULS V → Angebot PULS VI, Upgrade auf Stufe 6; Begleitdrohnen installiert + feuern autonom; Phasenschild absorbiert Treffer, HUD `◆◆` → `◆◇`, lädt nach; Kettenblitz tötet 3 Gegner mit einem Schuss; Massentreiber MK IX feuert 3 Schüsse
10b. Qualitätsstufen: HOCH (Bloom/Reflexion/Scatter/MSAA), MITTEL (Bloom ohne Scatter/MSAA, kleinerer DPR-Cap), NIEDRIG (Direct-Render, kein Postprocessing), Grafik-Button im Pause-Menü (`NIEDRIG` → `AUTO`)
10c. Audio-Overhaul: WebAudio läuft, alle 36 Layer-Banken mit 94 Clips geladen, Round-Robin-Variationen (Pulse 3, Hit 4, Rail 3), Ambience-Betten für Stadt/Asteroiden/XEN-7, Ducking nach großen Sounds, Musik- und Ambience-Bus aktiv
11. Boss-Spawn in Welle 4, kompakte Bossleiste (≤ 44 px) ohne HUD-Überdeckung, Phasen II/III, Selbstzerstörung, Boss-Defeat, Drops, Übergang zu Welle 5 (Zyklus 2) in den Asteroidengürtel inkl. Ambience-Zonenwechsel
12. Neue Gegnertypen & Zonen: Asteroid zerstörbar, Saucer feuert Fächersalve, Welle 9 wechselt zu XEN-7 (inkl. Ambience), Saucer-Patrouille erscheint
13. Game Over, Statistik-Overlay, Highscore in `localStorage`, Retry per Enter mit vollständigem Reset, Highscore-Erhalt
14. Touch & Landscape: Joystick bewegt das Schiff (links, ohne zu feuern), zweiter Finger auf dem Feuerknopf feuert parallel, UI-Zustände (`is-active`/`is-firing`), Loslassen setzt beides zurück, Landscape-Bossleiste kompakt unter dem HUD, Pause-/Grafik-Buttons sichtbar und bedienbar
15. Hochformat: Touch-Erkennung, kein Dreh-Hinweis, kein horizontaler Überlauf, Portrait-Kamera + schmaleres Feld, Welle/Zone sichtbar, Joystick/Pause/Feuer überlappen nicht, Joystick + Feuer per Multitouch, Portrait-Bossleiste kompakt unter dem HUD
16. Keine Console-Errors oder Page-Errors auf Desktop-, Touch- und Portrait-Seite

Die Screenshots des Tests (`01-title` … `14-portrait-boss.png`) landen unter `test-output/smoke/`.

### Android-Emulator-Test

Geprüft im Emulator **Medium_Phone** (Android 17 / API 37, 2400×1080 @ 420 dpi, Software-Renderer SwiftShader) mit dem Paket **`de.veyron.app`** (App-Name „Veyron“, neues adaptives Chrom-V-Icon):

- **Start & Orientierung:** Debug- und Release-APK starten im Hochformat (WebView 411×914, `portrait: true`, `fieldHalfWidth ≈ 9,33`). Release-Boot bis zum fertigen Titel ~21 s auf dem Software-Emulator; der neue VEYRON-Schriftzug passt im Portrait vollständig in die Rahmenbreite.
- **Welt 1 auf Android:** Xenon-Stadt rendert mit blauem Plattenraster, grauen Straßen/Pads/Kuppeln, klassischen gelb-orangen Darts und dem Stahl-/Amber-HUD (Beleg-Screenshot `docs/screenshots/android-action.png`). Der Debug-Test mit sechs Darts, Drohne und Raketen lief im Software-Renderer mit ~20 fps bei Render-Skalierung 0,5; im ruhigen Spiel bis ~40 fps. Das ist ein Software-Worst-Case, keine echte Handy-GPU.
- **Automatische Qualität:** SwiftShader wird als `NIEDRIG` erkannt (`direct: true`, DPR-Cap 0,8, keine Reflexion/Bloom/Scatter/Motes); die adaptive Auflösung regelt wie vorgesehen auf DPR 0,5 herunter.
- **Audio im WebView:** Der erste Start-Klick inklusive AudioContext- und Sample-Initialisierung dauerte ~0,22 s; der Kontext lief (`running`), nach 2 s waren 24 Banken/64 Clips geladen, nach der gestaffelten Phase alle 36 Banken/94 Clips; Ambience-Betten für `city`, `asteroid`, `planet` aktiv; keine WebView-/Audio-Fehler im Logcat.
- **Touch, Pause, Zurück & Rotation:** Die Joystick-/Feuerknopf-Logik (Multitouch, UI-Zustände, Loslassen) ist per CDP im Web-Smoke getestet; im Emulator wurden Start per Tap, Zurück-Taste (Spiel → Pause → Titel), Live-Rotation (`adb emu rotate`, Zustand bleibt erhalten) und der Home/Resume-Lifecycle in der vorherigen Runde verifiziert – die zuständigen Pfade in `MainActivity`/`Input` blieben unverändert.
- **Release-APK:** Signiert mit Debug-Keystore, installiert und gestartet; Titel rendert, Start-Tap startet das Spiel, keine `FATAL EXCEPTION`/`AndroidRuntime`-Fehler.

Hinweis: Ein physisches Altgerät stand nicht zur Verfügung. Die Low-/Auto-Stufe ist gezielt für solche Geräte ausgelegt; im Pause-Menü kann die Grafikstufe jederzeit manuell umgeschaltet werden.

## Rechtliches / Inspiration

Dieses Projekt ist eine **Fan-Hommage** an die Idee und das Setting von *XENON* (The Bitmap Brothers, 1988) und eine eigenständige Neuinterpretation. Es enthält keine Grafiken, Sounds, Leveldaten oder Markeninhalte des Originals. Schriften: Orbitron und Rajdhani via `@fontsource` (SIL Open Font License). Three.js steht unter MIT-Lizenz.
