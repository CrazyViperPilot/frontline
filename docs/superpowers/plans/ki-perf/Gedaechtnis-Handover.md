# Übergabe: Paket „Gedächtnis“ (P4, KI-Gedächtnis bündeln, ergebnisgleich)

Diese Datei hält den Stand so fest, dass ein anderer Agent übernehmen kann; sie wird nach jedem Teilschritt aktualisiert.

- **Branch:** `perf/gedaechtnis`, Basis `origin/perf/schutz` (`32c54bc5`)
- **Stand:** Register, Konstruktor-/restoreMemory-Umbau, neuer Test, Änderungseintrag, Symbol-Index, Bericht und Übergabe
  gebaut; Code-Commit `5db36c5f`, Doku-Commit enthält Bericht und Übergabe. Alle Tests inklusive `npm test` grün, `metrics` inhaltsgleich.
  Offen nur der Push (HTTPS-Anmeldung fehlte beim ersten Versuch).
- **Zuletzt aktualisiert:** 2026-12-16

## 1. Ziel und Auftrag

KI-Gedächtnis in `js/ai/memory.js` registrieren (Name, Vorgabe-Fabrik, Wiederherstellung), Konstruktor und
`restoreMemory` in `js/ai/ai.js` darauf umstellen. Verhalten exakt gleich: gleiche Befehle, RNG-Folge, Prüfsummen,
Vorgaben (auch für fehlende Werte alter Stände), Reihenfolge und Behältertypen. Keine Änderung an Spielstand/Format,
`js/data`, Balance oder bestehenden Referenzwerten. Bericht: `Gedaechtnis.md`.

## 2. Erledigt / offen

- [x] Bestandsaufnahme aller Felder (51 KI-Felder, 20 `cityMem`-Felder, 7 `strat`-Felder) mit Lücken in Bericht.
- [x] `js/ai/memory.js`: `AI_MEMORY` (51), `CITY_MEMORY` (20), `STRAT_MEMORY` (7), Fabriken `freshMemory`, Migration
      `migrateMemory`; alle Vorgaben als Fabrikfunktionen (eigene Behälter je Team).
- [x] `js/ai/ai.js`: Konstruktor über `Object.assign(this, freshMemory(...))`, `restoreMemory()` über `migrateMemory(this)`
      plus `bindAi`; alte Sonderregeln und Feldreihenfolge erhalten.
- [x] `test/ki-gedaechtnis.test.js` (4 Tests): Registerabdeckung, keine geteilten Behälter zwischen Teams, Vorgaben aus
      `restoreMemory`, Migrationen.
- [x] `sw.js` `ASSETS` um `./js/ai/memory.js` ergänzt; `js/ai/CLAUDE.md` (4 091 Bytes) um Registerzeile ergänzt und
      gekürzt; `npm run index`; `docs/changes/ki-gedaechtnis.md`.
- [x] Prüfläufe: Ziel-/Schutztests 36/36 grün, `test:quick` 45/45, `imports` grün, `metrics` vorher/nachher inhaltsgleich
      (nur Laufzeitkopf 10 s/11 s).
- [x] Bericht `docs/superpowers/plans/ki-perf/Gedaechtnis.md` und diese Übergabe angelegt.
- [x] `npm test` (alle, auch `[langsam]`): 1561 Tests, 1551 bestanden, 10 übersprungen, 0 Fehler, Exit 0.
- [x] Doku-Commit (Bericht, Übergabe mit Ergebnissen) auf `perf/gedaechtnis`.
- [ ] Push nach `origin/perf/gedaechtnis`; erster Versuch scheiterte an fehlender HTTPS-Anmeldung.

## 3. Entscheidungen mit Begründung

1. **Ein Register für alle Felder, flache Namen:** `AI_MEMORY` enthält auch die 5 Bindungs-/Konfigurationsfelder
   (`game`, `team`, `difficulty`, `cfg`, `rng`), damit ein Abgleich mit `Object.keys(ai)` vollständig ist; ihre
   `restore`-Funktion fehlt absichtlich (beim Laden nie überschreiben). `CITY_MEMORY`/`STRAT_MEMORY` dokumentieren und
   prüfen die verschachtelten Felder gegen die bestehenden Fabriken `cityAiMemory`/`stratMemory`.
2. **Bedarfsfelder bleiben `lazy`:** `crewSent`, `reconIdx`, `droneHome` und `cityMem.fleet` entstehen heute erst bei
   Bedarf. Sie im Konstruktor/`restoreMemory` anzulegen würde Gedächtnis-Digest (Zahlen/Wahrheitswerte), Feldform im
   Schutz-Test „Älterer Stand“ und den Spielstand verändern. Sie stehen deshalb mit Fabrik im Register, werden aber
   nicht angelegt; Code liest weiter mit `??`.
3. **Alte Sonderregeln exakt übernommen:** `memo` (Map → Tabelle), `hpRetreat` (Array → Set), Map-Typprüfungen,
   `cityMem`-Mischung inkl. Entfernung der fünf Altfelder, `importAt` undefined → null, `digCells` → [], `strat`-Neuanlage
   mit `next = game.time`, `profile` → `'default'`. Für die 25 bisher nicht restaurierten Zustandsfelder gilt die
   bisherige Konstruktor-Vorgabe aus derselben Fabrik.
4. **Reihenfolge und Zufall im Konstruktor:** `freshMemory` iteriert `AI_MEMORY` in Konstruktorreihenfolge; `profile`
   zieht `pickStyle` weiterhin vor `game.issue(setDifficulty)`, `rng` bleibt `makeRng(seed + team)`.
5. **Doku knapp gehalten:** `js/ai/CLAUDE.md` war mit 4 081 Bytes fast an der 4-KB-Grenze; für die neue Zeile wurden
   Formulierungen gekürzt (jetzt 4 091 Bytes). `CACHE_VERSION` unberührt.

## 4. Geänderte Dateien

| Datei | Zweck |
|---|---|
| `js/ai/memory.js` (neu) | Register `AI_MEMORY`, `CITY_MEMORY`, `STRAT_MEMORY`; `freshMemory`, `migrateMemory` |
| `js/ai/ai.js` | Konstruktor und `restoreMemory` nutzen das Register; ungenutzte Importe entfernt |
| `test/ki-gedaechtnis.test.js` (neu) | 4 Tests: Register, Teamtrennung, Vorgaben, Migrationen |
| `sw.js` | `./js/ai/memory.js` unter `ASSETS`; `CACHE_VERSION` unverändert |
| `js/ai/CLAUDE.md` | Zeile für `memory.js` und `restoreMemory`-Hinweis, auf 4 091 Bytes gekürzt |
| `docs/index/ai.md` | erzeugt mit `npm run index` |
| `docs/changes/ki-gedaechtnis.md` (neu) | Änderungseintrag (eine Zeile, ohne Versionsnummer) |
| `docs/superpowers/plans/ki-perf/Gedaechtnis.md` (neu) | Bericht |
| `docs/superpowers/plans/ki-perf/Gedaechtnis-Handover.md` (neu) | diese Übergabe |

## 5. Testergebnisse

| Befehl | Ergebnis |
|---|---|
| `node --test --test-reporter=spec test/ki-gedaechtnis.test.js test/cooldown.test.js` | 10/10 grün |
| `npm run test:quick` | 45/45 grün |
| `node --test --test-reporter=dot test/imports.test.js test/ki-gedaechtnis.test.js` | grün |
| `node --test --test-reporter=dot test/ki-ablauf.test.js test/ki-ablauf-spur.test.js test/save.test.js test/golden.test.js test/ki-gedaechtnis.test.js` | 36/36 grün, Exit 0 |
| `npm run metrics` vorher/nachher | Kennzahlen, Strategiezeilen, Summen und Abdeckung identisch; nur Laufzeitkopf 10 s/11 s |
| `npm test` | 1561 Tests: 1551 bestanden, 10 übersprungen, 0 Fehler, Exit 0 (162 s Wandzeit) |

## 6. Risiken

- **Bedarfsfelder:** Bewusst `lazy`; wer sie später im Konstruktor anlegen will, muss `REF` in
  `test/ki-ablauf-spur.test.js` und ggf. den Schutz-Test „Älterer Stand“ bewusst neu prüfen (Digest enthält `false`/`0`).
- **Fehlende Felder in sehr alten Ständen:** Das Register setzt jetzt auch für die 25 früher nicht restaurierten
  Zustandsfelder die Konstruktor-Vorgabe; vorhandene Schutz-Stände und Spuren sind unverändert. Ein absichtlich
  unvollständiger Stand verhält sich dadurch robuster als vorher (`undefined` → gültige Vorgabe).
- **Doppelte Metadaten:** `CITY_MEMORY`/`STRAT_MEMORY` spiegeln `cityAiMemory()`/`stratMemory()`; der neue Test prüft
  die Übereinstimmung der Feldnamen, damit sie nicht auseinanderlaufen.
- **Push:** In dieser Umgebung fehlte beim ersten `git push -u origin perf/gedaechtnis` die HTTPS-Anmeldung
  (`could not read Username`). Die Commits `5db36c5f` und der Doku-Commit sind lokal vorhanden; Push mit gültigen Zugangsdaten nachholen.

## 7. Nächster Schritt

1. In dieser Umgebung mit Zugangsdaten `git push -u origin perf/gedaechtnis` (oder Commit exportieren); alle Prüfungen
   inklusive `npm test` sind bereits grün.
2. Abnahme durch Daniel/Koordinator; danach kann P5 (Phasentabelle) auf `perf/gedaechtnis` bzw. dem gemeinsamen Stand
   aufsetzen.
