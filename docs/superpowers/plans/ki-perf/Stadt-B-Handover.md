# Übergabe: Paket „Stadt-B“ (`enemyNear`/`stampDisc` und Zellprüfungs-Allokationen, bitgenau)

Diese Datei hält den Stand so fest, dass ein anderer Agent übernehmen kann; sie wird nach jedem Teilschritt aktualisiert.

- **Branch:** `perf/stadt-b`, Basis `origin/perf/schnitt` (`760b15e`), Messwerkzeuge übernommen (`6958fd8`)
- **Worktree:** `../frontline-stadt-b`
- **Stand:** Vorher-Messungen vollständig (alle 6 `stateSum`-Paare exakt wie `Profil-Handover.md` §2), Gleichheitstest `test/zellpruefung-gleich.test.js` erstellt und gegen Basisstand grün; jetzt startet die Optimierung in `cells.js` und `roadnet.js`.
- **Zuletzt aktualisiert:** 2026-12-16

## 1. Ziel und Auftrag

`enemyNear`/`stampDisc` und Kurzzeit-Allokationen in `js/game/city/cells.js` (`stampDisc`, `enemyNear`, `roadsAround`, `roadLinked`, `nbrsOf`, `cellFree`, `roadLinkWhy`, `accessCells`, `hasRoad`) und `js/game/city/roadnet.js` (`atEnd` sowie heiße Nachbarschleifen) **100 % bitgenau** beschleunigen (gleiche `stateSum`, gleiche Befehle, gleiche RNG-Folge). Zuerst Gleichheitstest `test/zellpruefung-gleich.test.js` nach Auflage `Schutz.md` §9 anlegen.

## 2. Erledigt / offen

- [x] Vorbereitung: Worktree `../frontline-stadt-b`, Branch `perf/stadt-b` ab `origin/perf/schnitt` (`760b15e`).
- [x] Vorgaben gelesen: `CLAUDE.md`, `AGENTS.md`, `js/game/CLAUDE.md`, `js/game/city/CLAUDE.md`, `docs/testen.md`, `Profil-Handover.md`, `Profil.md` (P3/P7), `Schutz.md` (§6 Lücke 4, §9).
- [x] Messwerkzeuge übernommen (`tools/ki-profil.mjs`, `tools/f6-takt.mjs`, `tools/f6-simbench.mjs`) als Commit `6958fd8`.
- [x] Vorher-Messungen vollständig (alle 6 `stateSum`-Paare bei Tick 24000 / 36000 bitgleich zu `Profil-Handover.md` §2):
  - Seed 3 `natur/full`: `min20=6ca642eff572` / `min30=f25fc3d45176` | `aiCity` direkt Ø 21,07 · p95 41,37 · p99 56,01 · Max 67,43 ms (>16,7: 225/359) | `enemyNear` 2 367,9 ms (31,3 %) | `stampDisc` 533 300 Aufrufe / 2 039,9 ms
  - Seed 7 `natur/full`: `min20=d0f9e70d72d4` / `min30=db3c64cf463e` | `aiCity` direkt Ø 22,66 · p95 42,04 · p99 53,25 · Max 79,34 ms (>16,7: 214/300) | `enemyNear` 1 777,3 ms (26,1 %) | `stampDisc` 399 830 Aufrufe / 1 509,6 ms
  - Seed 11 `natur/full`: `min20=971016a07d72` / `min30=6ec459856620` | `aiCity` direkt Ø 23,51 · p95 45,02 · p99 56,90 · Max 117,59 ms (>16,7: 220/300) | `enemyNear` 1 853,2 ms (26,3 %) | `stampDisc` 413 387 Aufrufe / 1 562,2 ms
  - Seed 7 `natur/raw --inspector`: äußere `aiCity` Ø 25,48 · p95 43,90 · p99 56,44 · Max 65,65 ms | Heap-Churn `aiCity`: **1 040,08 MiB**
  - Seed 7 `stress/raw`: `min20=8a2ebfcbf7b0` / `min30=0153a0d83de9` | äußere `aiCity` Ø 12,20 · p95 29,60 · p99 32,50 · Max 67,86 ms (>16,7: 94/300); `--inspector` Heap-Churn: **250,47 MiB**
  - Seed 3 `stress/raw --inspector`: `min20=c7738df271bc` / `min30=ec3a32fc2972` | äußere `aiCity` Ø 22,36 · p95 47,68 · p99 61,13 · Max 75,08 ms | Heap-Churn `aiCity`: **2 093,13 MiB** (`cellFree` 645,5 ms, `atEnd` 617,7 ms)
  - Seed 11 `stress/raw --inspector`: `min20=7546e49dcf54` / `min30=a207dd3df7ac` | äußere `aiCity` Ø 14,60 · p95 36,83 · p99 54,38 · Max 91,86 ms | Heap-Churn `aiCity`: **234,35 MiB**
  - `npm run metrics` und `npm run econ` Vorher-Ausgaben gesichert.
- [x] Gleichheitstest `test/zellpruefung-gleich.test.js` angelegt und gegen Basisstand verifiziert (5/5 grün).
- [ ] Optimierungen in `js/game/city/cells.js` und `js/game/city/roadnet.js` umsetzen.
- [ ] Nachher-Prüfungen (`zellpruefung-gleich`, `ki-ablauf`, `ki-ablauf-spur`, `golden`, `save`, `replay`, `test:quick`, `metrics`, `econ`, `ki-profil`, `stateSum` 3/7/11 stress & natur).
- [ ] Bericht `Stadt-B.md`, Übergabe finalisieren, Eintrag in `docs/changes/`, `npm test` (alle grün), pushen.

## 3. Entscheidungen mit Begründung

1. **`enemyNear` mit Per-Stadt-Scheibenmaske (`CITY_DISC_CACHE`) + exaktem Militärgebäude-Abgleich:**
   - Pro Gegnerstadt `o` wird eine Scheibenmaske gepflegt (schlüsselbar über `o` und Rastergeometrie/`R`, zwischen allen Teams geteilt: nur 4 × 30 KB = 120 KB).
   - Bei `o.ver === e.ver`: O(1)-Treffer. Bei geändertem `o.ver`: 3-µs-Vergleich der nicht-flachen Zellen in `o.list` gegen `e.cells` – keine Änderung (Straße/Wachstum/Flucht/Ruine/Plot-Merge) → 0 Stempel und `e.rev` bleibt gleich; nur neue Gebäude → nur diese 1–4 neuen Scheiben stempeln (monoton!); Entfernung → nur diese eine Stadt neu aufbauen.
   - `game.buildings`: exakter Abgleich aller lebenden gegnerischen Gebäude über `(b, b.x, b.y)` (monoton bei reinen Neubauten, Neuaufbau bei Tod/Verschiebung/Teamwechsel).
   - `staticNear` (30 KB je Team) kombiniert die Gegner-Stadtmasken + `bldMask`; pro neuem Tick (`game.time`) nur `near.set(staticNear)` + sichtbare gegnerische Bodeneinheiten stempeln. Keine `Uint8Array`-Allokation pro Tick!
2. **`nbrsOf` verschachtelungssicher halten:** Kein geteilter Scratch-Puffer (externe Aufrufer wie `js/ai/city/roads.js:245` rufen `nbrsOf` verschachtelt auf). Stattdessen Direkt-Literal `[i - 1, i + 1, i - cols, i + cols]` im Innenfeld ohne `.push()`-Wachstum und vollständige Beseitigung aller internen `nbrsOf`-Aufrufe in `cells.js` und `roadnet.js`.
3. **Literale-Regel (`test/literals.test.js`):** Keine neuen Zahlenliterale außer `0, 1, 2, 0.5` in `cells.js` und `roadnet.js`.

## 4. Geänderte Dateien

- `tools/ki-profil.mjs`, `tools/f6-takt.mjs`, `tools/f6-simbench.mjs` (übernommen, Commit `6958fd8`)
- `test/zellpruefung-gleich.test.js` (neu, Gleichheitstest vor Umbau)
- `docs/superpowers/plans/ki-perf/Stadt-B-Handover.md` (aktualisiert)

## 5. Tests

- `test/zellpruefung-gleich.test.js` gegen Basisstand: 5/5 grün (schnelle Tests 4,3 s, `[langsam]` Seeds 3/7/11 je ~37 s).

## 6. Risiken

- `roadLinked` allokiert bei Cache-Miss weiter ein frisches `Uint8Array`, damit Aufrufer gehaltene Masken über `c.ver++` nicht überschrieben bekommen; Cache-Hit spart zwei Template-String-Allokationen pro Aufruf, Cache-Miss spart alle `nbrsOf`-Arrays.
- Alle Exporte von `cells.js` und `roadnet.js` bleiben unverändert (`npm run index` / `test/altlasten.test.js` unberührt).

## 7. Nächster Schritt

Optimierungen in `js/game/city/cells.js` und `js/game/city/roadnet.js` umsetzen, sofort mit `test/zellpruefung-gleich.test.js`, `ki-ablauf*.test.js`, `golden`, `save`, `replay` und `test:quick` absichern.
