# Übergabe: Paket „Stadt-A“ (Transport-Neuaufbauten ohne Wirkung vermeiden, bitgenau)

- **Branch:** `perf/stadt-a` (Basis `origin/perf/integration`, `048cdd2b`), Worktree `/home/daniel/projects/frontline-stadt-a`
- **Stand:** Analyse und Entwurf abgeschlossen, committet und gepusht; Umsetzung wartet auf Freigabe
- **Zuletzt aktualisiert:** 2026-12-16

## 1. Ziel und Auftrag

`transport.build()`-Neuaufbauten in `aiCity` vermeiden, die durch transportneutrale `c.ver`-Erhöhungen ausgelöst werden
(Stufe-0-Bauten, `cmdCityUpgrade`, Stufenaufstiege 1→2/2→3). Eigene Transportversion `c.trVer` (nicht gespeichert) neben
unverändertem `c.ver`; Transportcache prüft `c.trVer`. P4 schlanke Spurenberechnung, falls P2.1 sie nicht schon geliefert hat.
Berechtigte Code-Dateien: `js/game/transport.js`, `js/game/roads.js`, `js/game/city/state.js`, `commands.js`, `economy.js`,
neuer Test, Bericht/Übergabe/Werkzeug.

## 2. Erledigt / offen

- [x] Worktree, Branch `perf/stadt-a`, `core.autocrlf input`; Doku und Profil-Handover/P1/P4/P2.1/Transportprüfung gelesen.
- [x] Messwerkzeug `tools/ki-profil.mjs` übernommen (`cd6821f7`, Inhalt war bereits identisch in der Basis; leerer Commit).
- [x] Analyse aller `c.ver`-Schreiber und -Leser sowie Entwurf in `Stadt-A.md` (Abschnitte 2–3).
- [x] Eintrag `docs/changes/stadt-a.md` angelegt.
- [ ] Freigabe durch Daniel/Koordinator abwarten.
- [ ] Umsetzung: `state.js` `rebuildList(c, transportChanged)` + `c.trVer`/`c.trNoop`; `commands.js` `f.tr`/`cityUpgrade`;
      `economy.js` Schreiber + `mergePlots`/`mergeMegaWorks`; `transport.js` Cache auf `c.trVer` + `game.roads.ver` +
      konservativer Rückfall; `roads.js` P4-Prüfung (P2.1 erledigt laut Analyse).
- [ ] Neuer Prüftest `test/transport-version.test.js` (Seeds 3/7/11, früh/spät, buildRules an/aus).
- [ ] Schutz-/Fachtests nach jedem Schritt, Vorher/Nachher-Messung nach Rückfrage, `npm test`, Abschlussbericht/Übergabe/Push.

## 3. Wichtige Entscheidungen im Entwurf

- `c.ver` bleibt unverändert für alle bisherigen Leser (`roadLinked`, `airLinked`, `railLinked`, `aircraft`, `aiNeed`,
  `outletsOf`, Minimap, Vorschau, Profilwerkzeug).
- `c.trVer` und `c.trNoop` werden nicht gespeichert; frisch geladene Städte starten mit leerem Transportcache wie bisher.
- Unklassifizierte `c.ver`-Sprünge (z. B. direkte Testmutationen) invalidieren konservativ über `c.ver - c.trNoop`.
- Nicht erlaubte direkte Schreiber (`plots.js`, `mega.js`, `roadwar.js`, `excavator.js`): über erlaubte Aufrufer
  (`economy.js growCells`, `commands.js zoneCell`, `rebuildList`) erfasst; Kartenstraßen über `game.roads.ver` im Cache.
- Rathaus-Cachelücke bleibt unverändert (kein Rathaus-Zusatzschlüssel).
- P4 ist durch P2.1 (`laneGrid` mit `lanesOnly` + `out`) bereits erledigt; keine zweite Spurfunktion nötig.

## 4. Testergebnisse

Noch keine Umsetzung; keine Testläufe in dieser Phase (Werkzeug-Commit, Doku/Entwurf).

## 5. Nächster Schritt

Freigabe abwarten, dann Umsetzung nach `Stadt-A.md` Abschnitt 3.
