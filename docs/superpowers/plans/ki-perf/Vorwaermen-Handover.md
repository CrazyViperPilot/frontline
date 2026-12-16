# Übergabe Arbeitspaket „Vorwärmen“ – Render-Stall bei Spielminute ≈ 21

## Ziel

Einmaligen Stillstand von ~0,5 s in `renderer.render` bei Spielminute ≈ 21 aufklären und beseitigen (nur Darstellung,
keine Simulation). Ursache in Phase 1 belegen, Phase 2 erst nach Freigabe.

## Stand

- Branch `perf/vorwaermen`, Worktree `../frontline-vorwaermen` (Basis `origin/perf/geraete` `90f0191d`, enthält `main`
  `3cc57563` + `tools/ki-frames.mjs` mit Hardware-Start).
- **Phase 1 erledigt** (Messhaken nur in Hilfsskripten unter `docs/superpowers/plans/ki-perf/vorwaermen-skripte/`,
  keine Änderung an `js/`): Ursache gefunden und belegt; Bericht `docs/superpowers/plans/ki-perf/Vorwaermen.md`.
- Phase 2 (Vorwärmen) noch nicht begonnen — wartet auf Freigabe.

## Phase 1 – Ergebnis

- Stall bei Spielminute **21,033** (Seeds 7 und 3) = **Shader-Kompilierung/-Linken** der neuen Programmvariante des
  Town3D-Materials **ohne `USE_INSTANCING_COLOR`**, ausgelöst durch die erste **Baustelle** (`site`-Familie,
  `team:false`, kein `instanceColor`) im Fenster. `renderMs` 495–643 ms, `renderer.info` +1 Programm, +1 Geometrie,
  +0 Texturen; CDP-Trace: `GetProgramiv` 546,9 ms / GPU-Prozess `WebGL`-Task 546,7 ms, kein Textur-Upload.
- Zusätzlich Seed 3 bei **20,767**: erster **Fliegerhorst-Glas-Satz** (`airbase|stand|2|glass`), lazy neues
  `makeKitMaterial({opacity})` in `Town3D.glassMat` → neuer Programmzweig ohne `OPAQUE` (502–537 ms).
- 10×-Lauf Minute 2–27: derselbe Glas-Stall bei Seed 7 23,43 min (594,5 ms) und Seed 3 14,37 min (524,2 ms); kleiner
  Erstnutzungs-Compile bei 7,12 / 5,85 min (~33–35 ms, `Units3D.fxMaterial`, Rotoren/Nachbrenner). Keine neuen
  Textur-Uploads nach dem Start.
- Code-Stellen: `js/render3d/town3d.js:904-910`, `:1008-1011`, `:1020-1036`; `js/render3d/kit3d.js:1495`;
  `js/render3d/site3d.js:336`; `js/render3d/renderer3d.js:1247` (`:573`); `js/render3d/units3d.js:453`.

## Geänderte Dateien (Phase 1)

- `docs/superpowers/plans/ki-perf/Vorwaermen.md` (Bericht, Phase 1 befüllt)
- `docs/superpowers/plans/ki-perf/Vorwaermen-Handover.md` (diese Datei)
- `docs/superpowers/plans/ki-perf/vorwaermen-skripte/front-probe.mjs` (Messhaken + CDP-Trace)
- `docs/superpowers/plans/ki-perf/vorwaermen-skripte/firstall-probe.mjs` (10×-Lauf 0–25 min)
- `docs/superpowers/plans/ki-perf/vorwaermen-skripte/sim-probe.mjs`, `sim-first.mjs` (Simulationssonden)
- Keine Änderung an `js/`, `sw.js`, `tools/`.

## Tests (Phase 1)

- Keine Spielcode-Änderung; `npm test`/`test:quick` in Phase 1 nicht nötig (Hinweis: 8 bekannte rote Formtests unter
  Windows durch CRLF-Checkout, nicht angefasst).
- Neue Skripte mit LF-Zeilenenden; `node --check` auf den Browser-Skripten geprüft.

## Nächster Schritt

Freigabe durch Daniel abwarten; danach Phase 2: Vorwärmen der Town3D-Materialvarianten (mit/ohne `instanceColor`,
Glas-Deckkraftwerte, ggf. `DOUBLE_SIDED`), `Units3D.fxMaterial` und ggf. weiterer Zweige über `renderer.compile`/
`renderer.initTexture` beim Laden der 3D-Ansicht; Ladezeit und `ki-frames` vorher/nachher messen (Rechner ruhig),
Fotos bei Minute 21 vergleichen, Bericht/Übergabe/`docs/changes/`-Eintrag ergänzen.
