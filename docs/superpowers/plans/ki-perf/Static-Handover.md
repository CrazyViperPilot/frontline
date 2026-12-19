# Static – Übergabe

Zweig `perf/static` (aus `perf/wege`), Worktree `..\frontline-static`. Nicht gemergt, kein Release, `main` unberührt.

**Stand:** Phase 1 (Ursache) und Phase 2 (Vorbau der Stadt-Geometrien) fertig, gemessen. Bericht: `Static.md` (Abschnitt 7).

**Geändert:** `js/render3d/town3d.js` (`warmQ`, `warmStep`, Familien-Haken `warm`), `site3d.js` (`siteWarm`), `works3d.js` (`worksWarm`), `renderer3d.js` (Aufruf, `_frameT0`), `js/data/balance.js` (`townWarm3d`), Test `test/static-geometrie.test.js`, Doku (`docs/wo-aendern.md`, `docs/feature-landkarte.md`, `docs/index/render3d-s-w.md`, `render3d-w.md` von Hand, `docs/changes/static.md`).

**Ergebnis:** Fehlgriffe der Geometrie −60 %, Bilder mit CPU-Arbeit > 16,7 ms spät 3,99 → 3,26 je min (Ziel ≤ 1 nicht erreicht), früh 2,0 → 1,0.

**Offen:** Rest-Spitzen spät (`objects3d` ohne Neuaufbau, `drawCityGround`, Wege, GC) – eigenes Paket. Vor dem Merge: `git pull origin main`, `npm run release`, `npm test` (auf Windows `node --test test/*.test.js`; 8 CRLF-„[Form]“-Tests und `imports` gridbfs sind dort rot).

**Skripte:** `static-skripte/` (`messreihe-static.sh`, `auswerten-static-reihe.mjs`, `frames-keys.mjs`, `frames-teile.mjs` …); Rohdaten außerhalb des Repos (`static-messung/`, `static-daten/`).
