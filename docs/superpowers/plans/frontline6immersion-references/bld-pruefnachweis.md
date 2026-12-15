# BLD – Gebäude und Stadt

Die Stadtmodelle hatten bereits feste Gebäudetypen, Instancing und grobe Schattenwerfer. BLD stimmt Fassaden und Dächer auf die Art Direction ab, ersetzt die Mähstreifen durch Grundstücksflächen mit Farbverlauf und gibt den Gartenkronen ein Wintermaterial. Die 3D-Modelle behalten ihre Familien und Varianten. [Art Direction §7](../../../prd/art-direction.md#7-prüfbare-abnahmeziele-für-die-folgepakete)

## Vorher und nachher

Seed 7 bei Tag, `detail=high&shake=0`, Kartenmitte (5536, 5536) und blaue Basis (850, 10355). Die Kamera zeigt das Motiv bei 45 % der Bildhöhe. Die Partie ist für die Aufnahme eingefroren. Sommer klar, Winter mit Schnee. Startstand `54146ea2`, BLD-Bildstand `711f52b9`, beide v5.438. Mobile Aufnahmen stammen aus Chromium mit emuliertem Touch und der Bildschirmgröße von iPad Pro 11 bzw. Pixel 7 quer.

| Ansicht | Zoom | Vorher | Nachher |
|---|---:|---|---|
| Desktop, Stadt | 0,5 | [Vorher](bld-seed7-desktop-sommer-stadt-z0.5-vorher.jpg) | [Nachher](bld-seed7-desktop-sommer-stadt-z0.5-nachher.jpg) |
| Desktop, Stadt | 1 | [Vorher](bld-seed7-desktop-sommer-stadt-z1-vorher.jpg) | [Nachher](bld-seed7-desktop-sommer-stadt-z1-nachher.jpg) |
| Desktop, Stadt | 2 | [Vorher](bld-seed7-desktop-sommer-stadt-z2-vorher.jpg) | [Nachher](bld-seed7-desktop-sommer-stadt-z2-nachher.jpg) |
| iPad, Stadt | 0,5 | [Vorher](bld-seed7-tablet-sommer-stadt-z0.5-vorher.jpg) | [Nachher](bld-seed7-tablet-sommer-stadt-z0.5-nachher.jpg) |
| iPad, Stadt | 1 | [Vorher](bld-seed7-tablet-sommer-stadt-z1-vorher.jpg) | [Nachher](bld-seed7-tablet-sommer-stadt-z1-nachher.jpg) |
| iPad, Stadt | 2 | [Vorher](bld-seed7-tablet-sommer-stadt-z2-vorher.jpg) | [Nachher](bld-seed7-tablet-sommer-stadt-z2-nachher.jpg) |
| Android, Stadt | 0,5 | [Vorher](bld-seed7-phone-sommer-stadt-z0.5-vorher.jpg) | [Nachher](bld-seed7-phone-sommer-stadt-z0.5-nachher.jpg) |
| Android, Stadt | 1 | [Vorher](bld-seed7-phone-sommer-stadt-z1-vorher.jpg) | [Nachher](bld-seed7-phone-sommer-stadt-z1-nachher.jpg) |
| Android, Stadt | 2 | [Vorher](bld-seed7-phone-sommer-stadt-z2-vorher.jpg) | [Nachher](bld-seed7-phone-sommer-stadt-z2-nachher.jpg) |
| Desktop, Basis Sommer | 2 | [Vorher](bld-seed7-desktop-sommer-basis-z2-vorher.jpg) | [Nachher](bld-seed7-desktop-sommer-basis-z2-nachher.jpg) |
| Desktop, Basis Winter | 2 | [Vorher](bld-seed7-desktop-winter-basis-z2-vorher.jpg) | [Nachher](bld-seed7-desktop-winter-basis-z2-nachher.jpg) |
| Desktop, Klinkerhaus am Stadtpark | 2 | [Vorher](bld-seed7-desktop-fassade-vorher.jpg) | [Nachher](bld-seed7-desktop-fassade-nachher.jpg) |
| Desktop, Fliegerhorst mit Munitionslager | 0,5 | [Vorher](bld-seed7-desktop-fliegerhorst-vorher.jpg) | [Nachher](bld-seed7-desktop-fliegerhorst-nachher.jpg) |

Die Nahaufnahme zeigt das Klinkerhaus am Park (5438, 5823). Der Fliegerhorst wird im Testaufbau bei der blauen Basis angelegt (1216, 10432). Für diese Detailfotos sind `d411c0be` und `ef6e475f` die jeweiligen Bildstände (v5.439).

### Bewertung nach ART

- **Wohnen und Gewerbe.** Ziegelrot, Brauntöne und kühler Schiefer staffeln die Wohnhäuser. Bei Zoom 1 sieht man die Fensterrahmen und die kühleren Fassaden besser. Die Parkmitte bei Zoom 2 zeigt auf dem Telefon überwiegend Baumkronen, Gleise und Zug. Im Desktop-Nahmotiv zeigen das Ziegelhaus rechts der Kreuzung und die Putzfassade unten links den dunkleren Sockel und weniger helle Fensterrahmen.
- **Industrie und Lager.** Bei Zoom 0,5 sind tiefe Lagerdächer an der Bahn und Sheddächer mit Schloten getrennt lesbar. Die Faltung der Werkdächer und die Dachkanten tragen mehr zur Unterscheidung bei als die gedämpften Farbtöne. Im Basisvergleich identifizieren Startbahn, Tower und Stellplätze den Fliegerhorst.
- **Basis und Winter.** Die Kronen im Regierungsviertel wirken im Sommer unregelmäßiger. Im Winter verschwinden ihre grünen Seiten. Schnee und kühle Grundtöne schließen die Gärten optisch an das Gelände an. Die Winteraufnahme zeigt die Gebäudekanten und Teamfarben weiterhin klar.

## Leistungsbudget

`npm run bench3d -- --frames 30 --json --shadows mid` und `--shadows high`, fünf Szenen bei Zoom 1 und 0,5, stehend und im Schwenk. Vorher ist der gemeinsame Stand mit FX auf `d411c0be` (v5.439), nachher der dazu gemessene Commit `ef6e475f`. Die Tabelle zeigt stehende Läufe mit Schatten auf Hoch. Draw und Tris zählen Einsendungen an den Renderer. Die MiB-Werte beziehen sich auf die Puffer der Szenengeometrie. [Baseline §6](../frontline6immersion-baseline.md#6-budgets-und-toleranzen-vorschlag-gilt-nach-daniels-freigabe)

| Szene | Zoom | Draw vorher → nachher | Schatten-Draw | Dreiecke | Schattendreiecke | MiB | Upl/B |
|---|---:|---:|---:|---:|---:|---:|---:|
| seed7-mitte | 1,0 | 102,0 → 102,0 | 101,0 → 101,0 | 358.458 → 349.584 | 211.423 → 197.943 | 18,23 → 17,58 | 0,00 → 0,00 |
| seed7-mitte | 0,5 | 158,0 → 158,0 | 158,0 → 158,0 | 768.315 → 753.359 | 553.905 → 529.123 | 26,21 → 25,35 | 0,00 → 0,00 |
| seed3-kartenstadt | 1,0 | 90,0 → 90,0 | 89,0 → 89,0 | 427.406 → 420.238 | 243.735 → 233.585 | 15,07 → 14,65 | 0,00 → 0,00 |
| seed3-kartenstadt | 0,5 | 135,0 → 135,0 | 135,0 → 135,0 | 725.306 → 710.350 | 545.310 → 522.400 | 21,56 → 20,87 | 0,00 → 0,00 |
| wald | 1,0 | 36,0 → 36,0 | 35,0 → 35,0 | 491.871 → 491.817 | 302.711 → 302.213 | 3,09 → 3,06 | 0,00 → 0,00 |
| wald | 0,5 | 88,0 → 88,0 | 88,0 → 88,0 | 511.881 → 509.303 | 468.961 → 463.579 | 10,35 → 10,12 | 0,00 → 0,00 |
| winter-bruecke | 1,0 | 72,0 → 72,0 | 71,0 → 71,0 | 237.457 → 236.037 | 153.001 → 149.665 | 8,24 → 8,09 | 0,00 → 0,00 |
| winter-bruecke | 0,5 | 119,0 → 119,0 | 119,0 → 119,0 | 358.101 → 352.993 | 285.804 → 276.952 | 15,44 → 15,08 | 8,00 → 8,00 |
| stress | 1,0 | 110,0 → 110,0 | 107,0 → 107,0 | 496.301 → 488.307 | 342.326 → 331.612 | 18,02 → 17,46 | 24,00 → 24,00 |
| stress | 0,5 | 154,7 → 154,7 | 152,7 → 152,7 | 793.487 → 777.513 | 587.771 → 565.159 | 25,21 → 24,37 | 20,73 → 20,73 |

Draw Calls und Uploads steigen in keiner gemessenen Szene. Die übrigen Zähler sind je Lauf gleich oder niedriger. „Niedrig“ wurde mit demselben Szenenaufbau und `detail: 'low'` geprüft. Die 20 Läufe bleiben bei Draw, Schatten-Draw, Dreiecken, Schattendreiecken, Geometriespeicher und Uploads im Vergleich zur Ausgangsbasis gleich oder günstiger.

## Browser und Geräte

`npm run smoke -- --device all --seed 7 --query 'detail=low&shake=0'` lief im BLD-Bildstand auf allen sieben Profilen mit je neun erfolgreichen Schritten und ohne Browserfehler. Der Prüfadapter im Container verlängerte ausschließlich die Playwright-Zeitlimits. Die Stadtaufnahmen oben entstanden über denselben Browser-Rundgang-Helfer `openGame` bei „Hoch“.

Der Zehn-Minuten-Vorlauf (`stress=1`) erreichte im Container das Zeitlimit. Der Kurzdurchlauf (`stress=2`) wurde ebenfalls ohne belastbare Werte beendet. Das Mobilbudget (≥ 30 FPS und langsamstes Bild ≤ 100 ms) bleibt auf iPad und Android im `stress=1` auf „Mittel“ zu verifizieren.

Ergänzende Renderzeit in Chromium/SwiftShader über der blauen Basis, Seed 7, Detail „Mittel“, pausierte Simulation. Ein Aufwärmbild und acht Bilder pro Ansicht, gemessen bis `gl.finish()`. Die Messung erfasst ausschließlich Zeichnen in Software. Shader-Aufbau und parallele Testläufe beeinflussen hier vor allem die langen Einzelbilder.

| Emuliertes Profil | Zoom | Ø Renderzeit in ms, vorher → nachher | Langsamstes Bild in ms |
|---|---:|---:|---:|
| iPad | 1,0 | 3.931 → 3.751 | 26.370 → 24.494 |
| iPad | 0,5 | 770 → 625 | 1.487 → 1.095 |
| Android | 1,0 | 10.891 → 5.331 | 70.236 → 36.724 |
| Android | 0,5 | 1.012 → 665 | 1.912 → 1.269 |

## Tests und Simulation

`npm test` für v5.441 mit 1.517 bestandenen Tests, 0 Fehlern und 0 übersprungenen Tests. Golden und Replay laufen mit den bestehenden Prüfsummen. `npm run metrics` und `npm run econ` sind vor und nach BLD in allen ausgegebenen Werten außer der Laufdauer identisch. Bei einer zusätzlichen 120-s-Aufzeichnung und Wiedergabe mit drei KIs und allen Schaltern enden die Seeds 3, 7 und 11 vor und nach BLD bei `ea086810e869`, `f31cdb8ecaac` und `23be69e8ba0a`.

`git fetch origin antigravity/bld` meldete einen fehlenden Remote-Ref. Die Entwicklung setzte bei `54146ea2` auf dem damaligen `main` samt Übernahme-Commit auf.
