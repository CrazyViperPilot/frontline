# Übergabe: Paket „Stadt-A“ (Transport-Neuaufbauten ohne Wirkung vermeiden, bitgenau)

- **Branch:** `perf/stadt-a` (Basis `origin/perf/integration`, `048cdd2b`), Worktree `/home/daniel/projects/frontline-stadt-a`
- **Stand:** Umgesetzt, bitgenau geprüft, vermessen; alle Tests grün (auch `[langsam]`); gepusht
- **Zuletzt aktualisiert:** 2026-12-17

## 1. Ziel und Auftrag

Wirkungslose `transport.build()`-Neuaufbauten in `aiCity` vermeiden (Stufe-0-Bauten, `cmdCityUpgrade`, Stufenaufstiege
1→2/2→3), bitgenau. Eigene Transportversion `c.trVer` (nicht gespeichert) neben unverändertem `c.ver`.

## 2. Erledigt / offen

- [x] Worktree, Branch `perf/stadt-a`, `core.autocrlf input`; Doku und Profil gelesen.
- [x] Messwerkzeug übernommen (`cd6821f7`); Analyse/Entwurf (`c263fd57`); Freigabe mit Auflagen 1–5 erhalten.
- [x] Umsetzung (`121965ab`): `state.js` nicht aufzählbare `c.trVer`/`c.trNoop` + `rebuildList(c, transportChanged)`;
      `commands.js` `f.tr` (Straße/Gleis oder `level > 0`), `cmdCityUpgrade` neutral; `economy.js` Flucht/Rückkehr, Hauptlager,
      Ruine, 0→1 vs. 1→2/2→3, `mergePlots`/`mergeMegaWorks`; `transport.js` Cache auf `c.trVer` + Rückfall `c.ver - c.trNoop`;
      `roads.js` unverändert (P4 durch P2.1 `lanesOnly` erledigt). Kein `game.roads.ver`-Schlüssel (Altverhalten exakt erhalten).
- [x] Prüftest `test/transport-version.test.js` (voller Digest, Pflichtfälle, Seeds 3/7/11, früh/spät, buildRules an/aus;
      Fälle in 6 frühe Tests + 1 späten `[langsam]`-Test geteilt; `4a252e55` + Abschluss).
- [x] Vorher/Nachher-Messung auf ruhigem Rechner nach Rückfrage: `ki-profil` Node raw/full für Seeds 3/7/11 stress und natur,
      `metrics`, `econ`; `stateSum` überall identisch (Tabelle in `Stadt-A.md` §6).
- [x] `npm test` (alle, auch `[langsam]`): 1595 Tests / 1585 bestanden / 10 übersprungen / 0 Fehler / Exit 0 (206,0 s).
- [x] Abschlussbericht `Stadt-A.md`, diese Übergabe, Eintrag `docs/changes/stadt-a.md`, Push auf `origin/perf/stadt-a`.
- [ ] Offen: Abnahme durch Daniel/Koordinator (kein Merge, kein Release in diesem Paket).

## 3. Entscheidungen und Befunde

1. **Auflage 1 belegt:** `transport.js` liest `level` nur als `!c.level[i]`, `cells.js:depotReady` nur `> 0`; keine
   stufenabhängigen Werte in Quellen/Wegen/Kapazitäten/Gewichten → 1→2/2→3 transportneutral.
2. **Auflage 3:** Alter Code verwarf wegen `roadwar.touch` (`c.ver++` aller Städte) auch fremde Städte; neuer Rückfall
   `c.ver - c.trNoop` bildet das exakt nach, `game.roads.ver` bleibt außen vor. Altlast dokumentiert (`roadwar`/`excavator`
   invalidieren fremde Städte unnötig; Kartenstraßen in-place ohne `c.ver` bleibt Lücke wie vorher).
3. **Auflage 4:** Kein Fall: jede transportrelevante Änderung erhöht `c.trVer` und `c.ver`; `aiNeed`-Cache bleibt sicher,
   `js/ai` unverändert.
4. **Nicht aufzählbare Zähler:** `Object.defineProperty` verhindert Speicherung in `snapshotGame`; geladene Städte starten
   mit leerem Cache.
5. **Konservativer Rückfall** `c.ver - c.trNoop` hält bestehende Tests/direkte Mutationen bitgenau.

## 4. Messergebnis kurz

- `transport.build` in `aiCity` stress: Seed 3 114→29, Seed 7 190→43, Seed 11 172→51 (−70 bis −77 %).
- natur: Seed 3 328→242, Seed 7 349→259, Seed 11 356→229 (−26 bis −36 %).
- `stateSum`, `metrics`, `econ` inhaltlich identisch.

## 5. Nächster Schritt

Abnahme durch Daniel/Koordinator; kein Merge/Release hier.
