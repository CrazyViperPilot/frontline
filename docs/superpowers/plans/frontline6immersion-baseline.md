# frontline6immersion – Baseline (Paket BAS)

Gemessen am 2026-12-13 (die natürliche Partie lief bei Seed 3 und 7 teils parallel zu Browser-Fotos; die wiederholte Lastmessung ohne Parallellast wich um weniger als 15 % ab) auf `main` v5.428 (Commit `acf3fa4`), Cloud-Container mit 4 Kernen, Node, headless Chromium mit Software-WebGL.
Gehört zu [frontline6immersion.md](frontline6immersion.md). Alle Zahlen sind gemessen; Felder für Geräte füllt Daniel.
**Status: freigegeben (Daniel, 2026-12-13):** Budgets aus Abschnitt 6 gelten; Worker No-Go; Ziel nur weniger Mikromanagement, kein höheres Einheitenlimit. Gerätewerte (Abschnitt 7) sind noch offen und für spätere Grafikpakete nützlich.

## 1. Bestandsaufnahme je Paket

| Paket | vorhanden (Datei, PRD) | echte Lücke | Empfehlung |
|---|---|---|---|
| ERR | `core/loop.js` `guard`: Fehler einmal in der Konsole, Spiel läuft weiter | Kein Anhalten, keine Diagnose, Speichern/Wertung nicht gesperrt | bauen (M) |
| ART | Lichtstimmungen (`render/mood.js`), HDR, Tonkurve, Bloom, Nebel, Glanz, Lackfoto | Keine schriftliche Bildsprache, keine Sollbilder | bauen (S) |
| AIREF | `ai/army/combat.js` 2 335 Zeilen, Methoden per `Object.assign` an `AI` | Datei zu groß; reine Umstrukturierung | bauen (M) |
| UX | Kontrollgruppen Strg+0–9, Formationen, Befehlskarte, Wischleiste, Detailstufen, Minimap | Kein Vertrag für Verbände, Automatik, Zoomstufen, Frontlinie | bauen (S) |
| SND | WebAudio ohne Dateien (`audio/sound.js`, `engines.js`, `engine-scene.js`, `music.js`, PRD §14) | Entfernungsfilter, Umgebung, Musikübergänge | bauen (M) |
| REPLAY | `game/replay.js` (Format 1, Prüfsumme alle 60 s, `stateValue`), `replayplay.js`, `ui/replayfile.js`, 8 Tests | **Fund:** Passagiere (eingestiegene Einheiten) fallen aus `game.units` und damit aus `stateValue`; Vertrag für neue Zustände fehlt | kürzen (S), Lücke schließen |
| TRUST | `api/match.php`, `docs/prd/konto.md` „Ehrlichkeit“ und „Grenzen des Schutzes“; `test/match` 22 Tests, `test/kasse` 6 | Bedrohungsmodell nur verstreut | kürzen (S) |
| WORK | – | siehe Gate (Abschnitt 4) | vorläufig No-Go |
| GEO | Bodenflecken, Wegsaum, Gras im Wind, Baumvielfalt, Wasser (`ground3d.js`, `grass3d.js`, `nature3d.js`) | Ziele erst aus ART | bauen (M) |
| BLD | Gebäudevielfalt, Mehrzell-Grundstücke, Materialfotos, Schadensstufen | Ziele erst aus ART | bauen (M) |
| MAT | `units3d.js` Instancing, Lackfoto, `shade3d.js`, Wracks | Ziele erst aus ART | bauen (M) |
| FX | Rauch, Nachrauch, Staubring, Erdklumpen, Trümmer, Brand, Fahrspuren (`fx3d.js` 1 494 Zeilen) | Teilchenbudget, Ziele aus ART | bauen (M) |
| GLB | Pilot `?modelle=glb`: Kampfpanzer „Heavy Tank (extra low poly RTS)“, CC0, als Datenmodul `render/units/mesh/heavytank.js` (keine `.glb` im Repo), `tools/glb2mesh.mjs`, 2 Tests | Bewertung fehlt | kürzen (S) |
| GRP | `game/formation.js` (Linie, Keil, Kolonne, locker), Kontrollgruppen | Verbände im Spielzustand | bauen (L) |
| AISTR | `AI.think()` mit fester Reihenfolge, `BALANCE.difficulty`, `data/ai.js` | Keine Strategieebene; KI-Denkschritte erzeugen die größten Schrittspitzen (Abschnitt 3) | bauen (L) |
| GRADE | wie ART | Feinabstimmung nach GEO/BLD/MAT/FX | bauen (M) |
| AUTO | Soldaten-Nachschub, Alarmrotte (`scramble.js`), Werkstatt, LKW-Ladungsarten, Ausbildungswarteschlange | Automatik je Verband | bauen (L) |
| ZOOM | Zoom 0,35–3, Detailstufen, Fernformen 3D, Minimap | Symbol-Bündelung, Versorgungsnetz | bauen (M) |
| STYLE | – (nur Schwierigkeit) | Profile | bauen (M) |
| FRONT | Konfliktzone, Flaggen/Tickets, Stadtgebiet, Seiten-Baugebiete, Viertel-Sperre | Entwurf in UX | bauen (L) |
| QA, REL | `npm test`, `metrics`, `econ`, `bench3d`, `smoke`; `release.mjs` nur Nebenversion | `--major` fehlt | bauen |

Teil 1 der Prompt-Datei ist damit bestätigt. Neu ist der Passagier-Fund bei REPLAY.

## 2. Grafik (`npm run bench3d -- --frames 30 --json`)

Je Szene stehend und mit Schwenk gemessen; die Werte sind bis auf Hochladungen gleich, deshalb hier nur „stehend“ (Schwenk-Hochladungen
in Klammern, wo sie abweichen). Dreiecke und Schattendreiecke in Tausend, Geometriespeicher in MB. Zahlen sind je Seed gleich, nur
`ms` hängt vom Rechner ab und fehlt deshalb.

| Szene | Zoom | Draw | Schatten mid / high | Dreiecke | S-Drei mid / high | MB | Upl/B |
|---|---:|---:|---:|---:|---:|---:|---:|
| seed7-mitte | 1 | 101 | 100 / 101 | 357 | 202 / 211 | 18,2 | 0 |
| seed7-mitte | 0,5 | 158 | 154 / 158 | 768 | 534 / 554 | 26,2 | 0 |
| seed3-kartenstadt | 1 | 89 | 88 / 89 | 426 | 226 / 244 | 15,1 | 0 |
| seed3-kartenstadt | 0,5 | 135 | 132 / 135 | 725 | 514 / 545 | 21,6 | 0 |
| wald | 1 | 35 | 32 / 35 | 487 | 242 / 302 | 3,1 | 0 |
| wald | 0,5 | 88 | 84 / 88 | 512 | 440 / 469 | 10,3 | 0 |
| winter-bruecke | 1 | 71 | 67 / 71 | 236 | 135 / 153 | 8,2 | 0 (0,2) |
| winter-bruecke | 0,5 | 119 | 115 / 119 | 358 | 269 / 286 | 15,4 | 8 (10,9) |
| stress | 1 | 109 | 106 / 107 | 491 | 329 / 338 | 18,0 | 24 |
| stress | 0,5 | 155 | 151 / 153 | 793 | 571 / 587 | 25,2 | 21 |

Echte Bildraten kann der Container nicht messen (Software-WebGL); dafür Abschnitt 7.

### Referenzbilder
Ordner [frontline6immersion-references/](frontline6immersion-references/), 12 JPEG, 1280 × 800, zusammen 1,7 MB.
Aufnahme: `openGame` aus `tools/smoke.mjs`, Desktop, `?debug=1&seed=7&detail=high&shake=0` plus Wetter und Stimmung, Kamera per
`session().camera` gesetzt, Spielzeit 2–10 s, HUD sichtbar. v5.428.

| Datei | Wetter (`weather`, `wx`) | Stimmung (`mood`) | Ort | Zoom |
|---|---|---|---|---|
| `seed7-tag-basis-z1.jpg`, `-z0.5` | summer, clear | day | Startplatz Blau (850, 10355) | 1 / 0,5 |
| `seed7-tag-mitte-z1.jpg`, `-z0.5` | summer, clear | day | Kartenmitte (5536, 5536) | 1 / 0,5 |
| `seed7-abend-basis-z1.jpg`, `seed7-abend-mitte-z0.5.jpg` | autumn, clear | evening | Basis / Mitte | 1 / 0,5 |
| `seed7-nacht-basis-z1.jpg`, `seed7-nacht-mitte-z0.5.jpg` | summer, clear | night | Basis / Mitte | 1 / 0,5 |
| `seed7-regen-basis-z1.jpg`, `seed7-regen-mitte-z0.5.jpg` | autumn, rain | day | Basis / Mitte | 1 / 0,5 |
| `seed7-schnee-basis-z1.jpg`, `seed7-schnee-mitte-z0.5.jpg` | winter, snow | day | Basis / Mitte | 1 / 0,5 |

Beobachtungen für ART (keine Bewertung, nur was auffällt): Im Schnee bleiben Rasenstreifen um Gebäude grün; das untere Bilddrittel
ist stark abgedunkelt/unscharf (Vignette und Tilt-Shift unter dem HUD); nachts sind Einheiten außerhalb beleuchteter Flächen kaum zu
sehen. Die Aufnahmen kann ART mit demselben Skriptmuster wiederholen.

## 3. Simulation (`node tools/f6-simbench.mjs`)

Neues Messwerkzeug (Kopf der Datei erklärt die Optionen). Ein Schritt = `game.update(0,05 s)` plus `update` aller vier KIs, Eroberung,
Fluss, Forschung, Baugebiet. Gezählt werden Einheiten auf dem Feld plus Passagiere. CPU dieses Containers; Vergleiche nur auf
demselben Rechner im selben Lauf.

### Natürliche Partie, 4 KIs (`natur --min 20 --window 120`), ms je Schritt

| Minute | Seed 3: Einh. / Mittel / p95 | Seed 7 | Seed 11 |
|---:|---|---|---|
| 2 | 182 / 2,70 / 5,0 | 182 / 2,28 / 4,6 | 182 / 2,41 / 5,0 |
| 6 | 166 / 3,75 / 6,8 | 161 / 3,36 / 6,2 | 174 / 4,11 / 7,4 |
| 10 | 159 / 3,64 / 6,3 | 159 / 4,22 / 7,7 | 183 / 4,60 / 7,8 |
| 14 | 177 / 5,06 / 8,5 | 148 / 4,85 / 8,6 | 166 / 5,49 / 9,8 |
| 20 | 174 / 4,71 / 7,9 | 157 / 5,21 / 8,8 | 173 / 5,28 / 9,3 |

Maxima je Fenster 20–137 ms (einzelne Schritte).
Die Einheitenzahl bleibt in der KI-Partie bei 150–180 für **alle vier Teams zusammen**; die Rechenzeit wächst mit der Spielzeit
(Stadt, Gebäude, Straßentransport), nicht mit den Einheiten.

### Zusätzliche Einheiten (`last --sec 40`), ms je Schritt, Mittel über Seeds 3, 7, 11

| Zusatz je Team | Einheiten gesamt | Mittel | p95 | max |
|---:|---:|---:|---:|---:|
| 0 | 156 | 1,5 | 2,9 | 8–13 |
| 60 | 396 | 3,7 | 6,8 | 10–19 |
| 120 | 636 | 6,0 | 11,0 | 17–45 |
| 200 | 956 | 9,9 | 20,5 | 40–47 |
| 300 (≈ Limit 500 Plätze je Team) | 1 356 | 13,5 | 26,4 | 58–60 |

Die Zeit wächst etwa linear mit der Einheitenzahl (rund 10 µs je Einheit und Schritt).

### Woher die Spitzen kommen (Seed 7, 10 Minuten, 12 000 Schritte)

| Teil | Mittel | p95 | p99,9 | max | Schritte > 16,7 ms |
|---|---:|---:|---:|---:|---:|
| `game.update` | 2,99 | 4,92 | 10,1 | 45,8 | 2 |
| 4 KIs zusammen | 0,28 | 1,42 | 18,5 | 58,5 | 14 |

Im Mittel rechnet das Spiel, die Spitzen kommen fast nur aus KI-Denkschritten.

## 4. Worker-Gate

Rechnung: Bei 20 Schritten/s kostet die Simulation in der natürlichen Partie nach 20 Minuten ≈ 5 ms × 20 = 100 ms CPU je Sekunde
(≈ 10 % eines Kerns hier), bei 60 Bildern/s im Mittel ≈ 1,7 ms je Bild. Erst nahe am Einheitenlimit (≈ 13,5 ms je Schritt, ≈ 4,5 ms
je Bild, p95 ≈ 26 ms) wird es eng, und das erreichen KI-Partien nicht.

**Vorschlag: WORK vorläufig No-Go.** Der Worker würde vor allem die Spitzen vom Bild trennen; diese kommen aus wenigen KI-Denkschritten
und lassen sich billiger glätten (die Teams denken schon versetzt, seit v5.93; besser: die Arbeit eines Denkschritts feiner auf mehrere Schritte verteilen, in AISTR). Endgültig wird das Gate erst mit
Daniels Gerätewerten (Abschnitt 7):
- **Go**, wenn auf iPad oder Android bei `?stress=1&perf=1` „Simulation“ im Mittel über 4 ms liegt oder „max“ regelmäßig über 33 ms.
- **No-Go** sonst; WORK wird dann mit diesen Zahlen abgeschlossen, GRP und AISTR sind frei.

## 5. „Größere Armeen“: Frage an Daniel

Das Limit ist 300 Plätze je Team klassisch, 500 in der Eroberung (`BALANCE.slotCap`). In KI-Partien steht je Team nur rund ein Zehntel
davon auf dem Feld (zusammen 150–180 Einheiten). Das Limit bremst also heute nicht; die Armeen bleiben klein, weil die KI wenig
ausbildet bzw. viel verliert. Ein volles Limit (≈ 1 350 Einheiten) kostet hier ≈ 9× so viel Simulationszeit.

Frage: Soll Frontline 6 **mehr Einheiten auf dem Feld** bringen (dann eigenes Paket: KI- und Wirtschaftsbalance plus Leistung, und das
Worker-Gate neu bewerten) oder heißt das Ziel nur **weniger Mikromanagement** bei heutiger Größe (dann reichen GRP, AUTO, ZOOM)?

## 6. Budgets und Toleranzen (Vorschlag, gilt nach Daniels Freigabe)

**Deterministische Gleichheit zuerst:** Pakete, die Regeln, KI und Wirtschaft nicht ändern sollen (ERR, ART, AIREF, UX, SND, alle
Grafikpakete, GLB, TRUST, ZOOM, Doku), müssen `test/golden.test.js`, `npm run metrics` und `npm run econ` **zahlengleich** lassen.
Toleranzen gelten nur für Pakete, die das Verhalten absichtlich ändern.

| Bereich | Messung | Budget / Toleranz |
|---|---|---|
| Grafik | `bench3d` je Szene und Zoom (Abschnitt 2) | Draw und Schatten-Draw höchstens +10 %, Dreiecke und S-Drei höchstens +15 %, Geometriespeicher höchstens +15 %, Upl/B höchstens +5 absolut; mehr nur mit Daniels Freigabe |
| Grafik | Detailstufe „Niedrig“ | darf nicht teurer werden als vorher |
| Simulation | `f6-simbench natur`, Mittel Minute 14–20 über 3 Seeds (heute ≈ 5,1 ms) | höchstens +10 %, p95 höchstens +15 %, immer vorher/nachher im selben Lauf |
| Simulation | `f6-simbench last`, Stufe 300 (heute ≈ 13,5 ms) | höchstens +10 % |
| KI (gewollte Änderung) | `metrics`-Summen über Seeds: Stahl, Munition, Ausbildung, FOB, Stadt | je ±25 % gegen die heutige Referenz, keine Summe auf 0; Abschüsse und Punkte sind Rauschen; neue KI darf in KI-gegen-KI über ≥ 10 Seeds nicht schwächer sein als die alte |
| Wirtschaft (gewollte Änderung) | `econ` Minute 25, Mittel über Seeds und Teams (heute: Einfuhr ≈ 43/s, Ausbildung ≈ 69, Einwohner ≈ 2 280) | je ±20 %; Lager-Unterversorgung (Anteil < 200) nicht schlechter als +10 Prozentpunkte |
| Geräte | Abschnitt 7 | Vorschlag: ≥ 30 Bilder/s auf iPad und Android bei `?stress=1` über der eigenen Stadt, Detail „Mittel“; „langsamstes“ Bild ≤ 100 ms |

### Referenzwerte heute
- `npm run metrics` (15 min je Seed, Blau/Rot, Summe Seeds 3, 7, 11): Stahl 7116/4243 · Munition 13271/7049 · Ausbildung 160/154 ·
  Abschüsse 237/154 · FOB 15/13 · Stadt 1327/1022 · Häuser 20/6 · Sturm 2/15 · Werkroute 6/4 · Luftabwehr 0/2 · Punkte 68/6.
  „Keine Ausreißer“ gegen `tools/metrics-ref.json`.
- `npm run econ` (klassisch, 25 min, Minute 25, Blau/Rot): Seed 3 Einfuhr 26,4/65,4 · Ausbildung 58/58 · Einwohner 2276/3056;
  Seed 7 56,2/48,8 · 87/90 · 2161/2251; Seed 11 38,9/24,3 · 84/37 · 2880/1068.

## 7. Geräte-Checkliste für Daniel

Je Gerät: `https://<Webspace>/?stress=1&perf=1` öffnen, warten bis die Partie läuft, F3 bzw. Messanzeige ablesen (Fenster 2 s), einmal
über der eigenen Stadt bei Zoom 1, einmal ganz herausgezoomt. Grafik „Mittel“ (Pausenmenü), dann „Hoch“.

| Gerät | Ansicht | Bilder/s | je Bild ms | langsamstes ms | Simulation ms (max) | Zeichnen ms (max) |
|---|---|---|---|---|---|---|
| Desktop | Stadt, Zoom 1 | | | | | |
| Desktop | herausgezoomt | | | | | |
| iPad | Stadt, Zoom 1 | | | | | |
| iPad | herausgezoomt | | | | | |
| Android | Stadt, Zoom 1 | | | | | |
| Android | herausgezoomt | | | | | |

## 8. Vorgeschlagene Plan-Änderungen (nur nach Daniels Zustimmung)

1. WORK nach Daniels Gerätewerten sofort als No-Go abschließen (oder Go nach Abschnitt 4); das gibt GRP und AISTR früher frei.
2. AISTR: Arbeit innerhalb eines KI-Denkschritts feiner auf mehrere Simulationsschritte verteilen (der Versatz zwischen den Teams besteht schon, Hinweis Daniel) und Spitzen messen (Abnahme: Schritte > 16,7 ms nicht mehr als heute).
3. REPLAY: Passagiere in `stateValue` aufnehmen (Prüfsumme sieht heute keine eingestiegenen Einheiten); im Vertrag festhalten.
4. Je nach Antwort auf Abschnitt 5: neues Paket „Mehr Einheiten auf dem Feld“ oder Ziel im Plan auf „weniger Mikromanagement“ ändern.
5. Messungen der Pakete mit `tools/f6-simbench.mjs` und den Szenen aus Abschnitt 2 vergleichen; Referenzbilder bei Bedarf ohne HUD
   ergänzen (ART).
