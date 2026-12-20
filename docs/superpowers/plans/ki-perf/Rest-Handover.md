# Rest-Spitzen – Übergabe

Zweig `perf/rest-spitzen` (aus `perf/static`), Worktree `.claude\worktrees\rest-spitzen-bbdeaa`. Nicht gemergt, kein Release, `main` unberührt.

**Stand:** Phase 1 (Ursache) und Phase 2 (A+B, Baustellen-Vorbau; nur `js/render3d`) fertig, gemessen. Bericht: `Rest.md` (Abschnitte 6 und 7).

**Geändert:** `js/render3d/units3d.js` (`warmLooks`, `warmStep`), `site3d.js` (`siteWarmAll`), `town3d.js` (`townWarmAll`, `warmGroup`, Familien `town`, `airbase`, `big`), `renderer3d.js` (Aufruf, `_warmFlip`), Tests `test/rest-vorbau.test.js` (neu) und `test/static-geometrie.test.js`, Doku (`docs/feature-landkarte.md`, `docs/index/render3d-s-w.md` von Hand, `docs/changes/rest-spitzen.md`).

**Ergebnis (Stand Baustellen-Vorbau, Commit `1c09a89f`):** Spät mit Profil 5,52 → 3,19 Bilder/min über 16,7 ms (ohne Fensterbeginn 4,46 → 1,9); Stadt-Geometrie-Spitzen 24 → 13, Einheiten-Geometrie 9 → 0. Zwischenstand A+B: 3,39.

**Früher notiert:** Spät mit Profil 5,52 → 3,39 Bilder/min über 16,7 ms (ohne Fensterbeginn 4,46 → 2,2); Einheiten-Geometrie-Spitzen 9 → 0. Die verrauschte vorher/nachher-Reihe zeigt nur die Richtung (9,78 → 7,45). Ziel ≤ 1 spät nicht erreicht (geschätzt ≈ 1,5 im Dauerzustand, nicht gemessen).

**Offen:** `updateRoadChunks` (`citylayer.js`, Freigabe nötig), Sim/KI-Spitzen (eigenes Paket), Abschlussmessung bei ruhigem Rechner. Vor dem Merge: `git pull origin main`, `npm run release`, `npm test` (Windows: `node --test test/*.test.js`, die 9 bekannten roten Tests).

**Skripte:** `rest-skripte/` (`frames-rest.mjs`, `auswerten-rest.mjs`, `messreihe-rest.sh`); Vorher/Nachher mit `static-skripte/messreihe-static.sh`. Rohdaten außerhalb des Repos: `C:\Users\daniel\Documents\Projekte\rest-daten\` (`reihe1` Ursachen, `reihe2` vorher/nachher, `reihe3` nachher mit Profil).
