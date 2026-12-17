# Übergabe Arbeitspaket „Geräte“ – echte Browser-Messung auf Hardware-WebGL

## Ziel

Framezeiten, CPU-Arbeit je Bild und Ursachen der Bilder > 25 ms auf echter Hardware (Windows, NVIDIA RTX 4070 Ti Super,
Hardware-WebGL statt SwiftShader) messen; Ausgangsstand `main` gegen den integrierten KI-Stand (`origin/perf/integration`)
vergleichen. Keine Änderungen am Spielcode.

## Stand

- Branch `perf/geraete`, Worktree `../frontline-geraete` (Basis `origin/main` `3cc57563`).
- Phase 1 erledigt und gepusht: Werkzeug aus `origin/perf/bild` übernommen, Hardware-Startoption ergänzt, Test geschrieben.
- Phase 2 erledigt: alle 24 Messläufe (main + Integration, 3d Seeds 7/3/11 × 3, strategic Seed 7 × 3, je 120 s) auf ruhigem
  Rechner, Auswertung, Bericht `Geraete.md`, Vergleich main/Integration.
- Integration gemessen aus `origin/perf/integration` `72060816` (Worktree `../frontline-geraete-int`, nur `tools/ki-frames.mjs`
  kopiert, nicht committet).

## Erledigt

1. Werkzeug aus `origin/perf/bild` übernommen (Commit `c534b2fd`).
2. Hardware-WebGL: Option `--launch hw` (Vorgabe; eigenes Fenster `headless:false`, `--use-angle=d3d11 --enable-gpu
   --ignore-gpu-blocklist --enable-gpu-rasterization`) über `serve()` aus `tools/smoke.mjs`; `pct`, `statsOf`,
   `SOFTWARE_GL_RE` exportiert (Commit `38d5038a`). Renderer: `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Ti SUPER … D3D11)`.
3. `test/ki-frames.test.js`: `parseArgs`, `pct`, `statsOf`, `SOFTWARE_GL_RE` ohne Browser, 6 Tests, < 0,2 s, grün.
4. Messläufe: siehe Bericht `Geraete.md` § 2 (Befehle, Umgebung) und § 3–4 (Rohwerte, Median). Rohdaten-JSONs außerhalb des
   Repos unter `C:/Users/daniel/Documents/Projekte/geraete-*.json`, nicht eingecheckt.
5. Auswertung als Hilfsskripte unter `docs/superpowers/plans/ki-perf/geraete-skripte/` (`auswertung.mjs`,
   `median-tabellen.mjs`; Aufruf `node … <ordner-mit-json>`).
6. Bericht `Geraete.md`: Hardware, Renderer, Befehle, Rohwerte je Lauf, Median mit Streuung, Ursachenrangfolge,
   Vergleich main → Integration, nicht ausgeführte Prüfungen.

## Kernzahlen (Median, Minute 20–22, Hardware)

- 3d: 59,5–60,0 fps, Bildabstand Ø 16,7–16,8 ms / p95 21,0 / p99 21,1; CPU-Arbeit Ø 5,4–6,1 ms (Rendering 4,6–5,2,
  Simulation 0,8–0,9, KI 0,05–0,08, HUD 0,05); GPU-Warte Ø 10,7–11,4 ms.
- Bilder > 25 ms: 1,5–4,0 je Minute (3d), 0,5 (strategic). Ursachen 3d: Rendering (CPU) 83 % (einmaliger 492–550 ms-Stall
  in `renderer.render` bei Spielminute ≈ 21,0 in Seeds 7/3, `ways3d` 25–31 ms, `staticCache` 5–15 ms), GPU-/Compositor 17 %.
  KI in 30 % der Fälle beteiligt (3–9 ms Eigenanteil, nie Auslöser), GC in 0 Fällen; Nachhol-Ticks nur Folge der 500-ms-Spitze.
- strategic (ohne WebGL): CPU-Arbeit Ø 0,96 ms, 0 Bilder mit Arbeit > 25 ms → CPU-Simulation/KI ruckelt auf dieser Hardware nicht.
- Integration: Stadt-KI Ø −36 % (Seed 7), −23,5 % (Seed 11), CPU-Arbeit Ø −7,9 % (Seed 7), Rendering Ø −7,5 %,
  HUD −40 %, MajorGC −29 % (Seed 7); Bilder > 25 ms unverändert (500-ms-Stall bleibt). In `strategic` GC gesamt +81 %
  (49,7 → 89,8 ms, MajorGC Max 4,0 → 17,1 ms) außerhalb der Streuung. Ein Lauf der Integration (Seed 11, Lauf 2) wirft
  einen HUD-Fehler (`Hud.worksInfo`, `js/ui/hud/info.js:123`).

## Offen

- Nichts für dieses Paket. Mögliche Folgepakete (Empfehlung im Bericht): Material/Texturen vorwärmen (500-ms-Erstnutzungsstall),
  `ways3d.update()` je Frame begrenzen, `staticCache` feiner invalidieren, GC-Zunahme in `strategic` und HUD-Fehler im
  Integrationsstand prüfen.

## Entscheidungen

- Playwright 1.66.0 / Chromium 160.0.8195.19 außerhalb des Repos (`C:/Users/daniel/pw`, `NODE_PATH`), damit kein
  `node_modules` im Repo landet.
- `--launch hw` ist Vorgabe; `--launch default` nutzt weiter `openGame` (Headless-Shell, SwiftShader) für Vergleiche.
- Commits mit `Claude <noreply@anthropic.com>` (GitHub lehnt die lokale Gmail-Adresse wegen E-Mail-Schutz ab); keine
  Änderung der Repo-Konfiguration.

## Geänderte Dateien

- `tools/ki-frames.mjs` (Startoption `--launch hw`, Exporte `pct`/`statsOf`/`SOFTWARE_GL_RE`)
- `test/ki-frames.test.js` (neu)
- `docs/superpowers/plans/ki-perf/Bild.md` (aus `origin/perf/bild` übernommen)
- `docs/superpowers/plans/ki-perf/Geraete.md` (Bericht), `docs/superpowers/plans/ki-perf/Geraete-Handover.md`
- `docs/superpowers/plans/ki-perf/geraete-skripte/auswertung.mjs`, `median-tabellen.mjs` (Hilfsskripte)

## Tests

- `node --test --test-reporter=dot test/ki-frames.test.js` → grün (6 Tests, < 0,2 s).
- `npm run test:quick` → 8 Formtests rot; bekannter CRLF-Checkout-Effekt unter Windows (unter Linux ist `main` grün), nicht
  behoben (außerhalb des Pakets). Details in `Geraete.md` § 7.
- Keine Änderungen an `js/`, `sw.js`, `tools/smoke.mjs`.

## Risiken

- Aussagen nur für Windows 11 / Ryzen 7 7700X / RTX 4070 Ti SUPER / Chromium 160, Minute 20–22 (120 s), Detail/Schatten hoch.
- GPU-/Compositor-Stalls und der 500-ms-Erstnutzungsstall sind nicht bis in den Treiber aufgeschlüsselt (kein GPU-Timer).
- `origin/main` bleibt bei den 8 Formtests unter Windows rot (Bestand).

## Nächster Schritt

Bericht abnehmen; danach ggf. eigenes Paket für die drei Render-Stall-Hebel und den HUD-Fehler im Integrationsstand.
