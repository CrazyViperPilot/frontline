# Übergabe: Paket „Schnitt“ (P5, AI.think in Phasen gliedern, ergebnisgleich)

Diese Datei hält den Stand so fest, dass ein anderer Agent übernehmen kann; sie wird nach jedem Teilschritt aktualisiert.

- **Branch:** `perf/schnitt`, Basis `origin/perf/gedaechtnis` (`7cfc9508`)
- **Stand:** Schritt 1 – Plan erstellt (`Schnitt.md`), noch kein Produktivcode geändert; warte auf Freigabe für Schritt 2
- **Zuletzt aktualisiert:** 2026-12-16

## 1. Ziel und Auftrag

`AI.think()` in klar gekapselte Phasen gliedern, die `think()` synchron über eine geordnete Tabelle `PHASES` durchläuft. Verhalten
exakt gleich: gleiche Befehle in gleicher Reihenfolge, gleiche RNG-Folge, gleiche Prüfsummen, gleicher Takt. Keine Taktänderung,
keine Verteilung über Ticks, keine Worker, keine Änderung an `js/data`/`js/game`/Speicherformat/Referenzwerten.

## 2. Erledigt / offen

- [x] Vorbereitung: Worktree `../frontline-schnitt`, Branch `perf/schnitt` von `origin/perf/gedaechtnis`, `core.autocrlf input`.
- [x] Vollständig gelesen: `CLAUDE.md`, `AGENTS.md`, `js/ai/CLAUDE.md`, `Schutz.md`, `Gedaechtnis.md`,
      `Gedaechtnis-Handover.md`, `test/kiablaufhelp.js`, relevante Abschnitte `Grenzen.md`.
- [x] Heutige `think()`-Abfolge, Aufzeichner-Hüllen, Zielstruktur und Prüfplan in `Schnitt.md` beschrieben.
- [ ] Freigabe durch Daniel für Schritt 2.
- [ ] Vorher-Messung (`metrics`, `ki-partie`, `econ`) nach Rückfrage, ob ein anderer Agent misst.
- [ ] Umsetzung in kleinen Schritten: `sense.js`, `citytick.js`, `phases.js`, `think()`-Schleife; nach jeder Phase Schutz-Tests + Commit.
- [ ] Doku/Browser: `sw.js` ASSETS, `js/ai/CLAUDE.md` (max. 4 KB), `npm run index`, `docs/changes/schnitt.md`.
- [ ] Nachher-Prüfungen inklusive `npm test`; Bericht fortschreiben, diese Übergabe aktualisieren.

## 3. Entscheidungen mit Begründung

1. **Methodennamen bleiben auf `AI.prototype`:** `test/kiablaufhelp.js` umhüllt `think`, `prio`, `snapshot`, `strategize`, alle
   51 Fachmethoden + `conquestArmy` und `Game.prototype.issue`. Die Phasentabelle ruft weiter `ai[method](ctx.s)` auf (dynamische
   Armee-Methode über `game.mode.aiArmy`, `fortifyHouses` ohne `s`), damit alle Hüllen unverändert greifen und
   `test/kiablaufhelp.js` nicht angefasst werden muss (Auflage aus `Schutz.md` §4/§9, Risiko 2).
2. **`PHASES` umfasst alle Phasen:** feste Phase `takt`, `stadtwehr`, `stadt`, `lagebild`, `strategie`, `vorbereitung` und danach die
   51 Fachmethoden in heutiger Reihenfolge/Gruppierung. `think()` = `ctx` lokal anlegen, `for (const p of PHASES) p.run(this, ctx)`.
   Kein neues KI-Feld, kein Spielstand-Einfluss; `ctx.s` gilt nur für einen Denkschritt.
3. **`snapshot()` bleibt Fassade:** eigentliche Lagebild-Logik nach `js/ai/think/sense.js` (`sense(game, team, pickupWorks) →
   { s, corridor }`), `AI.prototype.snapshot()` setzt weiter `this.corridor` (Nebenwirkung erhalten, direkte Testaufrufe bleiben).
4. **Stadt-Takt als Kapsel in `citytick.js`:** `clockTick`/`cityWehr`/`cityPhase` übernehmen `prune`, `cityTimer`, `aiRaid`,
   `aiDefend`, Schwellenprüfung mit `prio('city')`, `cityTimer = 0` (Befund bewusst nicht korrigiert), `fleet`, `aiCity`.
5. **Doku knapp:** `js/ai/CLAUDE.md` ist mit 4 091 Bytes fast an der 4-KB-Grenze; neue Dateien werden dort mit je einer Zeile
   geführt, längere Erklärungen bei Platzmangel nach `docs/architektur/` ausgelagert. `CACHE_VERSION` unberührt.

## 4. Geänderte Dateien

| Datei | Zweck |
|---|---|
| `docs/superpowers/plans/ki-perf/Schnitt.md` (neu) | Plan (Ablauf, Aufzeichner, Zielstruktur, Prüfplan, Risiken); wird nach Umsetzung zum Bericht fortgeschrieben |
| `docs/superpowers/plans/ki-perf/Schnitt-Handover.md` (neu) | diese Übergabe |

## 5. Testergebnisse

Noch keine (Schritt 1 ist Plan ohne Codeänderung).

## 6. Risiken

- Kleinste Abweichung in Aufrufreihenfolge/-argumenten, `corridor`, `budget`, `prio`-Zeitpunkt oder `cityTimer = 0` ändert Partien:
  Schutzspuren (`ki-ablauf`, `ki-ablauf-spur`), `golden`, `save`, `replay`, `ki-partie`, `metrics`, `econ` vorher/nachher decken das ab.
- Aufzeichner hängt an `AI.prototype`: Methodennamen müssen erhalten bleiben; sonst wird der Struktur-Test rot (gewollte Warnung).
- `js/ai/CLAUDE.md`-Größe (4 KB) und `docs/index` müssen mitgepflegt werden.
- `metrics`/`npm test` belasten den Rechner: vorher bei Daniel nachfragen.

## 7. Nächster Schritt

1. Freigabe von Daniel für Schritt 2 einholen und klären, ob gerade ein anderer Agent misst.
2. Vorher-Stand messen (`npm run metrics > ../schnitt-metrics-vorher.txt`, `test/ki-partie.test.js`, `npm run econ`), dann mit
   Schritt 2 laut `Schnitt.md` §4 beginnen.
