# Vergleich: Ausgangsstand A gegen Perf-Stand B

Stand 18.12.2026. Paket VERGLEICH: nur messen und bewerten, keine Änderung an `js/`.
Rohwerte je Lauf: `Vergleich-Rohwerte.md`. Skripte: `vergleich-skripte/`. Übergabe: `Vergleich-Handover.md`.

## Kurzfassung

- **Ergebnisgleich:** Alle stateSums aus ki-profil, f6-simbench und tick-ki sind in A und B gleich und stimmen mit den
  Referenzen aus `Integration.md` überein. `npm run metrics` liefert in A und B dieselbe Ausgabe.
- **KI und Simulation:** Die Stadt-KI ist im Mittel 40–51 % schneller. Ticks mit KI haben in B ein p95 von 7,0–8,1 ms
  (A: 9,0–12,4 ms) und liegen nie über 16,7 ms. Die mittlere Tickzeit sinkt um 0,4–2,7 %.
- **Bild:** Die Shader-Stalls von 500–650 ms in A gibt es in B nicht mehr (72–73 Programme ab Beginn, danach kein neues).
  Bilder mit CPU-Arbeit > 16,7 ms: 12,0 → 5,0 je Minute (Median).
- **Offen:** Ziel 1 (höchstens ein CPU-seitig teures Bild je Minute) ist nicht erreicht, Rest-Ursache ist das Rendering
  (`ways3d`, Static-Cache). Ziel 4 (kein Bild > 100 ms) ist formal verfehlt: Etwa **120 s nach dem Laden** der Seite gibt es
  ein Bild von 83–111 ms. Dabei ist der Hauptfaden frei. Das passiert in A und B gleich, auch ohne WebGL und ohne Tracing.
  Das Spiel verursacht es nicht.

## Umgebung

| | |
|---|---|
| Rechner | AMD Ryzen 7 7700X (16 Threads), 32 GB RAM, NVIDIA RTX 4070 Ti SUPER (Treiber 32.0.16.1088) |
| System | Windows 11 Home 10.0.26300, nativ (nicht WSL), Netzbetrieb, Energieschema „Höchstleistung“ |
| Bildschirm | 2560×1440 @ 143 Hz. Spiel mit Bildratenbegrenzung 60 (`maxFps` 60) |
| Node / npm | v24.16.0 / 11.13.0 |
| Browser | Playwright 1.66.0, Chromium 160.0.8195.19 (Revision 1259), sichtbares Fenster 1280×800, DPR 1 |
| Renderer | `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Ti SUPER (0x00002705) Direct3D11 vs_5_0 ps_5_0, D3D11)`, WebGL 2, Detail und Schatten „high“ |
| Ruhe | Der Rechner war laut Daniel ruhig, sonst lief kein Agent. A und B wurden immer abwechselnd gemessen, nie parallel |

**Stände:** A = `3cc57563` (main zu Paketbeginn, Merge-Basis von B). B = `90706df5` (`origin/perf/integration`, mit Takt,
Schutz, Gedächtnis, Schnitt, P2.1, HUD, Sicht, Stadt-B, Stadt-C, Stadt-A, Vorwärmen). `origin/main` steht inzwischen auf
`b164a45b` (v6.1: Kanonenton, Waffenname). Diese drei Commits sind nicht gemessen; sie berühren keine gemessenen Pfade.
Die Werkzeuge `tools/ki-frames.mjs`, `ki-profil.mjs`, `f6-takt.mjs` und `f6-simbench.mjs` wurden in A nur lokal aus B
ausgecheckt (nicht committet, Worktree A entfernt).

## Befehle

Jeweils im Wurzelordner des Stands, `NODE_PATH=C:/Users/daniel/pw/node_modules`. Ablauf: `vergleich-skripte/messreihe-*.sh`.

1. Grafik: `node tools/ki-frames.mjs --seeds 7,3,11 --runs 1 --stress 20 --mode 3d --duration 120`, A1 B1 A2 B2 A3 B3.
   Der Aufruf läuft über `frames-programme.mjs` (zählt zusätzlich `renderer.info.programs`).
2. Früher Verlauf: dasselbe mit `--seeds 7 --stress 2 --duration 300`, je Stand 3 Läufe im Wechsel.
3. `node tools/ki-profil.mjs node --seed 3|7|11 --mode natur --level raw`, je Stand und Seed 3 Läufe im Wechsel.
   Zusätzlich je Seed einmal `--level full` (transport.build) und `--level raw --inspector` (Heap-Churn).
4. `node tools/f6-simbench.mjs browser --seeds 3,7,11 --from 20 --to 30 --json`, 3 Läufe je Stand im Wechsel.
5. Ticks mit KI: `vergleich-skripte/tick-ki.mjs` (Modus natur, 3 Läufe; Modus browser, 1 Lauf). Die Werkzeuge messen nur
   Denkschritte, nicht ganze Ticks mit KI.
6. `npm run metrics` in A und B, Ausgaben verglichen.
7. Nachmessung: `frames-stall.mjs` (LoAF, longtask, rAF-Abstände) mit `--no-gc` in 3d (Seeds 7, 3) und strategic
   (Seed 7) je Stand, B einmal mit Tracing. Dazu `ki-frames --mode strategic --seeds 7 --duration 120` je Stand und
   `gc-alloc.mjs` (CDP `HeapProfiler.startSampling`, strategic, Seed 7, 60 s) je Stand.

## Zieltabelle

Median der Läufe. Die Streuung ist die Spannweite (min–max) über alle Läufe und Seeds. Als Effekt zählt ein Unterschied nur,
wenn sich die Spannweiten nicht überlappen.

| Ziel | A | B | Veränderung | Streuung A / B | Bewertung |
|---|---:|---:|---:|---|---|
| ≤ 1 CPU-teures Bild (Arbeit > 16,7 ms) je Minute, 3d Min 20–22 | 12,0 | 5,0 | −58 % | 4,0–22,5 / 3,5–10,5 | verbessert (Seeds 3, 11 als Effekt), **Ziel verfehlt** |
| dasselbe, früher Verlauf Min 2–7 | 7,0 | 5,0 | −29 % | 7,0–7,2 / 5,0–5,0 | Effekt, **Ziel verfehlt** |
| p95 Ticks mit KI < 16,7 ms (tick-ki natur, Seed 3 / 7 / 11) | 9,0 / 12,4 / 12,1 | 7,0 / 8,1 / 7,3 | −22 / −34 / −40 % | je ≤ 0,5 ms | Effekt, **erfüllt** (A auch) |
| dasselbe, Browser-Reihenfolge (tick-ki browser, 1 Lauf) | 11,9 / 10,7 / 10,4 | 6,4 / 10,4 / 7,4 | −47 / −3 / −29 % | – | **erfüllt** |
| Ticks mit KI > 16,7 ms in 10 min (natur, Summe 3 Seeds) | 6 | 0 | −100 % | A 3–7 / B 0 | Effekt |
| Mittlere CPU-Zeit je Tick höchstens 5 % schlechter (simbench, Seed 3 / 7 / 11) | 2,68 / 2,86 / 2,72 | 2,61 / 2,85 / 2,65 | −2,7 / −0,4 / −2,5 % | überlappt | kein Effekt, **erfüllt** |
| dasselbe, tick-ki natur alle Ticks | 3,12 / 3,36 / 3,01 | 3,03 / 3,30 / 2,98 | −3,0 / −1,7 / −1,1 % | überlappt | **erfüllt** |
| CPU-Arbeit je Bild Ø (3d) | 5,99 | 5,92 | −1,1 % | 5,33–6,88 / 5,62–6,28 | **erfüllt** |
| Keine Bilder > 100 ms nach dem Laden (Fenster mit > 100 ms, von 9) | 8 | 5 | – | Max 83–646 / 83–111 | **verfehlt**, in B nur noch der Browser-Stall bei 120 s (s. u.) |
| Längster Bildabstand 3d | 511,6 | 104,2 | −80 % | 83–646 / 83–111 | Effekt bei Seeds 7, 3 |
| Shader-Programme Beginn → Ende (3d) | 35 → 36 | 72 → 72 | – | +1…+4 / +0 | Vorwärmen wirkt, keine Nachkompilierung |
| Ergebnisgleichheit (stateSum, metrics) | – | gleich | – | – | **erfüllt** |

## Ergebnisse je Messung

### 1. Grafik (3d, Minute 20–22, 9 Fenster je Stand)

Bildrate 59,9–60,0, kein Seitenfehler, Renderer immer NVIDIA/D3D11.

| Kennzahl | A | B | Veränderung | Effekt? |
|---|---:|---:|---:|---|
| Bildabstand Ø / p95 / p99 | 16,75 / 21,2 / 28,1 | 16,69 / 21,2 / 28,1 | ±0 | – |
| Bildabstand Max | 511,6 | 104,2 | −80 % | Seeds 7, 3 |
| Bilder > 25 ms je min | 131,5 | 136,0 | +3 % | – (Bildtakt, s. u.) |
| Bilder > 50 ms je min | 1,0 | 0,5 | −50 % | Seed 3 |
| CPU-Arbeit > 16,7 ms je min | 12,0 | 5,0 | −58 % | Seeds 3, 11 |
| CPU-Arbeit je Bild Ø / p95 / Max | 5,99 / 9,2 / 518,6 | 5,92 / 9,2 / 38,8 | −1 / 0 / −93 % | Max bei Seeds 7, 3 |
| KI je Bild Ø / Max | 0,060 / 18,8 | 0,048 / 5,9 | −20 / −69 % | je Seed ja |
| Stadt-KI je Aufruf Ø / Max | 1,86 / 15,8 | 1,11 / 4,5 | −40 / −72 % | Ø ja |
| Simulation je Bild Ø / Max | 0,87 / 21,6 | 0,83 / 9,0 | −5 / −58 % | Max je Seed ja |
| Rendering je Bild Ø | 5,12 | 5,10 | 0 % | – |
| davon renderer.render / Post / ways3d / staticCache Ø | 4,82 / 0,107 / 0,109 / 0,020 | 4,81 / 0,108 / 0,106 / 0,018 | ±0 | – |
| Ebenen Objekte / Boden / Gelände / Sortierung / Schilder / Effekte Ø | 2,08 / 1,02 / 0,63 / 0,34 / 0,39 / 0,17 | 2,02 / 1,02 / 0,68 / 0,32 / 0,39 / 0,18 | ±0…−6 % | – |
| HUD Ø | 0,057 | 0,034 | −40 % | ja |
| Minimap Ø | 0,201 | 0,201 | 0 % | – |
| GC je Fenster (ms) / MinorGC / MajorGC | 348 / 846 / 6 | 336 / 799 / 3 | −3 / −6 / −50 % | MinorGC ja |
| MajorGC Max | 5,6 | 8,1 | +44 % | **schlechter** (halb so viele, dafür größere Major-GCs) |
| Nachgeholte Ticks (Bilder mit ≥ 2 Ticks) | 2 | 1 | – | – |

**Bilder > 25 ms (~130/min) sind ein Effekt des Bildtakts, keine Last.** Das Spiel ist auf 60 Bilder je Sekunde begrenzt,
der Bildschirm läuft mit 143 Hz. Bilder fallen deshalb in Abständen von 14, 21 oder 28 ms (Vielfache von ~7 ms). 2228 von
2299 (A) bzw. 2460 von 2510 (B) solcher Bilder haben CPU-Arbeit unter 8 ms („Sonstige/Compositor“). Für die Bewertung zählt
deshalb die CPU-Arbeit je Bild.

**Früher Verlauf** (Seed 7, Minute 2–7, 3 Läufe je Stand): CPU-Arbeit > 16,7 ms 7,0 → 5,0 je min (Effekt), Stadt-KI Ø
2,08 → 1,09 ms, KI je Bild −23 %. Max-Abstand 97 → 111 ms (überlappt): Das sind die Browser-Stalls (s. u.), in A und B
gleich, 2 je Lauf. A kompiliert 2 Shader-Programme nach, B keines (72 ab Beginn).

### 2. Ersterscheinungs-Stalls (Bilder > 50 ms)

- **A:** In 6 von 9 3d-Fenstern (Seeds 7, 3) ein bis zwei Bilder von **500–650 ms** zu festen Spielzeiten (Min 20,77 und 21,03).
  CPU-Arbeit und Rendering sind gleich groß, ways3d ~0. Zum selben Zeitpunkt wächst die Programmzahl (z. B. Seed 3:
  39@20,80 → 40@21,05). Die Stall-Sonde zeigt dabei einen blockierenden LoAF von 520–546 ms in `frame@core/loop.js`. Das ist
  das Kompilieren neuer Shader-Programme beim ersten Auftreten.
- **B:** Kein solches Bild. 72/73 Programme ab Beginn, 0 neue in allen 3d-, früh- und strategic-Läufen.
- In beiden Ständen bleiben im früh-Lauf genau 2 Bilder > 50 ms je Lauf (A 69–118 ms, B 69–111 ms), mit Arbeit ≤ 6 ms.
  Das ist der Browser-Stall.

### 3. Stadt-KI (ki-profil natur, Minute 20–30, 3 Läufe)

| Seed | aiCity Mittel A → B | p95 | p99 | Max | Denkschritte > 16,7 ms |
|---:|---|---|---|---|---|
| 3 | 3,86 → 2,30 (−41 %) | 6,61 → 3,95 | 7,39 → 4,58 | 8,22 → 5,45 | 0 → 0 |
| 7 | 6,10 → 2,97 (−51 %) | 10,37 → 4,88 | 11,92 → 6,39 | 15,94 → 9,27 | 0 → 0 |
| 11 | 3,94 → 2,25 (−43 %) | 6,34 → 3,66 | 7,45 → 4,53 | 8,91 → 7,42 | 0 → 0 |

Alle Unterschiede sind Effekte (Spannweiten getrennt). Anteil Stadt-Takte > 16,7 ms (tick-ki, alle Stadt-Takte gezählt):
A 0 %, B 0 % von 959 (natur). In Browser-Reihenfolge Seed 7: je 0,7 % (2 von 300) in A und B.

transport.build in aiCity (`--level full`): Neuaufbauten 328/349/356 → 242/259/229, je Neuaufbau Ø 1,65 → 0,33 ms,
Max 5,4 → 1,3 ms. Zusammen in 10 Spielminuten ≈ 80 ms (A ≈ 560 ms).
Heap-Churn aiCity (`--inspector`): 1313/1074/1127 → 242/241/248 MiB (−78 %). Gesamt-Churn −10 %.

### 4. Ganzer Tick (f6-simbench browser, Minute 20–30, 3 Läufe)

| Seed | Gesamttick Mittel A → B | p99 | Max | Ticks > 16,7 ms | KI Max (höchstes Team) |
|---:|---|---|---|---|---|
| 3 | 2,68 → 2,61 | 9,32 → 5,18 (Effekt) | 17,1 → 11,6 | 1 → 0 | 11,5 → 8,9 (Effekt) |
| 7 | 2,86 → 2,85 | 7,08 → 6,24 (Effekt) | 24,7 → 20,0 | 2 → 1 (Effekt) | 21,4 → 17,0 |
| 11 | 2,72 → 2,65 | 6,81 → 5,84 (Effekt) | 18,1 → 13,4 (Effekt) | 1 → 0 | 14,3 → 9,9 (Effekt) |

Die Simulation ohne KI ist unverändert (Ticks ohne KI, tick-ki natur: −1,3 / +1,1 / +2,2 %, überlappend bis auf Seed 11
mit +0,06 ms). Messauffälligkeit: Das Teilfeld „Simulation“ von f6-simbench ist für Seed 7 in 2 von 3 B-Läufen
unplausibel (Mittel 0,04 ms bei normalem Gesamttick). Es fließt nicht in die Bewertung ein.
Der einzige tick-ki-browser-Lauf für Seed 7 B ist ein Ausreißer: +33 % auch bei Ticks **ohne** KI. Er widerspricht den
drei simbench-Läufen derselben Reihenfolge (−0,4 %) und wird nicht als Effekt gewertet.

### 5. Ergebnisgleichheit

stateSum A = B für alle Seeds und Prüfpunkte: ki-profil natur min20/25/30 und tick-ki natur, f6-simbench und tick-ki
browser (Ticks 0/12000/24000/36000). Alle stimmen mit den Referenzen aus `Integration.md` überein.
`npm run metrics`: Ausgabe von A und B zeichengleich (Seeds 3/7/11, „Keine Ausreißer“).

## Ursachen der Bilder > 25 ms in B

Rangfolge nach CPU-Anteil:

1. **Bildtakt 60 auf 143 Hz** (2460 von 2510 Bildern > 25 ms): Abstand 28,2 ms bei Arbeit 4–9 ms. Kein Rechenproblem.
2. **Rendering-Spitzen** (111 von 115 Bildern mit Arbeit > 16,7 ms; 42 von 45 mit > 25 ms). Alle 22 solchen Bilder in den
   Top-10-Listen haben **ways3d 25–31 ms**, dazu Rendering ~5 ms. Sie fallen in A und B auf dieselben Spielzeiten
   (z. B. Seed 7: 1262,0 s und 1278,3 s; Seed 3: 1262,0 / 1278,3 / 1302,3 s), also auf Wegänderungen im Spiel, ≈ 2,5 je min.
   Bei 73 der 115 Bilder lief zugleich ein Static-Cache-Neuaufbau (staticCache Max 12–18 ms, rebuildTown Max 12,4 ms).
   ki-frames schlüsselt nur die Top-10 je Fenster einzeln auf; die 16,7–25-ms-Bilder sind deshalb nur über diese
   Mitläufer-Zählung eingeordnet.
3. **Stadt-KI** als Hauptursache: 3 von 115 (A: 76 von 243).
4. **GC** in keinem Bild > 16,7 ms als Mitläufer (A und B je 0).

### Der verbleibende längste Bildabstand (~97 ms)

- **Ein Ereignis, kein Muster:** Je Fenster genau einmal 83–111 ms, Werte als Vielfache des 7-ms-Takts (83,1 / 90,3 /
  97,2 / 104,2 / 111,1). Bereich: **anderes**, nicht ways3d, nicht staticCache, nicht GC. Die CPU-Arbeit im Bild beträgt
  4,5–7,6 ms, ways3d ≤ 0,2 ms, GC 0.
- **Zeitpunkt:** In allen 7 Läufen der Stall-Sonde liegt er bei **119,8–119,9 s nach dem Laden der Seite**. Das gilt für
  A und B, 3d und strategic (ohne WebGL-Szene), mit und ohne CDP-Tracing, für alle Seeds. Die Spielminute ist dafür
  zufällig: Laden und Vorspulen dauern ~40 s, deshalb fällt der Stall in den 3d-Läufen auf Spielminute 21,2–21,3.
- **Hauptfaden frei:** Im Bild liegt ein LoAF von 70–115 ms mit **blockierender Zeit 0** und Skriptzeit 7–13 ms
  (`frame@core/loop.js`). Es gibt keine lange Aufgabe. Das Bild wartet also außerhalb der Seite (Compositor, GPU-Prozess
  oder Browser).
- **Ursache:** ein einmaliges Ereignis von Chromium etwa 2 min nach dem Laden. Nicht durch den Spielcode verursacht, in
  A und B gleich, durch kein Perf-Paket lösbar. Für Spieler: ein Ruckler von ~0,1 s rund 2 min nach dem Start. Der
  zweite Stall im früh-Lauf (etwa 145–150 s nach dem Laden, 69–104 ms, Arbeit ≤ 4 ms) gehört zur selben Art.

## GC im Modus strategic

- Main-Reihe, je Stand 1 Lauf: GC 52,3 → 91,6 ms je 2 min (+75 %), MinorGC 92 → 196, MajorGC 2 → 3, MajorGC Max 4,1 →
  16,6 ms. Das bestätigt den Befund aus `Geraete.md` (+81 %, 4,0 → 17,1 ms): **reproduzierbar** in zwei unabhängigen Messungen.
- **Nicht durch mehr Allokation:** Die Allokations-Stichprobe (60 s ab Minute 20, inkl. von GC eingesammelter Objekte)
  ergibt A 1119 MiB, B 1071 MiB (−4 %). Die größten Verursacher sind in beiden Ständen dieselben: `combat.js`
  searchTarget/consider (je ~127 MiB), `fog.js` losCells (~80 MiB), `ui/input.js` drawMarks/packs (~44 MiB).
  Verschiebungen in B: `cells.js` cellsOf 38 → 50 MiB, `hasRoad` 35 MiB → fällt weg, `care.js` updateCare neu 20 MiB.
- **Deutung:** Doppelt so viele Scavenges bei gleicher Allokationsmenge sprechen für eine kleinere junge Generation bzw.
  eine andere Heap-Anpassung von V8 (Heap am Ende 65 → 47 MB), nicht für neuen Müll.
- **Wirkung:** Im strategic-Lauf gibt es kein Bild mit Arbeit > 16,7 ms (A und B je 0), CPU-Arbeit Max 16,3 → 8,3 ms.
  Die Major-GC von 16,6 ms lief außerhalb der Bilder. Im 3d-Modus ist die GC gleich (−3,5 %, MinorGC −6 %).
  Handlungsbedarf: keiner.

## Empfehlungen

**(a) Abnahme direkt möglich: ja.** B ist ergebnisgleich (stateSum, metrics). Außerhalb der Streuung ist B in keiner
Kennzahl schlechter. Ausnahmen sind MajorGC Max 5,6 → 8,1 ms (bei halb so vielen Major-GCs, ohne Bild > 16,7 ms) und
die GC-Zeit im strategic-Modus (ohne Wirkung auf Bilder). Ziele 2 und 3 sind erfüllt. Ziele 1 und 4 sind offen, aber A
ist dort schlechter. Belegzahlen: CPU-teure Bilder 12,0 → 5,0/min; längster Abstand 511,6 → 104,2 ms; Shader-Stalls
500–650 ms → keine; Ticks mit KI > 16,7 ms 6 → 0.

**(b) Stadt-D (inkrementelles rebuildList): lohnt derzeit nicht.** transport.build kostet in aiCity nur noch 0,32–0,34 ms
je Neuaufbau, ≈ 80 ms je 10 Spielminuten. Die Stadt-KI ist Hauptursache in 3 von 115 CPU-teuren Bildern. Es gibt keinen
Stadt-Takt > 16,7 ms (0 von 959, natur).

**(c) WEGE (ways3d.update begrenzen): lohnt, ist der größte Einzelposten.** In allen 22 einzeln aufgeschlüsselten
CPU-teuren Bildern von B kostet ways3d 25–31 ms. 42 von 45 Bildern mit Arbeit > 25 ms sind Rendering-Spitzen
(≈ 2,5/min) und fallen auf Wegänderungen. Das ist der Hebel für Ziel 1.

**(d) Weitere Engpässe:**
- **Static-Cache bzw. rebuildTown:** 73 von 115 CPU-teuren Bildern laufen mit einem Neuaufbau zusammen, staticCache Max
  12–18 ms, rebuildTown Max 12,4 ms. Kandidat nach WEGE, wenn Ziel 1 (≤ 1/min) wirklich erreicht werden soll.
- **Browser-Stall 120 s nach dem Laden:** kein Spielcode, nicht in Angriff nehmen. Ziel 4 sollte ihn ausnehmen oder vor
  der Abnahme einmal in einem normalen Chrome-Profil gegenprüfen (Beleg: 7/7 Läufe bei 119,8–119,9 s, blockierend 0 ms).
- **Bildratenbegrenzung 60 auf 143-Hz-Schirmen:** Sie erzeugt ein 14/21/28-ms-Muster, ~136 Bilder > 25 ms je min bei
  < 8 ms Arbeit. Das ist eine Frage der Gleichmäßigkeit, kein Engpass. Optional: Stufe passend zur Bildschirmfrequenz.
- **Zielsuche/Sicht (strategic-Allokation):** `combat.js` searchTarget/consider und `fog.js` losCells erzeugen ~30 % des
  Mülls (≈ 335 von 1071 MiB je Minute). Nur relevant, falls GC später stört; heute ohne Bildwirkung.

## Nicht ausgeführte bzw. eingeschränkte Prüfungen

- Kein Lauf auf einem 60-Hz-Bildschirm und keine GPU-Zeitmessung (Timer-Query). Die Bildabstände gelten für 143 Hz.
- tick-ki im Browser-Modus nur 1 Lauf je Stand, ohne Streuung. Gewertet wurde nur, was die drei simbench-Läufe stützen.
- Die Ursachen der CPU-teuren Bilder zwischen 16,7 und 25 ms sind nicht einzeln aufgeschlüsselt (ki-frames liefert nur
  die Top-10 und Mitläufer-Zählungen).
- Den Browser-Stall bei 120 s habe ich nicht weiter in Chromium verfolgt, es gab keinen Trace mit gpu/viz-Kategorien.
  Ausgeschlossen sind Spielcode, WebGL-Szene und Tracing.
- strategic-GC: Die Hauptmessung hat je Stand 1 Lauf (dazu der frühere Befund aus `Geraete.md`).
- `npm test` und `test:quick` liefen nicht: keine Codeänderung in `js/`. Die 8 CRLF-Formtests unter Windows sind bekannt.
- `origin/main` ab `b164a45b` (v6.1) ist nicht gemessen.
