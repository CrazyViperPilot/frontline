# Wege: Spitzen von ways3d.update beseitigen

Stand 18.12.2026, Branch `perf/wege` (Worktree `../frontline-wege`), Basis `origin/main` d98c4a61 (Release des Performance-Projekts v6.2–v6.9).
Umgebung: Windows 11, Node 24, Playwright-Chromium mit D3D11-ANGLE, NVIDIA RTX 4070 Ti SUPER, 1280×800, DPR 1, Detail/Schatten „high“,
Fenster sichtbar, Rechner ruhig (von Daniel bestätigt). Läufe nacheinander. Zeitauflösung von `performance.now` im Browser: 0,1 ms.

**Stand: Phase 1 (Ursache) und Phase 2 (Umsetzung A1 + A2) fertig, gemessen, nicht gemergt.** Geändert ist nur `js/render/citylayer.js` (von Daniel
freigegeben), dazu Test, Doku und Skripte. Ergebnis in Abschnitt 8: Die Spitze von `ways3d.update` (30 ms) ist weg (größter `update` 5–8 ms, kein Bild > 16,7 ms),
das Bild ist Kachel für Kachel gleich; die CPU-Spitzen je Minute sinken, bleiben aber über 1, weil sie nun aus der statischen Stadt-Schicht stammen.

## 1. Kurzfassung

- Die Spitze ist **kein Neuaufbau von Wegegeometrie** und liegt nicht in `syncRails`, in Stempel-Strings oder Allokationen von `ways3d.update`.
- Sie ist der **erste `paint` einer Kachel nach einer Straßenänderung der Stadt**: Er kostet 20–31 ms, jeder weitere `paint` desselben
  Ereignisses 0,0–0,7 ms. Der Grund steckt in `js/render/citylayer.js`: `drawRoads` hält **einen** Zwischenspeicher für alle Straßen der
  Karte; ändert sich eine Stadtstraße, baut `buildRoads` die Pfade von **allen** Straßenzellen neu (2306 Kartenstraßen-Zellen + Stadtstraßen).
- Zwei Drittel der Neuaufbauzeit sind `Path2D.closePath`, dessen Kosten mit der Zahl der Teilpfade im Pfad wachsen (Mikromessung: 1024 Rechtecke
  je Pfad 50 ms mit `closePath`, 1,4 ms ohne).
- Der Eingriff liegt deshalb **außerhalb von `js/render3d/`** (in `js/render/citylayer.js`, `buildRoads`/`drawRoads`). Ohne ihn gibt es in
  `ways3d.js` keinen Hebel, der die 25 ms ganz beseitigt (Abschnitt 5). Das ist die Entscheidung für die Freigabe.

## 2. Aufschlüsselung im Spitzenbild

Messhaken: `wege-skripte/frames-wege.mjs` (Hülle um `tools/ki-frames.mjs`; hängt nur an der Instanz `renderer.ways3d`, ändert keine Datei).
Aufgezeichnet je Bild `update` gesamt und seine Teile, je `paint` Zeit (Malen, Upload `initTexture`, `getImageData`), geänderter Stempelteil und
neue `Path2D`. Rohwerte: `wege-skripte/daten/auswertung-*.txt`.

Das teuerste Bild eines jeden Ereignisses (Seed 7, Minute 21,0 und 21,3, `--stress 20`, Kamera „home“):

| Spielzeit | update gesamt | davon paint (1. Kachel) | syncRails | refreshCity | Rest | neue Path2D im 1. paint |
|---:|---:|---:|---:|---:|---:|---:|
| 1262,05 s | 29,1 ms | 28,7 ms (28,5 Malen, 0,2 Upload) | 0,0 | 0,1 | 0,3 | 806 |
| 1278,00 s | 27,4 ms | 27,2 ms | 0,0 | 0,1 | 0,1 | 806 |
| 1326,00 s | 31,0 ms | 30,8 ms | 0,0 | 0,1 | 0,1 | 806 |
| 1334,10 s | 28,4 ms | 28,0 ms | 0,1 | 0,2 | 0,1 | 806 |
| 1374,00 s | 26,3 ms | 26,1 ms | 0,0 | 0,1 | 0,1 | 806 |

Die Zeiten 1262,0 und 1278,3 s aus `Vergleich.md` sind dieselben Ereignisse. Das **Folgebild** desselben Ereignisses (die übrigen 4–10 Kacheln,
weil der erste `paint` das Budget `budgetMs = 12` sprengt, `ways3d.js:765`) kostet 1,4–2,5 ms. Alle 33 `paint`-Aufrufe in Minute 20–23 (Seed 7)
hatten genau einen geänderten Stempelteil: `cityTile` (also Zellen der Stadtstraßen oder -gleise im Umkreis; nie `d`, Jahreszeit, `waysStamp`, `mapCellsVer`).

Überall zählt dieselbe Aufteilung (alle Läufe, Minute 20 und früh):

| Lauf | Spielzeit | Bilder | Ereignisse mit Neuaufbau (1. paint > 50 neue Path2D) | je Minute | 1. paint Ø | übrige paint Ø | update Ø in Bildern ohne paint |
|---|---|---:|---:|---:|---:|---:|---:|
| Seed 7, stress 20 | 20,0–23,0 | 10 936 | 5 | 1,6 | 28,2 ms | 0,26 ms | 0,10 ms |
| Seed 3, stress 20 | 20,0–22,5 | 9 123 | 3 | 1,2 | 25,9 ms | 0,17 ms | 0,09 ms |
| Seed 11, stress 20 | 20,0–22,5 | 9 125 | 8 | 3,2 | 24,8 ms | 0,13 ms | 0,09 ms |
| Seed 7, stress 2 (früh) | 2,0–7,1 | 18 181 | 18 | 3,6 | ≈ 20 ms | 0,1 ms | 0,08 ms |

Der Neuaufbau kostet früh (kleine Stadt) schon ≈ 20 ms und wächst bis Minute 21 nur auf ≈ 25–28 ms: Den größten Teil macht die **feste Karte**
aus. `g.roads` hat bei Seed 7 2306 Kartenstraßenzellen, die Stadt zu Beginn 32 (`wege-skripte/roads-count.mjs`).

## 3. Ursache mit Belegen

1. **Auslöser (ways3d.js).** `refreshCity` (`ways3d.js:625-654`) summiert über `cityStreetStamp` (`citylayer.js:611-627`) je Kachel eine Kennzahl der
   Straßen- und Gleiszellen im Umkreis `REACH = 448` (bis 3×3 Kacheln je Zelle). Hat sich der Wert einer Kachel geändert, ist ihr Stempel
   (`ways3d.js:749-757`) veraltet und `paint` malt sie neu (`ways3d.js:764-773`). Mindestens eine Kachel wird je Bild gemalt, auch über dem Budget
   (`painted &&`, Zeile 765).
2. **Kachelinhalt (ways3d.js:595).** `paint` ruft `drawCityStreets` → `drawRoads` (`citylayer.js:601`, `1093`).
3. **Zwischenspeicher (citylayer.js:1076, 1117-1137).** `drawRoads` bildet in **jedem** `paint` einen Fingerabdruck über alle Stadtstraßen
   (`h`, `n`) und vergleicht `key = h|n|roads.ver|view|season` mit dem **einen** globalen `cache.key`. Weicht er ab (eine Straße kam dazu oder fiel
   weg, ein Gebiet wurde erkundet), ruft es `buildRoads(g, roadView(...))` (`citylayer.js:1136`) auf.
4. **Neuaufbau (citylayer.js:1200-1244).** `buildRoads` läuft über **alle** Zellen von `v.kind` (Kartenstraßen `g.roads` plus Stadtstraßen) und
   baut je 16×16-Zellen-Kachel (`RCHUNK`) bis zu 13 Pfade (`STREET_ORDER`). 806 neue `Path2D` bei Seed 7.
5. **Kosten im Neuaufbau.** CPU-Profil (`prof-wege.mjs --kind cpu`, `wege-skripte/daten/cpu7b.json`, 100 s, 3 Neuaufbauten, zusammen ≈ 55 ms in und
   unter `buildRoads`): `closePath` 37,9 ms (69 %), `lineTo` 6,0, `buildRoads` selbst 2,7, `moveTo` 1,7, übrige Zeilen je ≤ 1,1
   (`laneGrid` 0,8, `roadDetail` 0,6). Die Mikromessung `mikro-closepath.mjs` (24 Pfade, Chromium hier):

   | Rechtecke je Pfad | mit closePath | ohne closePath |
   |---:|---:|---:|
   | 64 | 0,6 ms | 0,2 ms |
   | 256 | 3,8 ms | 0,9 ms |
   | 1024 | 49,9 ms | 1,4 ms |

   Bei 1024 Teilpfaden ist `closePath` also ≈ 35-mal teurer als das Anhängen selbst und wächst überlinear (Chromium-Verhalten). `rectUV` und
   die anderen Pfadbauer (`citylayer.js:715, 750, 799, 906, 961, 1018`) rufen es je Teilpfad auf. `ctx.fill(path)` schließt offene Teilpfade
   ohnehin; die Straßenpfade werden nur gefüllt (`citylayer.js:1171`).
6. **Nicht die Ursache:** Gleise. `syncRails` (`ways3d.js:657-678`) kostet Ø 0,01 ms je Bild (max 0,3 ms); `cityRailPieces` Ø 0,00–0,01 ms bei
   8–26 Gleisstücken (`citylayer.js:568`); in 3×150 s ein einziger Schienenneubau (Seed 11, 0,3 ms), in den anderen Läufen keiner. Auch kein
   Neuaufbau von `fenceGeometry`/`railGeometry` zur Spitzenzeit.

Der Bericht „Darstellung“ hatte `syncRails`/`cityRailPieces`, Allokationen und `blockMask`/Gras-Neuaufbau (Detail „Hoch“) als Kandidaten. Gemessen:
`getImageData` (`blockMask`) 0,00 ms im Mittel; Upload `initTexture` 0,03–0,05 ms je Kachel (alle Läufe `d=1`, 528² Texel). Keiner ist relevant.

## 4. Häufigkeit und Grundlast

**Häufigkeit.** Im Browser (sichtbare Kacheln, Kamera „home“) 1,2–3,6 Neuaufbauten je Spielminute (Tabelle oben; `Vergleich.md` ≈ 2,5/min).
In Node (KI gegen KI, alle Kacheln, `wege-skripte/zaehlen-wege.mjs`, 0,25-s-Schritte, 30 Minuten, `daten/zaehlen-*.txt`) ändern sich Kachelstempel in
**4–7,5 Ereignissen je Minute** (Minute 20–30: Seed 7 7,5; Seed 3 4,7; Seed 11 3,9; Minute 0–10: 2,3–3,6; Minute 10–20: 4,3–6,5); ein Ereignis betrifft
im Mittel ≈ 9 Kacheln. Es wird bei **jeder** Änderung der Stadtstraßen- oder Gleiszellen im Umkreis der Kachel gemalt, nicht nur bei Straßen; der
Straßenpfad-Neuaufbau tritt nur bei Änderungen der **Straßenzellen** (oder ihrer Sichtbarkeit) auf. Die Gesamtgeometrie der Wege wird **nie** neu
gebaut: Die Schienen (`mapRails`, `cityRails`, `fences`) haben je einen Schlüssel (`ways3d.js:660-676`), der sich in Minute 20–30 praktisch nie ändert
(Node: 0–0,1 Gleis-Neubauten je Minute).

**Grundlast ohne Änderung** (Bilder ohne `paint`, 3 Seeds, 29 000 Bilder): `update` Ø 0,09–0,10 ms, p99 0,2–0,3 ms, max 0,5–0,9 ms; davon Rest
(Sichtkegel, Stempel, Mengen) 0,07, `refreshCity` 0,01 (200 Neuberechnungen je Minute, Ø 0,15 ms), `syncRails` 0,01. CPU-Profil: `update` insgesamt
592 ms in 150 s (8992 Bilder), also ≈ 0,07 ms je Bild einschließlich Profil.

**Allokationen** (CDP-Stichprobe `prof-wege.mjs --kind heap`, 90 s, 5391 Bilder, Seed 7; Absolutwerte sind Schätzwerte der Stichprobe, nur das
Verhältnis zählt): `ways3d.js update` ≈ 19 KiB je Bild, `syncRails` ≈ 0,6 KiB, `cityStreetStamp` 1,6 KiB, `railCell` 3,4 KiB, `buildRoads` 0,3 KiB. Das ist neben
`cells` (`citylayer.js:35`, 1132 KiB je Bild aus `drawCityGround`, jedes Bild), `cityBuildings` (93), `drawAirfield` (46) klein. Der Aufwand je Bild ist
**kein Spitzenproblem** dieses Pakets. Auffällig ist `drawCityGround`: im CPU-Profil 5086 ms von 150 s (≈ 0,57 ms je Bild, davon `cells` 2,9 s),
ein eigener Kandidat (Abschnitt 7).

## 5. Lösungsvorschläge

| | Vorschlag | Ort | erwarteter Gewinn | Risiko | Prüfbarkeit |
|---|---|---|---|---|---|
| **A1** | `closePath` in den Straßenpfadbauern weglassen (`fill` schließt Teilpfade selbst) | `citylayer.js` (6 Stellen, ≈ 8 Zeilen) | Neuaufbau ≈ 20–28 ms → ≈ 7–9 ms (2/3 sind closePath) | sehr klein: gleiche Füllung; nur falls ein Pfad gestrichen oder nach `closePath` fortgesetzt wird (Prüfen der Stellen) | Gleichheitstest: Befehlsfolge der Pfade mit Aufzeichner-Ersatz für `Path2D` in Node; Pixelvergleich im Browser |
| **A2** | Pfade **je Kachel (16×16 Zellen)** mit Eingangs-Kennzahl bauen und bei Änderung nur betroffene Kacheln neu bauen (auch nur die, die das gemalte Rechteck berührt) | `citylayer.js` `drawRoads`/`buildRoads` | Neuaufbau ≈ 0,3–1,5 ms (1–4 Kacheln mit ≤ 256 Zellen; Kartenstraßen einmal) | mittel: die Kennzahl muss alle Eingaben einer Kachel erfassen (Nachbarzellen ±1 für `roadMask`, `laneGrid`-Bänder, Gleise `railCross`, Sicht, Jahreszeit, Relief, Ansicht) | `test/wege-gleich.test.js`: nach beliebigen Straßenfolgen (Seeds 3/7/11, früh/spät, Gleise, Brücken, Zerstörung) gleiche Befehlsfolgen je Kachel wie voller Neuaufbau |
| A1 + A2 | beides | | ≈ 0,2–1 ms je Ereignis; Folgebild 1–2 ms | wie A2 | wie A2 |
| B | Neuaufbau über mehrere Bilder verteilen | nur mit A2 sinnvoll (Aufteilung je Kachel) | – (A2 bringt es unter 2 ms) | Kachel zeigt solange altes Bild | – |
| C | Allokationen in `update`/`syncRails` entfernen (Mengen, Stempel-Strings) | `ways3d.js` | ≈ 0,02–0,05 ms je Bild | gering | – |
| D | `syncRails` nur bei Änderung | `ways3d.js` | ≈ 0,01 ms je Bild | gering | – |

Zu den Vorschlägen aus dem Auftrag: (a) Kacheln gibt es in `ways3d.js` schon; es fehlt die Kachelung des Straßenpfad-Zwischenspeichers in
`citylayer.js`. (b) Verteilen auf Bilder wäre nur mit A2 sinnvoll; `ways3d.js` allein kann den einen Aufruf nicht teilen. (c) und (d) bringen nichts
gegen die Spitze (Grundlast 0,1 ms je Bild) und werden nicht empfohlen.

**Nur `js/render3d/**`:** ohne Änderung an `citylayer.js` bleibt als Eingriff nur, die Ereignisse zu bündeln (Neumalen erst nach einigen Zehntel
Sekunden ohne weitere Änderung); das senkt die Zahl der Spitzen etwas, beseitigt sie nicht und widerspricht der Grenze „höchstens 1–2 Bilder
Verzögerung“. Deshalb **nicht empfohlen**.

**Empfehlung:** A1 und A2 zusammen, A1 zuerst (kleiner, sofort messbar), A2 danach. Beides in `js/render/citylayer.js` (Regel 12: dort nur Maler-Funktionen
für die 3D-Kacheln, kein Iso-Maler; kein Zugriff auf `js/game`, `js/ai`, `js/data`, `js/core`). **Freigabe nötig**, da die Grenze „nur `js/render3d/**`“ so
nicht eingehalten werden kann.

## 6. Erwartung für Phase 2 und Grenzen der Messung

- Mit A1+A2 sinkt der erste `paint` auf < 2 ms; CPU-Arbeit je Bild bleibt bei ≈ 5–9 ms. **Nicht alle** CPU-teuren Bilder gehen auf Wege zurück:
  `ki-frames` zählt in denselben Fenstern CPU-Arbeit > 16,7 ms in 10 (Seed 7, 3 min), 7 (Seed 3), 11 (Seed 11) und 23 (früh, 5 min) Bildern, davon
  hatten 5, 3, 8 und 18 ein `ways3d.update` > 16,7 ms. Übrig bleiben ≈ 1,7/1,6/1,2/1,0 solcher Bilder je Minute (Statische Stadt-Schicht, `Vergleich.md` 2(d)).
  Das Ziel „≤ 1 je Minute“ ist mit Wege allein nur in der frühen Partie sicher erreichbar; die anderen Fenster brauchen den Nachfolger
  „Static-Cache bzw. rebuildTown“.
- Der Browser-Stall (~120 s nach Laden) ist in den 150-s-Fenstern enthalten, hat aber 0 ms Skriptzeit und taucht in `update` nicht auf.
- Nur Chromium (D3D11) gemessen; Firefox/Safari nicht. `closePath`-Verhalten kann dort anders sein (A2 hilft unabhängig davon).
- Allokationswerte der Stichprobe sind relativ zu lesen (Stichprobenintervall 16 KiB, GC-Objekte eingerechnet); ein erster Lauf mit 1 KiB hing
  (Heap-Profiler zu schwer) und wurde abgebrochen.
- Kamera „home“ (Standard von `ki-frames`); andere Kameras malen andere Kachelmengen, der Neuaufbau (ein Aufruf) bleibt gleich.
- Phase 2 ist in Abschnitt 8 ausgeführt (Gleichheitstest, Messung, Fotovergleich, Tests).

## 7. Nebenbefund außerhalb dieses Pakets

`drawCityGround` (`citylayer.js:164`) läuft **jedes Bild** (über `isoGround`), obwohl `ways3dShown` Straßen und Pflaster ausspart: 0,57 ms je Bild
(5,1 s von 150 s im CPU-Profil), 1,1 MB Stichprobenallokation je Bild vor allem im Generator `cells` (`citylayer.js:35`). Kein Spitzenproblem, aber
eine sichere Einsparung für ein späteres Paket („Stadtgrund“).

## 8. Phase 2: Umsetzung und Messung (Branch `perf/wege`, Commits `91fe994d` und folgende)

### Gewählter Weg: A1 + A2 in `js/render/citylayer.js`

- **A1:** `closePath` in allen Straßenpfadbauern entfernt (`rectUV`, `roadWalk`, `roadMarks`, `arcBand`, `circleUV`, `railCross.strip`); `fill` schließt Teilpfade selbst.
  Es wird nur gefüllt, nie gestrichen oder fortgesetzt, die Füllung bleibt dieselbe.
- **A2:** Zwischenspeicher je Kachel von 16×16 Zellen statt eines globalen. `makeRoadCache()` und `roadPaths(...)` (neu, exportiert) halten je Kachel die
  Pfade und die genauen Eingabefenster (rohe Straßenart im Umkreis 2, `laneGrid` im Umkreis 1); `updateRoadChunks` baut nur Kacheln neu, deren Fenster sich
  ändert. Ansicht, Jahreszeit, `roads.ver`, Spiel oder Relief wechseln → alles neu (wie vorher). `drawRoads` ruft `roadPaths` und füllt die Kacheln.
- `js/render3d/` blieb unverändert; `game`, `ai`, `data`, `core` unberührt. `CACHE_VERSION` nicht angefasst, keine neue Browserdatei.

### Gleichheit (kein Browser, keine Zeitgrenzen)

| Prüfung | Ergebnis |
|---|---|
| `test/wege-gleich.test.js`: Pfad-Aufzeichner statt `Path2D`; Zwischenspeicher nach vielen Änderungen gegen frischen Zwischenspeicher, Kachel für Kachel und Schicht für Schicht | grün (flach und mit Relief, gedrehte Achsen, Jahreszeit, `roads.ver`, Betrachter-Team) |
| gezielte Fälle: Abzweige an Kachelgrenzen, Lücken von 2 Zellen (Zebra), Blöcke 2–6 über Kachelgrenzen, breite Bänder | grün |
| KI-gegen-KI-Partien: Seed 7 (5 min), `[langsam]` Seeds 3 und 11 (12 min, Hügel) | grün |
| **Mutationsprüfung** (Testzähne): `laneGrid`-Teil des Fensters entfernt; Zeilenradius 2 → 1 | beide lassen den Test **fehlschlagen**; Original grün; Dateien danach unverändert (`cmp`) |
| `wege-skripte/vergleich-alt.mjs`: alter `buildRoads` (aus `origin/main`, ohne Z-Befehle) gegen neues `roadPaths` | **gleich**: 60 Stände (Seeds 7/3/11, flach und Hügel), 142 256 Straßenzellen |
| Browser, `kacheln-hash.mjs`: Prüfsumme jeder gemalten Boden-Kachel (Seeds 7/11/3, Minute 20–21, Gleise, Brücken, Stadtrand, nach Abriss von 8 Stadt- und 10 Kartenstraßen) | **170 Kacheln, 0 Abweichungen** (die Prüfsummen sind empfindlich: zwischen Zuständen ändern sich 3–6 Kacheln) |

### Vorher/Nachher (Chromium, D3D11, Fenster sichtbar, Rechner ruhig; vorher = `a9f98d95` = `js/` von `origin/main`, nachher = Stand dieses Zweigs; abwechselnd gemessen)

`ki-frames --stress 20 --mode 3d --duration 120 --no-gc`, je Seed 3 Läufe (6 Minuten je Stand); früh: `--stress 2`, 300 s, Seed 7 (vorher 1 Lauf,
nachher 2 Läufe, siehe unten). Wiederholen: `wege-skripte/messreihe-wege.sh`, Auswertung `auswerten-reihe.mjs`; Rohwerte `wege-skripte/daten/reihe/auswertung.md`.

| Gruppe | Stand | `update` > 16,7 ms je min | größter `update` (Median/Max) | größter `paint` | neue `Path2D` je `paint` (max) | CPU-Arbeit > 16,7 ms je min | CPU-Arbeit > 25 ms je min |
|---|---|---:|---:|---:|---:|---:|---:|
| Seed 7 | vorher | 1,00 | 30,9 / 31,1 ms | 30,7 ms | 806 | 6,32 | 1,66 |
| Seed 7 | nachher | **0** | 7,3 / 7,4 ms | 4,9 ms | 78 | 6,16 | 0,67 |
| Seed 3 | vorher | 1,50 | 33,6 / 34,6 ms | 34,0 ms | 806 | 6,82 | 2,33 |
| Seed 3 | nachher | **0** | 5,9 / 6,7 ms | 4,9 ms | 78 | 5,49 | 0,83 |
| Seed 11 | vorher | 3,49 | 32,4 / 33,5 ms | 33,0 ms | 854 | 13,15 | 4,33 |
| Seed 11 | nachher | **0** | 6,4 / 7,0 ms | 4,2 ms | 87 | 7,82 | 0,50 |
| früh (Seed 7) | vorher | 3,59 | 25,4 ms | 25,2 ms | 780 | 4,99 | 3,99 |
| früh (Seed 7) | nachher | **0** | 5,4 / 8,6 ms | 4,6 ms | 143 | 3,20 | 1,80 |

- `update` > 5 ms je Minute: 1,0 / 1,5 / 3,5 / 3,6 → 0,5 / 0,3 / 0,5 / 0,5. Mittlere `update`-Zeit 0,104–0,139 → 0,092–0,111 ms (weniger `paint`-Arbeit).
- Der verbleibende größte `update` (5–8 ms) ist der erste `paint` nach einer Straßenänderung, jetzt ein bis vier Kacheln statt aller.
- **Allokation** (`prof-wege.mjs --kind heap`, 90 s, Seed 7, Stichprobe): 2978 → 2975 KiB je Bild gesamt (Grundlast ohnehin vom Generator `cells`, siehe Abschnitt 7);
  `buildRoads` (0,34 KiB je Bild) taucht nicht mehr auf. Das Paket ändert die Dauerallokation also nicht, nur die Spitze.
- **Ziel „CPU-teure Bilder ≤ 1 je Minute“ nicht erreicht**: 3,2–7,8 je Minute bleiben. Die Mitläufer-Auswertung zeigt, warum: Von 149 Bildern mit CPU-Arbeit > 16,7 ms
  (alle Nachher-Läufe) hatten 129 einen Neuaufbau der statischen Stadt-Schicht (`rebuildTown`, `staticMs`) und 68 Stadt-KI; `ways3d` ist nicht mehr dabei
  (vorher 183 Bilder, 109 mit statischem Neuaufbau). Das ist der Nachfolger „Static-Cache/rebuildTown“; Wege allein kann das Ziel nicht liefern.
- Ausreißer: Im ersten Nachher-Lauf der frühen Partie stand ein Bild mit 1223 ms (`renderMs` 1220, `rebuildTownMs` 145, `waysMs` 8,6) bei Spielzeit 285 s. Es kam im
  Wiederholungslauf (Seed 7, früh, nachher: größte Arbeit 29,6 ms, 5 Bilder > 16,7 ms) nicht wieder; Ursache ein Browser-Stall (wie in Abschnitt 6), nicht `ways3d`. In der
  Tabelle stehen beide Läufe (Median 5,4 ms, Max 8,6 ms im `update`).

### Bildvergleich

- `fotos-wege.mjs` stellt denselben Zustand her (deterministisch vorgespult, Simulation angehalten; Seeds 7/11/3, Minute 20–21, Straßenbau Minute 21,0 → 21,06, Gleise,
  Brücke, Stadtrand, Stadtmitte, Abriss von Stadt- und Kartenstraßen) und fotografiert zweimal je Szene (`vor-<seed>-<szene>-a/b.png`, `nach-…`; 55 Fotos außerhalb des Repos in
  `../wege-fotos`, ein Beispielpaar in `wege-skripte/foto-beispiel/`). `diff-fotos.mjs` zählt Pixel mit Unterschied > 8: vorher gegen vorher (Rauschen der Animation: Wasser, Rauch,
  Fahrzeuge) liegt bei 0,03–0,29 %, **vorher gegen nachher bei 0,09–0,29 %**, also im selben Bereich; Brückenszenen (Wasser) ≈ 7,1–7,8 % in allen drei Vergleichen.
  Tabelle: `daten/fotos/diff-pixel.md`.
- Die Pixelzahlen belegen nur „nicht schlechter als das Rauschen“; **den Beleg liefern die Kachel-Prüfsummen** (170 von 170 gleich) und der Pfadvergleich (60 Stände).
  Die Fotos des Abrisses (Seed 7, `7-abriss`) sehen vorher und nachher gleich aus. Daniel soll die Szenen in `../wege-fotos` ansehen (Straßenbau, Gleise, Abriss, Brücke, Stadtrand).

### Gesamttests

- `node --test test/*.test.js`: 1826 grün, **9 rot**. Davon 8 die bekannten „[Form]“-Tests (CRLF unter Windows: CLAUDE.md-Größen, Feature-Landkarte, Kurze Zeilen, PRD-Tabellen,
  Symbol-Index, PRD-Größen, test/CLAUDE.md, js/**/CLAUDE.md) und `imports.test.js` „Zellgeometrie ist ein Blattmodul“ (gridbfs.js, ebenfalls CRLF; **auf dem unveränderten Stand
  `a9f98d95` genauso rot**). `js/render/CLAUDE.md` bleibt unter 4 KB (3979 Byte). Alle 3D-/Render-Tests und `wege-gleich` sind grün. `npm test` selbst startet unter Windows nicht
  (`tools/runtests.mjs`: ESM-Pfad `c:`), deshalb die Dateien direkt mit `node --test`.

### Nicht ausgeführt / Grenzen

- Nur Chromium mit D3D11 gemessen; Firefox/Safari nicht (A2 hilft unabhängig vom `closePath`-Verhalten, A1 ist dort unerheblich, aber gleichwertig).
- `npm run index` und `npm run docs` laufen unter Windows (CRLF) nicht verlässlich; `docs/index/render-b-g.md` ist von Hand um die zwei neuen Symbole ergänzt, CI unter Linux soll das prüfen.
- Kein Merge, kein Release, kein Push nach `main`; Version und `CACHE_VERSION` vergibt `npm run release`.
- Messfenster nur die Kamera „home“ und das Fenster Minute 20–22 (früh: 2–7); eine Partie mit mehr Straßenbau je Minute (Eroberung mit Stadtwachstum) würde den Vorteil vergrößern.

## Dateien

| Datei | Inhalt |
|---|---|
| `wege-skripte/messreihe-wege.sh` | Vorher/Nachher abwechselnd (3 Seeds × 3 Läufe, früh) |
| `wege-skripte/auswerten-reihe.mjs` | Tabellen und Mitläufer aus `messreihe-wege.sh` |
| `wege-skripte/fotos-wege.mjs`, `diff-fotos.mjs` | Fotos desselben Zustands und Pixelvergleich |
| `wege-skripte/kacheln-hash.mjs` | Prüfsumme jeder gemalten Boden-Kachel vorher/nachher (`--vergleich`) |
| `wege-skripte/vergleich-alt.mjs` | alter `buildRoads` gegen neues `roadPaths`, 60 Stände (Node) |
| `test/wege-gleich.test.js` | Gleichheitstest Zwischenspeicher gegen vollen Neuaufbau |
| `wege-skripte/frames-wege.mjs` | Hülle um `tools/ki-frames.mjs` mit Messhaken an `Ways3D` (paint-Teile, syncRails, refreshCity, Path2D-Zähler) |
| `wege-skripte/auswerten-wege.mjs` | Tabellen aus der JSON-Datei des Hakens |
| `wege-skripte/prof-wege.mjs` | CDP-CPU-Profil und Heap-Stichprobe der 3D-Ansicht |
| `wege-skripte/zaehlen-wege.mjs` | Häufigkeit der Stempeländerungen ohne Bild (Node) |
| `wege-skripte/mikro-closepath.mjs`, `roads-count.mjs` | Mikromessung closePath, Zahl der Kartenstraßenzellen |
| `wege-skripte/daten/` | Auswertungen und kleine Rohwerte (Profile, Zählungen); große JSON außerhalb des Repos (`../wege-daten`) |
