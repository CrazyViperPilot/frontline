# Arbeitspaket „Bild“ – Reproduzierbare Framezeit- und Ruckler-Untersuchung (Minute 20–30)

> Ergebnisbericht zum Arbeitspaket **„Bild“** (Branch `perf/bild`, Stand gegen `main` `c27e860`, v5.448+, gemessen am 2026-12-16).
> Hinweis: Die übergeordnete Plan-Datei `docs/superpowers/plans/ki-performance.md` war im aktuellen Stand von `origin/main` noch nicht eingecheckt; alle Vorgaben wurden vollständig aus dem Auftrag übernommen. Die zentrale Statustabelle wurde nicht bearbeitet; produktiver Spielcode (`js/main.js`, `js/core/loop.js`, `js/ui/perfmeter.js`, `js/render3d/*`) und bestehende Messwerkzeuge (`tools/smoke.mjs`, `tools/bench3d.mjs`, `tools/f6-cityperf.mjs`, `tools/f6-simbench.mjs`) blieben unverändert.

---

## 1. Kurzfassung (Executive Summary)

1. **Warum es ab Spielminute 20 ruckelt (auch auf starker GPU wie RTX 4070 Ti Super):**
   - Die normale Simulation (`game.update`) wächst im 4-KI-Belastungstest (`?stress=20&perf=1`) mit der Stadtgröße (2 290 → 2 989 Stadtzellen zwischen Minute 20 und 30) auf **7,9 → 9,2 ms Mittelwert** (p95 **12,2 → 13,7 ms**, p99 **15,9 → 17,9 ms**, Max **35,2 ms** auf der Container-CPU) und verbraucht damit bereits einen großen Teil des 16,7-ms-Framebudgets.
   - Auf dieses schmale Restbudget treffen regelmäßig **KI-Denkschritte** (alle 0,5 s über die 4 versetzten KIs) und insbesondere **`aiCity`-Ausbauschritte** (alle ~2,0 s über die 4 KIs): `aiCity`-Phasen erreichen reproduzierbar **18–25 ms (p95/p99)** und Einzelspitzen bis **52,5 ms (Seed 7)**, **80,2 ms (Seed 3)** und **120,6 ms (Seed 11)**.
   - Im durchgehenden 10-Minuten-Echtzeitlauf bei echten 60 Hz auf Referenz-Seed 7 (`strategic`, 35 489 Frames ohne Software-WebGL-Verfälschung) fallen **88,5 % aller Frames mit > 25 ms Hauptthread-Arbeit** auf einen KI-Denkschritt und **67,3 % auf `aiCity`**. Zwischen Min 20–25 und Min 25–30 steigen die Frames > 16,7 ms Hauptthread-Arbeit um **+63 %** (239 → 389 je 5 min).
2. **Zweite, bisher nicht isolierte CPU-Engstelle im 3D-Renderpfad:**
   - Selbst ohne WebGL-Rasterung (`gl.render` abgeschaltet) kostet die CPU-Vorbereitung von `Renderer3D` + `Minimap` + `HUD` in Spielminute 20–30 dauerhaft **10,8–12,5 ms je Frame** (p95 **14,1–15,7 ms**). Größter Dauerposten ist `Boden` (`isoGround` → `drawCityGround` malt alle sichtbaren Grundstücke der ~2 300–3 000 Stadtzellen jeden Frame neu auf die 2D-`decalCanvas`: **3,4–3,6 ms/Frame**).
   - Zusätzlich treten ab Minute 25 im 8-Sekunden-Takt (synchron zu `CITY.ai.interval.normal = 8 s`) **`ways3d.update()`-Spitzen von 80–96 ms** auf, wenn Stadtstraßen/-gleise im Sichtfeld geändert werden (`paint` + `gl.initTexture` + `blockMask` + `syncRails` über alle Stadtgleise der Karte). Ein Teil davon (`gl.initTexture`) ist unter Software-WebGL verstärkt, `syncRails`/`cityStreetStamp`/`blockMask` und `drawCityGround` belasten aber auch auf Hardware-GPU voll den Hauptthread.
   - Statische Cache-Neuaufbauten (`_rebuildStaticTown/Trees/Nature/Props`) feuern 29–46× je 25 s mit Einzelspitzen bis **14–38 ms**.
3. **Verstärker & Nebenursachen:**
   - **Nachgeholte Simulationsticks (`steps >= 2`):** Im stabilen 60-Hz-Lauf selten, aber nach jeder > 50–100-ms-Spitze sofort als Kaskade sichtbar (z. B. Seed 11 Lauf 2: 120,6 ms `aiCity` → 166,7 ms Frame → direkt im Folge-Frame `steps = 3` mit **+33,6 ms Extra-Simzeit** und 50 ms Folgeruckler). Unter Software-WebGL dauerhaft auf dem 0,25-s-Deckel (`steps = 5`).
   - **Nebel (`fog.update`):** Im Mittel 0,9–1,1 ms/Tick, erzeugt aber Einzelspitzen bis **20,9 ms** innerhalb von `game.update`. `fog[0].revealAll()` (`js/main.js`) ist mit **0,01 ms** vernachlässigbar.
   - **Garbage Collection & Speicher:** Kein unbegrenztes Speicherleck in Minute 20–30 (CDP-Heap sägezahnförmig stabil zwischen 40 und 70 MB, WebGL-Geometrien 191–221 / Texturen 45–47 konstant). MinorGCs sind kurz (Ø 1,5–2,3 ms), **MajorGCs** dauern jedoch **11–30 ms** (~alle 18 s) und 3D-Rendering vervierfacht die GC-Frequenz (~0,8/s → ~3,5/s).
   - **HUD-DOM-Arbeit:** `hud.update()` erzeugt ~3 800 Layouts und ~6 500–7 000 Style-Recalcs je 5 Minuten (~12,7 Layouts/s, Spitzen bis 8,2 ms), u. a. durch periodisches `innerHTML`-Neuschreiben.
4. **Hardware- vs. Software-WebGL:**
   - Diese VM hat **keine GPU** (`/dev/dri` fehlt; Chromium nutzt **Software-WebGL / SwiftShader**). Im unveränderten 3D-Modus staut SwiftShader die Bildrate auf **0,3–0,4 FPS** (~2 700–4 000 ms/Frame bei Detail/Schatten Hoch; ~1 430 ms bei Detail Niedrig/Schatten Aus).
   - Echte GPU-Framezeiten auf Hardware-WebGL (RTX 4070 Ti Super, iPad, Android) können hier **nicht** gemessen werden und müssen mit demselben Werkzeug (`tools/ki-frames.mjs --mode 3d`) auf einem Zielgerät mit GPU erhoben werden.

---

## 2. Untersuchte Komponenten & Einordnung früherer QA-Befunde

Geprüft wurden:
- [`js/core/loop.js`](../../../js/core/loop.js): Feste Simulationsschrittweite (`step = 0,05 s`, 20 Hz), `elapsed = Math.min((now - last) / 1000, 0.25)`, `MAX_STEPS = 10` (effektiv bis 5 Ticks bei 1× Tempo nach einem > 250-ms-Hänger), vorhandener Messhaken `loop.onFrame({ now, simMs, steps, renderMs, renderErrors })`.
- [`js/main.js`](../../../js/main.js): `startStress()` (`?stress=N` bis 30 min, 4 KIs `normal`, Eroberung, Fluss, Forschung, `weather: 'off'`, `mood: 'off'`, `revealAll: true`, Kamera auf Hauptstadt Blau Zoom 1), `attachPerf()` bindet `PerfMeter` an `renderer.perf` und `loop.onFrame`, `update(dt)` ruft `for (const a of ai) a.update(dt)`, `game.update(dt)` und `if (reveal) game.fog[HUMAN].revealAll()`.
- [`js/ui/perfmeter.js`](../../../js/ui/perfmeter.js): 2-Sekunden-Fenster, misst `gap`, `sim`, `steps`, `render`, alle `ISO_PASSES`-Ebenen und den Rest als `Minimap, HUD`; `PerfPanel` aktualisiert `<pre class="perf">` alle 250 ms.
- [`js/render3d/renderer3d.js`](../../../js/render3d/renderer3d.js), [`js/render3d/ways3d.js`](../../../js/render3d/ways3d.js), [`js/render3d/grass3d.js`](../../../js/render3d/grass3d.js), [`js/render/layers/isoview.js`](../../../js/render/layers/isoview.js), [`js/render/citylayer.js`](../../../js/render/citylayer.js), [`js/render/minimap.js`](../../../js/render/minimap.js), [`js/ui/hud/core.js`](../../../js/ui/hud/core.js), [`js/ui/hud/top.js`](../../../js/ui/hud/top.js).
- Bestehende Werkzeuge: [`tools/smoke.mjs`](../../../tools/smoke.mjs) (`openGame`, `serve`, `DEVICES`, `measureFps`), [`tools/smoke-3d.mjs`](../../../tools/smoke-3d.mjs), [`tools/bench3d.mjs`](../../../tools/bench3d.mjs), [`tools/f6-cityperf.mjs`](../../../tools/f6-cityperf.mjs), [`tools/f6-simbench.mjs`](../../../tools/f6-simbench.mjs).
- Bisherige QA-Messungen ([`frontline6immersion.md`](../frontline6immersion.md) §CITYPERF, §QA Befund 5 & [`docs/prd/ideen.md`](../../prd/ideen.md)):
  - QA (Desktop RTX 4070 Ti Super, `?stress=1&perf=1`) berichtete Ruckler ab ~Minute 20 und stellte in Node nach: Spielschritt Ø 2,7 ms (Min 5) → 5,5 ms (Min 29), Spitzen > 16,7 ms ab Minute 19 häufiger beim Zusammentreffen von KI-Denkschritt (11–25 ms) und Spielschritt (5–9 ms).
  - CITYPERF senkte die reproduzierbaren `aiCity`-Spitzen in Minute 0–10 auf Seed 7 von 34,1 auf 13,0 ms – **unsere Browser-Messung zeigt nun, dass in Minute 20–30 bei 2 300–3 000 Stadtzellen neue `aiCity`-Spitzen von 18–58 ms (Seed 7), 35–80 ms (Seed 3) und bis 121 ms (Seed 11) entstehen** und im Browser zusätzlich `game.update` (inkl. `fog.update`) sowie 3D-CPU-Kosten (`drawCityGround`, `ways3d`, `staticCache`) hinzukommen.

---

## 3. Testumgebung, Methodik & Messwerkzeug (`tools/ki-frames.mjs`)

### 3.1 System- und WebGL-Umgebung (Container)

| Merkmal | Wert |
|---|---|
| Betriebssystem / Kernel | Linux x86_64 (Ubuntu DevBox) |
| CPU | 4 × Intel Xeon @ 2,30 GHz |
| Node.js | `v22.23.5` |
| Browser | Playwright Chromium (`chromium-1255`), 1280 × 800, DPR 1, `device=desktop` |
| WebGL-Kontext | `WebGL 2.0 (OpenGL ES 3.0 Chromium)` |
| WebGL-Renderer | `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` |
| WebGL-Klassifikation | **Software-WebGL (kein `/dev/dri`, keine Hardware-GPU)** |
| Grafik-Standard (`device=desktop`) | `detail=high`, `shadows=high`, `maxFps=60`, `dpr=1`, Canvas `1280×800` |

### 3.2 Eigenständiges Messwerkzeug: `tools/ki-frames.mjs`

[`tools/ki-frames.mjs`](../../../tools/ki-frames.mjs) ist vollständig eigenständig, ändert keinen produktiven Spielcode und baut auf vorhandenen Bausteinen auf:
- **Start & Server:** nutzt `openGame` aus [`tools/smoke.mjs`](../../../tools/smoke.mjs) mit `?debug=1&seed=<S>&device=desktop&stress=20&perf=1` (`start: false`, da `?stress=` direkt vorspult; `debug=1` schaltet nur `window.__frontline.session()` frei und ändert die Simulation nicht).
- **Vorhandener Haken:** erweitert zur Laufzeit im Testbrowser ausschließlich `session.loop.onFrame` (der ursprüngliche `PerfMeter`/`PerfPanel`-Callback läuft unverändert weiter) und liest die Ebenen aus `session.renderer.perf`.
- **Kausale Frame-Zuordnung:** Für jeden Frame `i` wird `frameSpan = frames[i+1].now - frames[i].now` als die durch Frame `i` (`simMs`, `renderMs`, ggf. GC/Compositor) verursachte reale Frame-Dauer ausgewertet.
- **Temporäre Browser-Instrumentierung (nur im Testbrowser):** trennt `simMs` in `ai[0..3].update` (samt Unterteilung von `think()` in `aiCity`-Phase, `snapshot`, `strategize`, `army`), `game.update` (samt `fog.update`, `cleanup`) und `fog[0].revealAll()`; trennt `renderMs` in `renderer.render`, `PerfMeter`-Ebenen, `post3d.end`, `ways3d.update`, `_rebuildStatic{Town,Trees,Nature,Props}`, `minimap.render` und `hud.update`.
- **GC & Speicher über CDP:** `Tracing` (`devtools.timeline`, `v8.gc`, `blink.user_timing`, zeitlich über `performance.mark('ki-frames-sync')` exakt auf `performance.now()` abgeglichen) erfasst jede `MinorGC` und `MajorGC` auf die Millisekunde genau; `Performance.getMetrics` liefert alle 5 s bytegenaue `JSHeapUsedSize`, `JSHeapTotalSize`, `Nodes`, `LayoutCount` und `RecalcStyleCount` (da `performance.memory` ohne `--enable-precise-memory-info` grob gerastert ist).
- **Drei klar getrennte Messmodi (`--mode`):**
  1. **`3d` (unverändert):** kompletter 3D-Renderpfad ohne Eingriff. Auf GPU-Rechnern = echte Hardware-WebGL-Messung; im Container = echte Software-WebGL-Messung (SwiftShader).
  2. **`strategic` (unveränderte 60-Hz-Lagekarte):** schaltet auf die eingebaute Lagekarte (`minimap.strategic = true`), die WebGL planmäßig überspringt (`js/render/minimap.js`). Läuft im Container ohne jeden Eingriff bei **echten 60 Hz** – ideale Referenz für Simulation, KI, GC, Nachhol-Ticks und HUD/Minimap.
  3. **`3d-cpu` (Browser-3D-CPU-Pipeline):** setzt nur im Testbrowser `gl.render`/`clear`/`clearDepth` auf No-Op, sodass alle JS-/Canvas2D-/Three.js-CPU-Pfade (`isoGround`, `ways3d`, `isoItems`, `objects3d`, `staticCache`, `fx3d`, `Schilder`, `Minimap`, `HUD`) vollständig laufen. *Einschränkung:* `gl.initTexture` (Textur-Upload/Mipmaps) und die Chromium-Komposition der WebGL-Leinwand bleiben im Container softwarebasiert (~15–20 ms Compositor-Grundlast).
  4. **`suite`:** führt je getrenntem Browser-Start nacheinander `3d` (12 s, Min 20) sowie bei den Fenstern `20, 25, 29` je 25 s `strategic` und 25 s `3d-cpu` aus und misst beim Vorspulen zwischen den Fenstern jeden einzelnen Simulationstick mit.

### 3.3 Reproduzierbare Befehle

```sh
# Falls Playwright nicht lokal in node_modules liegt (z. B. Container-Umgebung):
# NODE_PATH=/tmp/pw-node voranstellen (Symlink auf das Playwright-Node-Paket).

# 1) Ausgangsszenario unverändert (auf GPU-Rechner = echte Hardware-WebGL-Messung; im Container = Software-WebGL)
node tools/ki-frames.mjs --seed 7 --stress 20 --mode 3d --duration 30 --json /tmp/ki-s7-3d.json

# 2) Referenz-Seed 7 sowie Kontroll-Seeds 3 und 11: je 3 getrennte Läufe (Suite Min 20, 25, 29)
for s in 7 3 11; do
  for r in 1 2 3; do
    node tools/ki-frames.mjs --seed $s --runs 1 --stress 20 --mode suite \
      --sw-sec 12 --windows 20,25,29 --duration 25 --json /tmp/seed${s}-r${r}.json
  done
done

# 3) Durchgehender 10-Minuten-Echtzeitlauf Min 20–30 bei echten 60 Hz (Referenz-Seed 7, unveränderte Lagekarte)
node tools/ki-frames.mjs --seed 7 --runs 1 --stress 20 --mode strategic --duration 300 --json /tmp/seed7-cont-20-25.json
node tools/ki-frames.mjs --seed 7 --runs 1 --stress 25 --mode strategic --duration 295 --json /tmp/seed7-cont-25-30.json

# 4) Deterministische 3D-Geometrie- und Upload-Baseline (Node, ohne Browser)
npm run bench3d -- --frames 30 --shadows high
npm run bench3d -- --scene stress --frames 30 --shadows mid --by
```

---

## 4. Messwerttabellen (Vorher-Baseline)

> **Hinweis zur Schwelle `> 16,7 ms` bei 60 Hz:** Ein sauberer 60-Hz-Takt beträgt `16,667 ms`. Durch die 0,1-ms-Quantisierung der Chromium-`rAF`-Zeitstempel wechseln fehlerfreie 60,0-FPS-Frames zwischen `16,6`, `16,7` und `16,8 ms`, weshalb rund 45–48 % völlig ruckelfreier 60-FPS-Frames formal über `16,7 ms` liegen. Deshalb weisen die Tabellen neben der exakten Schwelle `> 16,7 ms` zusätzlich **`> 20 ms`** (echter verpasster 60-Hz-VSync) sowie **`Arbeit (JS) > 16,7 ms`** (ohne VSync-Quantisierung) aus.

### 4.1 Unverändertes 3D im Container – Software-WebGL (SwiftShader, `?stress=20&perf=1`, Min 20)

Je Seed 3 getrennte Browser-Starts (12 s Messfenster nach Vorspulen auf Minute 20; 0 Browserfehler in allen 9 Läufen):

| Seed | Lauf | Vorspulen 20 min | FPS | Frame Ø (ms) | p95 (ms) | Max (ms) | Sim Ø / Max (ms) | Render-JS Ø / Max (ms) | Ticks/Frame Ø (Max) | WebGL Geos / Tex | Heap Start→Ende (MB) |
|---:|---:|---:|---:|---:|---:|---:|---|---|---:|---|---|
| **7** | 1 | 146,9 s | 0,34 | 2 962,4 | 2 966,5 | 2 999,9 | 40,9 / 48,2 | 64,4 / 80,8 | 5,00 (5) | 221 / 45 | 67,4 → 64,3 |
| **7** | 2 | 142,1 s | 0,34 | 2 912,4 | 2 916,6 | 2 933,2 | 45,9 / 66,9 | 64,0 / 79,7 | 5,00 (5) | 221 / 45 | 74,9 → 62,0 |
| **7** | 3 | 143,7 s | 0,35 | 2 874,9 | 2 883,2 | 2 966,5 | 45,7 / 55,5 | 61,1 / 72,9 | 5,00 (5) | 221 / 45 | 76,7 → 46,1 |
| **7 Ø** | **3×** | **144,2 s** | **0,34** | **2 916,5** | **2 922,1** | **2 999,9** | **44,2 / 66,9** | **63,2 / 80,8** | **5,00 (5)** | **221 / 45** | **64–77** |
| **3** | 1 | 148,2 s | 0,35 | 2 858,2 | 2 816,6 | 3 116,6 | 43,5 / 51,1 | 55,4 / 60,7 | 5,00 (5) | 191 / 45 | 47,4 → 52,2 |
| **3** | 2 | 145,1 s | 0,37 | 2 729,1 | 2 733,3 | 2 766,5 | 42,4 / 48,7 | 52,0 / 57,1 | 5,00 (5) | 191 / 45 | 47,4 → 52,4 |
| **3** | 3 | 144,4 s | 0,37 | 2 733,2 | 2 733,3 | 2 766,6 | 41,9 / 44,5 | 55,6 / 63,5 | 5,00 (5) | 191 / 45 | 49,8 → 55,5 |
| **3 Ø** | **3×** | **145,9 s** | **0,36** | **2 773,5** | **2 761,1** | **3 116,6** | **42,6 / 51,1** | **54,3 / 63,5** | **5,00 (5)** | **191 / 45** | **47–56** |
| **11** | 1 | 135,1 s | 0,35 | 2 837,4 | 2 850,0 | 2 866,5 | 43,9 / 56,3 | 61,5 / 77,8 | 5,00 (5) | 216 / 47 | 52,4 → 67,9 |
| **11** | 2 | 135,0 s | 0,36 | 2 774,9 | 2 766,6 | 2 833,2 | 45,2 / 57,6 | 66,7 / 87,3 | 5,00 (5) | 216 / 47 | 43,6 → 59,2 |
| **11** | 3 | 137,0 s | 0,30 | 3 366,5 | 3 716,6 | 4 033,1 | 52,5 / 99,3 | 74,2 / 108,1 | 5,00 (5) | 216 / 47 | 54,1 → 68,2 |
| **11 Ø** | **3×** | **135,7 s** | **0,34** | **2 992,9** | **3 111,1** | **4 033,1** | **47,2 / 99,3** | **67,5 / 108,1** | **5,00 (5)** | **216 / 47** | **44–68** |

- **Kontrolle `detail=low&shadows=off` (Seed 7, Min 20, Software-WebGL):** 5 Frames, Frame Ø **1 429,9 ms** (~0,70 FPS), Render-JS Ø **85,9 ms**, `steps = 5,00`. Selbst ohne Postprocessing und Schatten bleibt SwiftShader Faktor ~85× über 16,7 ms; 100 % der Frames überschreiten > 100 ms.
- **3D-Ebenen aus `PerfMeter` unter Software-WebGL (Mittel / Max über 3 Läufe, ms):**
  - Seed 7: `Objekte` **42,2 / 51,0** · `Boden` **5,8 / 21,8** · `Minimap, HUD` **5,2 / 9,4** · `Gelände` **5,2 / 17,0** · `Sortierung` **1,7 / 2,9** · `Schilder` **1,2 / 1,5** · `Effekte` **1,1 / 1,8** · Rest ≤ 0,2.
  - Seed 3: `Objekte` **37,0 / 42,7** · `Boden` **4,8 / 6,8** · `Minimap, HUD` **4,3 / 5,4** · `Gelände` **3,6 / 6,6** · `Sortierung` **1,8 / 3,9** · `Schilder` **1,1 / 1,3** · `Effekte` **1,1 / 1,4**.
  - Seed 11: `Objekte` **45,0 / 71,9** · `Minimap, HUD` **9,0 / 21,9** · `Boden` **4,3 / 7,3** · `Gelände` **4,0 / 5,8** · `Sortierung` **1,7 / 2,6** · `Schilder` **1,4 / 2,9** · `Effekte` **1,1 / 1,7**.
  - *Bewertung:* Die ~2 800 ms Diskrepanz zwischen JS-Zeit (~105 ms) und rAF-Abstand (~2 900 ms) entsteht vollständig im **asynchronen SwiftShader-GPU-Prozess** (Software-Rasterung von Schattenkarte, HDR-Postprocessing, Bloom, DoF, Shafts, FXAA).

---

### 4.2 Unveränderter 60-Hz-Browserbetrieb (`strategic`, Seeds 7, 3, 11 × je 3 Läufe, Min 20 / 25 / 29)

100 % unveränderter Spielcodepfad (Lagekarte ohne WebGL, je Fenster 25 s ≈ 1 490 Frames, 0 Browserfehler):

| Seed | Minute | FPS (3 Läufe · Ø) | Frame Ø / p95 / p99 (ms) | Frame Max (3 Läufe, ms) | Sim aktiv Ø / p95 (ms) | Sim Max (3 Läufe, ms) | Render Ø / Max (ms) | Frame > 25 / > 50 / > 100 ms (je Lauf) | Arbeit > 16,7 / > 25 ms (je Lauf) | Ticks ≥ 2 (je Lauf) |
|---:|---:|---|---:|---|---:|---|---:|---|---|---|
| **7** | 20 | 59,6 / 59,4 / 59,8 · **59,6** | 16,8 / 16,8 / 16,8 | 50,0 / 50,0 / 33,4 | 8,3 / 13,5 | 49,7 / 44,0 / 38,4 | 0,8 / 23,6 | 10·13·4 / 0·0·0 / 0·0·0 | 16·24·10 / 4·8·2 | 0 / 0 / 0 |
| **7** | 25 | 59,6 / 59,8 / 59,6 · **59,7** | 16,8 / 16,8 / 16,8 | 33,4 / 33,4 / 33,4 | 8,8 / 15,0 | 41,6 / 37,2 / 35,7 | 0,8 / 6,8 | 9·6·9 / 0·0·0 / 0·0·0 | 26·17·20 / 5·5·7 | 0 / 0 / 0 |
| **7** | 29 | 59,7 / 59,2 / 59,6 · **59,5** | 16,8 / 16,8 / 22,3 | 33,4 / 50,0 / 33,4 | 10,1 / 17,5 | 32,0 / 42,8 / 28,6 | 0,8 / 15,5 | 7·18·11 / 0·0·0 / 0·0·0 | 32·46·36 / 5·14·8 | 0 / 0 / 0 |
| **3** | 20 | 59,4 / 59,6 / 59,2 · **59,4** | 16,8 / 16,8 / 16,8 | **100,1** / 50,0 / 66,6 | 8,8 / 14,6 | **94,8** / 53,4 / 67,6 | 0,8 / 19,0 | 9·8·12 / 1·0·3 / 1·0·0 | 19·18·30 / 9·8·9 | **1** / 0 / 0 |
| **3** | 25 | 59,4 / 59,4 / 59,5 · **59,5** | 16,8 / 16,8 / 16,8 | 50,0 / **83,3** / 50,0 | 8,7 / 14,1 | 47,0 / **84,7** / 46,8 | 0,7 / 6,6 | 11·11·11 / 0·1·0 / 0·0·0 | 20·18·23 / 11·11·12 | 0 / 0 / 0 |
| **3** | 29 | 59,6 / 59,6 / 59,3 · **59,5** | 16,8 / 16,8 / 16,8 | 50,1 / 50,0 / 50,0 | 9,4 / 16,3 | 52,7 / 55,5 / 56,0 | 0,8 / 8,6 | 8·9·15 / 1·0·0 / 0·0·0 | 29·29·34 / 11·9·12 | 0 / 0 / 0 |
| **11** | 20 | 59,2 / 58,8 / 59,6 · **59,2** | 16,9 / 16,8 / 27,8 | 66,6 / **166,7** / 66,7 | 9,1 / 15,3 | 66,4 / **150,7** / 68,3 | 0,9 / 20,8 | 18·19·6 / 1·2·1 / 0·1·0 | 36·36·14 / 8·11·5 | 0 / **1** / 0 |
| **11** | 25 | 59,9 / 59,8 / 59,8 · **59,9** | 16,7 / 16,8 / 16,8 | 33,4 / 33,4 / 33,4 | 8,0 / 13,1 | 35,0 / 36,5 / 35,7 | 0,7 / 5,4 | 2·4·5 / 0·0·0 / 0·0·0 | 8·12·10 / 2·3·3 | 0 / 0 / 0 |
| **11** | 29 | 59,7 / 59,9 / 59,9 · **59,8** | 16,7 / 16,7 / 16,8 | 33,4 / 33,4 / 33,4 | 8,8 / 13,8 | 34,5 / 35,8 / 38,5 | 0,8 / 7,1 | 8·3·2 / 0·0·0 / 0·0·0 | 28·11·6 / 4·2·1 | 0 / 0 / 0 |

**Schlüsselbeobachtungen:**
- Selbst **komplett ohne 3D-Rendering** überschreitet die reine Simulation im Browser auf allen drei Seeds regelmäßig **33–100+ ms** (Seed 3 Lauf 1: **100,1 ms** / Sim 94,8 ms; Seed 11 Lauf 2: **166,7 ms** / Sim 150,7 ms mit direkter 3-Tick-Nachhol-Kaskade!).
- Auf **Seed 7** steigt die mittlere aktive Simulationszeit von 8,3 ms (Min 20) auf **10,1 ms (Min 29)** und p95 auf **17,5 ms** – damit liegt ab Minute 29 bereits jeder zwanzigste aktive Tick **allein ohne jedes Rendering** über 16,7 ms!
- Auf **Seed 3** ist die Stadt-KI besonders spitzenlastig (9–12 Frames > 25 ms je 25 s in allen drei Zeitfenstern, 5–9 davon direkt `KI (Stadt-KI)`).

---

### 4.3 Durchgehender 10-Minuten-Echtzeitlauf Spielminute 20–30 (Referenz-Seed 7, `strategic` 60 Hz)

Zwei nahtlose 5-Minuten-Blöcke (`?stress=20`, 300 s → 17 897 Frames; `?stress=25`, 295 s → 17 592 Frames; gesamt **35 489 Frames**, 11 914 Ticks):

| Spielmin. | Frames | FPS | Frame Ø / p95 / p99 / Max (ms) | Frame > 16,7 / > 20 / > 25 / > 50 / > 100 ms | Arbeit > 16,7 / > 25 / > 50 ms | Sim Ø / Max (ms) | KI Max (ms) | `game` Max (ms) | GC ges. (ms) |
|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|
| **20** | 3 447 | 59,7 | 16,7 / 16,8 / 16,8 / 50,0 | 1 346 / 14 / 14 / 0 / 0 | 35 / 9 / 0 | 2,8 / 43,7 | 35,1 | 24,0 | 115,1 |
| **21** | 3 563 | 59,4 | 16,8 / 16,8 / 16,8 / **83,2** | 1 561 / 33 / 33 / 2 / 0 | 63 / 16 / 1 | 3,1 / **70,7** | 45,7 | 35,2 | 121,4 |
| **22** | 3 586 | 59,8 | 16,7 / 16,8 / 16,8 / 33,4 | 1 800 / 14 / 14 / 0 / 0 | 37 / 8 / 0 | 2,7 / 35,4 | 26,5 | 23,9 | 123,1 |
| **23** | 3 561 | 59,4 | 16,8 / 16,8 / 33,3 / 50,0 | 1 827 / 38 / 38 / 0 / 0 | 59 / 22 / 1 | 3,0 / 49,5 | 33,8 | 26,6 | 123,4 |
| **24** | 3 583 | 59,7 | 16,7 / 16,8 / 16,8 / 33,5 | 1 798 / 17 / 17 / 0 / 0 | 42 / 12 / 0 | 2,8 / 38,2 | 28,0 | 25,5 | 109,4 |
| **25** | 3 425 | 59,4 | 16,8 / 16,8 / 16,8 / **66,7** | 1 379 / 34 / 34 / 1 / 0 | **98** / 20 / 1 | 3,4 / 46,8 | 29,6 | 28,2 | 127,2 |
| **26** | 3 574 | 59,6 | 16,8 / 16,8 / 16,8 / 50,0 | 1 798 / 25 / 25 / 0 / 0 | 67 / 20 / 0 | 3,2 / 43,9 | 32,2 | 23,9 | 114,8 |
| **27** | 3 578 | 59,6 | 16,8 / 16,8 / 16,8 / 50,0 | 1 802 / 21 / 21 / 0 / 0 | 77 / 17 / 0 | 3,3 / 46,5 | 31,8 | 23,6 | 121,8 |
| **28** | 3 583 | 59,7 | 16,7 / 16,8 / 16,8 / 33,5 | 1 832 / 17 / 17 / 0 / 0 | 60 / 14 / 0 | 3,3 / 35,4 | 23,9 | 30,0 | 104,9 |
| **29** | 3 431 | 59,5 | 16,8 / 16,8 / 16,8 / **66,7** | 1 709 / 25 / 25 / 1 / 0 | **87** / 17 / 1 | **3,5 / 69,4** | **59,9** | 27,6 | 111,9 |

**Vergleich Block 1 (Min 20–25) vs. Block 2 (Min 25–30) auf Seed 7 (Tick-Feinzerlegung):**

| Teilkosten (je Tick bzw. je Aufruf) | Min 20–25 (6 007 Ticks) Ø / p95 / p99 / Max | Min 25–30 (5 907 Ticks) Ø / p95 / p99 / Max | Trend |
|---|---|---|---|
| **Tick gesamt (`ai` + `game` + `reveal`)** | 8,48 / 14,4 / 23,9 / 70,6 ms | **9,88 / 16,4 / 26,9 / 69,4 ms** | **+16,6 % Ø** |
| Normale Simulation (`game.update`) | 7,90 / 12,2 / 15,9 / 35,2 ms | **9,21 / 13,7 / 17,9 / 30,0 ms** | **+16,6 % Ø** |
| darin `fog.update` | 0,86 / 1,7 / 7,3 / **20,9 ms** | **1,10** / 2,4 / 4,2 / **20,0 ms** | **+28,4 % Ø** |
| `fog[0].revealAll()` (`main.js`) | 0,01 / 0,1 / 0,1 / 0,7 ms | 0,01 / 0,1 / 0,1 / 0,3 ms | vernachlässigbar |
| `AI.think()` gesamt (601 / 591×, alle 0,5 s) | 5,57 / 18,6 / 27,0 / 45,7 ms | **6,54 / 20,5 / 27,7 / 59,9 ms** | **+17,3 % Ø** |
| darin `aiCity`-Phase (151 / 147×, alle ~2,0 s) | 6,21 / 18,6 / 24,1 / 27,0 ms | **6,99** / 18,1 / 20,5 / **52,5 ms** | Spitzen bis 52,5 ms |
| darin `snapshot()` (601 / 591×) | 0,39 / 0,7 / 1,2 / 4,2 ms | 0,42 / 0,7 / 0,9 / 2,9 ms | klein |
| darin `strategize()` (601 / 591×) | 0,02 / 0,1 / 0,3 / 0,6 ms | 0,03 / 0,2 / 0,4 / 0,8 ms | vernachlässigbar |
| darin Armee-Methoden (601 / 591×) | 3,52 / 7,4 / 9,8 / 18,7 ms | **4,27 / 8,5 / 10,5 / 16,5 ms** | **+21,5 % Ø** |
| Frames Arbeit > 16,7 ms / > 25 ms / > 50 ms | 239 (1,34 %) / 68 (0,38 %) / 2 | **389 (2,21 %) / 88 (0,50 %) / 2** | **+63 % / +29 %** |
| Frames `gap` > 25 ms / > 50 ms | 117 (0,65 %) / 2 | 122 (0,69 %) / 2 | ~24 Ruckler/min |

---

### 4.4 Minütliche Tick-Entwicklung Min 21–28 über alle 3 Seeds (Mittel über je 3 Läufe)

Erfasst im Browser während des lückenlosen Vorspulens zwischen den Echtzeitfenstern (1 200 Ticks je volle Spielminute × 3 Läufe):

| Seed | Min | Tick Ø (ms) | p95 (ms) | p99 (ms) | Max (3 Läufe, ms) | Ticks > 16,7 ms/min | Ticks > 25 ms/min | Ticks > 50 ms/min | `aiCity`-Phase Max (3×, ms) | `game` Max (3×, ms) | `fog` Max (3×, ms) |
|---:|---:|---:|---:|---:|---|---:|---:|---:|---|---|---|
| **7** | 21 | 7,55 | 12,93 | 19,87 | 35,0 / 35,1 / 34,8 | 21,7 | 6,0 | 0,0 | 18,4 / 17,9 / 18,8 | 26,0 / 22,1 / 16,4 | 11,3 / 14,0 / 9,3 |
| **7** | 23 | 7,48 | 13,00 | 22,03 | 38,7 / 57,6 / 37,1 | 22,7 | 10,3 | 0,3 | 17,4 / 25,2 / 17,2 | 17,4 / 20,3 / 29,8 | 10,1 / 11,6 / 12,7 |
| **7** | 26 | 8,23 | 14,03 | 23,53 | 38,7 / 47,5 / 49,6 | 32,0 | 11,7 | 0,0 | 21,6 / 20,3 / 26,4 | 26,2 / 17,1 / 37,8 | 8,5 / 8,4 / 10,1 |
| **7** | 28 | **8,84** | **15,10** | **26,27** | **78,1 / 61,8 / 63,1** | **41,3** | **14,7** | **1,0** | **58,0 / 45,7 / 47,6** | 36,0 / 32,0 / 21,8 | 18,0 / 11,1 / 13,8 |
| **3** | 21 | 7,25 | 12,87 | 32,17 | 49,0 / 48,5 / 52,5 | 30,0 | 16,7 | 0,7 | 38,9 / 36,7 / 38,1 | 29,6 / 18,3 / 34,2 | 9,0 / 9,5 / 14,0 |
| **3** | 24 | 7,42 | 12,90 | 35,57 | 48,4 / 58,4 / 50,0 | 29,3 | 21,0 | 0,3 | 31,5 / 33,9 / 36,2 | 17,8 / 19,4 / 18,4 | 8,0 / 10,3 / 9,8 |
| **3** | 26 | 8,32 | 14,27 | 35,27 | 51,8 / 57,4 / 47,0 | 35,0 | 19,7 | 1,3 | 40,5 / 39,5 / 35,8 | 32,7 / 23,5 / 23,6 | 11,1 / 10,0 / 10,3 |
| **3** | 28 | **8,35** | **14,23** | **37,23** | **58,3 / 54,5 / 50,1** | **35,3** | **20,7** | **1,7** | **42,2 / 39,1 / 34,9** | 22,2 / 19,3 / 21,5 | 10,6 / 11,1 / 9,4 |
| **11** | 21 | 7,52 | 13,60 | 18,93 | 42,1 / 35,3 / 43,4 | 23,7 | 6,3 | 0,0 | 21,1 / 15,0 / 25,4 | 24,4 / 25,4 / 21,5 | 12,3 / 10,5 / 8,9 |
| **11** | 24 | 7,08 | 11,63 | 22,97 | 36,3 / 36,0 / 46,3 | 20,0 | 11,0 | 0,0 | 18,4 / 18,8 / 27,3 | 19,5 / 23,5 / 21,3 | 9,9 / 14,7 / 8,0 |
| **11** | 26 | 7,45 | 12,30 | 19,73 | 36,6 / 51,8 / 57,9 | 18,3 | 6,3 | 0,7 | 17,7 / 33,2 / 32,8 | 21,3 / 24,5 / 19,8 | 10,9 / 15,4 / 9,8 |
| **11** | 28 | 7,65 | 12,67 | 21,10 | 30,6 / 31,7 / 34,9 | 20,3 | 7,3 | 0,0 | 15,0 / 14,1 / 14,3 | 17,3 / 30,9 / 20,5 | 10,3 / 20,4 / 11,1 |

- **Reproduzierbare Deterministik über Läufe hinweg:** Auf Seed 7 tritt der große `aiCity`-Ausbruch in Minute 28 in **allen 3 getrennten Läufen** auf (58,0 / 45,7 / 47,6 ms); auf Seed 3 liegt p99 durchgängig bei **31–37 ms** mit 15–21 Ticks > 25 ms/min in jedem einzelnen Lauf.

---

### 4.5 Browser-3D-CPU-Pipeline (`3d-cpu`, Seeds 7, 3, 11 × je 3 Läufe, Min 20 / 25 / 29)

Volle `Renderer3D`-JS/Canvas2D-Vorbereitung + Simulation + KI + HUD/Minimap (`gl.render`/`clear`/`clearDepth` No-Op im Testbrowser, je 25 s):

| Seed | Min | FPS (Ø 3×) | Frame Ø / p95 / p99 / Max (ms) | Sim ges. / aktiv Ø (ms) | Render-CPU Ø / p95 (ms) | Render Max (3×, ms) | `ways3d` Max (3×, ms) | `staticCache` Max (3×, ms) | Ticks/F Ø (≥2: 3×) | Arbeit > 16,7 / > 25 / > 50 / > 100 ms (Ø) |
|---:|---:|---:|---|---:|---:|---|---|---|---:|---:|
| **7** | 20 | 25,5 | 39,2 / 50,1 / 77,7 / 133,4 | 6,2 / 8,0 | 10,9 / 14,8 | 24,3 / 36,0 / 29,6 | 2,1 / 1,9 / 1,6 | 14,1 / 14,0 / 13,5 | 0,78 (1·12·1) | 342 / 35 / 2,3 / 0,0 |
| **7** | 25 | 23,7 | 42,2 / 50,1 / 72,3 / 166,7 | 7,2 / 8,6 | 11,7 / 15,1 | **106,0 / 95,9 / 107,0** | **90,0 / 82,3 / 94,1** | 16,1 / 18,2 / 13,2 | 0,84 (6·6·5) | 435 / 50 / 5,0 / 1,7 |
| **7** | 29 | 22,2 | 45,0 / 66,6 / 72,3 / 166,7 | 8,9 / 10,2 | 12,5 / 15,7 | **111,3 / 107,9 / 106,9** | **91,4 / 95,9 / 92,3** | 1,5 / 2,8 / 1,8 | 0,90 (9·12·6) | 488 / 84 / 4,7 / 2,3 |
| **3** | 20 | 26,2 | 38,1 / 50,1 / 72,3 / 116,6 | 6,2 / 8,2 | 10,9 / 14,1 | 38,6 / 32,7 / 44,5 | 1,3 / 2,9 / 1,1 | 17,0 / 13,8 / 13,5 | 0,76 (4·1·2) | 349 / 33 / 7,0 / 0,0 |
| **3** | 25 | 24,0 | 41,7 / 55,6 / 83,3 / 133,3 | 7,5 / 9,1 | 11,5 / 14,9 | **98,3 / 94,5 / 103,0** | **85,9 / 83,9 / 91,2** | **25,2 / 25,4 / 30,0** | 0,83 (7·6·12) | 442 / 51 / 5,7 / 1,0 |
| **3** | 29 | 23,0 | 43,5 / 61,1 / 77,8 / 133,3 | 7,9 / 9,2 | 12,1 / 15,0 | **96,8 / 99,7 / 96,7** | **86,1 / 85,2 / 84,7** | 7,6 / 6,6 / 2,0 | 0,87 (7·2·16) | 485 / 51 / 6,7 / 1,0 |
| **11** | 20 | 25,5 | 39,2 / 50,1 / 66,7 / 100,0 | 6,1 / 7,8 | 11,2 / 14,8 | 37,6 / 38,3 / 56,5 | 2,0 / 2,6 / 2,7 | **23,8 / 25,0 / 38,3** | 0,78 (2·3·1) | 339 / 37 / 2,3 / 0,0 |
| **11** | 25 | 24,2 | 41,4 / 50,1 / 66,7 / 133,3 | 6,8 / 8,3 | 11,3 / 14,3 | **97,0 / 94,6 / 93,1** | **84,8 / 81,4 / 83,3** | 2,2 / 2,1 / 2,3 | 0,83 (7·3·4) | 410 / 36 / 2,3 / 1,0 |
| **11** | 29 | 23,4 | 42,7 / 55,6 / 66,7 / 133,4 | 7,6 / 9,0 | 11,8 / 15,2 | **106,3 / 99,9 / 108,7** | **94,5 / 88,4 / 93,0** | 9,6 / 8,2 / 5,8 | 0,85 (13·3·3) | 478 / 47 / 3,0 / 1,0 |

**Aufteilung der `3d-cpu`-Render-Ebenen in Minute 29 (Ø / Max über 3 Läufe, ms):**

| Ebene (`PerfMeter`) | Seed 7 (Ø / Max) | Seed 3 (Ø / Max) | Seed 11 (Ø / Max) | Ursache im Code |
|---|---:|---:|---:|---|
| `Boden` | **3,54 / 12,8** | **3,42 / 8,5** | **3,55 / 14,3** | `isoGround` → `drawCityGround` malt alle sichtbaren Stadt-Grundstücke jeden Frame auf `decalCanvas` (Direktdiagnose: 3,9–9,1 ms, Ø 5,88 ms) |
| `Gelände` | 1,93 / **97,1** | 1,70 / **87,2** | 1,68 / **96,4** | `terrain3d` + `ways3d.update()` (Kachel-Neumalen + `gl.initTexture` + `blockMask` + `syncRails`) |
| `Objekte` | 1,85 / 7,2 | 2,06 / 10,4 | 1,73 / 12,2 | `objects3d` (dynamische Einheiten/Wracks + `_rebuildStaticTown/Trees/Nature/Props`: bis 38,3 ms in Min 20/25) |
| `Schilder` | 1,41 / 7,1 | 1,27 / 7,3 | 1,35 / 7,3 | `drawCityBadges` auf 2D-Oberfläche über allen sichtbaren Stadtgebäuden |
| `Sortierung` | 1,38 / 19,4 | 1,38 / 4,1 | 1,36 / 5,0 | `isoItems` (Sammeln & Tiefensortieren aller sichtbaren Objekte) |
| `Minimap, HUD` | 1,39 / 8,4 | 1,32 / 6,2 | 1,31 / 7,9 | `minimap.render` (~0,6 ms) + `hud.update` (alle 200 ms bis ~5–8 ms) + `PerfPanel` |
| `Effekte` | 0,60 / 2,8 | 0,57 / 2,3 | 0,60 / 4,5 | `fx3dPass` Teilchenaufbau |

**Zusatzdiagnose zu `ways3d.update()` (`task-249`, Seed 7 Min 20, erzwungenes `invalidate()`):**
- Bei `wantBlock = false` kostet eine einzelne Kachel (`d = 1`, 528×528 px) **1,6–6,9 ms**, davon **0,2–1,4 ms** 2D-Canvas (`drawPaving`/`drawWays`/`drawCityStreets`) und **1,4–5,5 ms** `gl.initTexture(tex)` (SwiftShader-Upload + Mipmaps).
- Dennoch dauert der erste `update()`-Aufruf **26,3–33,7 ms** bei nur 2–3 gemalten Kacheln (~13 ms Kacheln + **~15–20 ms `syncRails()`**, das **nicht** unter `budgetMs = 12 ms` fällt!).
- In Minute 25 und 29 (bei aktivem `grass3d` → `wantBlock = true` → `blockMask` + gewachsenem Stadtgleisnetz aller 4 Teams) schnellt `ways3d.update()` genau im **8,0-s-Takt der Stadt-KI** (z. B. Seed 7: `t = 1542,2 s` → `1550,0 s` und `1782,0 s` → `1790,1 s`) auf **80–96 ms** hoch. *Transparente Einordnung:* Der Anteil von `gl.initTexture` ist auf einer echten GPU kleiner als unter SwiftShader, der ungedeckelte CPU-Anteil (`syncRails` baut `railGeometry` aller Stadtgleise der gesamten Karte synchron neu + `refreshCity`/`cityStreetStamp` + `blockMask`-Readback) schlägt jedoch auch auf Hardware-GPU voll durch!

---

### 4.6 Deterministische 3D-Geometrie-Baseline (`npm run bench3d`, Node)

| Szene (`shadows=high`, 30 Bilder) | Zoom / Bewegung | Draw | Schatten | Dreiecke | S-Drei | Ecken | Speicher (KB) | Upl/B | CPU `objects3d` (ms) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `seed7-mitte` | 1,0 stehend / schwenk | 102,0 | 101,0 | 349 584 | 197 943 | 284 964 | 18 001 | 0,00 / 0,20 | 2,79 / 1,18 |
| `seed7-mitte` | 0,5 stehend / schwenk | 158,0 | 158,0 | 753 359 | 529 123 | 415 388 | 25 956 | 0,00 / 0,00 | 1,34 / 1,22 |
| `seed3-kartenstadt` | 1,0 stehend / schwenk | 90,0 | 89,0 | 420 238 | 233 585 | 236 886 | 15 000 | 0,00 / 0,20 | 1,45 / 1,13 |
| `seed3-kartenstadt` | 0,5 stehend / schwenk | 135,0 | 135,0 | 710 350 | 522 400 | 340 000 | 21 370 | 0,00 / 0,00 | 1,14 / 1,07 |
| `wald` | 1,0 stehend / schwenk | 36,0 | 35,0 | 491 817 | 302 213 | 46 985 | 3 130 | 0,00 / 0,27 | 0,96 / 1,14 |
| `stress` (`shadows=high`) | 1,0 stehend / schwenk | 110,0 | 107,0 | 488 307 | 331 612 | 283 617 | 17 880 | 24,00 / 24,07 | 3,44 / 2,14 |
| `stress` (`shadows=high`) | 0,5 stehend / schwenk | 154,7 | 152,7 | 777 513 | 565 159 | 397 318 | 24 950 | 20,73 / 20,73 | 3,46 / 2,76 |
| `stress` (`shadows=mid`, `--by`) | 1,0 stehend | 110,0 | 106,0 | 488 307 | 322 636 | 283 617 | 17 880 | 24,00 (`einheiten 20, wracks 4`) | 4,21 |

---

### 4.7 Speicherentwicklung & Garbage Collection (Spielminute 20–30)

Gemessen über CDP `Performance.getMetrics` (bytegenau) und CDP `Tracing` (`MinorGC`/`MajorGC` exakt auf `performance.now()` ausgerichtet):

| Messung | Dauer | CDP JSHeap Start → Ende (Min–Max, MB) | DOM-Knoten Start → Ende | Layouts / Style-Recalcs (Δ) | MinorGC (n · Ø / p95 / Max ms) | MajorGC (n · Ø / Max ms) | GC-Zeit gesamt |
|---|---:|---|---|---:|---|---|---:|
| Seed 7 `strategic` Min 20–25 | 300 s | 50,35 → 58,80 (40,09–68,59) | 1 847 → 3 833 | 3 803 / 6 966 | 224× · 2,25 / 3,63 / 15,02 | 17× · 10,99 / 17,65 | 691,7 ms (0,23 %) |
| Seed 7 `strategic` Min 25–30 | 295 s | 43,23 → 65,66 (40,47–69,88) | 1 629 → 3 936 | 3 869 / 6 500 | 238× · 2,15 / 3,14 / 19,25 | 16× · 11,37 / **22,43** | 694,3 ms (0,24 %) |
| Seed 7 `3d-cpu` Min 20 (je 25 s, 3×) | 25 s | 41–72 MB (Sägezahn) | ~2 000–3 600 | – | 75–118× (~3,0–4,7/s) | 1× · 12,4–**30,2** | 117–173 ms (0,5–0,7 %) |
| Seed 7 `3d-cpu` Min 29 (je 25 s, 3×) | 25 s | 51–83 MB (Sägezahn) | ~2 000–3 600 | – | 76–79× (~3,1/s) | 1× · 14,5–15,5 | 124–126 ms (0,5 %) |

- **Kein unbegrenztes Memory-Leak:** Der JS-Heap pendelt über 10 volle Spielminuten (Min 20–30) stabil im Sägezahn **40–70 MB** (WebGL-Puffer bleiben bei 191–221 Geometrien und 45–47 Texturen).
- **Auffälligkeit 1 – 4× höhere Allokationsrate im 3D-Renderpfad:** `3d-cpu` löst **~3,1–4,7 GCs/s** aus gegenüber **~0,8 GCs/s** in `strategic` (viele kurzlebige Objekte/Arrays in `Renderer3D`, `isoItems`, `cityBuildings`, `drawCityGround`, `ways3d`).
- **Auffälligkeit 2 – MajorGC-Pausen bis 22–30 ms:** Alle ~18 s läuft eine `MajorGC` von **11–22 ms** (Ausreißer **30,2 ms** in Seed 7 Lauf 2). Fällt sie auf einen aktiven Tick oder `aiCity`-Schritt, entsteht sofort ein spürbarer Frame-Hänger.
- **Auffälligkeit 3 – DOM-Knoten & Layouts:** Alle 200 ms baut `hud.update()` Teile des HUD neu (u. a. `zoneEl.innerHTML`), sodass DOM-Knoten zwischen zwei MajorGCs von ~1 700 auf ~3 900 anwachsen und ~12,7 Layouts/s sowie ~22–23 Style-Recalcs/s entstehen.

---

## 5. Häufigkeit, zeitliche Verteilung & konkrete Ruckler-Beispiele

### 5.1 Zeitliche Verteilung & Periodizität (Seed 7, Min 20–30, `strategic` 60 Hz)

- **Leichte Budget-Überschreitungen (`Arbeit > 16,7 ms`):**
  - Min 20–25: **239× in 300 s** (0,80/s), Median-Abstand **1,00 s**, Mittel **1,26 s**.
  - Min 25–30: **389× in 295 s** (1,32/s), Median-Abstand **0,50 s** (exakt der 4-KI-Denktakt!), Mittel **0,76 s**.
- **Deutliche Ruckler (`Arbeit > 25 ms`):**
  - Min 20–25: **68× in 300 s** (~13,6/min), Median-Abstand **2,50 s**, Mittel **4,48 s**.
  - Min 25–30: **88× in 295 s** (~17,9/min), Median-Abstand **2,50 s**, Mittel **3,26 s** — korrespondiert direkt mit dem **~2-Sekunden-Takt der 4 versetzten `aiCity`-Aufrufe** (`CITY.ai.interval.normal = 8 s / 4 KIs`).
- **Reale verpasste Frames (`Frame > 25 ms`):**
  - **117× in Min 20–25** (~23,4/min, Median-Abstand 1,50 s) und **122× in Min 25–30** (~24,8/min, Median-Abstand 1,50 s).

### 5.2 Dokumentierte Einzelframe-Beispiele (Spitzen aus den Messläufen)

| Fall | Seed / Modus | Spielzeit (Schritt) | Frame `gap` | Arbeit `work` | Ticks `steps` | `aiCity` | `aiArmy` | `game` (`fog`) | `render` (`ways` / `hud`) | `GC` | Bewertung |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| **A** | Seed 11 R2 `strategic` | 20:06,5 (`24130`) | **166,7 ms** | 158,8 ms | 1 | **120,6 ms** | 15,5 ms | 14,2 (2,5) | 8,1 (0 / 4,7) | 6,2 | Extremspitze `aiCity` |
| **A2** | Seed 11 R2 `strategic` | 20:06,65 (`24133`) | **50,0 ms** | 48,0 ms | **3** | 0,0 ms | 0,0 ms | **46,8** (3,1) | 0,9 (0 / 0) | 2,8 | **Nachhol-Kaskade** (+33,6 ms Extra-Ticks) direkt nach Fall A! |
| **B** | Seed 3 R1 `strategic` | 20:09,0 (`24180`) | **100,1 ms** | 99,1 ms | 1 | **80,2 ms** | 5,0 ms | 9,4 (0,6) | 4,3 (0 / 2,4) | 2,5 | `aiCity`-Spitze |
| **C** | Seed 3 R2 `strategic` | 25:05,0 (`30100`) | **83,3 ms** | 88,3 ms | 1 | **46,5 ms** | **26,5 ms** | 11,5 (0,6) | 3,6 (0 / 2,2) | **15,0 (Maj)** | Dreifach-Kollision `aiCity` + `aiArmy` + `MajorGC` |
| **D** | Seed 7 Cont `strategic` | 21:18,0 (`25560`) | **83,2 ms** | 83,3 ms | 1 | **26,0 ms** | **19,7 ms** | **24,9** (1,5) | 12,6 (0 / 5,0) | 0,0 | Vierfach-Kollision `aiCity` + `aiArmy` + `game` + `HUD/Minimap` |
| **E** | Seed 7 Cont `strategic` | 29:21,0 (`35220`) | **66,7 ms** | 69,9 ms | 1 | **52,5 ms** | 7,4 ms | 9,5 (0,7) | 0,5 | 0,0 | Reine `aiCity`-Spitze in Min 29 |
| **F** | Seed 7 R1 `3d-cpu` | 29:42,0 (`35640`) | **166,6 ms** | 145,5 ms | 1 | **13,0 ms** | 10,4 ms | 10,8 (0,8) | **111,3** (**91,4** / 1,7) | 1,4 | Kollision `aiCity` + sofortiges `ways3d.update()` im selben Frame |
| **G** | Seed 7 R1 `3d-cpu` | 29:37,5 (`35550`) | **166,7 ms** | 107,5 ms | **3** | 0,1 ms | 7,6 ms | **62,7** (7,7) | 36,8 (1,7 / 4,7) | 3,1 | **3-Tick-Nachhol-Kaskade** (`extraTicksMs = 45,8 ms`) |
| **H** | Seed 7 R1 `strategic` | 29:12,15 (`35043`) | **33,3 ms** | 22,7 ms | 1 | 0,0 ms | 0,0 ms | **20,3** (**11,3**) | 2,4 | 0,0 | Reine `fog.update`-Spitze ohne jede KI |

---

## 6. Ursachenbewertung (6 Kategorien)

| # | Mögliche Ursache | Gemessene Rolle ab Minute 20 | Beleg aus den Messdaten |
|---|---|---|---|
| **1** | **KI-Berechnungen (`aiCity` + `aiArmy`)** | **Primärer Auslöser der spürbaren > 25/50/100-ms-Ruckler** | 88,5 % aller `work > 25 ms`-Frames (Seed 7 Min 20–30) fallen auf `AI.think`, **67,3 % direkt auf `aiCity`**. `aiCity`-Spitzen bis 52,5 ms (Seed 7), 80,2 ms (Seed 3), 120,6 ms (Seed 11); `aiArmy` wächst auf Ø 4,3 ms / p95 8,5 ms / Max 19,7 ms. `snapshot` (0,4 ms) und `strategize` (0,02 ms) sind unkritisch. |
| **2** | **Normale Simulation (`game.update`, inkl. `fog.update`)** | **Primärer Grund für das enge Grundbudget & den Anstieg ab Min 20** | Wächst mit den Stadtzellen auf Ø **7,9 → 9,2 ms**, p95 **12,2 → 13,7 ms**, p99 **15,9 → 17,9 ms**, Max **35,2 ms** (allein verantwortlich für 80–86 % der `work > 16,7 ms`-Frames). Darin `fog.update` mit Einzelspitzen bis **20,9 ms**. `revealAll()` ist unkritisch (0,01 ms). |
| **3** | **Rendering (CPU & WebGL)** | **Zweigeteilt:** im Container dominiert **Software-WebGL**; auf Hardware-GPU sind **CPU-Dauerlast + `ways3d`/`staticCache`-Spitzen** relevant | **Software-WebGL:** ~2 800 ms/Frame (SwiftShader, nicht repräsentativ für echte GPUs). **CPU-Anteil (auch auf RTX 4070 Ti Super aktiv):** Dauerlast **10,8–12,5 ms/Frame** (v. a. `drawCityGround` auf `decalCanvas` 3,4–3,6 ms/Frame, `Objekte` 1,9 ms, `Schilder` 1,4 ms, `Sortierung` 1,4 ms), plus 8-s-Spitzen in `ways3d.update()` (80–96 ms im Container; `syncRails` + `blockMask` ohne Budget-Grenze) und `staticCache`-Neuaufbauten bis 38,3 ms. |
| **4** | **Mehrere nachgeholte Simulationsticks (`steps >= 2`)** | **Starker Kaskaden-Verstärker nach großen Spitzen** | Bei 60 Hz (`strategic`) selten, aber unmittelbar nach jedem > 50–100-ms-Hänger folgen 2–3 Ticks im Folge-Frame (+33,6 bis +45,8 ms Extra-Simzeit → Doppel-Ruckler). Bei dauerhaft < 30 FPS (`3d-cpu`) regelmäßig 3–16×/25 s; bei Software-WebGL dauerhaft `steps = 5`. |
| **5** | **Garbage Collection (V8 Minor/Major)** | **Sekundärer Verstärker, kein alleiniger Hauptauslöser** | Nur ~4 % der > 25-ms-Frames in `strategic` überlappen mit GC ≥ 1 ms. Dennoch: **MajorGCs (11–30 ms alle ~18 s)** verursachen bei Koinzidenz harte Spitzen (Fall C: +15 ms), und der 3D-Renderpfad erzeugt 4× mehr GCs/s (~3,5/s statt 0,8/s). |
| **6** | **Sonstige Hintergrundarbeit / HUD-DOM / Compositor** | **Spürbare Zusatzlast im HUD; Compositor-Stau container-spezifisch** | `hud.update()` verursacht ~12,7 Layouts/s (~3 800 Layouts & ~6 700 Style-Recalcs je 5 min) und Spitzen bis 8,2 ms. Im Container erzeugt die fehlende GPU-Komposition in `3d-cpu` zusätzlich ~15–20 ms Compositor-Wartezeit (reines Container-Artefakt, in `strategic` nicht vorhanden). |

---

## 7. Fehlende Messmöglichkeiten (transparent dokumentiert)

1. **Keine Hardware-WebGL-GPU in dieser Umgebung:** Alle 3D-Gesamt-Framezeiten (`mode=3d`) wurden unter SwiftShader (Software-WebGL) gemessen und spiegeln **nicht** die GPU-Leistung echter Zielgeräte (Desktop RTX 4070 Ti Super, iPad, Android) wider. Insbesondere Shader-Kosten (PCSS-Schatten, HDR, Bloom, Tilt-Shift, Lichtschächte, FXAA) und reale Treiber-Upload-Zeiten (`gl.initTexture` in `ways3d.js`) müssen auf Ziel-Hardware mit `node tools/ki-frames.mjs --seed 7 --stress 20 --mode 3d --duration 60` gegengetestet werden.
2. **Kein GPU-Timer-Query (`EXT_disjoint_timer_query_webgl2`):** Unter Software-WebGL nicht sinnvoll; eine getrennte GPU- vs. CPU-Zeitmessung je Renderpass ist erst auf Hardware-WebGL aussagekräftig.
3. **Skalierung der CPU-Zeiten:** Die Container-CPU (Intel Xeon @ 2,30 GHz) ist im Single-Thread grob Faktor ~1,5–2× langsamer als aktuelle Desktop-CPUs, dafür näher an mobilen Geräten (Tablet/Android). Die **Verhältnisse** zwischen `game.update`, `aiCity`, `aiArmy`, `fog.update`, `drawCityGround`, `ways3d` und `staticCache` sowie die **Wachstumskurve Minute 20 → 30** sind jedoch direkt übertragbar.

---

## 8. Priorisierte Optimierungsempfehlungen (Reihenfolge)

### Priorität 1 – KI-Denkschritt (`aiCity` & `aiArmy`) aufteilen und späte Stadt-KI-Spitzen senken
- **Zielbereich:** [`js/ai/ai.js`](../../../js/ai/ai.js) (`think()`), [`js/ai/city/`](../../../js/ai/city/) (`build.js`, `grow.js`, `station.js`, `roads.js`, `park.js`), [`js/ai/army/`](../../../js/ai/army/).
- **Warum zuerst:** Verantwortlich für **88,5 % aller > 25-ms-Arbeitsspitzen** und sämtliche > 50–120-ms-Simulationshänger in Minute 20–30 (Seeds 7, 3, 11).
- **Konkrete Hebel:**
  1. **Zeitliche Entzerrung von `think()`:** `aiCity` nie im selben Simulationsschritt wie `aiArmy` (und möglichst nicht im selben Schritt wie `fog.update`) laufen lassen – Aufteilung eines Denkschritts auf 2–4 aufeinanderfolgende 50-ms-Ticks (Determinismus bleibt bei fester Schrittfolge erhalten).
  2. **Späte `aiCity`-Spitzen in Minute 20–30 gezielt profilieren** (wie in CITYPERF für Min 0–10 mit `tools/f6-cityperf.mjs profil --min 30`): Ursache der 45–120-ms-Ausreißer auf Seeds 3, 7, 11 (wahrscheinlich Straßennetz-/Transport-Neuberechnung, `growCells`/Kandidatensuche bei 2 500–3 000 Stadtzellen oder späte `aiStation`/`aiAirport`/`aiWarehouse`-Suchen) identifizieren und cachen/begrenzen.
  3. **`aiArmy` (p95 8,5 ms, Max 19,7 ms):** Teure Prüfungen in `combat`/`waves`/`logistics` auf überflüssige `O(N²)`-Scans oder wiederholte `cityTrainers`/Weg-Abfragen prüfen.
- **Erwartete Wirkung:** Senkt die stärksten > 50/100-ms-Ruckler um > 70 % und verhindert die daraus entstehenden 2–3-Tick-Nachhol-Kaskaden.

### Priorität 2 – Grundlast von `game.update` (insbesondere Stadt-Update & `fog.update`) reduzieren
- **Zielbereich:** [`js/game/game.js`](../../../js/game/game.js), [`js/game/city/economy.js`](../../../js/game/city/economy.js), [`js/game/transport.js`](../../../js/game/transport.js), [`js/game/fog.js`](../../../js/game/fog.js).
- **Warum als Zweites:** `game.update` wächst bis Minute 30 auf **9,2 ms Mittel / 13,7 ms p95 / 17,9 ms p99** und frisst das Budget auch ohne KI auf. Zudem verursacht `fog.update` isolierte **10–21-ms-Spitzen** (Fall H).
- **Konkrete Hebel:**
  1. **`fog.update` glätten:** Sichtstrahlen-Cache (`sightCells`) und periodische Neuberechnung bei vielen statischen Gebäuden/Einheiten entlasten (z. B. bewegte Einheiten vs. ruhende Gebäude trennen; bereits erkundete/unveränderte Beobachter nicht voll neu strahlen).
  2. **Wachstum mit Stadtzellen (`updateCity` / Straßentransport / `territory`) entkoppeln:** Prüfen, welche Teilfunktionen von `game.update` zwischen Minute 10 und 30 überproportional wachsen (Stadtzellen 2 300 → 3 000) und inkrementell statt vollständig neu rechnen.
- **Erwartete Wirkung:** Schafft 3–5 ms dauerhaften Spielraum je aktivem Tick und halbiert die > 16,7-ms-Grundüberschreitungen.

### Priorität 3 – 3D-CPU-Spitzen und Dauerlast im Renderer abbauen (`ways3d`, `drawCityGround`, `staticCache`)
- **Zielbereich:** [`js/render3d/ways3d.js`](../../../js/render3d/ways3d.js), [`js/render/citylayer.js`](../../../js/render/citylayer.js) (`drawCityGround`), [`js/render3d/renderer3d.js`](../../../js/render3d/renderer3d.js) (`objects3d`, `_townStamp`, `_rebuildStatic*`).
- **Warum als Drittes:** Auch auf einer RTX 4070 Ti Super laufen diese Teile zu 100 % auf dem Hauptthread und kosten aktuell **11–12,5 ms/Frame Dauerlast** plus **80–96-ms-Spitzen** (`ways3d`, im Container inkl. Software-Textur-Upload) und **14–38-ms-Spitzen** (`staticCache`).
- **Konkrete Hebel:**
  1. **`ways3d.js` `syncRails` unter Zeitbudget stellen & auf sichtbare/geänderte Teams begrenzen:** `syncRails()` baut derzeit bei jeder einzelnen Gleisänderung eines beliebigen Teams die gesamte `railGeometry` aller Stadtgleise der Karte synchron neu – außerhalb von `budgetMs`! Stattdessen je Team eigene Rail-Meshes oder Dirty-Flag je Team und zeitliche Trennung vom Kachel-Neumalen (`paint`). Zudem `paint` maximal 1 Kachel je Frame, wenn die Gesamtarbeit bereits hoch ist, und prüfen, ob `blockMask` nur bei aktivem Gras im Sichtfeld nötig ist.
  2. **`drawCityGround` (`Boden`, 3,5 ms/Frame Dauerlast!) in die gekachelte `Ways3D`-Bodenschicht oder einen Dirty-Cache überführen:** Grundstücksflächen von Stadtgebäuden ändern sich selten, werden aber jeden Frame komplett auf `decalCanvas` neu gemalt (und als Vollbild-Textur neu hochgeladen).
  3. **`staticCache`-Invalidierung (`_townStamp` / `clearStamp`) feiner schneiden:** Derzeit baut jede kleine Bau-/Schadensänderung irgendwo im gepufferten Ausschnitt den gesamten statischen Satz (bis 46× je 25 s, bis 38 ms) neu auf; `clearStamp` und `_townStamp` iterieren zudem jeden Frame über alle `c.list`-Einträge aller 4 Städte (statt Versionszähler `c.ver` / Ausschnitts-Dirty-Flag zu nutzen).
- **Erwartete Wirkung:** Spart 4–6 ms/Frame Hauptthread-Dauerlast in 3D, eliminiert die synchronen `ways3d`- und `staticCache`-Hänger und senkt die 3D-GC-Allokationsrate deutlich.

### Priorität 4 – Nachhol-Spitzen in `loop.js` abfedern & HUD-DOM-Churn reduzieren
- **Zielbereich:** [`js/core/loop.js`](../../../js/core/loop.js), [`js/ui/hud/top.js`](../../../js/ui/hud/top.js) (`updateZone` / `updateTop`).
- **Warum als Viertes (Quick Wins nach Prio 1–3):**
  1. **Nachhol-Begrenzung / Entkopplung:** Nach einem einzelnen > 50-ms-Ausreißer führt `loop.js` aktuell bis zu 3–5 Ticks im nächsten Frame aus (`MAX_STEPS = 10`), was den Ruckler verdoppelt. Wenn Prio 1–3 umgesetzt sind, tritt das kaum noch auf; ergänzend kann geprüft werden, ob bei 1× Tempo `MAX_STEPS` enger begrenzt oder KI-Denkschritte auf höchstens 1 je Frame gedeckelt werden sollten (ohne Determinismus der Simulation zu ändern!).
  2. **HUD ohne `innerHTML`-Neubau:** In `js/ui/hud/top.js` (`updateZone`, Zeile 119) wird alle 200 ms `this.zoneEl.innerHTML` komplett neu gesetzt → feste `<span>`-Knoten mit gezieltem `textContent`-Update bei Wertänderung beseitigen den Großteil der ~3 800 Layouts / ~6 700 Style-Recalcs je 5 Minuten und reduzieren DOM-GC.
  3. **Allokationsdruck im 3D-Renderpfad senken:** Wiederverwendung von Arrays/Objekten in `isoItems` / `cityBuildings` / `drawCityGround` halbiert die 3D-GC-Rate (~3,5/s → < 1,5/s) und seltener werdende MajorGCs (11–30 ms).

---

## 9. Verifikation für spätere Optimierungen (Abnahme-Vorher-Referenz)

Nach jeder Optimierung im Plan `ki-performance.md` gegen diese Baseline mit denselben Befehlen aus Abschnitt 3.3 vergleichen:
- **Seed 7 (`strategic` 60 Hz, Min 20–30):** Ziel `Arbeit > 16,7 ms` von 239/389 (je 5 min) deutlich senken, `Arbeit > 25 ms` von 68/88 gegen 0, `Frame Max` von 67–83 ms unter 33,4 ms, `Sim aktiv p95` in Min 29 von 17,5 ms unter 10 ms.
- **Seeds 3 & 11 (`strategic` 60 Hz, Min 20/25/29):** `Frame Max` von 100–167 ms unter 33,4 ms, `Ticks ≥ 2` = 0.
- **3D-CPU (`3d-cpu`, Min 25/29):** `Render-CPU Ø` von 11,3–12,5 ms unter 6 ms, `ways3d Max` von 81–96 ms unter 12 ms, `staticCache Max` von 14–38 ms unter 8 ms.
- **Hardware-WebGL-Gegenprüfung (Zielgerät mit GPU):** `node tools/ki-frames.mjs --seed 7 --stress 20 --mode 3d --duration 60` auf Desktop (RTX 4070 Ti Super) sowie iPad/Android gegen ≥ 60 FPS (Desktop) bzw. ≥ 30 FPS (Mobil) und `langsamstes Bild` ≤ 33,4 ms (Desktop) bzw. ≤ 100 ms (Mobil).
