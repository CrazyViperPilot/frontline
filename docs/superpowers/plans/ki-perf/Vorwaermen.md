# Arbeitspaket „Vorwärmen“ – Render-Stall bei Spielminute ≈ 21 aufklären und beseitigen

> Branch `perf/vorwaermen` (Basis `origin/perf/geraete` `90f0191d`, enthält `main` `3cc57563` + Werkzeug `tools/ki-frames.mjs`).
> Gemessen am 2026-12-16 unter Windows 11 nativ, NVIDIA RTX 4070 Ti SUPER (Hardware-WebGL über ANGLE/D3D11),
> Playwright 1.66.0 / Chromium 160.0.8195.19 (`NODE_PATH=C:/Users/daniel/pw/node_modules`). Keine Änderung an `js/` in Phase 1.

## 1. Kurzfassung Phase 1

1. **Der einmalige Stall von ~0,5 s bei Spielminute ≈ 21,0 ist ein Shader-Kompilier-/Link-Stall**, kein Textur-Upload und
   keine Simulation: Beim ersten Zeichnen einer neuen Materialvariante legt three.js ein neues Programm an; der GL-Befehl
   wird zwar schnell abgeschickt, aber `gl.getProgramParameter(LINK_STATUS)` blockiert den Hauptthread ~547 ms, während der
   GPU-Prozess (ANGLE/D3D11) den Shader übersetzt und bindet.
2. **Auslöser (Seeds 7 und 3, Minute 21,033):** die erste **Baustelle der Stadt** (Town3D-Familie `site`) im laufenden
   Belastungsfenster. `site` hat `team: false`, ihr `InstancedMesh` bekommt kein `instanceColor` (`js/render3d/town3d.js:1020`,
   `:1033-1036`). Bisher im Fenster gezeichnete Town3D-Sätze hatten alle `instanceColor` (`town`, `works`, `big`, `mil`,
   `airbase`, `maptown`). three.js nimmt `instancingColor` in den Programm-Cache-Schlüssel auf (`USE_INSTANCING_COLOR`);
   die Variante **ohne** `USE_INSTANCING_COLOR` wird erst beim ersten `site`-Satz kompiliert.
   - Neue Geometrie: `site|1|0|0|#4f9a5a|#d8d2c3` (1×1-Wohnbaustelle, Bauabschnitt 0, Zonenfarbe Grün `#4f9a5a`, Wandfarbe
     `#d8d2c3`), angelegt in `siteGeometry` (`js/render3d/site3d.js:336`), eingehängt über `Town3D.setOf`
     (`js/render3d/town3d.js:1020-1030`) mit dem gemeinsamen `makeKitMaterial()` (`js/render3d/kit3d.js:1495`).
   - Neues Programm (Shader-Defines beim Kompilieren): Vertex `ShaderMaterial | USE_INSTANCING | HAS_NORMAL | USE_COLOR |
     USE_SHADOWMAP | SHADOWMAP_TYPE_BASIC`, Fragment `USE_COLOR | USE_SHADOWMAP | SHADOWMAP_TYPE_BASIC | OPAQUE`
     (ohne `USE_INSTANCING_COLOR`). Stack: `Renderer3D.objects3d` → `gl.render(this.objScene, this.cam3)`
     (`js/render3d/renderer3d.js:1247`, aufgerufen aus `render()` `:573`).
3. **Zweiter gleichartiger Stall in Seed 3 bei 20,767 min (502–537 ms):** erste **Überdachung/Shelter eines Fliegerhorst-
   Stellplatzes** (`airbase|stand|2|glass`, Stufe 2/3). `Town3D.glassMat` (`js/render3d/town3d.js:1008-1011`) legt beim ersten
   Glas-Satz ein **neues** `makeKitMaterial({ opacity })` an; dessen Programmvariante ist transparent (Fragment ohne
   `OPAQUE`, mit `USE_INSTANCING_COLOR`) und wird erst dann kompiliert. In Seed 7 erscheint dieser Typ erst bei Minute
   23,43 (10×-Lauf), in Seed 11 innerhalb 20–22 min nicht — deshalb hat Seed 11 dort keinen 0,5-s-Stall.
4. **Weitere Ersterscheinungs-Stalls in Minute 0–25 (10×-Lauf, Seeds 7/3):** derselbe Glas-Stall bei 23,43 min (Seed 7,
   594,5 ms) bzw. 14,37 min (Seed 3, 524,2 ms); außerdem ein kleinerer neuer Programm-Zweig bei 7,12 min (Seed 7, 33,4 ms)
   bzw. 5,85 min (Seed 3, 34,9 ms): `ShaderMaterial | USE_INSTANCING | USE_COLOR | DOUBLE_SIDED | USE_SHADOWMAP` ohne
   `HAS_NORMAL` — passend zu `Units3D.fxMaterial` (Rotoren/Nachbrenner, `js/render3d/units3d.js:453-460`, transparent,
   `DoubleSide`, `vertexColors`). Keine neuen Textur-Uploads nach dem Start (nur Render-Target-`texStorage2D` 528×528).

## 2. Messhaken und Belege

Alle Hilfsskripte liegen unter `docs/superpowers/plans/ki-perf/vorwaermen-skripte/` (keine Änderung an `js/`):

| Skript | Aufgabe |
|---|---|
| `front-probe.mjs` | Hardware-Browser mit `?stress=20`, hängt sich in `loop.onFrame` und wrappt `WebGL2RenderingContext` (`compileShader`, `linkProgram`, `texImage2D`, `copyTextureToTexture`, `texStorage2D`, `bufferData`), protokolliert je Bild `renderer.info.programs`/`memory.geometries`/`textures`, neue Town3D-Sätze (mit/ohne `instanceColor`), neue Einheiten; optional CDP-Trace (`--trace`). |
| `firstall-probe.mjs` | wie oben, aber `?stress=2&speed=10` über Spielminute 2–27 (10× beschleunigt), listet alle neuen Programme/Texturen/Geometrien und `renderMs > 25 ms`. |
| `sim-probe.mjs`, `sim-first.mjs` | reine Node-Simulationssonde (kein DOM), wann Einheiten-/Gebäudetypen erstmals erscheinen (Abgleich der Spielinhalte). |

**Aufruf (Beispiel, im Worktree):**

```sh
NODE_PATH=C:/Users/daniel/pw/node_modules node docs/superpowers/plans/ki-perf/vorwaermen-skripte/front-probe.mjs \
  --seed 7 --stress 20 --sec 72 --out /tmp/probe7.json --trace /tmp/trace7.json
NODE_PATH=C:/Users/daniel/pw/node_modules node docs/superpowers/plans/ki-perf/vorwaermen-skripte/firstall-probe.mjs \
  --seed 7 --sec 165 --out /tmp/firstall7.json
```

Rohdaten lagen außerhalb des Repos (temporär unter `%TEMP%`), nicht eingecheckt; die Skripte erzeugen sie neu.

### 2.1 Messung Seed 7 (Hardware, `?stress=20`, Minuten 20–21,3)

`front-probe.mjs` sechsmal (verschiedene Läufe): der einzige Stall > 30 ms liegt jedes Mal bei **Spielminute 21,033**:

| Lauf | Bild | `renderMs` | neue Programme | neue Geometrien | neue Texturen | neuer Town3D-Satz |
|---|---:|---:|---:|---:|---:|---|
| 1 | F3687 | 520,6 ms | +1 (ohne `USE_INSTANCING_COLOR`) | +1 | 0 | `site\|1\|0\|0\|#4f9a5a\|#d8d2c3.nc` |
| 2 | F3688 | 633,6 ms | +1 | +1 | 0 | dito |
| 3 | F3687 | 552,5 ms | +1 | +1 | 0 | dito |
| 4 | F3687 | 643,3 ms | +1 | +1 | 0 | dito |
| 5 | F3692 | 524,0 ms | +1 | +1 | 0 | dito |
| 6 | F3686 | 595,3 ms | +1 | +1 | 0 | dito |

Vor dem Stall hatten alle 82 Town3D-Sätze `instanceColor` (Markierung `.` in der Sonde); der neue `site`-Satz ist der erste
mit `.nc` (`townOpen = 0`, `townSide = 0`, also `FrontSide`, kein `DOUBLE_SIDED`). Direkt nach dem Stall (Bild danach) fällt
`renderMs` wieder auf 14–38 ms; `towns3d.sets` wächst danach um weitere `site`-Sätze ohne neue Programme.

**Ablauf im Stall-Bild (GL-Ereignisse, alle sechs Läufe identisch):** um `t ≈ 61,75 s` (relativ zum Messbeginn) wird
`bufferData` für die neue `site`-Geometrie hochgeladen (klein, 19 344 B u. a.), danach `compileShader` + `linkProgram` für
das neue Programm; `linkProgram` kehrt in < 0,2 ms zurück. Der eigentliche Stillstand steckt im anschließenden
`gl.getProgramParameter(LINK_STATUS)` (im Wrapper nicht separat geloggt, im CDP-Trace sichtbar).

**CDP-Trace um den Stall (Seed 7, 7,5 s ab Spielminute 20,957, `trace7.json`):**

- Hauptthread: ein `RunTask`/`ProxyMain::BeginMainFrame` von **605,7 ms** (Frame mit dem Stall; `renderer.render`
  gemessen 595,3 ms).
- Darin: `GLES2Implementation::GetProgramiv` **546,9 ms** → `ImplementationBase::WaitForCmd` →
  `CommandBufferHelper::Finish` → `CommandBufferProxyImpl::WaitForGetOffset` (546,9 ms Warten auf den GPU-Prozess).
- GPU-Prozess (Thread 20508): `GPUTask`/`WebGL`/`CommandBufferService:PutChanged` **546,7 ms**; das darin geloggte
  `GLES2DecoderPassthroughImpl::DoLinkProgram` ist nur 23 µs (der Aufruf wird an ANGLE/D3D11 durchgereicht, die
  Übersetzung selbst läuft im Treiber/ANGLE und erscheint nicht als eigenes Trace-Ereignis).
- Keine Textur-Uploads im Stall: `renderer.info.memory.textures` bleibt bei 45; im Trace/GL-Log kein `texImage2D`/
  `copyTextureToTexture`/`texSubImage2D`-Block im Stallfenster (die laufenden `texSubImage2D`-Aufrufe davor/danach sind
  die Boden-/Decal-Leinwand des laufenden Bildes, je 0,1–0,2 ms).

Damit ist der Stall auf **Shader-Kompilierung/-Linken im GPU-Prozess (ANGLE Direct3D11)** eingegrenzt; ein
Textur-Upload (z. B. 2048²-Billboard-Atlas) oder eine Geometrie-Upload ist es nicht.

### 2.2 Messung Seed 3 (Hardware, `?stress=20`)

| Lauf | Spielminute | `renderMs` | neues Programm (Defines) | neuer Town3D-Satz |
|---|---:|---:|---|---|
| 1 | 20,767 | 501,8 ms | `USE_INSTANCING \| USE_INSTANCING_COLOR \| HAS_NORMAL \| USE_COLOR \| USE_SHADOWMAP …`, Fragment **ohne** `OPAQUE` (Glasmaterial) | `airbase\|stand\|1`, `airbase\|stand\|2`, `airbase\|stand\|2\|glass` |
| 1 | 21,033 | 495,2 ms | ohne `USE_INSTANCING_COLOR`, mit `OPAQUE` (Town3D) | `site\|1\|0\|0\|#4f9a5a\|#d8d2c3.nc` |
| 2 | 20,767 | 537,2 ms | wie Lauf 1 | wie Lauf 1 |

Beide Stalls sind neue Programmzweige, die beim ersten Auftreten eines Render-Typs entstehen: 20,767 min = erste
Fliegerhorst-Überdachung (Glasmaterial aus `Town3D.glassMat`), 21,033 min = erste Baustelle (`site`, ohne
`instanceColor`). Der zweite entspricht exakt Seed 7; Seed 11 hat laut `Geraete.md` in 20–22 min keinen dieser beiden
Typen neu → kein Stall.

### 2.3 Weitere Ersterscheinungs-Stalls (10×-Lauf, Minuten 2–27)

`firstall-probe.mjs` (Stress-Vorspulen 2 min, `speed=10`; die 10×-Simulation hebt die Grundlast der Renderzeit auf
25–35 ms, deshalb sind nur neue Programmkompilierungen als Ersterscheinungs-Ereignisse belastbar):

| Seed | Spielminute | `renderMs` | neues Programm | Zuordnung |
|---|---:|---:|---|---|
| 7 | 23,434 | 594,5 ms | Glas-Kit-Material (ohne `OPAQUE`) | erste Fliegerhorst-Überdachung (`airbase\|stand\|2\|glass`) |
| 3 | 14,370 | 524,2 ms | Glas-Kit-Material (ohne `OPAQUE`) | dito |
| 7 | 7,118 | 33,4 ms | `USE_INSTANCING \| USE_COLOR \| DOUBLE_SIDED \| USE_SHADOWMAP`, ohne `HAS_NORMAL` | `Units3D.fxMaterial` (Rotoren/Nachbrenner, `units3d.js:453`) |
| 3 | 5,851 | 34,9 ms | wie oben | dito |

Zusätzlich wird in beiden Seeds beim allerersten Bild der Sitzung (Session-Start, nicht im Messfenster) der
`site`-Programmzweig kompiliert, wenn zum Startzeitpunkt schon eine Baustelle existiert (Stress-Start bei Minute 2).
Im echten Spiel ab Minute 0 entsteht derselbe Kompilierstall also beim ersten Auftreten einer Baustelle (bzw. beim
ersten Bild, wenn schon eine da ist) — im Belastungstest mit Start bei Minute 20 nur dann, wenn bei Minute 20 gerade
keine Baustelle aktiv ist. Neue Texturen/Speicherseiten entstehen nach dem Start nicht (nur `texStorage2D` 528×528 für
Schatten-/Outline-Ziele, kein Upload-Stall).

## 3. Code-Stellen (Ursache)

| Datei:Zeile | Rolle |
|---|---|
| `js/render3d/town3d.js:904-910` | Familie `site` (`team: false`, `color` fehlt) → `hasCol = false` |
| `js/render3d/town3d.js:1020-1036` | `setOf`: `InstancedMesh` mit `makeKitMaterial`; `instanceColor` nur bei `fam.team \|\| fam.color` |
| `js/render3d/town3d.js:1008-1011` | `glassMat(alpha)`: legt bei Bedarf ein neues `makeKitMaterial({ opacity })` an |
| `js/render3d/kit3d.js:1495-1532` | `makeKitMaterial`: gemeinsames `ShaderMaterial` (`vertexColors`, `lights`, `opacity`) |
| `js/render3d/site3d.js:336-344` | `siteGeometry`: baut/zwischenspeichert die Baustellen-Geometrie je Schlüssel |
| `js/render3d/renderer3d.js:1247` (aus `:573`) | `gl.render(this.objScene, this.cam3)` im Durchlauf „Objekte“ — hier kompiliert three.js das neue Programm beim ersten Zeichnen |
| `js/render3d/units3d.js:453-460` | `Units3D.fxMaterial` (kleinerer Erstnutzungs-Compile bei Rotoren/Nachbrennern) |

## 4. Phase 2 – Vorwärmen (folgt nach Freigabe)

Geplant (noch nicht umgesetzt): beim Laden/Aufbau der 3D-Ansicht alle lazily entstehenden Material-/Programmzweige
einmalig anlegen und mit `renderer.compile(scene, camera)` (plus `renderer.initTexture` für Texturen) vorbereiten, ohne
das Aussehen zu ändern — insbesondere:
- `Town3D`-Materialvarianten mit und ohne `instanceColor` (Hilfs-`InstancedMesh` ohne `instanceColor` für `site`/`ruin`/
  `fort`), `DOUBLE_SIDED`-Zweig des Town3D-Materials (falls der `open`-Umschalter einen neuen Zweig auslöst),
- Glas-Materialien aus `glassMat(alpha)` für die vorkommenden Deckkraftwerte (z. B. `airbaseAlpha`),
- `Units3D.fxMaterial` (Rotoren/Nachbrenner) sowie ggf. weitere einmalig kompilierende Zweige,
- Messung Ladezeit vorher/nachher, `ki-frames`-Vergleich (Seeds 7/3/11, 3 Läufe, `--stress 20 --mode 3d --duration 120`),
  Fotos bei Minute 21 und `smoke.mjs`.

## 5. Nicht ausgeführte Prüfungen (Phase 1)

- Kein vollständiger `ki-frames`-Lauf in Phase 1 (nur gezielte Hardware-Proben und CDP-Trace); die Pflichtläufe folgen
  in Phase 2 vorher/nachher.
- Kein GPU-Timer-Query (wie im Bericht `Geraete.md`); die 547-ms-GPU-Prozesszeit ist aus dem CDP-Trace abgeleitet, die
  ANGLE/D3D11-interne Übersetzung selbst nicht aufgeschlüsselt.
- 10×-Lauf (`firstall-probe.mjs`) ist nur für neue Programme/Texturen belastbar, nicht für die Höhe kleiner
  `renderMs`-Spitzen (Grundlast durch 10×-Simulation).
- Keine Bild-/Foto-Prüfung in Phase 1 (Änderungen nur Messskripte/Doku).
