# Arbeitspaket „Vorwärmen“ – Render-Stall bei Spielminute ≈ 21 aufklären und beseitigen

> Branch `perf/vorwaermen` (Basis `origin/perf/geraete` `90f0191d`, enthält `main` `3cc57563` + Werkzeug `tools/ki-frames.mjs`).
> Gemessen am 16./17.12.2026 unter Windows 11 nativ, NVIDIA RTX 4070 Ti SUPER (Hardware-WebGL über ANGLE/D3D11,
> `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Ti SUPER … D3D11)`), Playwright 1.66.0 / Chromium 160.0.8195.19
> (`NODE_PATH=C:/Users/daniel/pw/node_modules`). Änderungen nur in `js/render3d/**` und Doku/Skripte unter `docs/`;
> `sw.js`, `js/game`, `js/ai`, `js/data`, `js/core` unverändert.

## 1. Kurzfassung Phase 1 (Ursache)

1. **Der einmalige Stall von ~0,5 s bei Spielminute ≈ 21,0 war ein Shader-Kompilier-/Link-Stall**, kein Textur-Upload und
   keine Simulation: Beim ersten Zeichnen einer neuen Materialvariante legt three.js ein neues Programm an; der GL-Befehl
   wird zwar schnell abgeschickt, aber `gl.getProgramParameter(LINK_STATUS)` blockiert den Hauptthread ~547 ms, während der
   GPU-Prozess (ANGLE/D3D11) den Shader übersetzt und bindet.
2. **Auslöser (Seeds 7 und 3, Minute 21,033):** die erste **Baustelle der Stadt** (Town3D-Familie `site`) im laufenden
   Belastungsfenster. `site` hat `team: false`, ihr `InstancedMesh` bekommt kein `instanceColor`. Bisher gezeichnete
   Town3D-Sätze hatten `instanceColor`; three.js nimmt `instancingColor` in den Programm-Schlüssel auf
   (`USE_INSTANCING_COLOR`), die Variante ohne diesen Schalter wurde erst beim ersten `site`-Satz kompiliert.
   Neue Geometrie `site|1|0|0|#4f9a5a|#d8d2c3` aus `siteGeometry` (`js/render3d/site3d.js:336`), eingehängt in
   `Town3D.setOf` (`js/render3d/town3d.js:1022-1038`) mit `makeKitMaterial()` (`js/render3d/kit3d.js:1495`), gezeichnet in
   `Renderer3D.objects3d` (`js/render3d/renderer3d.js:1517`, aufgerufen aus `:843`).
3. **Zweiter gleichartiger Stall in Seed 3 bei 20,767 min (502–537 ms):** erste **Überdachung/Shelter eines Fliegerhorst-
   Stellplatzes** (`airbase|stand|2|glass`). `Town3D.glassMat` (`js/render3d/town3d.js:1010-1013`) legte beim ersten
   Glas-Satz ein neues `makeKitMaterial({ opacity })` an; dessen Programmvariante (transparent, ohne `OPAQUE`) wurde erst
   dann kompiliert. In Seed 7 erschien dieser Typ erst bei Minute 23,43 (10×-Lauf), in Seed 11 in 20–22 min nicht.
4. **Weitere Ersterscheinungs-Stalls in Minute 0–25 (10×-Lauf):** derselbe Glas-Stall bei 23,43 min (Seed 7, 594,5 ms)
   bzw. 14,37 min (Seed 3, 524,2 ms); kleinerer neuer Programmzweig bei 7,12 / 5,85 min (~33–35 ms): `Units3D.fxMaterial`
   (Rotoren/Nachbrenner, `js/render3d/units3d.js:453-460`). Keine neuen Textur-Uploads nach dem Start.

### Belege Phase 1 (Messhaken unter `docs/superpowers/plans/ki-perf/vorwaermen-skripte/`)

- `front-probe.mjs` (Hardware `?stress=20`, GL-Wrapper, `renderer.info`, Town3D-Sätze mit/ohne `instanceColor`, CDP-Trace):
  sechs Läufe Seed 7, Stall jeweils bei Spielminute 21,033 mit `renderMs` 520,6 / 633,6 / 552,5 / 643,3 / 524,0 / 595,3 ms,
  +1 Programm, +1 Geometrie, +0 Texturen, neuer Town3D-Satz `site|…|.nc` (erster ohne `instanceColor`).
  Shader-Defines: Vertex `USE_INSTANCING | HAS_NORMAL | USE_COLOR | USE_SHADOWMAP | SHADOWMAP_TYPE_BASIC`, Fragment
  `USE_COLOR | USE_SHADOWMAP | SHADOWMAP_TYPE_BASIC | OPAQUE` (ohne `USE_INSTANCING_COLOR`).
  CDP-Trace: Hauptthread-Frame 605,7 ms, `GLES2Implementation::GetProgramiv` 546,9 ms, GPU-Prozess `WebGL`-Task 546,7 ms;
  kein `texImage2D`/`copyTextureToTexture` im Stallfenster, Texturen konstant 45.
- `firstall-probe.mjs` (`?stress=2&speed=10` über Minute 2–27): Glas-Stall Seed 7 bei 23,43 min (594,5 ms), Seed 3 bei
  14,37 min (524,2 ms); kleinerer Programmzweig (ohne `HAS_NORMAL`, mit `DOUBLE_SIDED`) bei 7,12 / 5,85 min.
- `sim-probe.mjs` / `sim-first.mjs`: reine Node-Simulationssonden zum Abgleich der Spielinhalte.

## 2. Phase 2 – Umsetzung (vollständiges Vorwärmen)

### 2.1 Lazy erzeugte Materialien beim Aufbau anlegen

| Datei:Zeile | Änderung |
|---|---|
| `js/render3d/airbase3d.js:26` | `airbaseAlphas = [SEE2, SEE3]` exportiert (0,56 / 0,64) |
| `js/render3d/town3d.js:26,972-974` | `Town3D` legt beide Glas-Materialien über `glassMat(a)` schon im Konstruktor an (gleiche Parameter wie bisher) |
| `js/render3d/props3d.js:243,260-266` | `Props3D` legt im Konstruktor alle Varianten an: `o`, `t`, `i`, `ti` und die durchscheinenden Deckkraftwerte `0.18, 0.32, 0.35, 0.55, 0.88` (aus `civprops.js`, `fences.js`, `milprops.js`, `refprops.js`) |
| `js/render3d/ways3d.js:423-445` | Kachel-Material in `makeTileMaterial()` herausgezogen; Konstruktor legt ein Muster `prewarmTileMat` an (wird bei `dispose` freigegeben) |
| `js/render3d/shade3d.js:405-431` | Glanz-Rückgabe (`glossLift`) über `ensureLift()`/`glossLiftParts()` beim Aufbau anlegbar; `glossLift(gl)` nutzt dieselbe Szene |
| `js/render3d/units3d.js:453` | `fxMaterial` war bereits eager (nur das Kompilieren wurde später ausgelöst) |

### 2.2 Vorwärmen in `Renderer3D` (`js/render3d/renderer3d.js:467-702`)

`_prewarm3d()` wird am Ende des Konstruktors (`:456`) aufgerufen. Es legt **unsichtbare Stellvertreter-Szenen** mit je einem
Objekt je Materialvariante an (keine Änderung der echten Szenen), ruft `renderer.compileAsync(scene, camera, lichtSzene)`
(three 0.187 bietet es; nutzt `KHR_parallel_shader_compile`) und wartet über die neuen `renderer.info.programs`-Einträge
(`isReady()`), bis **alle** Varianten fertig sind (three's `compileAsync` prüft je Material nur `currentProgram`, deshalb
zusätzlich eigene Bereitschaftsprüfung über alle neuen Programme). Ohne `KHR_parallel_shader_compile` blockiert die
Bereitschaftsprüfung einmalig (synchrones Laden); ohne `compileAsync` wird `compile` + `getProgramParameter(LINK_STATUS)`
verwendet. Danach werden die Stellvertreter-Geometrien freigegeben (`dispose`) und alle vorhandenen Texturen der
vorbereiteten Materialien mit `gl.initTexture` hochgeladen (Rausch-/Detailtextur, Paletten, Wetter-Höhenkarte, Kit-/Lackfotos,
soweit vorhanden). Das Muster `stdDepth` bleibt als Programminhaber erhalten und wird erst in `dispose()` freigegeben.

`render(view)` (`:809`) zeigt bis `prewarm.done` eine leere Leinwand in Hintergrundfarbe (`BG`) und startet erst dann das
echte Bild — kein halbfertiges Bild, keine Blockade des Hauptthreads während des Wartens.

**Systematische Variantenliste** (alle in `_prewarm3d()` als Stellvertreter angelegt; three unterscheidet je Material
Shader-Quelle, Instancing, `instanceColor`, Normale/`HAS_NORMAL`, Vertexfarben/`USE_COLOR`, `OPAQUE`/transparent,
`DOUBLE_SIDED`/`FLIP_SIDED`, Schatten (`USE_SHADOWMAP`, `SHADOWMAP_TYPE`), Lichtanzahl/-schatten, `depthPacking`,
Ziel-Farbraum `linear` (Post-Zwischenbild) bzw. `sRGB` (Leinwand)):

| Material / Szene | Stellvertreter / Varianten |
|---|---|
| Town3D `makeKitMaterial` (kit3d) | InstancedMesh, position+normal+color; **instanceColor ja/nein** (Team-Familien vs. `site`/`ruin`/`fort`); **Schatten an/aus** (Haupt- und Glas-Material, Pausenmenü Schatten); Ziel-Farbraum passend (`linear` bei Post an, sonst `sRGB`) |
| Town3D Glas (`glassMat`) | InstancedMesh + instanceColor, transparent, normals+color; Deckkraft 0,56 und 0,64 (gleiches Programm, beide Materialien angelegt); Schatten an/aus |
| Town3D-Tiefe `ruin3d-depth` (damage3d) | InstancedMesh, instanceColor ja/nein; `side` BackSide und DoubleSide (Schattenkarte setzt `shadowSide`), Ziel `linear` (Schatten-Renderziel), `ShadowMap` an |
| Standard-Schatten-Tiefe (three intern, `MeshDepthMaterial` BasicDepthPacking) | InstancedMesh, instanceColor ja/nein; `side` BackSide und DoubleSide; eigenes Stellvertreter-Material mit `depthPacking` 3200, Ziel `linear`, Schatten an |
| Units3D `material` / `fxMaterial` | `material`: InstancedMesh, normal+color, ohne instanceColor, opaque; `fxMaterial`: InstancedMesh, color ohne Normale, transparent, DoubleSide |
| Wrecks3D `material` / `fadeMaterial` | InstancedMesh, normal+color, ohne instanceColor; opaque bzw. transparent |
| Trees3D `material` | InstancedMesh, normal+color, ohne instanceColor (Bild und Schattenwerfer teilen das Programm) |
| Nature3D `bushMat` / `solidMat` | InstancedMesh, normal+color, ohne instanceColor |
| Grass3D `mat` / `baseMat` | InstancedMesh, position ohne Normale/Farbe; opaque DoubleSide bzw. transparent DoubleSide |
| Props3D `mats` | InstancedMesh, normal+color; `o` ohne instanceColor, `t`/`i`/`ti` mit instanceColor; transparente Deckkraftvarianten (`ALPHA`-Define) ohne instanceColor |
| Bridge3D `mat` | InstancedMesh, normal+color, ohne instanceColor |
| Wires3D `mat` (LineBasicMaterial) | LineSegments, position ohne Normale/Farbe |
| Billboards `material` | Mesh, position/uv, ohne Normale/Farbe, transparent DoubleSide |
| Sun3D `catcherMat` (ShadowMaterial) | Mesh, position ohne Normale/Farbe, Schatten an, Ziel `linear` |
| Outline3D `depthMat` (overrideMaterial) / `mat` | Mesh/InstancedMesh mit/ohne Normale, mit/ohne instanceColor; `mat` Vollbild-Viereck (Ziel passend) |
| Ground3D `groundMat`/`skirt`/Wasser/`waterGlint` | Mesh, position+aH ohne Normale/Farbe; opaque/transparent DoubleSide; Wasser-Glitzer (HDR) eigener Shader |
| Ways3D `railMat` / Kachelmaterial | Mesh, normal bzw. position+aH (kein normal); Kachel transparent DoubleSide (Muster) |
| Fog3D `material` | Mesh, position ohne Normale/Farbe, transparent premultiplied DoubleSide |
| Tracks3D `stampMat` / `fadeMat` | Mesh, PlaneGeometry (position+normal+uv), Ziel `linear` (eigenes Renderziel) |
| Screen3D `decal`/`veil`/`mult`/`glow`/`vig`/`projMat` | Mesh, position+uv bzw. Bodenposition; Ziel passend |
| Post3D `mat`/`clampMat`, Bloom `matPre`/`matDown`/`matUp`, AA `mat`, DoF `blurMat`/`mixMat`, Shafts `mats[0]`/`mats[1]`, `glossLift` | Vollbild-Viereck (PlaneGeometry), Ziel `linear` für Renderziele, `sRGB` für AA/Post auf der Leinwand; Shafts beide Schattenkarten-Varianten (Vergleichs-/Rohtiefe); Bloom alle drei Shader |
| Fx3D `material` | Mesh (InstancedBufferGeometry), position ohne Normale/Farbe, transparent DoubleSide |
| Weather3D Regen/Schnee/Spritzer | je Mesh, position ohne Normale/Farbe, transparent DoubleSide |
| Lights3D `material` / `maskMaterial` | Mesh, position ohne Normale/Farbe, transparent DoubleSide |

**Nicht vorhanden:** Skinning, Morph-Targets, Morph-Normals/-Colors, `THREE.Fog`/`scene.fog` (der Nebel ist ein eigener
Shader `Fog3D`, vorgewärmt) — dafür gibt es keine Varianten. `material.side`/`transparent` werden in `Town3D.end`/
`setKitGlow` ohne `material.needsUpdate` geändert und lösen in three deshalb kein neues Programm aus; geprüft sind die
tatsächlich entstehenden Varianten.

### 2.3 Nachweis: kein neues Programm nach dem Vorwärmen

`program-probe.mjs` (Hardware, `--stress … --speed 10`, 10 Spielminuten; Vergleich der Programmschlüssel direkt beim
Ende des Vorwärmens mit dem Laufende, zusätzlich Typen-/Einheitenliste):

| Lauf | Vorwärmen | Programme nach Vorwärmen | am Ende | neu | max. `renderMs` | Bilder > 50 ms | Fehler |
|---|---|---:|---:|---:|---:|---:|---:|
| Seed 7, Stress 20, 20→30 min | 1168,7 ms (compileAsync) | 72 | 72 | **0** | 36,5 ms | 0 | 0 |
| Seed 3, Stress 20, 20→30 min | 1115,6 ms | 73 | 73 | **0** | 38,2 ms | 0 | 0 |
| Seed 7, Stress 2 (frühe Partie), 2→12 min | 931,6 ms | 72 | 72 | **0** | 32,4 ms | 0 | 0 |
| Seed 7, Stress 20, `?mood=night&wx=rain` (0,2 min) | 1130,5 ms | 72 | 72 | **0** | 16,0 ms | 0 | 0 |

Vorher (Baseline ohne Vorwärmen) kamen im 10-Minuten-Lauf Seed 3 noch zwei Tiefenprogramme (`depth,highp,…3200,
8388611/8388609`) im ersten Bild hinzu; nach Korrektur des Standard-Tiefenmaterials (`BasicDepthPacking` 3200 statt
`RGBADepthPacking`) entstehen auch diese nicht mehr. Die Typenliste umfasste im 10-min-Lauf Seed 7 34, Seed 3 37
Einheiten-/Gebäudetypen (u. a. `fpv`, `tank2`, `mlrs`, `gepard`, `pzh`, `su27`, `gunship`, `airbase`, `site`).

## 3. Messungen vorher/nachher

Alle Läufe auf demselben ruhigen Rechner (Freigabe durch Daniel), Hardware-WebGL, 1280×800, Detail/Schatten hoch,
`speed=1` (sofern nicht anders angegeben), 4 KIs normal, Eroberung, Fluss, Forschung, Wetter/Mood aus. Rohdaten-JSONs
außerhalb des Repos (`../vorwaermen-*.json`), Skripte unter `docs/superpowers/plans/ki-perf/vorwaermen-skripte/`.

### 3.1 Ladezeit bis zum ersten Bild (`load-probe.mjs`, normaler Start, Seed 7, 5 Läufe)

Gemessen in der Seite: Klick auf „Start“ → Ende des ersten gerenderten Bildes (`loop.onFrame` nach `renderer.render`,
inkl. Aufbau; zusätzlich erster WebGL-Zeichenaufruf). Median (min–max):

| Kennzahl | vorher | nachher | Δ |
|---|---:|---:|---:|
| Klick → erstes Bild fertig | 1577,9 ms (1557,1–3211,4) | 1571,1 ms (1546,7–2033,9) | −6,8 ms (−0,4 %) |
| Navigation → erstes Bild fertig | 1820,3 ms (1800,5–3877,3) | 1814,4 ms (1786,9–2681,6) | −5,9 ms (−0,3 %) |
| Klick → erster Zeichenaufruf | 1336,6 ms | 1361,3 ms | +24,7 ms |
| Dauer des ersten Bildes (Median aller 5) | 407,8 ms (Kaltlauf 2075,9) | 378,1 ms (Kaltlauf 864,4) | −29,7 ms |
| Vorwärmen (`prewarm.ms`) | – | 489–520 ms (Kaltlauf 1191 ms) | – |

Der Zuwachs ist praktisch null: `compileAsync` läuft während des restlichen Aufbaus von `buildSession` (Karte, HUD,
Minimap) und ist vor dem ersten Bild fertig; der Kaltlauf wird sogar deutlich kürzer (erster Frame 2076 → 864 ms). Die
restliche first-frame-Zeit (Terrain-/Wege-Erstaufbau, Textur-Uploads) ist unverändert.

### 3.2 `ki-frames` (Pflichtmessung, `--stress 20 --mode 3d --duration 120`, 3 Läufe je Seed)

Befehl je Stand: `node tools/ki-frames.mjs --seeds 7,3,11 --runs 3 --stress 20 --mode 3d --duration 120 --json …`
(Nachher-Läufe nach einem abgebrochenen Sammelauf je Seed wiederholt, gleiche Optionen; Dateien `vorwaermen-after-3d.json`
(Seed 7), `vorwaermen-after-3b.json` (Seed 3), `vorwaermen-after-11b.json` (Seed 11)). Messfenster Minute 20–22.

**Rohwerte je Lauf (Bildabstand Max in ms, Bilder > 25 ms / > 50 ms im 120-s-Fenster, Render Max in ms):**

| Stand | Seed | Lauf | Bildabstand Max | > 25 ms | > 50 ms | Render Max |
|---|---:|---:|---:|---:|---:|---:|
| vorher | 7 | 1 | 597,5 | 4 | 2 | 594,1 |
| vorher | 7 | 2 | 576,8 | 4 | 2 | 571,0 |
| vorher | 7 | 3 | 541,9 | 3 | 2 | 537,4 |
| vorher | 3 | 1 | 541,9 | 6 | 3 | 537,5 |
| vorher | 3 | 2 | 646,1 | 8 | 4 | 640,6 |
| vorher | 3 | 3 | 521,1 | 6 | 3 | 517,4 |
| vorher | 11 | 1 | 97,3 | 8 | 1 | 35,4 |
| vorher | 11 | 2 | 90,3 | 8 | 1 | 32,3 |
| vorher | 11 | 3* | 180,7 | 176* | 9* | 59,9* |
| nachher | 7 | 1 | 97,0 | 3 | 1 | 36,7 |
| nachher | 7 | 2 | 111,1 | 3 | 1 | 36,9 |
| nachher | 7 | 3 | 90,4 | 3 | 1 | 36,7 |
| nachher | 3 | 1 | 62,6 | 4 | 1 | 37,0 |
| nachher | 3 | 2 | 97,3 | 4 | 1 | 37,7 |
| nachher | 3 | 3 | 110,9 | 4 | 1 | 37,8 |
| nachher | 11 | 1* | 173,7 | 73* | 10* | 67,4* |
| nachher | 11 | 2 | 97,3 | 9 | 1 | 35,9 |
| nachher | 11 | 3 | 83,4 | 8 | 1 | 35,6 |

\* Systemlast-Ausreißer (Start des Laufs 65–80 s statt 40–49 s, Render Ø 10,5–11,6 ms statt 4,8–5,3 ms, gleiche
Erscheinung in vorher und nachher); Median über alle 3 Läufe bleibt stabil.

**Median (min–max) der 3 Läufe:**

| Seed | Kennzahl | vorher | nachher | Δ |
|---:|---|---:|---:|---:|
| 7 | Bildabstand Max | 576,8 (541,9–597,5) | 97,0 (90,4–111,1) | **−83 %** |
| 7 | Bilder > 25 ms / 2 min | 4 (3–4) | 3 (3–3) | −25 % |
| 7 | Bilder > 50 ms / 2 min | 2 (2–2) | 1 (1–1) | **−50 %** |
| 3 | Bildabstand Max | 541,9 (521,1–646,1) | 97,3 (62,6–110,9) | **−82 %** |
| 3 | Bilder > 25 ms / 2 min | 6 (6–8) | 4 (4–4) | −33 % |
| 3 | Bilder > 50 ms / 2 min | 3 (3–4) | 1 (1–1) | **−67 %** |
| 11 | Bildabstand Max | 97,3 (90,3–180,7) | 97,3 (83,4–173,7) | 0 % |
| 11 | Bilder > 25 ms / 2 min | 8 (8–176) | 9 (8–73) | +12 % (Streuung) |
| 11 | Bilder > 50 ms / 2 min | 1 (1–9) | 1 (1–10) | 0 % |

Der 0,5-s-Stall (Seed 7 und 3) ist verschwunden; als größter Abstand bleibt der bekannte GPU-/Compositor-Stall von
~62–111 ms (in Geraete.md bereits als GPU-/Compositor-Wartezeit beschrieben). Seed 11 hatte schon vorher keinen 0,5-s-Stall
und bleibt im Rahmen der Streuung.

### 3.3 Früher Lauf ab Spielbeginn (`early-probe.mjs`, Seed 7, normaler Start Minute 0, 10 Spielminuten bei 1×)

| Kennzahl | vorher | nachher |
|---|---:|---:|
| erster Frame `renderMs` (Ladeaufbau) | 1887,2 ms | 722,8 ms |
| zweiter Frame `renderMs` | 151,0 ms | 147,9 ms |
| größter `renderMs` **nach** den Ladebildern | 40,9 ms (bei 5,130 min, Rotor-/Effekt-Erstcompile) | 14,0 ms |
| Bilder mit `renderMs` > 25 / > 50 ms im 10-min-Lauf | 3 / 2 (alle Lade-/Erstcompile) | 2 / 2 (nur erstes und zweites Bild) |
| Bildabstand Max | 1897,6 ms | 731,8 ms |
| Bilder mit Bildabstand > 25 / > 50 ms | 2017 / 3 | 1248 / 3 |

Die Bildabstand-Zählungen > 25 ms enthalten lange Phasen mit 28–35 ms Abstand bei nur 14 ms CPU-Arbeit (System-/Compositor-
Takt, in beiden Ständen); entscheidend sind die `renderMs`-Werte: Nach den zwei Ladebildern gibt es nachher **kein**
Bild > 25 ms mehr (vorher der 40,9-ms-Erstcompile), und das erste Bild ist um 62 % kürzer.

### 3.4 Fotos an denselben Spielzeitpunkten (`photos-probe.mjs`)

Exakt vorangespulte Spielzeit (Ticks bis Zielzeit, gleiche Kamera auf das Objekt zentriert, gleicher Seed):

| Szene | Seed | Spielminute | Fokus | Sets/Einheiten | Dateien | Pixeldifferenz (max. Kanal / Mittel / Pixel > 10) |
|---|---:|---:|---|---|---|---|
| Baustelle | 7 | 21,0608 | `site\|1\|0\|0\|#4f9a5a\|#d8d2c3` | 86 / 155 | `.smoke/vorwaermen/{before,after}-site.png` | max 221 / Ø 0,18 / 0,21 % |
| Fliegerhorst Glas | 3 | 20,8008 | `airbase\|stand\|2\|glass` | 69 / 174 | `…/{before,after}-glass.png` | max 222 / Ø 0,33 / 0,50 % |
| Helikopter | 7 | 21,0608 | `transporter` | 83 / 155 | `…/{before,after}-heli.png` | max 220 / Ø 1,07 / 2,29 % |

Spielzustand, Fokusobjekt, Anzahl Szenen-Sätze und Einheiten sind identisch; die Pixelunterschiede liegen in animierten
Bereichen (Gras, Rauch, Wasser, Rotorblätter, Zeit-uniformes Wetter/Ansicht) zwischen zwei Aufnahmen. Keine strukturelle
Änderung (gleiche Objekte/Flächen); Fotos bleiben in `.smoke/vorwaermen/` zur Sichtprüfung.

## 4. Geänderte Dateien (Phase 2)

- `js/render3d/airbase3d.js` (Glas-Deckkraftwerte exportiert)
- `js/render3d/town3d.js` (Glas-Materialien im Konstruktor)
- `js/render3d/props3d.js` (alle Materialvarianten im Konstruktor)
- `js/render3d/ways3d.js` (Kachel-Materialmuster `prewarmTileMat`)
- `js/render3d/shade3d.js` (`glossLiftParts()`/`ensureLift()`)
- `js/render3d/renderer3d.js` (`_prewarm3d()`, `compileAsync`-Vorwärmen, Textur-Init, Render-Sperre bis fertig)
- Messskripte: `docs/superpowers/plans/ki-perf/vorwaermen-skripte/{load-probe,program-probe,early-probe,photos-probe}.mjs`
  (Phase-1-Skripte bleiben)
- `docs/superpowers/plans/ki-perf/Vorwaermen.md`, `Vorwaermen-Handover.md`, `docs/changes/vorwaermen.md`
- Keine Änderung an `sw.js` (`CACHE_VERSION` unverändert), `js/game`, `js/ai`, `js/data`, `js/core`, `tools/`.

## 5. Nicht ausgeführte Prüfungen / Grenzen

1. **Menschliche Sichtprüfung der Fotos:** Die Bilder wurden automatisch pixelweise verglichen (Tabelle 3.4); eine
   Sichtprüfung durch Augen konnte im Agenten nicht erfolgen (Bildanzeige nicht verfügbar). Dateien liegen in
   `.smoke/vorwaermen/`.
2. **Laufzeit-Umschalter der Grafik:** Vorgewärmt ist die Startkonfiguration (Detail hoch, Schatten hoch) einschließlich
   der Kit-Schatten-aus-Varianten und der Wetter-/Nacht-Pfade. Wird im Pausenmenü die **Detailstufe** (Post an/aus →
   Ziel-Farbraum wechselt für viele Materialien) oder die **Schattenart** zwischen Mittel (PCF) und Hoch (Basic) gewechselt,
   markiert three die betroffenen Materialien neu und kann neue Programme kompilieren; diese Umschalter waren nicht Teil der
   Messläufe und sind nicht vorgewärmt (Ladezeit-/Umfanggrenze).
3. **Kein GPU-Timer:** Wie in Geraete.md; die verbleibenden ~62–111-ms-Spitzen sind GPU-/Compositor-Wartezeit ohne
   JS-Ursache.
4. **Systemlast-Ausreißer:** In je einem Lauf vorher (Seed 11 Lauf 3) und nachher (Seed 11 Lauf 1) lag allgemeine
   Systemlast vor (Startzeit 65–80 s, Render Ø ~10–12 ms); die Mediane sind davon nicht betroffen, die Rohwerte sind
   gekennzeichnet.
5. **Nur Seed 7 im frühen 10-Minuten-Lauf** (wie beauftragt „ein Lauf“); Seeds 3/11 nur im 10×-Programmzuwachs-Lauf
   geprüft. Kein vollständiger `npm test`-Lauf in diesem Paket wegen bekannter 8 roter Windows-Formtests; die betroffenen
   3D-Testdateien wurden ausgeführt (siehe Handover).
