# Übergabe Arbeitspaket „Geräte“ – echte Browser-Messung auf Hardware-WebGL

## Ziel

Framezeiten, CPU-Arbeit je Bild und Ursachen der Bilder > 25 ms auf echter Hardware (Windows, NVIDIA RTX 4070 Ti Super,
Hardware-WebGL statt SwiftShader) messen; Ausgangsstand `main` gegen den integrierten KI-Stand (`origin/perf/integration`)
vergleichen. Keine Änderungen am Spielcode.

## Stand

- Branch `perf/geraete`, Worktree `../frontline-geraete` (Basis `origin/main` `3cc57563`).
- Commits: `c534b2fd` (Werkzeug aus `perf/bild`), `38d5038a` (Hardware-Startoption, Exporte, Test).
- Phase 1 erledigt und gepusht: Werkzeug übernommen, Hardware-Startoption ergänzt, Test geschrieben.
- Phase 2 offen (wartet auf Freigabe, Rechner muss ruhig sein); `origin/perf/integration` liegt als `220d1835` bereit.

## Erledigt

1. `tools/ki-frames.mjs` + `docs/superpowers/plans/ki-perf/Bild.md` aus `origin/perf/bild` übernommen (eigener Commit).
2. Hardware-WebGL im Werkzeug: neue Startoption `--launch` (Vorgabe `hw`, `default` = altes `openGame` mit Headless-Shell).
   `hw` startet Chromium als eigenes Fenster (`headless: false`) mit `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist
   --enable-gpu-rasterization` über `serve()` aus `tools/smoke.mjs` (smoke.mjs selbst unverändert).
   Nachweis: `WebGL: HARDWARE (ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Ti SUPER (0x00002705) Direct3D11 vs_5_0 ps_5_0, D3D11))`,
   Testlauf `--seed 7 --stress 5 --mode 3d --duration 10`: 59,9 fps, Frame Ø 16,7 ms.
3. Exporte in `tools/ki-frames.mjs`: `pct`, `statsOf`, `SOFTWARE_GL_RE` (nur Export-Schlüsselwort, keine Logikänderung).
4. `test/ki-frames.test.js`: prüft `parseArgs` (Vorgaben, Grenzen, Schalter), `pct`, `statsOf` und `SOFTWARE_GL_RE`
   an Beispielstrings; Läufe unter 0,2 s, ohne Browser.

## Offen

- Phase 2: Messläufe `main` (3d + strategic, Seeds 7/3/11, 3 Läufe, 120 s) und `origin/perf/integration` (gleiche Befehle).
- Auswertung, Vergleich, Bericht `Geraete.md` mit Tabellen, Ursachenrangfolge.

## Entscheidungen

- Playwright liegt außerhalb des Repos (`C:/Users/daniel/pw`, Playwright 1.66.0, Chromium 160.0.8195.19 in
  `%LOCALAPPDATA%/ms-playwright`), damit `node_modules` nicht im Repo landet; Aufruf mit
  `NODE_PATH=C:/Users/daniel/pw/node_modules`.
- `--launch hw` ist Vorgabe, damit die Befehle aus dem Auftrag ohne Zusatzschalter auf der NVIDIA-Karte laufen.

## Geänderte Dateien

- `tools/ki-frames.mjs` (Startoption `--launch hw`, Exporte `pct`/`statsOf`/`SOFTWARE_GL_RE`)
- `test/ki-frames.test.js` (neu)
- `docs/superpowers/plans/ki-perf/Geraete.md`, `docs/superpowers/plans/ki-perf/Geraete-Handover.md`

## Tests

- `node --test --test-reporter=dot test/ki-frames.test.js` → grün (6 Tests, < 0,2 s).
- `npm run test:quick` → 41 grün, 8 rot; dieselben 8 Formfehler schon auf `origin/main` (CLAUDE.md/PRD/feature-landkarte
  zu groß, Symbol-Index/PRD-Tabellen veraltet). Nicht von diesem Paket verursacht, nicht angefasst (Spielcode/Doku
  außerhalb des Pakets).

## Risiken

- `headless: false` braucht eine angemeldete Windows-Sitzung mit Bildschirm; bei gesperrtem Bildschirm oder RDP-Trennung
  können Framezeiten anders ausfallen. Fenster während der Messung nicht minimieren.
- GPU-Treiber- und Browser-Nebenlast (andere Agenten in WSL, Spiele) verfälscht die Läufe → Phase 2 nur auf ruhigem Rechner.
- `origin/main` ist bei den Formtests rot (Bestand).

## Nächster Schritt

Freigabe für Phase 2 abwarten, dann Messläufe nach Protokoll.
