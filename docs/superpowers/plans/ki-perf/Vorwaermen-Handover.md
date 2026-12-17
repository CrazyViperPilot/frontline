# Übergabe Arbeitspaket „Vorwärmen“ – Render-Stall bei Spielminute ≈ 21

## Ziel

Einmaligen Stillstand von ~0,5 s in `renderer.render` bei Spielminute ≈ 21 aufklären und beseitigen (nur Darstellung,
keine Simulation). Vollständiges Vorwärmen aller Material-/Programmvarianten beim Laden, Messung vorher/nachher.

## Stand

- Branch `perf/vorwaermen`, Worktree `../frontline-vorwaermen` (Basis `origin/perf/geraete` `90f0191d`, enthält `main`
  `3cc57563` + `tools/ki-frames.mjs` mit Hardware-Start).
- Phase 1 (Ursache) und Phase 2 (Vorwärmen, Messung, Bericht) erledigt; keine offenen Arbeiten für das Paket.

## Phase 1 – Ursache (Commit `5eceaa2a`)

- Stall bei Spielminute **21,033** (Seeds 7/3) = Shader-Kompilierung/-Linken der Town3D-Programmvariante **ohne
  `USE_INSTANCING_COLOR`**, ausgelöst durch die erste Baustelle (`site`-Familie, `team:false`, kein `instanceColor`).
  `renderMs` 495–643 ms, +1 Programm, +1 Geometrie, +0 Texturen; CDP-Trace `GetProgramiv` 546,9 ms, kein Textur-Upload.
- Seed 3 bei 20,767: erster Fliegerhorst-Glas-Satz (`airbase|stand|2|glass`), lazy neues `makeKitMaterial({opacity})`.
- Weitere: Glas-Stall Seed 7 23,43 min / Seed 3 14,37 min; kleiner Rotor-Compile (`Units3D.fxMaterial`) ~33–35 ms.

## Phase 2 – Umsetzung (Commits `68cbec03`, `abe72837` + Doku-Commit)

- Lazy Materialien beim Aufbau: `Town3D` legt beide Glas-Deckkraftwerte an (`airbaseAlphas`), `Props3D` alle
  `o/t/i/ti`- und Deckkraftvarianten (0,18/0,32/0,35/0,55/0,88), `Ways3D` ein Kachelmuster (`prewarmTileMat`),
  `shade3d.glossLiftParts()` die Glanz-Rückgabe; `Units3D.fxMaterial` war bereits eager.
- `Renderer3D._prewarm3d()` (`renderer3d.js:467`) legt unsichtbare Stellvertreter-Szenen je Umgebung (Licht/Schatten/
  Ziel-Farbraum) mit allen Materialvarianten an und nutzt `renderer.compileAsync` (KHR_parallel_shader_compile) plus
  eigene Bereitschaftsprüfung aller neuen Programme; Fallback `compile` + `LINK_STATUS`. Danach Stellvertreter-Geometrien
  frei, `gl.initTexture` für vorhandene Texturen, `dispose` des Renderziels; `stdDepth` bleibt als Programminhaber.
- `render()` (`:809`) zeigt bis `prewarm.done` leere Leinwand in `BG`, dann das erste echte Bild.
- Variantenliste im Bericht `Vorwaermen.md` §2.2 (Instancing/instanceColor, Normale/Vertexfarben, transparent/DoubleSide,
  Schatten an/aus der Kit-Materialien, Tiefenmaterialien Standard + `ruin3d-depth`, Ziel-Farbraum linear/sRGB, Wetter,
  Post/Bloom/AA/DoF/Shafts, Nebel, Umrisse; kein Skinning/Morph/THREE.Fog vorhanden).

## Messergebnisse (Hardware, Rechner ruhig)

- **Ladezeit** (`load-probe.mjs`, 5 Läufe Seed 7): Klick → erstes Bild fertig Median **1577,9 → 1571,1 ms** (Δ −6,8 ms);
  erster Frame-Dauer Median 407,8 → 378,1 ms (Kaltlauf 2075,9 → 864,4 ms); Vorwärmen 489–520 ms (Kaltlauf 1191 ms),
  läuft während des übrigen Aufbaus.
- **ki-frames** (`--stress 20 --mode 3d --duration 120`, 3 Läufe je Seed, Median):
  - Seed 7: Bildabstand Max **576,8 → 97,0 ms** (−83 %), >25 ms 4→3, >50 ms **2→1**
  - Seed 3: Max **541,9 → 97,3 ms** (−82 %), >25 ms 6→4, >50 ms **3→1**
  - Seed 11: Max 97,3 → 97,3 ms, >25 ms 8→9, >50 ms 1→1 (Streuung; je ein Systemlast-Ausreißer markiert)
- **Früher Lauf** (`early-probe.mjs`, Seed 7, Minute 0–10 bei 1×): erster Frame 1887,2 → 722,8 ms; nach den Ladebildern
  vorher 40,9-ms-Erstcompile bei 5,13 min, nachher max. `renderMs` **14,0 ms** (kein Bild >25 ms mehr).
- **Programmzuwachs** (`program-probe.mjs`, 10 Spielminuten bei 10×): Seed 7 Stress 20 72→72, Seed 3 Stress 20 73→73,
  Seed 7 Stress 2 früh 72→72, Stress 20 Nacht+Regen 72→72 — jeweils **0 neue Programme**, max. `renderMs` 32–38 ms,
  0 Bilder >50 ms, keine Fehler.
- **Fotos** an exakten Zeitpunkten (Baustelle 21,0608 min Seed 7; Fliegerhorst-Glas 20,8008 min Seed 3; Helikopter
  21,0608 min Seed 7): gleicher Zustand/Fokus/Sets/Einheiten, Pixeldifferenz klein (Ø 0,18/0,33/1,07 Stufen, Unterschiede
  nur animiert); Dateien `.smoke/vorwaermen/{before,after}-{site,glass,heli}.png`. Menschliche Sichtprüfung durch Daniel
  offen (Bildanzeige im Agenten nicht verfügbar).

## Geänderte Dateien

- `js/render3d/airbase3d.js`, `town3d.js`, `props3d.js`, `ways3d.js`, `shade3d.js`, `renderer3d.js`
- Messskripte unter `docs/superpowers/plans/ki-perf/vorwaermen-skripte/` (`sim-probe`, `sim-first`, `front-probe`,
  `firstall-probe`, `load-probe`, `program-probe`, `early-probe`, `photos-probe`)
- `docs/superpowers/plans/ki-perf/Vorwaermen.md`, `Vorwaermen-Handover.md`, `docs/changes/vorwaermen.md`
- Keine Änderung an `sw.js` (`CACHE_VERSION` unverändert), `js/game`, `js/ai`, `js/data`, `js/core`, `tools/`.
  Alle neuen/geänderten Dateien mit LF-Zeilenenden.

## Tests

- Betroffene 3D-Testdateien in Node: `airbase3d`, `props3d`, `ways3d`, `groundtiles3d`, `perf3d`, `staticcache3d`,
  `glanz3d`, `weather3d`, `lights3d`, `site3d`, `kit3d`, `restbilder3d`, `wrecks3d`, `zerstoerung3d`,
  `zerstoerung-truemmer`, `schattenwerfer3d`, `qa-units3d`, `grass3d`, `naesse3d`, `screen3d`, `dof3d`, `fog3dpost`,
  `hdr3d`, `bridge3d`, `mil3d`, `freecam` → alle grün.
- `npm run test:quick` → 41 grün, 8 rot: die bekannten Windows-CRLF-Formtests (CLAUDE.md, PRD-Zeilen, test/CLAUDE.md,
  PRD-Tabellen, Ordner-CLAUDE.md, Feature-Landkarte, Symbol-Index, PRD-Größen), nicht durch dieses Paket verursacht und
  nicht behoben.
- Kein vollständiger `npm test`-Lauf (lange Testsuite) in diesem Paket.

## Risiken / Offen

- Laufzeit-Umschalter Detailstufe (Post aus → sRGB-Varianten) und Schattenart Mittel↔Hoch (three markiert Materialien neu)
  sind nicht vorgewärmt; die Messläufe (Detail hoch, Schatten hoch) sowie Schatten an/aus der Kit-Materialien sind abgedeckt.
- Fotos nur automatisch pixelweise verglichen; Sichtprüfung durch Daniel steht aus (Dateien in `.smoke/vorwaermen/`).
- Verbleibende ~62–111-ms-Spitzen sind GPU-/Compositor-Wartezeit (kein JS-Problem, wie in `Geraete.md`).
- Aussagen nur für Windows 11 / Ryzen 7 7700X / RTX 4070 Ti SUPER / Chromium 160.
