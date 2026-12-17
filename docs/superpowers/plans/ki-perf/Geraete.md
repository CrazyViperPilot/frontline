# Arbeitspaket „Geräte“ – echte Browser-Messung auf Hardware-WebGL

> Ergebnisbericht (Branch `perf/geraete`, Stand gegen `origin/main` `3cc57563`, gemessen am 2026-12-16 unter Windows
> nativ mit NVIDIA RTX 4070 Ti Super). Keine Änderungen am Spielcode (`js/`, `sw.js`, `tools/smoke.mjs` unberührt).

## 1. Kurzfassung

1. **Auf echter Hardware (RTX 4070 Ti Super, Ryzen 7 7700X) läuft das Spiel in Minute 20–22 mit 59,5–60,0 fps.** Frameabstand
   Ø 16,7–16,8 ms, p95 21,0 ms, p99 21,1 ms. Die CPU-Arbeit je Bild liegt bei **5,4–6,1 ms** (Rendering 4,6–5,2 ms, Simulation
   0,8–0,9 ms, KI 0,05–0,08 ms, HUD 0,05 ms), die GPU-/VSync-Wartezeit bei 10,7–11,4 ms. Das Budget von 16,7 ms wird dauerhaft
   eingehalten; p95/p99 liegen wegen der 0,1-ms-Rasterung der Chromium-`rAF`-Zeitstempel auf 21 ms (kein Ruckler).
2. **Bilder > 25 ms sind selten: 1,5–4,0 je Minute (3d, Seeds 7/3/11), davon 0,5–1,5 > 50 ms.** Ursache ist in **83 % der
   Fälle das Rendering auf dem Hauptthread** (ein einmaliger 0,49–0,55 s-Stall in `renderer.render` bei Spielminute ≈ 21,0 in
   Seeds 3 und 7, reproduzierbar in allen 3 Läufen je Seed; `ways3d.update`-Spitzen von 25–31 ms; `staticCache`-Neuaufbauten
   bis 5–15 ms). Weitere **17 % sind GPU-/Compositor-Stalls** (76–118 ms Abstand bei nur 5–8 ms CPU-Arbeit).
3. **KI und GC sind auf dieser Hardware keine Ursache für > 25-ms-Bilder.** Die Stadt-KI erreicht maximal 7–15 ms je Aufruf,
   die Armee 3–4 ms, die normale Simulation 11,6–19,1 ms (Maximum). Kein einziger > 25-ms-Frame fällt mit GC ≥ 1 ms zusammen
   (MajorGC 4–6 ms, MinorGC 0,36 ms). KI-Schritt und teures Bild treffen sich in 16 von 53 Fällen (30 %), aber nur als
   Koinzidenz mit einer Rendering-Spitze – die KI allein bleibt unter 25 ms.
4. **Ohne WebGL (`strategic`, Seed 7) gibt es 0 Bilder mit CPU-Arbeit > 25 ms** (Arbeit Ø 0,96 ms, Max 11,9 ms). Die 1–2
   Bilder > 25 ms je Lauf sind reine Compositor-Stalls (76–90 ms Abstand bei 0,6–2 ms Arbeit). Die CPU-Seite ist auf diesem
   Rechner nachweislich nicht die Ursache.
5. **Integration gegenüber `main`: deutliche Einsparungen bei KI, Simulation, Rendering und HUD – ohne Wirkung auf die
   > 25-ms-Bilder.** Stadt-KI Ø −36 % (Seed 7), −24 % (Seed 11), −6 % (Seed 3); CPU-Arbeit Ø −7,9 % (Seed 7); Rendering Ø
   −7,5 %; HUD Ø −40 %; MajorGC-Anzahl −29 % (Seed 7). Außerhalb der Streuung **verschlechtert** sich in `strategic` die
   GC-Zeit (+81 %: 49,7 → 89,8 ms je 120 s, MinorGC-Anzahl verdoppelt, MajorGC Max 4,0 → 17,1 ms). Die 500-ms-Stalls in 3d
   bleiben (521–528 ms statt 549–556 ms). Ein Lauf der Integration (Seed 11, Lauf 2) wirft einen HUD-Fehler
   (`Hud.worksInfo`, `js/ui/hud/info.js:123`).

---

## 2. Umgebung und Messprotokoll

| Merkmal | Wert |
|---|---|
| Betriebssystem | Windows 11 (Build 10.0.26300.9974), nativ (kein WSL) |
| CPU | AMD Ryzen 7 7700X (8 Kerne, 16 Threads) |
| GPU | NVIDIA GeForce RTX 4070 Ti SUPER, Treiber 32.0.16.1088 (weiterer Adapter AMD Radeon iGPU, nicht genutzt) |
| RAM | 32 GB |
| Bildschirm | 2560 × 1440 bei 143 Hz, Energieschema „Höchstleistung“, Fenster sichtbar (nicht minimiert) |
| Node.js / npm | v22.23.2 / 10.9.8 |
| Browser | Playwright 1.66.0, Chromium 160.0.8195.19 (Playwright-Paket außerhalb des Repos unter `C:/Users/daniel/pw`) |
| WebGL | `WebGL 2.0 (OpenGL ES 3.0 Chromium)`, Renderer `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Ti SUPER (0x00002705) Direct3D11 vs_5_0 ps_5_0, D3D11)` → **Hardware** |
| Fenster / Einstellungen | 1280 × 800 Viewport, DPR 1, `device=desktop`, `detail=high`, `shadows=high`, `maxFps=60`, `?stress=20&perf=1`, Kamera `home` |
| Messfenster | Spielminute 20,0–22,0 (120 s je Lauf), 4 KIs `normal`, Eroberung, Fluss, Forschung, Wetter/Mood aus, `revealAll` |
| Seeds / Läufe | 3d: Seeds 7, 3, 11 × je 3 Läufe; strategic: Seed 7 × 3 Läufe; je Stand (`main`, Integration) |
| Browserfehler | 0 in allen Läufen außer Integration 3d Seed 11 Lauf 2 (1 Konsolenfehler, siehe § 7) |

**Startoption Hardware:** `tools/ki-frames.mjs` startet Chromium über die neue Option `--launch hw` (Vorgabe) als eigenes
Fenster (`headless: false`) mit `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --enable-gpu-rasterization` und
demselben Webserver (`serve()` aus `tools/smoke.mjs`). Die alte Headless-Shell lieferte SwiftShader
(`ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) …))`) – damit wären keine Hardware-Aussagen möglich gewesen.
`tools/smoke.mjs` und `js/` blieben unverändert.

**Befehle** (in `../frontline-geraete` bzw. `../frontline-geraete-int`; `NODE_PATH` zeigt auf das Playwright-Paket außerhalb des Repos):

```sh
# Ausgangsstand main (3cc57563)
NODE_PATH=C:/Users/daniel/pw/node_modules node tools/ki-frames.mjs --seeds 7,3,11 --runs 3 --stress 20 --mode 3d --duration 120 --json ../geraete-main-3d.json
NODE_PATH=C:/Users/daniel/pw/node_modules node tools/ki-frames.mjs --seeds 7 --runs 3 --stress 20 --mode strategic --duration 120 --json ../geraete-main-strategic.json

# Integrierter Stand (origin/perf/integration 72060816, Worktree ../frontline-geraete-int, nur tools/ki-frames.mjs kopiert, nicht committet)
NODE_PATH=C:/Users/daniel/pw/node_modules node tools/ki-frames.mjs --seeds 7,3,11 --runs 3 --stress 20 --mode 3d --duration 120 --json ../geraete-int-3d.json
NODE_PATH=C:/Users/daniel/pw/node_modules node tools/ki-frames.mjs --seeds 7 --runs 3 --stress 20 --mode strategic --duration 120 --json ../geraete-int-strategic.json
```

Hinweis: Die JSON-Rohdaten liegen außerhalb des Repos (`C:/Users/daniel/Documents/Projekte/geraete-*.json`, nicht
eingecheckt); die Bash-Umleitung mit `..\` legte sie zuerst als `..geraete-*.json` im Worktree ab und wurde danach
verschoben. Hilfsskripte zur Auswertung: `docs/superpowers/plans/ki-perf/geraete-skripte/auswertung.mjs` und
`median-tabellen.mjs` (`node … <ordner-mit-json>`). Läufe strikt nacheinander, Rechner ruhig, keine anderen Agenten.

**Hinweis zur Frame-Abstands-Statistik:** `p50` (14,1 ms) und `p95`/`p99` (21,0/21,1 ms) liegen auf den gerasterten
`rAF`-Zeitstempeln unter Windows (60,0 fps bedeuten Ø 16,7 ms). Deshalb sind die harten Schwellen **> 25 ms** und **> 50 ms**
sowie die CPU-Arbeit je Bild die aussagekräftigen Ruckler-Maße.

---

## 3. Rohwerte je Lauf

Je Lauf: FPS, Bildabstand Ø/p95/p99/Max (ms), Bilder > 25 / > 50 ms je Minute, CPU-Arbeit Ø (Sim + Render), Render Ø,
Sim Ø, KI Max je Bild, Stadt-KI Max, GC gesamt (ms), MajorGC (n/Max), Frames mit ≥ 2 Ticks, Browserfehler.

### main · 3d

| Seed | Lauf | FPS | Ø | p95 | p99 | Max | >25/min | >50/min | Arbeit Ø | Render Ø | Sim Ø | KI Max | Stadt-KI Max | GC ms | MajorGC | ≥2 Ticks | Fehler |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 7 | 1 | 59,7 | 16,8 | 21,0 | 21,1 | 556,2 | 1,5 | 1,0 | 6,12 | 5,25 | 0,87 | 9,4 | 7,1 | 322,2 | 7×/5,4 | 2 | 0 |
| 7 | 2 | 59,7 | 16,8 | 21,0 | 21,1 | 548,8 | 2,0 | 1,0 | 6,06 | 5,18 | 0,88 | 9,3 | 7,0 | 329,5 | 7×/5,9 | 2 | 0 |
| 7 | 3 | 59,7 | 16,8 | 21,0 | 21,1 | 555,9 | 2,0 | 1,0 | 5,93 | 5,06 | 0,87 | 9,7 | 7,5 | 322,4 | 6×/5,3 | 2 | 0 |
| 3 | 1 | 59,5 | 16,8 | 21,0 | 21,1 | 507,3 | 3,0 | 1,5 | 5,42 | 4,61 | 0,81 | 12,5 | 11,6 | 324,9 | 5×/5,6 | 3 | 0 |
| 3 | 2 | 59,5 | 16,8 | 21,0 | 21,1 | 493,4 | 3,0 | 1,5 | 5,39 | 4,58 | 0,82 | 11,7 | 10,7 | 324,6 | 5×/5,4 | 3 | 0 |
| 3 | 3 | 59,5 | 16,8 | 21,0 | 21,1 | 493,5 | 3,0 | 1,5 | 5,84 | 4,99 | 0,85 | 13,0 | 11,8 | 333,4 | 5×/6,1 | 3 | 0 |
| 11 | 1 | 59,9 | 16,7 | 21,0 | 21,1 | 104,2 | 4,0 | 0,5 | 5,49 | 4,68 | 0,81 | 17,6 | 15,3 | 343,3 | 6×/5,1 | 1 | 0 |
| 11 | 2 | 59,9 | 16,7 | 21,0 | 21,1 | 90,3 | 4,0 | 0,5 | 5,45 | 4,64 | 0,81 | 15,7 | 13,4 | 326,4 | 5×/5,0 | 1 | 0 |
| 11 | 3 | 59,9 | 16,7 | 21,0 | 21,1 | 76,4 | 4,0 | 0,5 | 5,80 | 4,97 | 0,83 | 16,6 | 14,1 | 339,0 | 6×/5,3 | 1 | 0 |

### main · strategic

| Seed | Lauf | FPS | Ø | p95 | p99 | Max | >25/min | >50/min | Arbeit Ø | Render Ø | Sim Ø | KI Max | Stadt-KI Max | GC ms | MajorGC | ≥2 Ticks | Fehler |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 7 | 1 | 60,0 | 16,7 | 20,9 | 21,0 | 90,3 | 0,5 | 0,5 | 0,95 | 0,18 | 0,77 | 9,6 | 7,2 | 49,7 | 2×/4,0 | 0 | 0 |
| 7 | 2 | 60,0 | 16,7 | 20,9 | 21,0 | 76,5 | 0,5 | 0,5 | 0,96 | 0,18 | 0,78 | 9,7 | 7,3 | 50,4 | 2×/4,7 | 1 | 0 |
| 7 | 3 | 60,0 | 16,7 | 20,9 | 21,0 | 90,3 | 0,5 | 0,5 | 0,96 | 0,19 | 0,78 | 8,9 | 6,7 | 47,3 | 1×/4,0 | 1 | 0 |

### Integration · 3d

| Seed | Lauf | FPS | Ø | p95 | p99 | Max | >25/min | >50/min | Arbeit Ø | Render Ø | Sim Ø | KI Max | Stadt-KI Max | GC ms | MajorGC | ≥2 Ticks | Fehler |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 7 | 1 | 59,7 | 16,8 | 21,0 | 21,1 | 521,3 | 2,0 | 1,0 | 5,58 | 4,79 | 0,79 | 5,0 | 3,6 | 319,5 | 5×/5,5 | 2 | 0 |
| 7 | 2 | 59,7 | 16,7 | 21,0 | 21,1 | 520,8 | 2,0 | 1,0 | 5,45 | 4,67 | 0,77 | 5,2 | 3,8 | 312,0 | 5×/5,6 | 2 | 0 |
| 7 | 3 | 59,7 | 16,7 | 21,0 | 21,1 | 527,9 | 2,5 | 1,0 | 5,77 | 4,97 | 0,80 | 5,0 | 3,5 | 317,9 | 4×/6,2 | 2 | 0 |
| 3 | 1 | 59,5 | 16,8 | 21,0 | 21,1 | 493,6 | 3,0 | 1,5 | 5,33 | 4,53 | 0,80 | 13,1 | 12,0 | 316,2 | 4×/5,6 | 3 | 0 |
| 3 | 2 | 59,5 | 16,8 | 21,0 | 21,1 | 486,5 | 3,0 | 1,5 | 5,50 | 4,68 | 0,82 | 12,3 | 11,2 | 327,6 | 5×/5,3 | 3 | 0 |
| 3 | 3 | 59,5 | 16,8 | 21,0 | 21,1 | 493,3 | 3,0 | 1,5 | 5,74 | 4,91 | 0,83 | 12,5 | 11,2 | 329,0 | 4×/5,4 | 3 | 0 |
| 11 | 1 | 59,9 | 16,7 | 21,0 | 21,1 | 90,4 | 4,0 | 0,5 | 5,36 | 4,57 | 0,79 | 12,5 | 11,2 | 336,9 | 5×/5,8 | 1 | 0 |
| 11 | 2 | 59,8 | 16,7 | 21,0 | 21,1 | 97,0 | 9,5 | 1,0 | 5,46 | 4,67 | 0,79 | 14,7 | 13,4 | 331,2 | 6×/5,4 | 1 | **1** |
| 11 | 3 | 59,9 | 16,7 | 21,0 | 21,1 | 97,3 | 5,0 | 0,5 | 5,79 | 4,98 | 0,81 | 19,0 | 16,9 | 348,9 | 6×/4,9 | 1 | 0 |

### Integration · strategic

| Seed | Lauf | FPS | Ø | p95 | p99 | Max | >25/min | >50/min | Arbeit Ø | Render Ø | Sim Ø | KI Max | Stadt-KI Max | GC ms | MajorGC | ≥2 Ticks | Fehler |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 7 | 1 | 60,0 | 16,7 | 20,9 | 21,0 | 55,7 | 0,5 | 0,5 | 0,90 | 0,16 | 0,74 | 4,7 | 3,4 | 86,2 | 3×/16,6 | 1 | 0 |
| 7 | 2 | 60,0 | 16,7 | 20,9 | 21,0 | 76,5 | 0,5 | 0,5 | 0,95 | 0,17 | 0,78 | 5,2 | 3,8 | 89,8 | 3×/17,1 | 1 | 0 |
| 7 | 3 | 59,9 | 16,7 | 22,1 | 23,3 | 90,4 | 1,0 | 1,0 | 1,00 | 0,18 | 0,82 | 5,8 | 3,7 | 97,3 | 3×/20,1 | 2 | 0 |

---

## 4. Median der 3 Läufe mit Streuung (min–max)

Aufteilung der CPU-Arbeit je Bild: KI (Stadt-KI, Lagebild, Strategie, Armee), Simulation (inkl. Nebel), Rendering
(`renderer.render` mit Ebenen, `Post3D`, `ways3d`, `staticCache`), Minimap, HUD, GC; dazu GPU-Warte/Rest (Zeit zwischen
JS-Ende und nächstem Frame inkl. VSync), nachgeholte Ticks (`steps ≥ 2`). `–` = im Modus `strategic` nicht vorhanden.

### main · 3d

| Kennzahl | Seed 3 Median (min–max) | Seed 7 Median (min–max) | Seed 11 Median (min–max) |
|---|---:|---:|---:|
| Frames | 7147 (7147–7148) | 7175 (7173–7177) | 7204 (7203–7208) |
| FPS | 59,5 (59,5–59,5) | 59,7 (59,7–59,7) | 59,9 (59,9–59,9) |
| Bildabstand Ø (ms) | 16,8 (16,8–16,8) | 16,8 (16,8–16,8) | 16,7 (16,7–16,7) |
| Bildabstand p95 (ms) | 21,0 (21,0–21,0) | 21,0 (21,0–21,0) | 21,0 (21,0–21,0) |
| Bildabstand p99 (ms) | 21,1 (21,1–21,1) | 21,1 (21,1–21,1) | 21,1 (21,1–21,1) |
| Bildabstand Max (ms) | 493,5 (493,4–507,3) | 555,9 (548,8–556,2) | 90,3 (76,4–104,2) |
| Bilder > 25 ms je min | 3,0 (3,0–3,0) | 2,0 (1,5–2,0) | 4,0 (4,0–4,0) |
| Bilder > 50 ms je min | 1,5 (1,5–1,5) | 1,0 (1,0–1,0) | 0,5 (0,5–0,5) |
| CPU-Arbeit je Bild Ø (ms) | 5,42 (5,39–5,84) | 6,06 (5,93–6,12) | 5,49 (5,45–5,80) |
| CPU-Arbeit je Bild p95 (ms) | 7,7 (7,7–8,3) | 8,6 (8,5–8,7) | 8,3 (8,2–8,6) |
| CPU-Arbeit je Bild Max (ms) | 498,6 (497,5–507,7) | 559,0 (552,4–560,5) | 44,7 (44,3–44,7) |
| KI gesamt Ø je Bild (ms) | 0,080 (0,079–0,083) | 0,054 (0,053–0,054) | 0,050 (0,049–0,051) |
| KI gesamt Max je Bild (ms) | 12,5 (11,7–13,0) | 9,4 (9,3–9,7) | 16,6 (15,7–17,6) |
| · Stadt-KI Ø je Aufruf (ms) | 3,92 (3,84–4,01) | 1,74 (1,72–1,74) | 1,51 (1,47–1,55) |
| · Stadt-KI p95 je Aufruf (ms) | 9,6 (9,5–10,7) | 5,0 (5,0–5,1) | 4,6 (4,5–4,7) |
| · Stadt-KI Max (ms) | 11,6 (10,7–11,8) | 7,1 (7,0–7,5) | 14,1 (13,4–15,3) |
| · Lagebild Ø je Aufruf (ms) | 0,09 (0,09–0,10) | 0,11 (0,10–0,11) | 0,09 (0,09–0,09) |
| · Strategie Ø je Aufruf (ms) | 0,01 (0,00–0,01) | 0,01 (0,01–0,01) | 0,01 (0,00–0,01) |
| · Armee Ø je Aufruf (ms) | 1,02 (1,02–1,08) | 1,02 (1,02–1,03) | 0,99 (0,98–1,02) |
| · Armee Max (ms) | 3,8 (3,6–3,9) | 3,0 (3,0–3,0) | 4,0 (3,6–4,3) |
| Simulation je Bild Ø (ms) | 0,82 (0,81–0,85) | 0,87 (0,87–0,88) | 0,81 (0,81–0,83) |
| Simulation aktiv Ø (ms) | 2,44 (2,43–2,54) | 2,62 (2,61–2,64) | 2,44 (2,42–2,49) |
| Simulation aktiv p95 (ms) | 4,0 (3,9–4,0) | 4,0 (4,0–4,0) | 4,0 (4,0–4,1) |
| Simulation Max (ms) | 15,1 (14,3–15,9) | 11,6 (11,4–12,0) | 19,1 (18,0–19,9) |
| · Nebel Ø je Bild (ms) | 0,09 (0,09–0,09) | 0,09 (0,09–0,09) | 0,10 (0,10–0,10) |
| · Nebel Max (ms) | 3,6 (3,5–3,7) | 2,8 (2,8–3,1) | 2,7 (2,7–3,0) |
| Rendering (CPU) Ø (ms) | 4,61 (4,58–4,99) | 5,18 (5,06–5,25) | 4,68 (4,64–4,97) |
| Rendering (CPU) p95 (ms) | 5,3 (5,3–5,7) | 6,1 (5,9–6,1) | 5,7 (5,6–5,9) |
| Rendering (CPU) Max (ms) | 491,8 (491,6–501,9) | 550,3 (543,2–551,9) | 34,9 (34,9–35,6) |
| · renderer.render Ø (ms) | 4,35 (4,32–4,72) | 4,90 (4,78–4,96) | 4,42 (4,39–4,71) |
| · Post3D Ø (ms) | 0,08 (0,08–0,09) | 0,09 (0,09–0,09) | 0,09 (0,09–0,09) |
| · ways3d Ø (ms) | 0,10 (0,10–0,11) | 0,10 (0,10–0,11) | 0,12 (0,12–0,12) |
| · ways3d Max (ms) | 27,0 (26,3–27,1) | 26,9 (26,2–27,1) | 25,5 (25,3–25,8) |
| · staticCache Ø (ms) | 0,02 (0,02–0,02) | 0,02 (0,01–0,02) | 0,03 (0,02–0,03) |
| · staticCache Max (ms) | 12,3 (12,2–12,5) | 5,0 (4,7–5,1) | 14,8 (14,3–15,0) |
| Ebene Objekte Ø (ms) | 1,80 (1,79–2,08) | 2,01 (1,95–2,06) | 1,86 (1,81–2,05) |
| Ebene Boden Ø (ms) | 1,00 (0,97–1,00) | 1,07 (1,06–1,09) | 0,99 (0,98–1,00) |
| Ebene Gelände Ø (ms) | 0,60 (0,60–0,66) | 0,78 (0,74–0,79) | 0,66 (0,63–0,69) |
| Ebene Sortierung Ø (ms) | 0,34 (0,34–0,35) | 0,36 (0,35–0,37) | 0,31 (0,31–0,32) |
| Ebene Schilder Ø (ms) | 0,30 (0,30–0,30) | 0,32 (0,32–0,32) | 0,31 (0,31–0,32) |
| Ebene Effekte Ø (ms) | 0,14 (0,14–0,15) | 0,16 (0,15–0,16) | 0,15 (0,14–0,15) |
| Minimap Ø (ms) | 0,16 (0,16–0,17) | 0,18 (0,18–0,18) | 0,16 (0,16–0,16) |
| HUD Ø (ms) | 0,05 (0,05–0,05) | 0,06 (0,06–0,06) | 0,05 (0,05–0,06) |
| HUD Max (ms) | 1,0 (1,0–1,0) | 1,0 (1,0–1,0) | 1,0 (1,0–1,0) |
| GC gesamt (ms je 120 s) | 324,9 (324,6–333,4) | 322,4 (322,2–329,5) | 339,0 (326,4–343,3) |
| MinorGC n · Ø (ms) | 846 · 0,36 (0,36–0,37) | 836 · 0,36 (0,35–0,36) | 862 · 0,37 (0,35–0,37) |
| MajorGC n · Max (ms) | 5 · 5,6 (5,4–6,1) | 7 · 5,4 (5,3–5,9) | 6 · 5,1 (5,0–5,3) |
| Frames mit ≥ 2 Ticks | 3 (3–3) | 2 (2–2) | 1 (1–1) |
| Ticks je Bild Max | 5 | 5 | 2 |
| GPU-Warte/Rest Ø je Bild (ms) | 11,4 (11,0–11,4) | 10,7 (10,6–10,8) | 11,2 (10,9–11,2) |
| GPU-Warte/Rest p95 (ms) | 16,9 (16,6–17,0) | 16,3 (16,2–16,4) | 16,9 (16,5–16,9) |
| GPU-Warte/Rest Max (ms) | 90,7 (77,7–92,0) | 105,6 (105,3–112,2) | 82,4 (70,1–96,6) |

### Integration · 3d

| Kennzahl | Seed 3 Median (min–max) | Seed 7 Median (min–max) | Seed 11 Median (min–max) |
|---|---:|---:|---:|
| Frames | 7149 (7148–7149) | 7177 (7177–7177) | 7205 (7192–7206) |
| FPS | 59,5 (59,5–59,5) | 59,7 (59,7–59,7) | 59,9 (59,8–59,9) |
| Bildabstand Ø (ms) | 16,8 (16,8–16,8) | 16,7 (16,7–16,8) | 16,7 (16,7–16,7) |
| Bildabstand p95 (ms) | 21,0 (21,0–21,0) | 21,0 (21,0–21,0) | 21,0 (21,0–21,0) |
| Bildabstand p99 (ms) | 21,1 (21,1–21,1) | 21,1 (21,1–21,1) | 21,1 (21,1–21,1) |
| Bildabstand Max (ms) | 493,3 (486,5–493,6) | 521,3 (520,8–527,9) | 97,0 (90,4–97,3) |
| Bilder > 25 ms je min | 3,0 (3,0–3,0) | 2,0 (2,0–2,5) | 5,0 (4,0–9,5) |
| Bilder > 50 ms je min | 1,5 (1,5–1,5) | 1,0 (1,0–1,0) | 0,5 (0,5–1,0) |
| CPU-Arbeit je Bild Ø (ms) | 5,50 (5,33–5,74) | 5,58 (5,45–5,77) | 5,46 (5,36–5,79) |
| CPU-Arbeit je Bild p95 (ms) | 7,8 (7,6–8,1) | 8,1 (7,9–8,3) | 8,1 (8,0–8,9) |
| CPU-Arbeit je Bild Max (ms) | 497,3 (491,4–498,1) | 527,8 (523,1–528,8) | 42,2 (38,4–57,1) |
| KI gesamt Ø je Bild (ms) | 0,076 (0,075–0,077) | 0,043 (0,042–0,043) | 0,045 (0,044–0,049) |
| KI gesamt Max je Bild (ms) | 12,5 (12,3–13,1) | 5,0 (5,0–5,2) | 14,7 (12,5–19,0) |
| · Stadt-KI Ø je Aufruf (ms) | 3,70 (3,60–3,73) | 1,11 (1,09–1,14) | 1,16 (1,11–1,25) |
| · Stadt-KI p95 je Aufruf (ms) | 10,3 (10,0–10,4) | 2,7 (2,5–3,0) | 2,7 (2,6–2,9) |
| · Stadt-KI Max (ms) | 11,2 (11,2–12,0) | 3,6 (3,5–3,8) | 13,4 (11,2–16,9) |
| · Lagebild Ø je Aufruf (ms) | 0,09 (0,09–0,10) | 0,08 (0,08–0,09) | 0,09 (0,08–0,09) |
| · Strategie Ø je Aufruf (ms) | 0,00 (0,00–0,00) | 0,00 (0,00–0,00) | 0,01 (0,00–0,01) |
| · Armee Ø je Aufruf (ms) | 0,98 (0,97–1,00) | 0,88 (0,85–0,88) | 0,92 (0,92–1,00) |
| · Armee Max (ms) | 3,8 (3,6–3,8) | 2,8 (2,7–2,8) | 3,8 (3,7–4,0) |
| Simulation je Bild Ø (ms) | 0,82 (0,80–0,83) | 0,79 (0,77–0,80) | 0,79 (0,79–0,81) |
| Simulation aktiv Ø (ms) | 2,45 (2,39–2,50) | 2,37 (2,32–2,39) | 2,38 (2,38–2,41) |
| Simulation aktiv p95 (ms) | 4,0 (3,8–4,0) | 3,6 (3,5–3,6) | 3,9 (3,9–4,0) |
| Simulation Max (ms) | 15,6 (14,8–15,8) | 9,4 (9,3–9,6) | 16,9 (14,7–22,3) |
| · Nebel Ø je Bild (ms) | 0,09 (0,09–0,09) | 0,08 (0,08–0,09) | 0,10 (0,10–0,10) |
| · Nebel Max (ms) | 3,9 (3,9–4,1) | 2,7 (2,7–2,8) | 3,0 (2,9–4,0) |
| Rendering (CPU) Ø (ms) | 4,68 (4,53–4,91) | 4,79 (4,67–4,97) | 4,67 (4,57–4,98) |
| Rendering (CPU) p95 (ms) | 5,3 (5,1–5,5) | 5,6 (5,5–5,8) | 5,5 (5,4–6,3) |
| Rendering (CPU) Max (ms) | 492,6 (486,5–493,0) | 521,7 (516,9–522,3) | 35,4 (35,2–57,1) |
| · renderer.render Ø (ms) | 4,44 (4,29–4,67) | 4,55 (4,43–4,73) | 4,43 (4,33–4,73) |
| · Post3D Ø (ms) | 0,08 (0,08–0,08) | 0,09 (0,08–0,09) | 0,09 (0,09–0,09) |
| · ways3d Ø (ms) | 0,11 (0,10–0,11) | 0,10 (0,09–0,10) | 0,12 (0,12–0,15) |
| · ways3d Max (ms) | 26,2 (26,0–26,4) | 25,8 (25,5–26,0) | 29,7 (25,4–31,7) |
| · staticCache Ø (ms) | 0,02 (0,02–0,02) | 0,02 (0,02–0,02) | 0,03 (0,02–0,03) |
| · staticCache Max (ms) | 12,3 (12,3–12,4) | 5,2 (4,7–5,4) | 15,1 (13,3–22,1) |
| Ebene Objekte Ø (ms) | 1,89 (1,79–2,04) | 1,98 (1,94–2,09) | 1,86 (1,78–2,05) |
| Ebene Boden Ø (ms) | 0,97 (0,97–0,99) | 0,97 (0,95–0,98) | 0,98 (0,97–1,02) |
| Ebene Gelände Ø (ms) | 0,61 (0,58–0,64) | 0,65 (0,62–0,67) | 0,68 (0,64–0,68) |
| Ebene Sortierung Ø (ms) | 0,35 (0,35–0,37) | 0,32 (0,31–0,35) | 0,30 (0,30–0,31) |
| Ebene Schilder Ø (ms) | 0,30 (0,30–0,31) | 0,31 (0,30–0,31) | 0,31 (0,31–0,34) |
| Ebene Effekte Ø (ms) | 0,14 (0,14–0,15) | 0,15 (0,14–0,15) | 0,14 (0,14–0,16) |
| Minimap Ø (ms) | 0,16 (0,16–0,17) | 0,17 (0,17–0,17) | 0,16 (0,16–0,18) |
| HUD Ø (ms) | 0,03 (0,03–0,03) | 0,03 (0,03–0,03) | 0,03 (0,03–0,03) |
| HUD Max (ms) | 0,8 (0,8–0,9) | 0,8 (0,7–0,8) | 0,8 (0,7–2,8) |
| GC gesamt (ms je 120 s) | 327,6 (316,2–329,0) | 317,9 (312,0–319,5) | 336,9 (331,2–348,9) |
| MinorGC n · Ø (ms) | 847 · 0,36 (0,35–0,37) | 837 · 0,36 (0,35–0,36) | 859 · 0,36 (0,36–0,38) |
| MajorGC n · Max (ms) | 4 · 5,4 (5,3–5,6) | 5 · 5,6 (5,5–6,2) | 6 · 5,4 (4,9–5,8) |
| Frames mit ≥ 2 Ticks | 3 (3–3) | 2 (2–2) | 1 (1–1) |
| Ticks je Bild Max | 5 | 5 | 2 |
| GPU-Warte/Rest Ø je Bild (ms) | 11,3 (11,1–11,5) | 11,2 (11,0–11,3) | 11,3 (10,9–11,3) |
| GPU-Warte/Rest p95 (ms) | 16,9 (16,6–17,0) | 16,8 (16,6–16,9) | 16,9 (16,5–16,9) |
| GPU-Warte/Rest Max (ms) | 106,0 (103,4–106,3) | 91,6 (90,5–107,2) | 89,2 (84,9–92,0) |

### main · strategic (Seed 7)

| Kennzahl | Median (min–max) |
|---|---:|
| Frames | 7208 (7206–7209) |
| FPS | 60,0 (60,0–60,0) |
| Bildabstand Ø / p95 / p99 / Max (ms) | 16,7 / 20,9 / 21,0 / 90,3 (76,5–90,3) |
| Bilder > 25 / > 50 ms je min | 0,5 / 0,5 |
| CPU-Arbeit je Bild Ø / p95 / Max (ms) | 0,96 (0,95–0,96) / 2,9 / 11,9 (11,4–12,0) |
| KI gesamt Ø / Max je Bild (ms) | 0,046 / 9,6 (8,9–9,7) |
| · Stadt-KI Ø / p95 / Max je Aufruf (ms) | 1,50 (1,47–1,51) / 4,2 / 7,2 (6,7–7,3) |
| · Lagebild / Strategie / Armee Ø (ms) | 0,08 / 0,01 / 0,89 (Max 2,7) |
| Simulation je Bild Ø / aktiv Ø / aktiv p95 / Max (ms) | 0,78 / 2,33 (2,29–2,33) / 3,5 / 11,8 (11,3–11,9) |
| · Nebel Ø / Max (ms) | 0,08 / 2,7 (2,6–3,0) |
| Rendering (CPU) Ø / p95 / Max (ms) | 0,18 / 0,7 / 5,8 (5,7–6,2) |
| Minimap / HUD Ø (ms) | 0,04 / 0,05 (Max 1,0) |
| GC gesamt (ms je 120 s) | 49,7 (47,3–50,4) |
| MinorGC n · Ø (ms) | 93 · 0,45 (0,45–0,47) |
| MajorGC n · Max (ms) | 2 · 4,0 (4,0–4,7) |
| Frames mit ≥ 2 Ticks | 1 (0–1) |
| GPU-Warte/Rest Ø / p95 / Max (ms) | 15,7 / 20,8 / 87,7 (75,6–90,1) |

### Integration · strategic (Seed 7)

| Kennzahl | Median (min–max) |
|---|---:|
| Frames | 7210 (7203–7211) |
| FPS | 60,0 (59,9–60,0) |
| Bildabstand Ø / p95 / p99 / Max (ms) | 16,7 / 20,9 (20,9–22,1) / 21,0 (21,0–23,3) / 76,5 (55,7–90,4) |
| Bilder > 25 / > 50 ms je min | 0,5 / 0,5 |
| CPU-Arbeit je Bild Ø / p95 / Max (ms) | 0,95 (0,90–1,00) / 2,8 / 7,6 (7,1–9,9) |
| KI gesamt Ø / Max je Bild (ms) | 0,040 / 5,2 (4,7–5,8) |
| · Stadt-KI Ø / p95 / Max je Aufruf (ms) | 1,04 (1,01–1,10) / 2,7 / 3,7 (3,4–3,8) |
| · Lagebild / Strategie / Armee Ø (ms) | 0,08 / 0,00 / 0,83 (Max 2,8) |
| Simulation je Bild Ø / aktiv Ø / aktiv p95 / Max (ms) | 0,78 / 2,34 (2,22–2,46) / 3,4 / 7,5 (6,9–8,6) |
| · Nebel Ø / Max (ms) | 0,08 / 2,8 (2,7–2,8) |
| Rendering (CPU) Ø / p95 / Max (ms) | 0,17 / 0,5 / 6,0 (5,9–6,1) |
| Minimap / HUD Ø (ms) | 0,04 / 0,03 (Max 0,8) |
| GC gesamt (ms je 120 s) | 89,8 (86,2–97,3) |
| MinorGC n · Ø (ms) | 189 · 0,35 (0,33–0,36) |
| MajorGC n · Max (ms) | 3 · 17,1 (16,6–20,1) |
| Frames mit ≥ 2 Ticks | 1 (1–2) |
| GPU-Warte/Rest Ø / p95 / Max (ms) | 15,7 / 20,9 / 76,5 (54,9–90,0) |

---

## 5. Ursachenrangfolge der Bilder > 25 ms (Hardware, Minute 20–22)

Klassifikation des Werkzeugs nach größtem Anteil je Ruckler-Frame (Frame-Abstand > 25 ms, 3 Läufe je Seed summiert):

| Stand · Modus | Seed | Frames > 25 ms | > 50 | > 100 | Primärursache |
|---|---:|---:|---:|---:|---|
| main · 3d | 7 | 11 | 6 | 6 | Rendering (CPU) 8 (72,7 %), GPU-/Compositor-Stau 3 (27,3 %) |
| main · 3d | 3 | 18 | 9 | 6 | Rendering (CPU) 15 (83,3 %), GPU-/Compositor-Stau 3 (16,7 %) |
| main · 3d | 11 | 24 | 3 | 1 | Rendering (CPU) 21 (87,5 %), GPU-/Compositor-Stau 3 (12,5 %) |
| main · strategic | 7 | 3 | 3 | 0 | Sonstige/Compositor 3 (100 %) |
| Integration · 3d | 7 | 13 | 6 | 4 | Rendering (CPU) 9 (69,2 %), GPU 3, Sonstige 1 |
| Integration · 3d | 3 | 18 | 9 | 9 | Rendering (CPU) 15 (83,3 %), GPU 3 |
| Integration · 3d | 11 | 37 | 4 | 0 | Rendering (CPU) 31 (83,8 %), GPU 3, Sonstige 2, KI 1 |
| Integration · strategic | 7 | 4 | 4 | 0 | Sonstige/Compositor 4 (100 %) |

Koinzidenz in den > 25-ms-Frames (main): KI-Denkschritt beteiligt 3 / 6 / 7 (Seed 7/3/11, zusammen 16 von 53 = 30 %),
davon immer Stadt-KI; Nachhol-Ticks ≥ 2: 0 / 3 / 0; **GC ≥ 1 ms: 0 / 0 / 0**; `staticCache`-Neuaufbau: 5 / 6 / 6;
Rendering-CPU > 10 ms: 8 / 15 / 21; Arbeit > 15 ms: 8 / 15 / 21. In `strategic` ist an keinem > 25-ms-Frame KI, GC,
Simulation oder Rendering beteiligt (Arbeit > 15 ms: 0).

### 5.1 Rangfolge auf dieser Hardware (main, 3d, 53 Frames > 25 ms über Seeds 7/3/11)

1. **Rendering auf dem Hauptthread – 44 von 53 Frames (83 %).** Drei Auslöser:
   - **Einmaliger Erstnutzungs-/Upload-Stall in `renderer.render`:** reproduzierbar bei Spielzeit ≈ 21,0 min (Seed 7) bzw.
     20,8 und 21,0 min (Seed 3) in allen 3 Läufen je Seed, Dauer **492–550 ms** (Seed 11: 0). Der gesamte Frame steckt in
     `renderer.render` (`renderMs` = 550 ms, `ways3d` 25–27 ms, `staticCache` 2–5 ms, KI 6–9 ms). Gleiche Spielzeiten in
     `main` und Integration und in allen Läufen → simulationsgetrieben (vermutlich erste Nutzung eines neuen Modells/Materials:
     Shader-Compile/Textur-Upload im D3D11-Treiber), kein Timer. Danach folgt 0,24 min später ein 111 ms-Frame mit nur 5–6 ms
     Arbeit (GPU-/Compositor-Stall).
   - **`ways3d.update()`-Spitzen 25–31 ms** (Straßen-/Gleisbau im 8-s-Takt der Stadt-KI): Frames 27–42 ms, in Seed 11 der
     häufigste > 25-ms-Auslöser (häufig zusammen mit `staticCache`-Town-Neuaufbau 2–5 ms und Stadt-KI 4–7 ms).
   - **`staticCache`-Neuaufbauten** (Town bis 12–15 ms, 127–158× je 120 s) treten fast immer im selben Frame wie die
     Rendering-Spitze auf (Koinzidenz 5–6 je Seed), sind aber nur in einem Teil der Fälle der größte Posten.
2. **GPU-/Compositor-Wartezeit – 9 von 53 Frames (17 %).** Frame-Abstand 76–118 ms bei nur 5–8 ms CPU-Arbeit (3× je Seed,
   reproduzierbar 0,24 min nach dem großen Rendering-Stall). Keine JS-Ursache; Treiber-/Compositor-Stall.
3. **KI (Stadt-KI, Armee) – 0 % primär, aber an 30 % der > 25-ms-Frames beteiligt.** Stadt-KI erreicht je Aufruf Ø 1,5–3,9 ms,
   p95 4,6–9,6 ms, Max 7,1–14,1 ms; Armee Ø 1,0 ms, Max 3,0–4,0 ms; Lagebild 0,09–0,11 ms; Strategie 0,01 ms. **KI-Tick und
   teures Bild treffen zusammen** (16 von 53 Frames), aber die KI liefert dabei nur 3–9 ms und ist nie der Auslöser.
   **KI-Tick und GC treffen nicht zusammen** (GC-Überlappung 0 Frames).
4. **Nachgeholte Simulationsticks (`steps ≥ 2`) – 3 Frames (Seed 3), 1–2 Frames je Lauf auch in Seed 7/11, keine eigene
   Ursache:** Sie treten unmittelbar nach dem 500-ms-Stall auf (`steps = 5`, Frame 41 ms) und sind dessen Folge.
5. **Simulation (`game.update` inkl. `fog.update`) – 0 % primär.** Aktiv Ø 2,4–2,6 ms, p95 4,0 ms, Max 11,6–19,1 ms; Nebel
   Ø 0,09 ms, Max 2,8–3,6 ms. Selbst ohne Rendering (`strategic`) bleibt die CPU-Arbeit bei Ø 0,96 ms und Max 11,9 ms.
6. **Garbage Collection – 0 Frames, kein Verstärker.** 836–862 MinorGCs (Ø 0,36 ms, Max 0,8–1,0 ms) und 5–7 MajorGCs
   (Ø 3,9–4,4 ms, Max 5,0–6,1 ms) je 120 s; GC gesamt 322–339 ms (0,27 % der Zeit). Anders als im Container (dort MajorGC
   11–30 ms) sind MajorGCs auf dieser Hardware nie über 6,1 ms – kein > 25-ms-Frame fällt mit GC zusammen.
7. **HUD/Minimap:** HUD Ø 0,05–0,06 ms (Max 1,0 ms), Minimap Ø 0,16–0,18 ms – unbeteiligt.

**Antwort auf die zentrale Frage:** Bilder > 25 ms verursacht auf RTX 4070 Ti Super + Ryzen 7 7700X zu 83 % der 3D-Renderpfad
auf dem Hauptthread (einmaliger 0,5-s-Erstnutzungsstall in `renderer.render`, `ways3d`-Spitzen von 25–31 ms, `staticCache`),
zu 17 % ein GPU-/Compositor-Stall; KI und GC treffen nicht als Ursache zu (KI nur als Koinzidenz mit 3–9 ms Eigenanteil,
GC in keinem Fall). Der Vergleich mit `strategic` (0 Frames mit Arbeit > 25 ms) belegt, dass die CPU-Simulation allein auf
dieser Hardware nicht ruckelt – anders als im Container-Bericht `Bild.md`, wo `game.update`/`aiCity` dominierten.

---

## 6. Vergleich main → Integration (Median der 3 Läufe, Veränderung in %)

Als Effekt gewertet nur, wenn der Median außerhalb der Streuung (min–max) der 3 Läufe liegt (Spalte „Streuung“: „überlappt“
= kein Effekt).

### 3d · Seed 7

| Kennzahl | main | Integration | Δ | Streuung |
|---|---:|---:|---:|---|
| FPS | 59,7 | 59,7 | 0,0 % | überlappt |
| Bildabstand Ø / Max (ms) | 16,8 / 555,9 | 16,7 / 521,3 | −0,0 % / −6,2 % | Ø überlappt / Max getrennt |
| Bilder > 25 ms je min | 2,0 (1,5–2,0) | 2,0 (2,0–2,5) | 0,0 % | überlappt |
| CPU-Arbeit je Bild Ø (ms) | 6,06 (5,93–6,12) | 5,58 (5,45–5,77) | **−7,9 %** | getrennt |
| CPU-Arbeit p95 (ms) | 8,6 (8,5–8,7) | 8,1 (7,9–8,3) | **−5,8 %** | getrennt |
| Rendering (CPU) Ø (ms) | 5,18 (5,06–5,25) | 4,79 (4,67–4,97) | **−7,5 %** | getrennt |
| · renderer.render Ø (ms) | 4,90 | 4,55 | **−7,0 %** | getrennt |
| Ebene Boden / Gelände Ø (ms) | 1,07 / 0,78 | 0,97 / 0,65 | **−8,7 % / −16,4 %** | getrennt |
| Ebene Schilder / Effekte Ø (ms) | 0,32 / 0,16 | 0,31 / 0,15 | −4,0 % / −7,5 % | getrennt |
| Ebene Objekte Ø (ms) | 2,01 | 1,98 | −1,4 % | überlappt |
| · ways3d Max / staticCache Max (ms) | 26,9 / 5,0 | 25,8 / 5,2 | −4,1 % / +4,0 % | getrennt / überlappt |
| Stadt-KI Ø / p95 / Max (ms) | 1,74 / 5,0 / 7,1 | 1,11 / 2,7 / 3,6 | **−36,1 % / −46,0 % / −49,3 %** | getrennt |
| Armee Ø (ms) | 1,02 | 0,88 | **−14,3 %** | getrennt |
| Lagebild / Strategie Ø (ms) | 0,105 / 0,007 | 0,084 / 0,003 | −20,1 % / −62,7 % | getrennt (beide sehr klein) |
| Simulation Ø je Bild (ms) | 0,87 | 0,79 | **−9,4 %** | getrennt |
| Simulation aktiv Ø / p95 (ms) | 2,62 / 4,0 | 2,37 / 3,6 | **−9,4 % / −10,0 %** | getrennt |
| Simulation Max (ms) | 11,6 | 9,4 | −19,0 % | getrennt |
| HUD Ø (ms) | 0,06 | 0,03 | **−42,5 %** | getrennt |
| GC gesamt (ms) / MajorGC n | 322,4 / 7 | 317,9 / 5 | **−1,4 % / −29 %** | getrennt |
| GPU-Warte/Rest Ø (ms) | 10,7 | 11,2 | +4,4 % | getrennt (Gegenrichtung: weniger JS → mehr Wartezeit) |
| Frames mit ≥ 2 Ticks | 2 | 2 | 0 % | überlappt |

### 3d · Seed 3

| Kennzahl | main | Integration | Δ | Streuung |
|---|---:|---:|---:|---|
| FPS / Bildabstand Ø / Max (ms) | 59,5 / 16,8 / 493,5 | 59,5 / 16,8 / 493,3 | 0 / 0 / −0,0 % | überlappt |
| Bilder > 25 ms je min | 3,0 | 3,0 | 0 % | überlappt |
| CPU-Arbeit Ø (ms) | 5,42 (5,39–5,84) | 5,50 (5,33–5,74) | +1,4 % | überlappt |
| Rendering Ø (ms) | 4,61 (4,58–4,99) | 4,68 (4,53–4,91) | +1,5 % | überlappt |
| Stadt-KI Ø (ms) | 3,92 (3,84–4,01) | 3,70 (3,60–3,73) | **−5,6 %** | getrennt (p95/Max überlappen) |
| Stadt-KI p95 / Max (ms) | 9,6 / 11,6 | 10,3 / 11,2 | +7,3 % / −3,4 % | überlappt |
| Simulation aktiv Ø (ms) | 2,44 | 2,45 | +0,5 % | überlappt |
| HUD Ø (ms) | 0,05 | 0,03 | **−39,8 %** | getrennt |
| GC gesamt / MajorGC n | 324,9 / 5 | 327,6 / 4 | +0,8 % / −20 % | überlappt |
| GPU-Warte/Rest Max (ms) | 90,7 (77,7–92,0) | 106,0 (103,4–106,3) | +16,9 % | getrennt (einmaliger GPU-Stall) |

### 3d · Seed 11

| Kennzahl | main | Integration | Δ | Streuung |
|---|---:|---:|---:|---|
| FPS / Bildabstand Ø (ms) | 59,9 / 16,7 | 59,9 / 16,7 | 0 % | überlappt |
| Bildabstand Max (ms) | 90,3 (76,4–104,2) | 97,0 (90,4–97,3) | +7,4 % | überlappt |
| Bilder > 25 ms je min | 4,0 (4,0–4,0) | 5,0 (4,0–9,5) | +25 % | überlappt (Lauf 2 = 9,5 mit HUD-Fehler) |
| CPU-Arbeit Ø (ms) | 5,49 (5,45–5,80) | 5,46 (5,36–5,79) | −0,5 % | überlappt |
| Rendering Ø (ms) | 4,68 (4,64–4,97) | 4,67 (4,53–4,98) | −0,2 % | überlappt |
| Stadt-KI Ø (ms) | 1,51 (1,47–1,55) | 1,16 (1,11–1,25) | **−23,5 %** | getrennt (Max 14,1 → 13,4 überlappt) |
| Armee Ø (ms) | 0,99 | 0,92 | −6,7 % | überlappt |
| Simulation aktiv Ø / Max (ms) | 2,44 / 19,1 | 2,38 / 16,9 | −2,6 % / −11,5 % | Max überlappt |
| ways3d Max / staticCache Max (ms) | 25,5 / 14,8 | 29,7 / 15,1 | +16,5 % / +2,2 % | überlappt |
| HUD Ø (ms) | 0,05 | 0,03 | **−39,4 %** | getrennt |
| GC gesamt / MajorGC n | 339,0 / 6 | 336,9 / 6 | −0,6 % / 0 % | überlappt |

### strategic · Seed 7

| Kennzahl | main | Integration | Δ | Streuung |
|---|---:|---:|---:|---|
| FPS / Bildabstand Ø (ms) | 60,0 / 16,7 | 60,0 / 16,7 | 0 % | überlappt |
| Bilder > 25 ms je min | 0,5 | 0,5 | 0 % | überlappt |
| CPU-Arbeit Ø (ms) | 0,96 (0,95–0,96) | 0,95 (0,90–1,00) | −1,4 % | überlappt |
| Rendering (CPU) Ø (ms) | 0,18 | 0,17 | **−9,3 %** | getrennt |
| Stadt-KI Ø / Max (ms) | 1,50 / 7,2 | 1,04 / 3,7 | **−30,5 % / −48,6 %** | getrennt |
| Armee Ø (ms) | 0,89 | 0,83 | −6,0 % | getrennt |
| Simulation aktiv Ø / Max (ms) | 2,33 / 11,8 | 2,34 / 7,5 | +0,5 % / **−36,4 %** | Max getrennt |
| HUD Ø (ms) | 0,05 | 0,03 | **−40,8 %** | getrennt |
| **GC gesamt (ms je 120 s)** | 49,7 (47,3–50,4) | 89,8 (86,2–97,3) | **+80,7 %** | getrennt |
| **MinorGC n** | 93 | 189 | **+103 %** | getrennt |
| **MajorGC n · Max (ms)** | 2 · 4,0 (4,0–4,7) | 3 · 17,1 (16,6–20,1) | **+50 % · +325 %** | getrennt |
| GPU-Warte/Rest Max (ms) | 87,7 | 76,5 | −12,8 % | überlappt |

**Fazit Vergleich:** Die Integration senkt die CPU-Last im 3D-Betrieb reproduzierbar (Seed 7: Arbeit −7,9 %, Stadt-KI −36 %,
Simulation −9,4 %, HUD −42 %, MajorGC −29 %; Seed 11: Stadt-KI −23,5 %; Seed 3: nur kleiner KI-Effekt). Die **Bilder > 25 ms
werden davon nicht besser**: der 0,5-s-Erstnutzungsstall in `renderer.render` und die `ways3d`-Spitzen bleiben in allen Seeds
(Seed 7 Max 555,9 → 521,3 ms, Seed 3 unverändert ~493 ms). Außerhalb der Streuung verschlechtert sich in `strategic` die
GC-Seite deutlich (doppelte MinorGC-Anzahl, MajorGC Max 4,0 → 17,1 ms, GC gesamt +81 %). Da der 3D-Pfad ~840 GC-Ereignisse
je 120 s hat (unverändert), fällt die zusätzliche Allokation nur dort auf, wo sonst fast nichts allokiert wird.

---

## 7. Nicht ausgeführte Prüfungen und Einschränkungen (transparent)

1. **Kein GPU-Timer-Query:** Die GPU-Zeit je Renderpass ist nicht getrennt messbar; „GPU-Warte/Rest“ ist die Zeit zwischen
   JS-Ende und nächstem `rAF` (inkl. VSync). Die 492–550-ms-Spitze in `renderer.render` ist deshalb als Render-/Upload-/Treiber-
   Stall auf dem Hauptthread belegt, die genaue Ursache im Treiber (Shader-Compile vs. Textur-Upload) nicht isoliert.
2. **Nur Messfenster Minute 20–22 (120 s), nicht 10 Minuten durchgehend und nicht Minute 25/29:** Aussagen gelten für den
   Beginn des Belastungsabschnitts; Spätspitzen (z. B. `aiCity` bei Minute 28–29 aus `Bild.md`) sind nicht erfasst.
   Auf dieser Hardware ist die CPU-Last in Minute 20–22 so niedrig, dass auch spätere Fenster voraussichtlich unter dem
   Budget bleiben, belegt ist es nicht.
3. **Nur ein Desktop-System:** Windows 11, Ryzen 7 7700X, RTX 4070 Ti SUPER, 143-Hz-Bildschirm, Chromium 160. Keine Tablets/
   Telefone, kein AMD-GPU-Pfad, kein Linux-Firefox.
4. **GPU-/Compositor-Stalls 76–118 ms** sind nicht weiter aufgeschlüsselt (Treiber, DWM, Energiesparwechsel des Bildschirms
   nicht unterscheidbar; Energieschema war „Höchstleistung“, Fenster sichtbar).
5. **Integration 3d Seed 11 Lauf 2:** ein Browserfehler `TypeError: Cannot convert undefined or null to object` in
   `Hud.worksInfo` (`js/ui/hud/info.js:123`, aufgerufen über `houseInfo`/`unitInfo`/`updateSelection`/`Hud.update`). Der Lauf
   hat dadurch 19 statt 8–10 Bilder > 25 ms (9,5/min) und ist als Ausreißer gekennzeichnet; der Fehler liegt im
   Integrationsstand, nicht in `main`, und wurde nicht behoben (Spielcode außerhalb dieses Pakets).
6. **`npm run test:quick` unter Windows:** 8 Formtests rot (CLAUDE.md/PRD/feature-landkarte über Größenlimits,
   Symbol-Index und PRD-Tabellen veraltet) – reiner CRLF-Checkout-Effekt unter Windows (Dateigrößen und Textvergleiche mit
   `\r\n`); unter Linux ist `main` grün. Nicht behoben (außerhalb des Pakets). Eigener Test `test/ki-frames.test.js` grün.
7. **Modi `3d-cpu`, `combo`, `suite` nicht erhoben:** auf Hardware-WebGL nicht nötig; die Container-Baseline steht in `Bild.md`.

**Empfehlung:** Auf echter Hardware sind die verbleibenden > 25-ms-Bilder fast ausschließlich 3D-Render-/GPU-Stalls
(Erstnutzung neuer Modelle/Materialien in `renderer.render`, `ways3d.update`-Spitzen, `staticCache`-Neuaufbauten). Sinnvolle
nächste Schritte (eigenes Paket, nicht Teil dieses Auftrags): (a) Shader/Materialien und Texturen vor Spielstart vorwärmen
(`renderer.compile`/Vorschau-Upload), damit der einmalige ~0,5-s-Stall bei Minute 21 entfällt; (b) `ways3d.update()` je Frame
auf eine Kachel begrenzen und `staticCache` feiner invalidieren; (c) im Integrationsstand die zusätzliche Allokation im
`strategic`-Pfad (GC +81 %) prüfen; (d) den HUD-Fehler in `js/ui/hud/info.js` (`worksInfo`) beheben.
