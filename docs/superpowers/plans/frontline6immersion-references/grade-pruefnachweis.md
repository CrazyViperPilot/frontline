# GRADE – Grafik-Feinabstimmung

Kleine Korrekturen auf der ART-Licht-Basis ([Art Direction §6](../../../prd/art-direction.md#6-licht--und-tonkurven-basis-in-art-festgelegt)). Die Tonkurve (`knee 0,95`, `whiten 0,25`), Bloom, Tilt-Shift, Nebel und `emit` blieben unverändert; sie zeigten in den Fotos keine ausgefressenen Flächen (Schnee, Nachtfenster) und brauchten keine Korrektur.

## Was geändert wurde

| Wert | Vorher | Nachher | Grund |
|---|---|---|---|
| `MOODS.evening.mult` | `[255, 222, 188]` | `[255, 230, 205]` | Abendrot färbte blaue Panzer grau, rote braun |
| `post3d.mood.evening` `hazeK` / `sat` / `warm` | `0,34` / `1,04` / `+0,04` | `0,30` / `1,10` / `+0,03` | weniger Orangestich, Teamfarben bleiben erhalten |
| `MOODS.night.mult` | `[176, 192, 236]` | `[188, 200, 238]` | rote und grüne Fahrzeuge nachts kaum zu trennen |
| `post3d.mood.night` `sat` / `warm` / `contrast` | `0,95` / `-0,02` / `0,08` | `1,08` / `0` / `0,10` | Farbunterschiede der Teams nachts erhalten |
| `lights3d.flash.spotK` (neu) | – (1) | `0,65` | Gefechtslicht als Bodenfleck brannte ohne Tonkurve (Detail „Niedrig“) zu gelben Scheiben aus |

Code: `lights3d.js` multipliziert die additiven Bodenflecken von Mündungsfeuer, Explosionen und Bränden (`combat` / `fire`) mit `spotK`; Fenster, Laternen und 3D-Punktlichter bleiben unverändert. `post3d.js` blieb unverändert.

## Aufnahme

`node tools/gradeshots.mjs <Ordner> [Abfrage]` (neu): Referenzszene aus der Art Direction §1 (Seed 7, `shake=0`, Kartenmitte bei Zoom 1) in allen sechs Stimmungen (`tag`, `morgen`, `abend`, `nacht`, `regen`, `schnee`) mit den Szenen
- `gefecht`: je Team 3 `tank`, 1 `ifv`, 6 `rifleman`, 2 `at`, `attackMove`, zwei Häuser auf 15 % und 45 % HP, 120 Schritte (Gebäude und Gefechtseffekte im Bild);
- `teams`: ein Panzer und ein Schütze je Teamfarbe, Eroberung mit drei Computergegnern;
- `boom`: Granaten, Gebäudetreffer und Mündungsfeuer um einen Panzer (Prüfung gegen grelle Scheiben).

Vorher: Stand `6f0c6c7` (v5.442), nachher: Stand dieses Pakets. Geräte: Desktop (1280 × 800) in `high`, `mid`, `low` und Telefon (Pixel 7 quer, Standard-Detailstufe der Geräteklasse). je 50 Fotos vorher und nachher; die Ordner `.smoke/grade/vorher` und `.smoke/grade/nachher` liegen nicht im Repository (der Referenzordner ist fast voll), hier stehen die Ausschnitte mit den Unterschieden.

| Ansicht | Datei |
|---|---|
| Nacht, Desktop hoch, vier Teams | [Vorher/Nachher](grade-seed7-nacht-hoch-teams-vorher-nachher.jpg) |
| Abend, Desktop hoch, vier Teams | [Vorher/Nachher](grade-seed7-abend-hoch-teams-vorher-nachher.jpg) |
| Nacht, Desktop niedrig (ohne Post und Bloom), vier Teams | [Vorher/Nachher](grade-seed7-nacht-niedrig-teams-vorher-nachher.jpg) |
| Abend, Desktop niedrig, Einschläge | [Vorher/Nachher](grade-seed7-abend-niedrig-einschlag-vorher-nachher.jpg) |
| Nacht, Desktop niedrig, Einschläge | [Vorher/Nachher](grade-seed7-nacht-niedrig-einschlag-vorher-nachher.jpg) |
| Nacht, Telefon, vier Teams (Zoom 0,8) | [Vorher/Nachher](grade-seed7-nacht-telefon-teams-vorher-nachher.jpg) |

## Messung der Lesbarkeit (Teamreihe)

Mittelwert der Hüllenfarbe der vier Panzer (sRGB 0 … 1): kleinster Abstand zwischen zwei Teams („Paar“) und kleinster Abstand eines Panzers zur Umgebung („Umfeld“). Kleine Schwankungen bis etwa ±0,01 kommen vom Bildstand (Tag blieb unverändert und streut um +0,002 bzw. +0,011).

| Stimmung | hoch Paar vorher → nachher | hoch Umfeld | niedrig Paar | niedrig Umfeld |
|---|---|---|---|---|
| Tag | 0,055 → 0,057 | 0,046 → 0,057 | 0,075 → 0,069 | 0,006 → 0,010 |
| Morgen | 0,046 → 0,046 | 0,067 → 0,069 | 0,069 → 0,069 | 0,038 → 0,044 |
| Abend | 0,037 → 0,042 | 0,062 → 0,067 | 0,058 → 0,055 | 0,039 → 0,052 |
| Nacht | **0,032 → 0,052** | 0,034 → 0,043 | 0,047 → 0,050 | 0,022 → 0,023 |
| Regen | 0,046 → 0,041 | 0,026 → 0,026 | 0,054 → 0,059 | 0,044 → 0,033 |
| Schnee | 0,048 → 0,056 | 0,050 → 0,052 | 0,060 → 0,060 | 0,218 → 0,219 |

Sicht: Nachts rückt die Teamunterscheidung auf Detailstufe „Hoch“ um etwa 60 % auseinander; Abend gewinnt leicht. Unverändert schwach bleibt der Umfeldkontrast einzelner Panzer auf nasser Straße (Regen) und auf Detailstufe „Niedrig“ nachts (Straße und Panzer ähnlich hell); beides hängt an Wetterschleier und Fahrzeuglack (nicht im Umfang von GRADE).

Helligkeit des Spielfelds (mittlere Leuchtdichte, Hoch): Abend 0,255 → 0,261, Nacht 0,229 → 0,234, kein Wert unter 0,04 bei mehr als 0,12 % der Fläche, über 0,95 bei höchstens 0,02 %: keine ausgefressenen und keine abgesoffenen Flächen. Schnee bleibt bei mittlerer Leuchtdichte 0,45 mit 0,02 % über 0,95.

## Leistung (`bench3d`)

`npm run bench3d -- --frames 30 --json --shadows high` und `--shadows mid`, 5 Szenen × 2 Zoomstufen × stehend / Schwenk: **Draw, Schatten-Draw, Dreiecke, Schatten-Dreiecke, Ecken, Bytes und Uploads je Bild sind in allen 20 Zeilen beider Läufe zahlengleich** (nur Datenwerte und Faktoren geändert). Zeit je Lauf (Summe aller 20 Zeilen, ruhiger Rechner, drei Wiederholungen): vorher 100,7 bis 115,9 ms, nachher 100,9 bis 112,0 ms, also im Rauschen. Detailstufe „Niedrig“ nicht teurer (keine zusätzliche Arbeit).

## Offene Punkte
- Geräteprüfung durch Daniel auf echten Geräten (Checkliste Baseline §7); ohne GPU im Container nur Software-WebGL.
- Auf dem Telefon (quer) liegen Leiste A–P und Kopfzeile über dem oberen Bilddrittel und verdecken dort Einheiten; das ist Sache der Oberfläche (GRP/ZOOM), nicht der Lichtabstimmung.
- Der Referenzordner ist mit diesen sechs Bildern bei etwa 9,5 MiB (Grenze 10 MiB).
