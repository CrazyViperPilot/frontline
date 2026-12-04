# Ausbildung: Warteschlange, Fertigungslinien, Stufen nach Einwohnern – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Einheiten kommen nacheinander statt im Pulk: 10 Plätze, Zahlen beim Start, Fabrikhalle mit gekauften Linien 1/2/3, Kaserne und Heliport steigen nach Einwohnern.

**Architecture:** Ein Eintrag der Warteschlange ist entweder wartend (`wait: true`, unbezahlt) oder laufend (bezahlt).
Ein neues Modul `js/game/trainqueue.js` prüft und bezahlt den Start und nennt die Gründe fürs Warten. Beide Ausbildungsschleifen
(`js/game/economy.js` und die Last-Rechnung in `js/game/city/economy.js`) rufen es auf. Die Stufen regelt `growCells`
(`js/game/city/economy.js`), der Ausbau der Fabrikhalle erweitert den Befehl `cityUpgrade`.

**Tech Stack:** Vanilla JS (ES-Module), Node-Tests (`node --test`), kein Build-Schritt.

**Spec:** `docs/superpowers/specs/2026-12-04-ausbildung-warteschlange-design.md`

## Global Constraints

- Simulation ohne DOM. Änderungen nur über `game.issue`. Zufall nur über `game.rng` (CLAUDE.md Regeln 1, 2, 4).
- Alle Zahlen nach `js/data/` mit deutschem Kommentar (Regel 3). Texte deutsch, Bezeichner englisch.
- `BALANCE.queueMax` = 10 (in `QUICK`, `js/data/balance.js:35`).
- `CITY.factoryLines` = `[0, 1, 2, 3]`.
- `CITY.factoryUpgrade` = `{ 2: { money: 1000, bm: 1000 }, 3: { money: 3000, bm: 3000 } }`, kein Stahl.
- `CITY.trainerPop` = `[0, 0, 300, 900]` (Einwohner ab denen Kaserne und Heliport Stufe 2 bzw. 3 erreichen); Ausbau danach `CITY.upgradeTime` (45 s). Kein Abstieg.
- Kaserne und Heliport behalten `CITY.trainSlots` `[0, 2, 3, 4]`.
- Alter Spielstand: Eintrag ohne `wait` gilt als laufend (bezahlt).
- Nach Änderungen in `js/data/`: `npm run docs` und `npm run test:quick`. Vor dem Push `npm test`.

## Review Focus

1. **Geld reicht erst später:** Schlange mit 3 Panzern, Geld für einen. Erwartet: einer läuft, die anderen warten, starten von selbst bei Geld, nichts doppelt bezahlt. (Test in Task 1)
2. **Abbruch eines wartenden Eintrags** darf kein Geld erstatten, Abbruch eines laufenden erstattet genau einmal; Abreißen erstattet nur laufende. (Test in Task 1)
3. **Einheitenlimit und Einwohner** zählen wartende Einträge nicht. Sonst blockieren 10 wartende Einträge das Limit. (Test in Task 1)
4. **Kommandeur:** ein zweiter Kommandeur bleibt auch dann abgelehnt, wenn der erste nur wartet. (Test in Task 1)
5. **Fabrikhalle wächst nicht mehr von selbst**, auch nicht im Startviertel, auch nicht nach 10 min. (Test in Task 2)

---

### Task 1: Warteschlange 10, Zahlen beim Start, „Warten auf“

**Files:**
- Create: `js/game/trainqueue.js`
- Modify: `js/data/balance.js:35` (`queueMax: 10`), `js/game/cmd/train.js`, `js/game/economy.js:53-80`,
  `js/game/city/economy.js:432-447` (`supplyTrainers`: nur laufende Einträge), `js/game/city/query.js:32-40` (`freePop`),
  `js/game/game.js:630-640` (`slotsUsed`), `js/game/city/state.js:209-215` (`refundQueue`), `js/ui/hud/info.js:184-200` (`queueInfo`),
  `js/game/CLAUDE.md` (Zeile für `trainqueue.js`)
- Test: Create `test/ausbildung-warteschlange.test.js`; bestehende Tests, die eine Ablehnung beim Einreihen erwarten, anpassen
  (`grep -rln "Einwohner\|Einheitenlimit\|Zu wenig Stahl\|Warteschlange ist voll" test/`, u. a. `test/city-ausbildung.test.js:10-33`, `test/cmdfuzz.test.js`)

**Interfaces:**
- Produces (`js/game/trainqueue.js`):
  - `startBlock(game, b, unit): string[]` – fehlende Gründe in fester Reihenfolge, Texte genau
    `'Geld'`, `'Stahl'`, `'Einwohner'`, `'Einheitenlimit'`; leer = startbar.
  - `tryStart(game, b, i): boolean` – Eintrag `b.queue[i]` mit `wait` bezahlen (`game.pay(team, cost, 'train')`, `payMetal`), `wait` löschen, `true`; sonst `false`.
  - `isRunning(entry): boolean` – `!entry.wait`.
- Eintrag der Schlange: `{ unit, payerId, wait?: true }`.

- [ ] **Step 1: Failing tests** in `test/ausbildung-warteschlange.test.js` (Hilfen aus `test/cityhelp.js`: `run`, `paint`, `trainerFor`):
  - `'Einreihen kostet nichts, bezahlt wird beim Start'`: Geld vorher/nachher gleich nach `issue train` bei vollem Laufplatz; nach Start Geld − `UNITS[u].cost.money`.
  - `'Ohne Geld wartet der Auftrag und startet von selbst'`: Geld 0 → `issue` ok, Eintrag `wait === true`, `startBlock` enthält `'Geld'`; Geld geben, `run(g, 1)` → `wait` fehlt.
  - `'Zehn Plätze'`: 10 × ok, der 11. `reason === 'Warteschlange ist voll'`.
  - `'Kein Überholen'`: Kaserne mit 2 Plätzen, Geld nur für den ersten Eintrag; ein billigerer zweiter startet nicht vor dem ersten wartenden.
  - `'Abbruch erstattet nur Bezahltes'`: wartenden abbrechen → Geld unverändert; laufenden abbrechen → Geld + Preis, einmal.
  - `'Wartende zählen weder Limit noch Einwohner'`: 10 wartende Einträge ändern `game.slotsUsed(0)` und `freePop(g, 0)` nicht.
  - `'Zweiter Kommandeur abgelehnt, auch wenn der erste wartet'`: `reason` passt auf `/Kommandeur/`.
  - `'Alter Spielstand: Eintrag ohne wait läuft'`: Eintrag `{ unit, payerId }` direkt in `b.queue` legen, `run` → Einheit entsteht, Geld unverändert.
- [ ] **Step 2:** `node --test --test-reporter=dot test/ausbildung-warteschlange.test.js` → FAIL.
- [ ] **Step 3: Implementieren.**
  - `cmdTrain`: Prüfungen auf Gebäude, Einheit, Forschung, Stellplatz/Heliport, `queueMax`, Kommandeur bleiben. Geld, Stahl, Einwohner und Limit entfallen hier. Eintrag mit `wait: true` anhängen.
  - Ausbildungsschleife in `js/game/economy.js`: Für die ersten `slots` Einträge von vorn: Ist ein Eintrag wartend und `tryStart` scheitert, endet der Start für dieses Gebäude (kein Überholen). Fortschritt (`queueTimes`) nur für laufende Einträge.
  - `freePop`, `slotsUsed`, `supplyTrainers`, `refundQueue` und `cmdCancelTrain` zählen bzw. erstatten nur `isRunning`. `hasCommander` (`js/game/commander.js:15`) zählt weiter alle Einträge.
  - `queueInfo`: laufende Einträge mit Balken wie bisher, wartende ausgegraut mit Namen. Steht der vorderste wartende Eintrag, zeigt eine Zeile `Warten auf: Geld, Einwohner` (Text aus `startBlock`, mit `, ` verbunden, Klasse `warn small`).
- [ ] **Step 4:** neue Datei und angepasste Tests grün; `npm run test:quick` grün.
- [ ] **Step 5: Commit** „Ausbildung: 10 Plätze, Zahlen beim Start, Warten auf“.

### Task 2: Fabrikhalle mit gekauften Linien

**Files:**
- Modify: `js/data/city.js` (`factoryLines`, `factoryUpgrade` neben `trainSlots:72`; KI-Reserve `CITY.ai.factoryUpgradeReserve`),
  `js/game/city/state.js:197,206` (Linien je Art), `js/game/city/economy.js:160` (Fabrikhalle wächst ab Stufe 1 nicht mehr),
  `js/game/city/commands.js:122-150` (`cmdCityUpgrade` für `stand` und `factory`), `js/ui/controller/cards.js:561-582` (Knopf auch für die Fabrikhalle),
  `js/ai/city/build.js:46` (Aufruf `aiFactoryUpgrade`), Create `js/ai/city/factory.js`, `js/ai/city/CLAUDE.md`
- Test: `test/ausbildung-warteschlange.test.js` (weitere Tests)

**Interfaces:**
- Consumes: Task 1 (Schleife nutzt `b.trainSlots`).
- Produces: `trainSlotsOf(kind: string, lv: number): number` in `js/game/city/query.js`, `factory` → `CITY.factoryLines[lv]`, sonst `CITY.trainSlots[lv]`.
  `cmdCityUpgrade` gibt bei der Fabrikhalle `{ ok: true, level }` zurück, Meldung `Fabrikhalle Stufe ${level}`.
  `aiFactoryUpgrade(game, c, main, reserve): boolean` in `js/ai/city/factory.js`.

- [ ] **Step 1: Failing tests:**
  - `'Fabrikhalle Stufe 1 baut einen nach dem anderen'`: zwei LKW mit genug Geld eingereiht → nach `run` von `buildTime` × 1,1 genau einer fertig.
  - `'Fabrikhalle wächst nicht von selbst'`: Startviertel, 10 min `run` mit vielen Einwohnern → Stufe 1.
  - `'Ausbau der Fabrikhalle kostet 1000/1000 und 3000/3000'`: zu wenig Geld → `ok: false`, `reason` mit `/Geld/`; mit Geld und BM → Stufe 2, `trainSlots === 2`, Geld −1000, BM der Hauptstadt −1000; Stufe 3 analog; danach `ok: false` mit `/voll ausgebaut/`.
  - `'KI baut die Fabrikhalle aus, wenn genug Geld da ist'`: KI-Team mit 20 000 Geld und 5 000 BM, ein `aiCity`-Schritt → Stufe 2.
- [ ] **Step 2:** Tests → FAIL.
- [ ] **Step 3: Implementieren.** `cmdCityUpgrade`: Kosten je Art aus `CITY.air.upgrade` (Stellplatz) bzw. `CITY.factoryUpgrade`; Fehltexte wie beim Stellplatz, Vollausbau-Text bei der Fabrikhalle `Schon voll ausgebaut (Stufe 3)`. Karte: Knopf „Ausbauen“ (U) mit Tooltip `Ausbauen (U) auf Stufe N: X Geld, Y Baumaterial. Dann N Fahrzeuge gleichzeitig`. KI: baut aus, wenn danach `CITY.ai.factoryUpgradeReserve` Geld und `CITY.ai.upgradeBuffer.bm` BM bleiben (Startwert der Reserve: 1500, Kommentar „Geld, das nach dem Ausbau der Fabrikhalle bleiben muss“).
- [ ] **Step 4:** Tests grün; `npm run docs`, `npm run test:quick` grün.
- [ ] **Step 5: Commit** „Fabrikhalle: Linien 1/2/3 per Ausbau“.

### Task 3: Kaserne und Heliport steigen nach Einwohnern, Stufe im Infofeld

**Files:**
- Modify: `js/data/city.js` (`trainerPop`), `js/game/city/economy.js:163` (Bedingung `wanted` für `barracks` und `heliport`),
  `js/ui/hud/cityinfo.js:58-66` (`trainInfo`: Stufenzeile)
- Test: `test/ausbildung-warteschlange.test.js`

**Interfaces:**
- Produces: `nextLevelText(c, kind, lv): string` in `js/ui/hud/cityinfo.js` (nur UI).

- [ ] **Step 1: Failing tests:**
  - `'Kaserne bleibt unter 300 Einwohnern auf Stufe 1'`: `c.popF` auf 250 halten (Stadt passend malen oder Wert setzen), 3 min `run` → Stufe 1.
  - `'Kaserne Stufe 2 ab 300, Stufe 3 ab 900, nach 45 s Ausbau'`: popF ≥ 300 → nach 45 s (+1 s) Stufe 2; ≥ 900 → Stufe 3.
  - `'Kein Abstieg'`: Stufe 3, popF auf 100 → Stufe bleibt 3.
  - `'Heliport folgt derselben Schwelle'`.
- [ ] **Step 2:** Tests → FAIL.
- [ ] **Step 3: Implementieren.** In `growCells` für `barracks` und `heliport` ab Stufe 1: `wanted = c.popF >= CITY.trainerPop[lv + 1]`; `factory` und `stand` ab Stufe 1 überspringen.
  Infofeld (Texte genau): `Stufe ${lv} von 3 · Stufe ${lv+1} ab ${n} Einwohnern (jetzt ${pop})`; ist die Schwelle erreicht `Stufe ${lv} von 3 · Ausbau läuft`; auf Stufe 3 `Stufe 3 von 3 (Höchststufe)`;
  Fabrikhalle `Stufe ${lv} von 3 · Ausbau auf Stufe ${lv+1}: ${money} Geld, ${bm} BM`. Die Zeile „Bildet aus …“ bleibt, ohne „(Stufe n)“.
- [ ] **Step 4:** Tests grün; `npm run docs`, `npm run test:quick` grün.
- [ ] **Step 5: Commit** „Kaserne und Heliport: Stufe nach Einwohnern, Stufe im Infofeld“.

### Task 4: Doku, Hilfe, Messung, Gesamtlauf

**Files:**
- Modify: `docs/prd/stadt.md:24-33`, `docs/prd/ressourcen-bau.md:39`, `docs/prd/ki-konstanten.md` (falls `npm run docs` es nicht erzeugt),
  `js/ui/helptext.js`, `js/ui/menu/start-html.js`, `docs/feature-landkarte.md`
- Create: `docs/changes/ausbildung-warteschlange.md` (eine Zeile, ohne Versionsnummer)

- [ ] **Step 1:** PRD-Texte, Hilfe und Landkarte an die neuen Regeln anpassen (Werte aus Global Constraints).
- [ ] **Step 2:** `npm run metrics` gegen `main` vergleichen (Ausbildungen, Fahrzeuge je Team, Siege). Fällt die KI deutlich zurück: **Daniel fragen**, keine Preise eigenmächtig ändern.
- [ ] **Step 3:** `npm run smoke`, Fotos der Fabrikhalle und Kaserne mit Infofeld ansehen.
- [ ] **Step 4:** `npm test` vollständig grün.
- [ ] **Step 5: Commit und Push** auf `claude/quirky-babbage-1f4k7c`.
