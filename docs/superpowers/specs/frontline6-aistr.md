# AISTR – Strategische KI-Ebene (Entwurf)

Paket AISTR aus [frontline6immersion](../plans/frontline6immersion.md). Rahmen (Daniel, 2026-12-13): keine Frontlinie, kein Worker,
Ziel weniger Mikromanagement bei heutiger Armeegröße. Verbindlich: [Replay-Vertrag](frontline6-replay.md) §3, §5–§7.
**Stand: von Daniel freigegeben am 2026-12-13 mit Festlegungen (§8), umgesetzt.** Abweichungen vom Entwurf sind unten vermerkt.

## 1. Heute

`AI.think()` (`js/ai/ai.js`) läuft je Denkschritt (Normal 2 s, Schwer 1 s, Leicht 3 s) immer dieselbe Reihenfolge von 50 Fachmethoden ab.
Prioritäten stecken verstreut in der Reihenfolge („vor produce: … bekommt das Geld zuerst“), in Sparschaltern (`saveForScout`,
`saveForFob`, `saveForResearch`, `saveForJet`, `saveForGunship`) und in Schwellen je Schwierigkeit (`attackStrength`, `research`,
`fobCap`, `fort` in `BALANCE.difficulty`; `WAVE_*`, `RESERVE*`, `GUN_SAVE_*` in `js/data/ai.js`). Es gibt kein Ziel, das länger als einen
Denkschritt gilt; die KI „will“ in jedem Schritt alles gleichzeitig.

## 2. Strategieebene

Neues Modul `js/ai/strategy.js` (Methoden für `AI.prototype`, wie die Fachmodule). Am Anfang von `think()` (nach `prune`) ruft die KI
`this.strategize(s)`; die Fachmodule lesen danach nur `this.strat`. Keine Befehle aus der Strategieebene selbst.

### 2.1 Ziele

| Ziel | Wann es punktet (Merkmale, §4) | Wirkung |
|---|---|---|
| `expand` – ausbauen | wenige FOBs gegenüber `fobCap`, Zone neutral oder schwach besetzt, kein Alarm | FOB-Fahrzeuge zuerst, Wellen etwas später |
| `economy` – Wirtschaft | Stadt klein für die Spielzeit, Lager knapp, Armee ausreichend gegenüber der gesehenen Gegnerarmee | Stadt-KI-Takt schneller, weniger Ausbildung über der Reserve |
| `tech` – Forschung | Forschung an, Stufe niedrig für die Spielzeit, Geldüberschuss, keine Bedrohung | Forschung früher, kleinere Reserve |
| `air` – Luft | Fliegerhorst/Heliport vorhanden, gesehene gegnerische Panzer/Jets, wenig gesehene Flugabwehr | Jets/Kampfhubschrauber zuerst (Sparen erlaubt) |
| `attack` – Angriff auf Ziel X | eigene Stärke ≥ geschätzte Gegnerstärke am Ziel × Faktor | Wellenschwelle sinkt, Reserve kleiner; Ziel X (§2.2) |
| `defend` – verteidigen | Alarm an der Hauptstadt oder FOB, eigene Zone fällt, gesehene Übermacht | größere Reserve, höhere Wellenschwelle, Festung früher |

Genau ein Ziel gilt zur Zeit (einfach zu messen, zu speichern, zu erklären). Die Wirkung läuft über **Prioritäten** (§3), nicht über
Abschalten: Auch unter `economy` greift die KI an, nur mit höherer Schwelle. So bleibt jedes heutige Verhalten erreichbar.

### 2.2 Angriffsziel

`attack` trägt ein Ziel `{ kind, id }`: `zone` (Standard) oder `fob` (gesehene gegnerische FOB aus `seenFobs`, nie die Hauptstadt).
**Festlegung Daniel:** klassisch darf eine Welle eine gegnerische FOB treffen (nur Normal/Schwer), die Stadt nie. Umgesetzt: im Ziel Angriff,
wenn die KI die Zone hält und darin mindestens `STRAT_FOB_ZONE_ODDS` × so viele Einheiten hat wie das stärkste andere Team (öffentliche
Zählung; „ruhig“ im Sinne von `zone.contested` war in Messläufen praktisch nie erfüllt), und die FOB höchstens `STRAT_FOB_RANGE` px von der
Zone steht. Geforderte Stärke `max(STRAT_FOB_NEED × attackStrength, STRAT_FOB_ODDS × Wert der gesehenen Besatzung) ÷ prio('attack')`;
es rückt ein Anteil `STRAT_FOB_SHARE` der freien Einheiten aus (die der FOB nächsten), höchstens alle `STRAT_FOB_EVERY` s
(eigene Sperrzeit `fobWaveAt`, die Zonenwelle wartet so lange, wie ein FOB-Ziel aktiv ist). Umgesetzt nur auf Normal (`STRAT_FOB_DIFFS`). **Abweichung:** In der Eroberung ist das Ziel `null`; die Flaggenwahl bleibt bei
`flagTarget`, die Strategie wirkt dort nur über `prio('attack')`.

### 2.3 Takt und Stabilität

- Neubewertung alle `STRAT_EVERY` s Spielzeit (Vorschlag 20 s), je Team versetzt wie `timer` (Bruchteil `team / n`); sofort bei einem
  Ereignis: Alarm beginnt, eigene Zonen-FOB/Flagge verloren, Angriffsziel zerstört oder erobert.
- Hysterese: ein Ziel gilt mindestens `STRAT_HOLD` s (Vorschlag 45 s, `defend` ausgenommen); ein neues Ziel braucht `STRAT_MARGIN`
  (Vorschlag 15 %) mehr Punkte als das aktuelle.
- Gleichstand: feste Reihenfolge der Ziele, kleine Streuung nur über `this.rng` (deterministisch, je Seed gleich).

## 3. Prioritäten und wer sie liest

`this.strat.prio` ist eine Tabelle Faktor je Bereich, Standard 1 (= heutiges Verhalten). Jedes Ziel hat in `js/data/ai.js`
(`STRAT_GOALS`) seinen Satz Faktoren; Grenzen 0,5 … 2.

| Priorität | liest | Wirkung des Faktors f |
|---|---|---|
| `attack` | `waveNeed` (combat.js), `conquestArmy` | geforderte Wellenstärke ÷ f |
| `reserve` | `army` (Reserve an der Hauptstadt) | Reserveanteil `RESERVE` × f |
| `fob` | `fobCap`, `expand` (produce.js, build.js) | f > 1: `fobCap` + 1 (höchstens `fob.max`); f < 1: kein Sparen auf das FOB-Fahrzeug |
| `defense` | `fortify` (build.js) | Festung ab `fort.from` ÷ f |
| `research` | `research` (produce.js) | Startzeit `research[0]` ÷ f, Reserve ÷ f |
| `air` | `jets`, `gunships` (air.js) | Sparbeginn `GUN_SAVE_FROM` ÷ f, Sparzeit `GUN_SAVE_MAX`, `JET_SAVE_MAX` × f |
| `city` | `think` (Stadt-KI-Takt) | `CITY.ai.interval` ÷ f |
| `train` | `produce` (produce.js) | lange Warteschlange erst ab Geld > `QUEUE_RICH` ÷ f |

Mehr Stellen nicht: Jede Stelle ist eine Zeile `× this.prio('…')` an einer Schwelle, die es schon gibt. Leicht bleibt ohne Strategie
(heutiges Verhalten, Faktoren alle 1), damit die Schwierigkeitsstufen ihren Abstand behalten. **Umgesetzt nur für Normal:** Schwer war
mit Strategie in KI-gegen-KI-Messungen schwächer (Prüfnachweis im Plan) und bleibt vorerst wie vorher (`STRAT_DIFFS`).

**Schnittstelle für STYLE:** je Ziel eine Konstante in `js/data/ai.js` (`STRAT_EXPAND`, `STRAT_ECONOMY`, `STRAT_TECH`, `STRAT_AIR`,
`STRAT_ATTACK`, `STRAT_DEFEND`), jede `{ w: Gewichte der Merkmale, p: Faktoren }`; `STRAT_PROFILES` in `strategy.js` fasst sie als Profil
`default` zusammen (einzeilige Konstanten, damit `npm run docs` sie tabelliert). STYLE liefert nur weitere solche Sätze; die KI nimmt
`this.profile` (aus `start.ais[i].profile`, Vertrag §5.4). Keine Logik je Profil. **Umgesetzt mit STYLE:** sechs Persönlichkeiten `STYLE_*`, gezogen über `game.rng` (Prüfnachweis STYLE im Plan).

## 4. Welche Information die KI nutzt

**Heutige Sicht (dokumentiert, nicht geändert):**
- Gegnerische Einheiten nur, soweit das eigene Team sie sieht (`snapshot().enemies`, `game.sees`), Luftziele über `airMemo`
  (zuletzt gesehene Zahl), Flugabwehr über `seadTargets`, FOBs über `seenFobs`.
- Öffentlich: Zone (Besitzer, Anzahl je Team in `zone.counts`), Flaggen und Tickets der Eroberung, eigene Kasse, Lager, Forschung.
- Ausnahmen heute ohne Sichtprüfung: Lage der gegnerischen Hauptstädte (Stadt-Überfälle `aiRaid`, U-2 `recon`), Rückfall des
  Flankenangriffs auf nicht gesehene äußere FOBs (`waves.js`, wenn keine gesehene da ist), gegnerische Minen in zwei Prüfungen von
  `mines.js` (Ausweichen/Legen). Diese Ausnahmen bleiben, wie sie sind.

**Strategie-Merkmale nutzen nur:** eigene Lage (Kasse, Lager, FOBs, Stadtgröße, Forschungsstufe, eigene Armeestärke nach Geldwert),
gesehene Gegner (Wert und Art aus `snapshot().enemies`, `airMemo`, `seadTargets`, `seenFobs`) und öffentliche Daten (Zone, Flaggen,
Tickets, Spielzeit). Keine neue Allwissenheit; ein Test prüft, dass Gegner hinter dem Nebel die Wahl nicht ändern.

## 5. Zustand, Spielstand, Replay

- `this.strat = { goal, target: { kind, id } | null, since, next, alarm, prio }` (einfaches Objekt; `alarm` merkt den Alarm der letzten
  Bewertung, damit nur sein Beginn sofort neu bewertet; `prio` wird aus `goal` + Profil
  berechnet und steht trotzdem im Zustand, damit ein gespeichertes Ziel nach einer Balanceänderung nicht anders wirkt), dazu
  `this.profile = 'default'`.
- `restoreMemory()`: fehlt `strat` (alter Stand), Startziel `expand`, `next = game.time` (sofort neu bewerten); fehlt `profile`, `default`.
  `SAVE_FORMAT` bleibt 6.
- `ai.stateValue()` → `[goal, target.kind, target.id, since, next, alarm, prio-Liste (STRAT_PRIO_KEYS), profile]`; Leicht liefert `null`
  und behält damit den bisherigen Eintrag (nur Zufallszustand): Leicht-Prüfsummen bleiben gleich (Festlegung Daniel, Test).
- Bindung nach Vertrag §5.2: `replay.js` bekommt `bindAi(game, ai)` mit `WeakMap` Spiel → KIs; `stateSum(game)` nimmt die gebundenen
  KIs, `stateValue(game, ais)` je KI `[team, rng-Zustand, ai.stateValue()]`. **Selbstbindung (freigegeben):** Die KI bindet sich
  im Konstruktor und in `restoreMemory()`; `main.js`, `replayplay.js` und `savegame.js` bleiben unverändert. Vertrag §5 angepasst.
- Negativtest (§6): KI-Partie, Summe A; `strat.goal` einer KI ändern → `stateSum(game)` ≠ A; zurück → = A. Dazu Replay
  (Aufnahme, packen, Abspielen ohne `mismatch`) und Spielstand (Speichern mitten in einem `attack`, Laden, bitgleich weiter).
- Golden: ändern sich begründet (neues Prüfschema KI und anderes Verhalten), Metrik-Referenz getrennt in eigenem Commit.

## 6. Messen

- **Kennzahlen neu in `tools/metrics.mjs`:** `Wechsel` (Zielwechsel je Team), Anteil Spielzeit je Ziel (`Ziel%` kurz: E/W/F/L/A/V),
  Wellen. Die bisherigen Summen (Stahl, Munition, Ausbildung, FOB, Stadt) müssen in ±25 % der Referenz bleiben (Baseline §6).
- **Neu gegen alt:** Skript mit der alten KI aus einem `git worktree` von `main` (nur `js/ai`, `js/data/ai.js` verschieden), ≥ 10 Seeds,
  klassisch und Eroberung, Seiten getauscht; Siegquote bzw. Punkte/Tickets. Abnahme: neue KI nicht schwächer.
- **Spitzen (Auftrag Punkt 4):** Kosten je Phase von `think()` (Seed 7, 10 min); Ergebnis §7. Verschieben nur, wenn eine teure Phase
  mit einem Phasenzähler (wenige Dutzend Zeilen, Zustand im Spielstand) auf einen anderen Schritt geht und die Spitzen deutlich sinken.

## 7. Messung vorher (Phasen von `think()`)

Seed 7, Eroberung, 4 KIs Normal, 10 min (12 000 Schritte), wie `f6-simbench natur`; Phasen per Zeitmessung um jede Methode, Stadt-KI
zusätzlich je Teilschritt (Messskript nur im Arbeitsordner, nicht im Repo). 1 204 Denkschritte, Median 1,6 ms, p99 15–18 ms,
max 34–56 ms (drei Läufe, Rauschen dieses Rechners); KI-Anteil eines Schritts über 16,7 ms in 10–12 Schritten.

| Phase | Summe ms | max ms | in den Spitzenschritten |
|---|---:|---:|---|
| `aiCity` (Stadt-KI, alle `CITY.ai.interval`) | 1 385–1 507 | 30–49 | **in jedem** Spitzenschritt, allein 11–43 ms |
| davon `aiStation` (Bahnhof suchen) | 136 | 35 | 6 von 10 Spitzen, 10–35 ms |
| davon `growCells` (Zellen setzen) | 701 | 30 | 7 von 10, meist 3–11 ms, einmal 30 ms |
| davon `aiConnect`, `extendNet` | 212, 164 | 6 | selten |
| `produce` | 405–419 | 5 | 1–4 ms |
| `conquestArmy` | 203–222 | 8 | 2–8 ms |
| `retreat`, `manageTrucks`, `snapshot`, `expand` | je 77–203 | 3–15 | selten über 1 ms |
| `aiRaid` + `aiDefend` | ≈ 50 | 0,5 | nie |

**Folgerung:** Die Spitzen sind fast ganz ein einzelner Aufruf der Stadt-KI. Die Armee-Phasen im selben Schritt tragen 2–10 ms bei;
`aiCity` auf einen Denkschritt ohne Armee zu legen, ließe den Schritt in den meisten Fällen trotzdem über 16,7 ms (aiCity allein 11–43 ms).
Auch `aiStation` und `growCells` auf verschiedene Takte zu verteilen hilft wenig: `aiStation` allein erreicht 35 ms. Damit gibt es keine
teure Phase, die sich mit einem Phasenzähler gewinnbringend verschieben lässt → **Verteilung entfällt** (Auftrag Punkt 4, gültiger
Abschluss). Wirksam wäre nur, `aiStation` selbst billiger zu machen (Suche begrenzen oder zwischenspeichern); das ist Optimierung,
nicht Verteilung, und nicht Teil von AISTR → Vorschlag an Daniel (§8).

## 8. Festlegungen Daniel (2026-12-13)

1. Ziele und Wirkungen wie §2/§3. Leicht spielt wie heute; Nachweis: Leicht-Prüfsummen und Leicht-Partien in `metrics` zahlengleich.
2. Klassisch: Wellenziel darf eine gegnerische FOB sein (Normal/Schwer), die Stadt nicht; Zone bleibt Standardziel; Werte in
   `js/data/ai.js`, eigener Test; Wirkung in `metrics` (Partielänge, Siegquote gegen Leicht-Referenz).
3. Selbstbindung im Konstruktor und beim Laden; Vertrag §5 angepasst; `main.js` und `replayplay.js` unverändert.
4. Ziel der KI wird nicht angezeigt (Idee in `docs/prd/ideen.md`).
5. Bahnhofssuche nicht in AISTR (eigenes Paket); Verzicht auf die Verteilung begründet im Prüfnachweis.
