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

Phase 2 umgesetzt (Commit folgt), Messung wartet auf Daniels Freigabe „Rechner ruhig“:

- Lazy erzeugte Materialien werden beim Aufbau der 3D-Ansicht angelegt: `Town3D` legt die Glas-Materialien für beide
  Fliegerhorst-Deckkraftwerte an (`airbaseAlphas`), `Props3D` alle Deckkraft-/Team-/Tint-Varianten, `Ways3D` ein
  Kachel-Muster (`prewarmTileMat`), `shade3d.glossLiftParts()` die Glanz-Rückgabe-Szene; `Units3D.fxMaterial` war schon eager.
- `Renderer3D._prewarm3d()` legt unsichtbare Stellvertreter-Szenen mit allen Material-/Programmvarianten an (Objekte mit/ohne
  `instanceColor`, Instancing, Normalen/Vertexfarben, transparent, Schatten der Kit-Materialien an/aus, Tiefenmaterialien
  inkl. Standard-Schatten- und Umriss-Tiefe, Wetter, Nebel, Post/Bloom/AA/DoF/Lichtschächte) und ruft `compileAsync`
  (KHR_parallel_shader_compile) bzw. `compile`; danach Stellvertreter-Geometrien frei, `initTexture` für vorhandene Texturen.
  Bis zum Ende des Vorwärmens zeigt `render()` eine leere Leinwand in Hintergrundfarbe (kein halbfertiges Bild).
- Neue Messskripte: `load-probe.mjs` (Ladezeit bis erstes Bild), `program-probe.mjs` (Programmzuwachs nach Vorwärmen,
  10 Spielminuten bei 10×), `photos-probe.mjs` (Fotos an exakten Spielzeitpunkten Baustelle/Glas/Helikopter).

## Offen (Phase 2)

1. Daniel fragen, ob der Rechner ruhig ist; danach Messläufe: Ladezeit vorher/nachher, `ki-frames` (Seeds 7/3/11, 3 Läufe,
   `--stress 20 --mode 3d --duration 120`) vorher/nachher, früher Lauf über 10 Spielminuten vorher/nachher, Programmliste
   nach Vorwärmen gegen 10-min-Lauf, Fotos vorher/nachher.
2. Bei Abweichungen (neue Programme nach Vorwärmen) Varianten ergänzen; Bericht, `docs/changes/`-Eintrag, Commit/Push.
