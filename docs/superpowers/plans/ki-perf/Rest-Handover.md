# Rest-Spitzen – Übergabe

Zweig `perf/rest-spitzen` (aus `perf/static`), Worktree `.claude\worktrees\rest-spitzen-bbdeaa`. Nicht gemergt, kein Release, `main` unberührt.

**Stand:** Phase 1 (Ursache) fertig, gemessen. Bericht: `Rest.md`. **Phase 2 wartet auf Freigabe von Daniel.** Am Spiel ist nichts geändert.

**Ergebnis:** Spät 3,73 Bilder/min über 16,7 ms (früh 0,4). Müllsammler ist keine Ursache. Rangliste: Stadt-Geometrie erster Zugriff 1,08/min, Simulation `game.update` 0,94, Straßen (`updateRoadChunks`) 0,45, Einheiten-Geometrie (`geoOf`, `addEmblem`; größte Einzelspitzen) 0,40, Stadt-KI 0,36, three.js 0,18, KI Armee 0,18.

**Empfehlung:** Phase 2 = Vorbau der Einheiten-Geometrien (A) und Erweiterung des Stadt-Vorbaus (B), nur `js/render3d`; erwartet spät ≈ 2,0–2,4 je min. `citylayer.js` (C) braucht Freigabe. Ziel ≤ 1 spät ist ohne Eingriff in die Simulation (`js/game`, `js/city`, `js/ai`, ≈ 1,5 je min) nicht erreichbar.

**Skripte:** `rest-skripte/` (`frames-rest.mjs`, `auswerten-rest.mjs`, `messreihe-rest.sh`; Aufruf im Kopf der Dateien). Rohdaten und Auswertungen außerhalb des Repos: `C:\Users\daniel\Documents\Projekte\rest-daten\reihe1\`.
