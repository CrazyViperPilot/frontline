# Übergabe: Paket „Stadt-C“ (Stadt-KI-Hotspots, bitgenau)

Diese Datei hält den Stand so fest, dass ein anderer Agent übernehmen kann; sie wird nach jedem Punkt aktualisiert.

- **Branch:** `perf/stadt-c` (Basis `origin/perf/schnitt`, `760b15e5`), Worktree `/home/daniel/projects/frontline-stadt-c`
- **Stand:** Vorbereitung, Vorher-Messung und Punkt 2 (`putDepot`) umgesetzt und grün; Punkte 3–6 offen
- **Zuletzt aktualisiert:** 2026-12-16

## 1. Ziel und Auftrag

Hotspots der Stadt-KI in `js/ai/city/**` bitgenau beseitigen: `putDepot` (Anker-Deduplizierung, gemeinsame netDist-Vorbereitung,
kein Cooldown), doppelte Aufrufe (`connectPath` in `airbase.js`/`warehouse.js`, `linkSpare` in `build.js`), `parkSite` ohne
`at([x, y])`-Closures/Arrays je Prüfung, `outletsOf`/`keepsOutlets` je Takt cachen (konservative Ungültigmachung), Takt-Cache für
`totals`/`count`/`homeless` nur ohne Zustandsänderung. Keine Änderung an `js/game/**`, `js/ai/think/**`, `js/ai/memory.js`,
Referenzwerten, Balance oder Speicherformat.

## 2. Erledigt / offen

- [x] Worktree, Branch `perf/stadt-c`, `core.autocrlf input`; Doku gelesen; Werkzeuge übernommen (`c8142ed4`) und gepusht.
- [x] Vorher-Baseline nach Rückfrage auf ruhigem Rechner: `ki-profil` raw S3/S7/S11 stress + S7 natur full, zusätzlich
      coarse+insp für Aufrufzahlen/Heap; `metrics`/`econ` vorher; `stateSum` deckt sich mit Profil-Handover §2.
- [x] Punkt 2 `putDepot`: Anker-Deduplizierung + gemeinsame `netDist`-Vorbereitung, kein Cooldown; Schutz-Tests + `test:quick` grün;
      S3 stress `stateSum` unverändert, `connectPath` 5 144 → 188, `gridBfs` 17 962 → 3 566, Heap 2 263,3 → 485,0 MiB.
- [ ] Punkt 3 Doppelaufrufe (`airbase.js` L329+331, `warehouse.js` L65+71, `build.js` L44–45).
- [ ] Punkt 4 `parkSite` ohne `at`-Closures/Arrays je Prüfung.
- [ ] Punkt 5 `outletsOf`/`keepsOutlets` Takt-Cache.
- [ ] Punkt 6 Takt-Cache `totals`/`count`/`homeless` (oder begründet weglassen).
- [ ] Nachher-Messung (raw S3/S7/S11 stress, S7 natur full), `metrics`/`econ` vergleichen, `npm test` (alle, auch `[langsam]`).
- [ ] Abschlussbericht, Änderungseintrag, letzter Push.

## 3. Entscheidungen mit Begründung

1. **Punkt 2 netDist-Vorfilter:** Ein gemeinsamer `gridBfs` vom Straßennetz/depotZone über straßenbaubare Zellen liefert eine
   optimistische Distanz (Ankerzellen sind noch mit enthalten); ist sie schon größer als das mit Geld/Baumaterial bezahlbare
   `maxRoad`, scheitert `connectCells` ohne Zustandsänderung. Kandidaten mit vorhandenen Straßen werden nicht vorgefiltert.
   Wenn ausnahmsweise Straßen gebaut und das Lager abgelehnt wird, werden `net`/`seen` verworfen (konservativ).
2. **Kein `putDepot`-Cooldown:** laut Auftrag nicht umsetzen; nur als Vorschlag mit Verhaltensänderung im Bericht.

## 4. Geänderte Dateien (bisher)

| Datei | Zweck |
|---|---|
| `tools/ki-profil.mjs`, `tools/f6-takt.mjs`, `tools/f6-simbench.mjs` | Werkzeugübernahme (`c8142ed4`) |
| `js/ai/city/airbase.js` | `putDepot`: Anker-Deduplizierung, gemeinsame `netDist`-Vorbereitung, `maxRoad`-Vorfilter |
| `docs/index/ai-city.md` | mit `npm run index` erneuert |
| `docs/changes/stadt-c.md` | Änderungseintrag (eine Zeile) |
| `docs/superpowers/plans/ki-perf/Stadt-C.md` | Bericht (fortlaufend) |
| `docs/superpowers/plans/ki-perf/Stadt-C-Handover.md` | diese Übergabe |

Nicht angefasst: `js/game/**`, `js/ai/think/**`, `js/ai/memory.js`, `test/kiablaufhelp.js`, Referenzwerte.

## 5. Testergebnisse

| Punkt | Schutz-Tests | `test:quick` | `stateSum` |
|---|---|---|---|
| 2 `putDepot` | grün | 45/45 nach `npm run index` | S3 stress unverändert (`c7738df271bc`/`ec3a32fc2972`) |

## 6. Risiken und Hinweise

- `putDepot`-Vorfilter ist konservativ (optimistische Distanz); bei eigener Straßeninsel wird wie bisher `connectCells` gerufen.
- `npm test` und Nachher-Messung stehen noch aus (nach Rückfrage bei Daniel, ob der Rechner ruhig ist).
