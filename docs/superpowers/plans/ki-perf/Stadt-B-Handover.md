# Übergabe: Paket „Stadt-B“ (`enemyNear`/`stampDisc` und Zellprüfungs-Allokationen, bitgenau)

Diese Datei hält den Stand so fest, dass ein anderer Agent übernehmen kann; sie wird nach jedem Teilschritt aktualisiert.

- **Branch:** `perf/stadt-b` (gepusht auf `origin/perf/stadt-b`)
- **Basis:** `origin/perf/schnitt` (`760b15e`)
- **Worktree:** `../frontline-stadt-b`
- **Code-Stand:** `464316b` (plus abschließender Doku-Commit für Bericht, Übergabe, Änderungseintrag)
- **Stand:** Abgeschlossen. Alle Vorher-/Nachher-Messungen, Gleichheitstest, Schutz-Tests, `metrics`/`econ` und Gesamttestlauf (`test:fast` a–m + n–z + `test:langsam`) sind 100 % grün und bitgenau.
- **Zuletzt aktualisiert:** 2026-12-16

## 1. Ziel und Auftrag

`enemyNear`/`stampDisc` (P3) und Allokations-Hotspots in `js/game/city/cells.js` (`roadsAround`, `roadLinked`, `roadLinkWhy`, `nbrsOf`, `cellFree`, `accessCells`, `hasRoad`, `buildWhy`) sowie `js/game/city/roadnet.js` (`atEnd`, `mainZone`, `connectPath`, `connectEdge`) **100 % bitgenau** beschleunigen (gleiche `stateSum`, gleiche Befehle, gleiche RNG-Folge). Zuerst Gleichheitstest `test/zellpruefung-gleich.test.js` (Auflage `Schutz.md` §9).

## 2. Erledigt / offen

- [x] Worktree `../frontline-stadt-b` auf `perf/stadt-b` ab `origin/perf/schnitt` (`760b15e`) eingerichtet, alle Vorgaben gelesen.
- [x] Messwerkzeuge (`tools/ki-profil.mjs`, `tools/f6-takt.mjs`, `tools/f6-simbench.mjs`) als Commit `6958fd8` übernommen.
- [x] Vorher-Messungen vollständig (Seeds 3/7/11 `natur/full` und `stress/raw+inspector`, Seed 7 `natur/raw+inspector` und `stress/raw`, `metrics`, `econ`); alle 6 `stateSum`-Paare bei Tick 24000/36000 exakt wie `Profil-Handover.md` §2.
- [x] Gleichheitstest `test/zellpruefung-gleich.test.js` zuerst angelegt, gegen Basisstand grün, Commit `47565ab`.
- [x] Optimierungen in `js/game/city/cells.js` und `js/game/city/roadnet.js` (+ `npm run index`) umgesetzt: Commits `24b50b3` und `464316b` (O(1)-Schnellpfad im selben Tick für `enemyNear`).
- [x] Nachher-Messungen auf derselben Maschine vollständig:
  - `natur/full` (`aiCity` direkt): Seed 3 Ø **21,07 → 13,78 ms (−34,6 %)** (`> 16,7`: 62,7 → 27,6 %), Seed 7 Ø **22,66 → 16,74 ms (−26,1 %)** (`> 16,7`: 71,3 → 45,3 %), Seed 11 Ø **23,51 → 16,89 ms (−28,2 %)** (Max 117,59 → 60,16 ms, `> 16,7`: 73,3 → 39,7 %).
  - `s7-natur-raw --inspector`: äußere `aiCity` Ø **25,48 → 19,39 ms**, Heap-Churn **1 040,08 → 285,32 MiB (−72,6 %)**.
  - `s3-stress-raw --inspector`: äußere `aiCity` Ø **22,36 → 17,50 ms** (p95 47,68 → 33,75 ms, Max 75,08 → 50,57 ms), Heap-Churn **2 093,13 → 217,24 MiB (−89,6 %)**.
  - `s7-stress-raw` (rein): äußere `aiCity` Ø **12,20 → 11,77 ms**, Max 67,86 → 63,33 ms; Heap-Churn (`--inspector`) **250,47 → 157,33 MiB (−37,2 %)**.
  - `s11-stress-raw --inspector`: Heap-Churn **234,35 → 125,76 MiB (−46,3 %)**, p95 36,83 → 34,97 ms.
  - Alle 18 `stateSum`-Prüfsummen (`min20`/`min25`/`min30` über Seeds 3/7/11 in `natur` und `stress`) **100 % identisch** zu Vorher und `Profil-Handover.md` §2.
  - `npm run metrics` und `npm run econ` Vorher/Nachher **100 % inhaltsgleich**.
- [x] Alle Tests grün: `test/zellpruefung-gleich.test.js` (5/5), `ki-ablauf` + `ki-ablauf-spur`, `golden`, `save`, `replay`, `buildrules`, `cityperf`, `test:quick` (45/45), sowie vollständiger Gesamtlauf (aufgeteilt wegen 10-Min-Limit: `test:fast` a–m 1 012/0, `test:fast` n–z 469/0, `test:langsam` 91/0).
- [x] Bericht `docs/superpowers/plans/ki-perf/Stadt-B.md`, Änderungseintrag `docs/changes/stadt-b.md`, diese Übergabe und Push auf `origin/perf/stadt-b`.

## 3. Entscheidungen mit Begründung

1. **`enemyNear` zweistufig (O(1)-Same-Tick + `CITY_DISC_CACHE` + `sameFoeBlds`):** Im selben Tick reicht `h.slot === slot && h.c === c && h.R === R && h.nb === buildings.length && sameFoeVer(h.foeVer, cities, team)` (sonst erzeugt `sameFoeBlds` über hunderte Mauern/Gebäude ~2,1–2,5 s Eigenzeit). Bei jedem Tick-Wechsel oder Versionsänderung prüfen `cityDiscMask` (monotoner Zuwachs / 0 Stempel bei Straße, Wachstum, Flucht, Ruine) und `sameFoeBlds` (exaktes `(b, b.x, b.y)`) vollständig und konservativ.
2. **`nbrsOf` bleibt verschachtelungssicher:** Kein geteilter Scratch-Puffer wegen verschachtelter externer Aufrufer (`js/ai/city/roads.js:245` → `touchesRoad`); stattdessen Direkt-Literal im Innenfeld und vollständige Beseitigung interner `nbrsOf`-Aufrufe in `cells.js` und `roadnet.js`.
3. **`roadLinked` allokiert bei Cache-Miss weiter frisches `Uint8Array`:** Schützt Aufrufer, die Masken über `c.ver++` halten; Cache-Hits sparen alle Template-Strings und `nbrsOf`-Arrays.
4. **Doku-Wächter & Symbol-Index:** `sameFoeVer`-Name für `docs/architektur/stadt.md` und ursprünglicher `nbrsOf`-JSDoc beibehalten; `docs/index/game-city-c-s.md` per `npm run index` (nur KB-Werte) aktuell gehalten.

## 4. Geänderte Dateien

- `tools/ki-profil.mjs`, `tools/f6-takt.mjs`, `tools/f6-simbench.mjs` (`6958fd8`)
- `test/zellpruefung-gleich.test.js` (`47565ab`)
- `js/game/city/cells.js`, `js/game/city/roadnet.js`, `docs/index/game-city-c-s.md` (`24b50b3`, `464316b`)
- `docs/superpowers/plans/ki-perf/Stadt-B.md`, `docs/superpowers/plans/ki-perf/Stadt-B-Handover.md`, `docs/changes/stadt-b.md` (Abschluss-Commit)

## 5. Tests

- `npm run test:quick`: 45/45 grün
- `test/zellpruefung-gleich.test.js`: 5/5 grün (inkl. `[langsam]` Seeds 3/7/11 früh & spät)
- `test/ki-ablauf.test.js` + `test/ki-ablauf-spur.test.js` + `golden` + `save` + `replay` + `buildrules` + `cityperf`: 61/61 grün
- Gesamtlauf über alle 236 Dateien (aufgeteilt wegen 10-Min-Befehlslimit): `test:fast` a–m **1 012/0**, `test:fast` n–z **469/0**, `test:langsam` **91/0** (alle grün)
- `npm run metrics` & `npm run econ`: Vorher/Nachher 100 % inhaltsgleich

## 6. Risiken

- **Same-Tick-Mutation an `game.buildings` ohne Längenänderung:** Würde extern im selben Tick ein gegnerisches Gebäude getötet (`b.alive = false`, `buildings.length` gleich) und *danach* im selben Tick erneut `enemyNear` abgefragt, greift der O(1)-Same-Tick-Pfad (identisch zum früheren `cells.js`-Verhalten); im Spielverlauf tritt das nie auf, da `cleanup()` am Ende von `game.update()` läuft und ein Team nur eigene Gebäude abreißt. Ab dem nächsten Tick erkennt `sameFoeBlds` jede Änderung konservativ.
- **Browser-Gegenmessung:** In dieser Container-Sitzung nicht ausgeführt (`npm run smoke` / `ki-profil browser`); bitgenaue Identität ist in Node vollständig belegt.
- **Hinweis für Integration/Merge:** Enthält die drei übernommenen Messwerkzeuge aus `perf/profil` und `perf/takt` (`6958fd8`) sowie KB-Aktualisierung in `docs/index/game-city-c-s.md`; beim Zusammenführen mit anderen `perf/*`-Branches konfliktfrei zu `transport.js`, `roads.js`, `js/ai/**`, `state.js`, `commands.js`, `economy.js`.

## 7. Nächster Schritt

Review und Zusammenführen von `perf/stadt-b` mit den übrigen `perf/*`-Paketen (Paket A Transport/laneGrid, Paket C Stadt-KI-Hotspots `putDepot`/`parkSite`/`outletsOf`, Paket D inkrementelles `rebuildList`); abschließende Browser-Gegenmessung auf dem Integrationsstand.
