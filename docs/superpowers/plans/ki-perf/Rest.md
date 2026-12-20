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

## 6. Phase 2: Umsetzung A + B und Messung

### Umsetzung (Commit `26eee6a9`, nur `js/render3d`)
- **A:** `Units3D.warmStep` (`units3d.js`) baut die Geometrie jeder Einheitenart in freien Bildern vor (Modell je Team samt Dachzeichen, Wanne, Turm als einzelne Stücke; Soldaten auch die 4 Gehbilder, Jets Boden und Flug, Scharfschützen liegend; Ausbaustufen mit eigenem Schlüssel eingeschlossen). 486 Stücke, im Probelauf zusammen 335 ms, längstes 9 ms.
- **B:** Familien-Haken `warmGroup` (`town3d.js`): Ein Haus plant alle Varianten × Stile × Stufen seiner Zellenart (72 Stücke fein und grob, einmal je Zellenart); Fliegerhorst und Großbau planen ihre anderen Stufen.
- Aufruf (`renderer3d.js`): Stadt und Einheiten teilen `BALANCE.townWarm3d` (2 ms je Bild, nur wenn das Bild bis dahin < 5 ms brauchte), abwechselnd zuerst. Aussehen unverändert (gleiche Funktionen, nur früher).
- Tests: `test/rest-vorbau.test.js` (neu), `test/static-geometrie.test.js` (angepasst), grün. Gesamtlauf `node --test test/*.test.js`: 9 rote Tests, alle schon vorher rot (CRLF-„[Form]“, `docs/feature-landkarte.md` und `CLAUDE.md` über der Größengrenze, Symbol-Index, Blattmodul-Test).

### Messung 1: vorher/nachher abwechselnd (`messreihe-static.sh`, Daten `rest-daten/reihe2`)
Der Rechner war in dieser Reihe lauter als in Phase 1 (Arbeit Ø 7,5 statt 6 ms; vorher-Stand 9,8 statt 3,7 Spitzen je min). Nur der Vergleich innerhalb der Reihe taugt, und der ist verrauscht:

| Gruppe | vorher je min | nachher je min | größtes Bild vorher / nachher (Max der Läufe) |
|---|---:|---:|---|
| Seed 7 | 14,6 | 7,8 | 40,4 / 25,3 ms |
| Seed 3 | 5,2 | 5,8 | 34,6 / 23,3 ms |
| Seed 11 | 9,6 | 8,8 | 31,4 / 29,9 ms |
| spät zusammen | 9,78 | 7,45 | |
| früh (1 Lauf) | 0,8 | 1,4 | 25,6 / 26,7 ms |

### Messung 2: nachher mit Profil, gleiche Bedingungen wie die Profil-Läufe in Abschnitt 2 (Daten `rest-daten/reihe3`, Rechner ruhig, Arbeit Ø 6,4 ms wie dort)
| Größe (6 Läufe à 150 s, 15 min) | vorher (Abschnitt 2) | nachher |
|---|---:|---:|
| Bilder > 16,7 ms je min | 5,52 | **3,39** (−39 %) |
| ohne die ersten 20 s des Fensters | 4,46 | **2,2** (−51 %) |
| größtes Bild | 28–32 ms | 21–22 ms (Seed 11: 29) |
| Einheiten-Geometrie (Bilder) | 9 | **0** |
| Stadt-Geometrie (Bilder) | 24 | 25 (`townGeometry` 6 → 0; übrig: Baustellen-Schlüssel `siteGeometry`, Zaun `fence`/`rod`, Anlegen neuer Sätze in `add`) |
| Spiel `game.update` | 21 | 12 |
| Stadt-KI / KI Armee | 8 / 4 | 5 / 1 |
| Straßen (`updateRoadChunks`) | 10 | 3 |

### Bewertung
- **Einheiten-Vorbau wirkt** (9 → 0 Bilder, die größten Einzelspitzen weg). Der Haus-Vorbau beseitigt `townGeometry`-Fehlgriffe (6 → 0), die Stadt-Gruppe bleibt aber gleich groß, weil jetzt andere Schlüssel auftreten: Baustellen mit neuen Kombinationen (Größe, Variante, Farbe, erster Abschnitt; der Vorbau kennt nur die späteren Abschnitte derselben Kombination), Zaun und das Anlegen neuer Sätze.
- Die übrigen Gruppen (Sim, KI, Straßen) wurden nicht verändert; ihr Rückgang (21 → 12, 10 → 3) ist Stichprobenrauschen oder Folge des geringeren Gesamtaufwands, nicht belegt.
- **Ziel ≤ 1 je min spät nicht erreicht.** Geschätzt (Profil-Aufschlag ≈ 1,5×) liegen die schlanken Läufe nach A+B im Dauerzustand bei ≈ 1,5 je min (Fensterbeginn mitgezählt ≈ 2,3); gemessen ist das nicht, nur die Profil-Läufe. Die Reihe 1 (lauter Rechner) bestätigt nur die Richtung (9,78 → 7,45), nicht die Größe.
- Früh: 0,8 → 1,4 aus je einem Lauf mit 4 bzw. 7 Bildern, nicht von Rauschen zu trennen (Phase 1 früh: 0,4 und 0,6).

### Offene Punkte / nächste Schritte
1. **Baustellen vorbauen** (`site3d.js`): alle Varianten und Größen einer Zellenart beim ersten Anblick (≈ 36 Stücke je Zellenart); Zaun und `add` einzeln ansehen. Erwartet −0,2 bis −0,4 je min.
2. **Straßen** (`updateRoadChunks`, `citylayer.js`): nur mit Freigabe für `js/render/`.
3. **Sim/KI-Spitzen** (`game.update`, `placeCell`, `parkSite`, `think`): eigenes Paket außerhalb von `js/render3d`; ohne sie bleibt ≤ 1 spät fraglich.
4. Abschlussmessung mit ruhigem Rechner (schlank, abwechselnd) nach Punkt 1.

## 7. Baustellen-Vorbau und Messung (Commit `1c09a89f`)

### Umsetzung (nur `js/render3d`)
`siteWarmAll` (`site3d.js`): Eine Baustelle plant alle 3 Varianten × 5 Bauabschnitte ihrer Zellenart und Größe (14 Stücke, ohne den gezeigten Abschnitt; Wandfarbe aus `siteWall(ck, Variante)` wie in `citylayer.js`). Familien-Haken `warmGroup` `site|Zellenart|Größe`: ein Plan je Gruppe. Test `static-geometrie.test.js`: nach dem Vorbau baut kein Zugriff mehr, alle Varianten und Abschnitte gleich frisch gebauten (grün).

### Messung (nachher mit Profil, 6 Läufe à 150 s, Rechner ruhig, Arbeit Ø 6,4 ms wie Abschnitt 6; Daten `rest-daten/reihe4`)
| Größe | vorher (Abschnitt 2) | A+B (Abschnitt 6) | A+B + Baustellen |
|---|---:|---:|---:|
| Bilder > 16,7 ms je min | 5,52 | 3,39 | **3,19** |
| ohne die ersten 20 s des Fensters | 4,46 | 2,2 | **1,9** |
| Stadt-Geometrie (Bilder, davon Fensterbeginn) | 24 (3) | 25 (6) | **13 (4)** |
| Spiel `game.update` | 21 | 12 | 16 |
| Straßen (`updateRoadChunks`) | 10 | 3 | 9 |
| größtes Bild | 28–32 ms | 21–22 (Seed 11: 29) | 20–23 (Seed 3: 27, Seed 11: 30–32) |

### Bewertung
- Die Stadt-Geometrie-Spitzen halbieren sich (25 → 13). Übrig: einzelne `siteGeometry`-Schlüssel mit anderen Größen, Bäume im Baukasten (`kit3d dome/tree`) und das Anlegen neuer Instanzsätze.
- Die Gesamtzahl bewegt sich kaum (3,39 → 3,19), weil die nicht angefassten Gruppen (Sim, Straßen) in dieser Stichprobe zufällig mehr Bilder tragen (Straßen 3 → 9, Sim 12 → 16). Mit 48 bis 51 Bildern je Reihe liegt das Rauschen bei etwa ± 30 %; gegenüber dem Ausgangswert (5,52) bleibt die Verbesserung klar, zwischen Abschnitt 6 und 7 ist sie nicht von Rauschen zu trennen.
- 20 der 48 Bilder liegen in den ersten 20 s des Fensters (Nachwirkung des Vorspulens); sie spielen im Dauerzustand nach dem Laden keine Rolle.
- Geschätzt ohne Profil-Aufschlag: ≈ 1,3 je min im Dauerzustand. Nicht gemessen. **Ziel ≤ 1 spät bleibt ohne Eingriff in Simulation (`game.update` 0,5 je min, KI) und Straßen (`citylayer.js`, ≈ 0,5 je min) unerreicht.**

### Nächste Schritte
1. Straßen (`updateRoadChunks`): Freigabe für `js/render/citylayer.js` nötig.
2. Sim/KI-Spitzen (`game.update`, `placeCell`, `parkSite`, `think`): eigenes Paket.
3. Abschlussmessung ohne Profil, abwechselnd, bei ruhigem Rechner.
