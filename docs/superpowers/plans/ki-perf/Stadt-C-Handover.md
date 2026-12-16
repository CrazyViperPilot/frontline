# Übergabe: Paket „Stadt-C“ (Stadt-KI-Hotspots, bitgenau)

Diese Datei hält den Stand so fest, dass ein anderer Agent übernehmen kann; sie wird nach jedem Punkt aktualisiert.

- **Branch:** `perf/stadt-c` (Basis `origin/perf/schnitt`, `760b15e5`), Worktree `/home/daniel/projects/frontline-stadt-c`
- **Stand:** Alle Punkte 2–6 umgesetzt, geprüft, gemessen, gepusht; Bericht/Übergabe im Abschluss-Commit
- **Zuletzt aktualisiert:** 2026-12-16

## 1. Ziel und Auftrag

Hotspots der Stadt-KI in `js/ai/city/**` bitgenau beseitigen: `putDepot` (Anker-Deduplizierung, gemeinsame `netDist`-Vorbereitung,
kein Cooldown), doppelte Aufrufe (`connectPath` in `airbase.js`/`warehouse.js`, `linkSpare` in `build.js`), `parkSite` ohne
`at([x, y])`-Closures/Arrays je Prüfung, `outletsOf`/`keepsOutlets` je Takt cachen (konservative Ungültigmachung), Takt-Cache für
`totals`/`count`/`homeless` nur ohne Zustandsänderung. Keine Änderung an `js/game/**`, `js/ai/think/**`, `js/ai/memory.js`,
Referenzwerten, Balance oder Speicherformat.

## 2. Erledigt / offen

- [x] Worktree, Branch `perf/stadt-c`, `core.autocrlf input`; Doku gelesen; Werkzeuge übernommen (`c8142ed4`) und gepusht.
- [x] Vorher-Baseline nach Rückfrage auf ruhigem Rechner: `ki-profil` raw S3/S7/S11 stress + S7 natur full, zusätzlich
      coarse+insp für Aufrufzahlen/Heap; `metrics`/`econ` vorher; `stateSum` deckt sich mit Profil-Handover §2.
- [x] Punkt 2 `putDepot` (`ea1fd976`): Anker-Deduplizierung + gemeinsame `netDist`-Vorbereitung, kein Cooldown.
- [x] Punkt 3 Doppelaufrufe (`e4d0c451`): `connectPath` in `airbase.js`/`warehouse.js` entfernt; `linkSpare` in
      `build.js`/`extendNet` nur bei nachweislich unverändertem Zustand wiederverwendet.
- [x] Punkt 4 `parkSite` (`c81a8831`): direkte Indexrechnung statt `at`-Closures/Arrays je Prüfung.
- [x] Punkt 5 `outletsOf` (`1f97c07c`): Takt-Cache mit konservativer Invalidierung.
- [x] Punkt 6 `totals`/`count`/`homeless` (`4bbc8898`): Takt-Cache in `grow.js`/`need.js`, Invalidierung bei Zustandsänderung.
- [x] Nachher-Messung nach Rückfrage auf ruhigem Rechner: `stateSum` S3/S7/S11 stress + S7 natur identisch; `metrics`/`econ`
      inhaltlich identisch (nur Laufzeitkopf 10→19 s bzw. 28→59 s); `npm test` 1561 Tests / 1551 bestanden / 10 übersprungen /
      0 Fehler / Exit 0 (298,7 s).
- [x] Abschlussbericht `Stadt-C.md`, diese Übergabe, Eintrag `docs/changes/stadt-c.md`, Push auf `origin/perf/stadt-c`.
- [ ] Offen: Abnahme durch Daniel/Koordinator (kein Merge, kein Release in diesem Paket).

## 3. Entscheidungen mit Begründung

1. **Punkt 2 netDist-Vorfilter:** Ein gemeinsamer `gridBfs` vom Straßennetz/depotZone über straßenbaubare Zellen liefert eine
   optimistische Distanz (Ankerzellen sind noch mit enthalten); ist sie schon größer als das mit Geld/Baumaterial bezahlbare
   `maxRoad`, scheitert `connectCells` ohne Zustandsänderung. Kandidaten mit vorhandenen Straßen werden nicht vorgefiltert.
   Wenn ausnahmsweise Straßen gebaut und das Lager abgelehnt wird, werden `net`/`seen` verworfen (konservativ).
2. **Punkt 3 `linkSpare`:** In Seed 7 natur bleibt die Aufrufzahl 372, weil `extendNet` dort bei jedem FOB-Anker tatsächlich
   eine Straße baut (Zustand ändert sich); die Wiederverwendung greift nur im nachweislich zustandsgleichen Fall
   (`extendNet` liefert `false`). `warehouse.js` legt den einmal berechneten Weg mit denselben Befehlen wie `connectCells`
   und bricht bei zu wenig Baumaterial/Geld weiterhin vor dem Straßenbau ab.
3. **Punkt 5 `outletsOf`-Cache:** Schlüssel/Validierung umfassen `game.time`, die `roadLinked`-Maskenidentität, `buildRules`,
   `mapRoads`/`own`/`blocked`/`rubble`-Referenzen und die `c.ver` der übrigen Städte; jede Abweichung rechnet neu.
4. **Punkt 6 Takt-Cache:** Nur Basiswerte aus unverändertem Stadtzustand (`totals`, Zellenbestand ohne `add`) und `homeless`
   bei Bedarf; `add` wird je Aufruf frisch aufaddiert. `growCells` setzt `need.ver = -1` nach jedem erfolgreichen
   `game.issue` und beim Straßenpfad; `homeless` wird nie über Zustandsänderungen hinweg gehalten.
5. **Kein `putDepot`-Cooldown, kein `growCells`-Skip nach `aiStation`:** laut Auftrag nur als Vorschlag mit
   Verhaltensänderung dokumentiert.

## 4. Geänderte Dateien

| Datei | Zweck |
|---|---|
| `tools/ki-profil.mjs`, `tools/f6-takt.mjs`, `tools/f6-simbench.mjs` | Werkzeugübernahme (`c8142ed4`) |
| `js/ai/city/airbase.js` | `putDepot`; `aiHeliDepots`: doppeltes `connectPath` entfernt |
| `js/ai/city/warehouse.js` | doppeltes `connectPath`: bereits berechneten Weg über `game.issue` legen |
| `js/ai/city/roads.js` | `extendNet` mit optionalem `sparePre`; `OUTLETS_CACHE` für `outletsOf` |
| `js/ai/city/build.js` | `linkSpare` einmal berechnen, nur bei unverändertem Zustand wiederverwenden |
| `js/ai/city/park.js` | `parkSite` ohne `at([x, y])`-Closures/Arrays je Prüfung |
| `js/ai/city/grow.js`, `js/ai/city/need.js` | Takt-Cache für `totals`/`count`/`homeless` |
| `docs/index/ai-city.md` | mit `npm run index` erneuert |
| `docs/changes/stadt-c.md` | Änderungseintrag (eine Zeile) |
| `docs/superpowers/plans/ki-perf/Stadt-C.md` | Bericht |
| `docs/superpowers/plans/ki-perf/Stadt-C-Handover.md` | diese Übergabe |

Nicht angefasst: `js/game/**`, `js/ai/think/**`, `js/ai/memory.js`, `test/kiablaufhelp.js`, Referenzwerte.

## 5. Testergebnisse

| Punkt | Schutz-Tests | `test:quick` | `stateSum` |
|---|---|---|---|
| 2 `putDepot` | grün | 45/45 nach `npm run index` | S3 stress unverändert (`c7738df271bc`/`ec3a32fc2972`) |
| 3 Doppelaufrufe | grün | 45/45 nach `npm run index` | S7 natur unverändert (`d0f9e70d72d4`/`db3c64cf463e`) |
| 4 `parkSite` | grün | 45/45 | S11 stress unverändert (`7546e49dcf54`/`a207dd3df7ac`) |
| 5 `outletsOf`-Cache | grün | 45/45 nach `npm run index` | S7 natur unverändert (`d0f9e70d72d4`/`db3c64cf463e`) |
| 6 `totals`/`count`/`homeless` | grün | 45/45 nach `npm run index` | S11 stress unverändert (`7546e49dcf54`/`a207dd3df7ac`) |
| `npm test` (alle, auch `[langsam]`) | 1561 Tests: 1551 bestanden, 10 übersprungen, 0 Fehler, Exit 0 (298,7 s) | | alle Seeds/Modi identisch |

`metrics`/`econ`: inhaltlich identisch (nur Laufzeitkopf 10→19 s bzw. 28→59 s).

## 6. Risiken und Hinweise

- **Messumgebung:** Nachher `metrics`/`econ` liefen langsamer (Laufzeitkopf), Inhalt gleich; S7-natur-coarse-Lauf hatte unter
  Last höhere Zeiten (9,68/19,58/35,19 ms), während der saubere raw/full-Lauf 6,54/11,10/18,71 ms direkt zeigt.
- **Konservative Caches:** `outletsOf` und `aiNeed` invalidieren bei jeder Zustandsabweichung; sollte später eine Stelle
  Stadtzellen ohne `c.ver`-Erhöhung ändern, muss die Invalidierung mitgeprüft werden.
- **`linkSpare`-Doppelung:** In den untersuchten Fenstern bleibt die Aufrufzahl gleich, weil `extendNet` fast immer baut;
  die Wiederverwendung ist nur bei `extendNet === false` aktiv und dort bitgenau.
- **Nächste Schritte außerhalb des Pakets:** Browser-Gegenmessung und Pakete A/B/D (`js/game/**`) sind nicht Teil von Stadt-C.

## 7. Nächster Schritt

Abnahme durch Daniel/Koordinator; danach kann der Branch in die Integrationskette einfließen. Kein Merge/Release hier.
