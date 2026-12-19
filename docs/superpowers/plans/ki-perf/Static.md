# Static – Phase 1: Ursache der Rest-Spitzen im Renderer

Stand: Phase 1 (Messen, Ursache). Am Spiel ist nichts geändert. Zweig `perf/static` (aus `perf/wege`).

## 1. Ausgangslage

Nach WEGE bleiben je Minute 1,2 bis 5,2 Bilder mit CPU-Arbeit über 16,7 ms (Seeds 7, 3, 11 spät; früh 2,2). Ziel des Auftrags: höchstens 1 je Minute.

## 2. Befund

1. Der Neuaufbau der statischen Stadt-Schicht (`_rebuildStaticTown`) ist im Mittel billig (0,9 bis 1,7 ms, p95 3 bis 6 ms). Er läuft ca. 77-mal je Minute spät. Der Mittelwert ist nicht die Ursache.
2. Der Schwanz (6 bis 28 ms) liegt fast vollständig in `towns3d.add` -> `fam.geometry(...)`, wenn `townGeometry` (`js/render3d/town3d.js`, Zwischenspeicher `cache`) einen **Schlüssel zum ersten Mal sieht** und die Kit3D-Geometrie baut: 2 bis 9 ms je Schlüssel, mehrere zugleich bis 13 ms (`add`) und mehr.
3. Auslöser der neuen Schlüssel:
   - **Baustellen** (`site size|Stufe|Variante|Farben`): jede Baustufe (4) je Größe, Variante und Farbpaar ist ein eigener Schlüssel. Das ist der größte Posten.
   - **Werke** (`works Art|Stufe` plus `grob`) beim ersten Ausbau: 5 bis 13 ms zusammen mit neuem Instanzsatz (`setOf neu`, 2 bis 5 ms).
   - Flugplatz-/Großbauteile (`airbase`, `bigpart`) und neue Wohn-/Gewerbevarianten (`town res|…`).
4. Zahlen (nur Fehlgriffe, Messung `frames-keys.mjs`):

| Lauf | Dauer | Fehlgriffe | Summe | Max | `add` ≥ 6 ms |
|---|---:|---:|---:|---:|---:|
| früh, Seed 7, Stress 2 | 300 s | 242 | 609 ms | 8,2 ms | 19 (≈ 3,8/min) |
| spät, Seed 3, Stress 20 | 150 s | 62 | 107 ms | 6,6 ms | 2 (≈ 0,8/min) |
| spät, Seed 11, Stress 20 | 150 s | 80 | 187 ms | 9,4 ms | 4 (≈ 1,6/min) |

5. Wachstum von Instanzsätzen (`setOf`-Verdopplung): 0 Ereignisse, keine Ursache.

## 3. Grenzen der Aussage

- Die Fehlgriffe erklären die frühen Spitzen gut (≈ 3,8/min gegen 2,2/min Bilder über 16,7 ms) und in der späten Partie nur **etwa ein Viertel bis ein Drittel** (≈ 1 bis 1,6/min von 4 bis 5,2/min). Der Rest ist noch nicht zugeordnet: 1 bis 2 Bilder je Lauf mit 17 bis 21 ms in `objects3d` ohne Neuaufbau (Müllabfuhr, Upload oder Abgabe an three.js vermutet), dazu `drawCityGround` (jedes Bild 0,6 ms, viel Zuteilung) und Zeichnen der Wege (4 bis 7 ms).
- Die Messung des Fehlgriffs und die Bildzeit stammen aus getrennten Läufen (gleicher Seed, nicht gleiche Zeiten). Der Beweis, dass die Spitzen verschwinden, kommt erst mit der Messung vorher/nachher (Phase 2).
- Die frühere Aussage in `Wege.md` („129 von 149 Bildern mit statischem Neuaufbau“) zählt Bilder mit `staticMs ≥ 0,5` und ist fast immer wahr; sie belegt keine Ursache.

## 4. Optionen

| Option | Inhalt | Wirkung | Risiko |
|---|---|---|---|
| **A (empfohlen)** | Geometrien vorausschauend bauen: Wird eine Baustelle auf Stufe n angelegt oder ein Werk auf Stufe 1, kommen die Folgeschlüssel (Stufen n+1 bis 4, nächste Werksstufe samt `grob`) in eine Warteschlange und werden in freien Bildern mit Zeitbudget (z. B. ≤ 2 ms je Bild) gebaut. Nur in `js/render3d/town3d.js` und `renderer3d.js`. | nimmt die 2 bis 13 ms-Spitzen aus dem Bild, in dem das Gebäude erscheint | gering; gleiche Geometrie, nur früher gebaut. Test: Geometrie je Schlüssel gleich wie ohne Vorbau. |
| B | Beim Laden alle Schlüssel vorbauen | Spitzen weg | Schlüsselmenge (Farbpaare × Varianten × Stufen) groß, Ladezeit und Speicher steigen; nicht empfohlen |
| C | Baustellen-Geometrie farbunabhängig bauen (Farbe je Instanz) | weniger Schlüssel | größerer Eingriff in das Aussehen, Bildvergleich nötig |

Die ungeklärten Spitzen ohne Neuaufbau gehören in ein eigenes Paket (Messung mit Teilzeiten im Renderer), nicht in dieses.

## 5. Plan Phase 2 (nach Freigabe)

1. Test `test/static-geometrie.test.js`: Geometrie je Schlüssel mit und ohne Vorbau byteweise gleich (Positions-, Farb-, Indexpuffer); Mutationsprüfung.
2. Umsetzung Option A, Zeitbudget als Wert in `js/data/` (Regel 3), Hilfe/Doku nicht betroffen.
3. Messung vorher/nachher: CPU-Arbeit > 16,7 ms je Minute (`ki-frames --stress 20 --duration 150`, früh `--stress 2 --duration 300`), Seeds 7/3/11, größtes Bild, Fehlgriffe im Spielbild. Vor jedem Lauf Rückfrage „Rechner ruhig?“.
4. Eintrag `docs/changes/static.md`, Bericht Abschnitt 6, Übergabe `Static-Handover.md`, Push nur `perf/static`.

## 6. Skripte

`static-skripte/`: `frames-static.mjs`, `auswerten-static.mjs`, `frames-teile.mjs`, `auswerten-teile.mjs`, `stadtliste-static.mjs`, `frames-keys.mjs`, `auswerten-keys.mjs`. Rohdaten außerhalb des Repos (`static-daten/`).
