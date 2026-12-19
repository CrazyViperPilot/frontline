# Rest-Spitzen – Phase 1: Ursachen der verbliebenen Bilder über 16,7 ms

Stand: Phase 1 (Messen, Ursache). Am Spiel ist nichts geändert. Zweig `perf/rest-spitzen` (aus `perf/static`, Commit `76bfa71c`).

## 1. Messung

Skripte: `rest-skripte/` (`frames-rest.mjs` sichert die Rohdaten aller Bilder und auf Wunsch ein CPU-Profil mit Zeitabgleich über zwei „Brenner“; `auswerten-rest.mjs` ordnet jedes Bild über der Schwelle seiner Stelle im Aufrufbaum zu; `messreihe-rest.sh`). Rohdaten: `C:\Users\daniel\Documents\Projekte\rest-daten\reihe1\` (14 Läufe, Auswertungen `auswertung-*.md`).
Aufbau: Seeds 7/3/11, Minute 20 (`--stress 20`, 150 s, `--no-gc`), je 2 Runden, abwechselnd **schlank** (nur Bilddaten, Zahlen vergleichbar mit früher) und **Profil** (Abtastabstand 250 µs, kostet Zeit: 5,5 statt 3,7 Spitzen je min, daher nur für die Zuordnung). Früh: Seed 7, `--stress 2`, 300 s. Rechner ruhig (Daniel bestätigt).

| Lauf | Minuten | Bilder > 16,7 ms | je min |
|---|---:|---:|---:|
| spät schlank, 6 Läufe (7: 8, 3: 28, 11: 20) | 15,0 | 56 | **3,73** |
| spät mit Profil | 15,0 | 83 | 5,52 |
| früh schlank | 5,0 | 2 | **0,40** |
| früh mit Profil | 5,0 | 3 | 0,60 |

Die Streuung zwischen Läufen ist groß (Seed 3: 22 und 6 Bilder in zwei gleichen Läufen). Früh ist das Ziel (≤ 1) erreicht, spät nicht.

## 2. Befund

1. **Müllsammler ist keine Ursache:** In den 83 Spitzenbildern im Mittel 0,04 ms Müllsammler (normale Bilder 0,013 ms), nur 6 Bilder mit > 0,5 ms.
2. **Die Spitzen hängen an der Spielzeit, nicht am Zufall:** Über alle Seeds liegen sie bei gleichen Sekunden nach Fensterbeginn (60 s, 82–91 s, 99–100 s). Es sind Ereignisse im Spielverlauf (neue Einheitentypen, neue Bauten, neue Straßen), je einmal.
3. **20 % der Spitzen liegen in den ersten 20 s des Messfensters** (11 von 56): Nachwirkung des Vorspulens (`--stress`). Im Spiel nach dem Laden ist das der Anlauf, nicht der Dauerzustand; ohne diese Bilder ≈ 3,5 je min.
4. Drei der fünf Verdächtigen sind **keine** Spitzenursachen: `drawCityGround` (0,6 ms jedes Bild, aber keine Spitze), Müllsammler, „`objects3d` ohne Neuaufbau“ (das sind Geometrien, die zum ersten Mal gebaut werden, siehe unten). Das Zeichnen der Wege ist teils beteiligt (`updateRoadChunks`).

### Rangliste (Zuordnung nach größtem Mehrverbrauch je Bild, Profil-Läufe, 83 Bilder; je min auf die schlanke Rate 3,73 umgerechnet)

| # | Ursache | Bilder | Anteil | je min | Ø Mehrverbrauch | Ort |
|---|---|---:|---:|---:|---:|---|
| 1 | **Stadt-Geometrie** erster Zugriff (`townGeometry`, `siteGeometry`, `indexGeometry`, Zaun `rod`) trotz Vorbau | 24 | 29 % | 1,08 | 5,4 ms | `js/render3d/town3d.js`, `site3d.js`, `kit3d.js` |
| 2 | **Simulation `game.update`** (davon 7 im Fensterbeginn) | 21 | 25 % | 0,94 | 4–7 ms | `js/game/game.js:802` |
| 3 | **Straßen/Stadtboden** (`updateRoadChunks` über `drawRoads`, `roadPaths`) | 10 | 12 % | 0,45 | 6,2 ms | `js/render/citylayer.js:1250` |
| 4 | **Einheiten-Geometrie** erster Zugriff (`geoOf` → `modelTeamGeometry`, `addEmblem` → `topAt`) | 9 | 11 % | 0,40 | **11,4 ms** | `js/render3d/units3d.js:570`, `js/render/units/emblem.js:20` |
| 5 | **Stadt-KI** (`aiCity`, `growCells`, `placeCell`, `parkSite`) | 8 | 10 % | 0,36 | 3,6–7 ms | `js/city/…` |
| 6 | **three.js** (Programme, Abgabe) | 4 | 5 % | 0,18 | 3,6 ms | `three.module` über `objects3d` |
| 7 | **KI Armee** (`run` in `think/phases.js`) | 4 | 5 % | 0,18 | 3,4 ms | `js/ai/` |
| 8 | Audio (`engines.js` `tone`, `pulse`) | 2 | 2 % | 0,09 | 6,5 ms | `js/audio/engines.js` |
| 9 | Minimap | 1 | 1 % | 0,04 | 2,5 ms | |

Gegenprobe ohne Profil (schlanke Läufe, Teil A): größter Mehrverbrauch in der Ebene „Objekte“ 63 % (= Stadt- und Einheiten-Geometrie, three.js), Simulation 28 %, Rest „Schleife“ 5 %, „Gelände“ 4 %. Passt zu den Anteilen oben.

## 3. Grenzen

- Zuordnung nach dem größten Mehrverbrauch gegenüber normalen Bildern; ein Bild zählt nur einmal, auch wenn mehrere Teile beitragen. Die Profil-Läufe erzeugen mehr Spitzen als die schlanken (Abtastkosten); die Anteile sind übertragbar, die absoluten Zahlen nicht.
- 83 Bilder in 15 min sind eine kleine Stichprobe; einzelne Gruppen (Audio, Minimap, KI Armee) haben 1–4 Bilder.
- 2 Bilder bei 1262 s („`runPasses`, verteilt“, ≈ 16 ms Mehrverbrauch ohne Einzelposten) sind nicht aufgelöst (Verdacht: Erstaufruf in three.js).
- Ein Teil der Spitzen (Rang 2, 5, 7) liegt in `js/game`, `js/city`, `js/ai` und damit **außerhalb** des Auftrags (nur `js/render3d/**`).

## 4. Optionen

| Option | Inhalt | Erwartete Wirkung (je min, spät) | Risiko / Bedingung |
|---|---|---|---|
| **A** | Einheiten-Geometrien vorbauen: Warteschlange wie `Town3D.warmStep` für `geoOf` (alle Typen × Ansichten, alle 4 Teams), in freien Bildern mit Zeitbudget; Dachzeichen (`addEmblem`) eingeschlossen | −0,4 (größte Einzelspitzen, Ø 11 ms) | gering, nur `js/render3d`; Test wie `static-geometrie.test.js` (Puffer gleich) |
| **B** | Stadt-Vorbau erweitern: Häuser mit Teamstil ohne Vorgänger, `airbase`, `bigpart`, Zaun/Baustellen-Indexgeometrie | −0,5 bis −0,9 | gering, nur `js/render3d` |
| **C** | `updateRoadChunks` mit Zeitbudget je Bild (Chunks über mehrere Bilder verteilen) | −0,45 | `js/render/citylayer.js`: **Rückfrage bei Daniel nötig** (Ausnahme von „nur `js/render3d`“) |
| **D** | three.js: Programme/Pipeline der Erstaufrufe beim Vorwärmen (`prewarm`) abdecken | −0,1 bis −0,2 | gering; Ursache der 4 Bilder erst belegen |
| **E** | Simulation: Spitzen in `game.update` (Ø 6,7 ms), Stadt-KI (`placeCell`, `parkSite`), KI Armee auf mehrere Takte verteilen | −1,5 | außerhalb des Auftrags (`js/game`, `js/ai`, `js/city`); eigenes Paket, braucht Messung der Teile in `game.update` |

### Erreichbarkeit des Ziels
A + B + D nur in `js/render3d` bringen spät etwa **3,7 → 2,0 bis 2,4** je min; mit C etwa **1,6 bis 2,0**. Das Ziel ≤ 1 je min spät ist ohne E (Simulation, ≈ 1,5 je min) **nicht erreichbar**. Früh liegt es schon bei 0,4 bis 0,6.

## 5. Empfehlung

Phase 2 mit **A + B** (reiner Render-Teil, gleiche Technik wie STATIC, belegte Wirkung bis −1,3 je min), danach Messung vorher/nachher (abwechselnd, `messreihe-rest.sh`/Vorlage `messreihe-static.sh`). **C** nur, wenn Daniel die Ausnahme für `citylayer.js` freigibt. **E** als eigenes Paket „Sim-Spitzen“ vorschlagen: ohne E bleibt das Ziel spät unerreicht, der Auftrag sollte entsprechend angepasst werden (z. B. Ziel ≤ 2 je min für den Renderer).
