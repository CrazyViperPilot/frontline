# Erscheinen an umkämpften Flaggen – Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bodeneinheiten erscheinen an der gewählten Flagge, solange sie dem Team gehört – auch wenn sie umkämpft ist.

**Architecture:** Eine Bedingung in `flagSpot` (`js/game/conquest.js`) fällt weg; Test, Kommentar, PRD, Hilfe und Änderungseintrag ziehen nach.
Die KI-Auswahl (`spawnFlags`, nur von `js/ai/army/conquest.js` genutzt) bleibt unverändert.

**Tech Stack:** Vanilla JS (ES-Module), `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-06-erscheinen-umkaempft-design.md`

## Global Constraints

- Texte, Kommentare, Doku deutsch; Bezeichner englisch (`CLAUDE.md` Regel 10).
- `docs/changelog.md` und `CACHE_VERSION` nicht anfassen; Eintrag als eigene Datei in `docs/changes/` (eine Zeile, Titel in `**…**`, ohne Version).
- Prüfsummen (`test/golden.test.js`) nur neu setzen, wenn sie sich wirklich ändern (`GOLDEN=print node --test test/golden.test.js`).

## Review Focus

- Flagge wechselt während der Ausbildung auf neutral (Balken 0): Einheit erscheint am Gebäude, Wahl bleibt bestehen.
- Umkämpfte eigene Flagge mit `p < 1` (Balken sinkt schon): Einheit erscheint trotzdem an der Flagge.
- KI wählt weiterhin nur unbestrittene Flaggen (`spawnFlags` unverändert).

---

### Task 1: Erscheinen an umkämpfter eigener Flagge

**Files:**
- Modify: `js/game/conquest.js:269-277` (`flagSpot`)
- Modify: `js/ui/hud/info.js:40-44` (Kommentar)
- Modify: `docs/prd/eroberung.md` (Abschnitt „Einheiten an Flaggen erscheinen lassen“)
- Modify: `js/ui/helptext.js:75`, `js/ui/menu/start-html.js:50` nur falls dort „unbestritten/umkämpft“ steht (heute nicht: dann unverändert)
- Create: `docs/changes/erscheinen-umkaempft.md`
- Test: `test/conquest.test.js:130` (Testname), `test/conquest.test.js:456-483` (Test umdrehen)

**Interfaces:** `flagSpot(game, b)` behält Signatur und Rückgabe `{ x, y, letter } | null`.

- [ ] **Step 1: Test umdrehen.** Den Test ab Zeile 456 umbenennen in
  `'Eroberung: umkämpfte eigene Flagge: die neue Einheit erscheint trotzdem im Gebiet; neutral geworden am Gebäude'`.
  Aufbau bleibt (3 gegen 3 Schützen, hp 1e6, `f.contested`). Neue Prüfungen nach dem ersten Schützen:
  `assert.equal(flagAt(g, fresh.x, fresh.y), f, 'sie steht im umkämpften Gebiet')` und `assert.equal(f.owner, 0)`.
  Zweiter Teil im selben Test: alle Schützen im Gebiet entfernen (`g.units` filtern bzw. `hp = 0` und einen Schritt laufen lassen), dann `f.owner = -1; f.capTeam = -1; f.p = 0;`,
  noch einen Schützen ausbilden; prüfen: steht näher am Gebäude als an der Flagge, `b.spawnFlag === f.id` (Wahl bleibt).
  Achtung: Wird die Flagge durch Schritte neu eingenommen, vor dem Ausbilden prüfen, dass sie neutral bleibt (keine eigenen Einheiten im Gebiet).
  Testname Zeile 130: „unbestrittenen“ → „eigenen“ („… an einer eigenen Flagge erscheinen, sonst am Gebäude“).
- [ ] **Step 2: Test läuft rot.** `node --test --test-reporter=dot test/conquest.test.js` → genau dieser Test schlägt fehl.
- [ ] **Step 3: Code.** In `flagSpot` `|| f.contested` streichen; Kommentar dort und in `economy.js:80` („eigenen, unbestrittenen Flagge“ → „eigenen Flagge, auch umkämpft“) anpassen;
  Kommentar `info.js:41-43`: „Geht sie verloren (neutral), erscheinen die Einheiten am Gebäude“.
- [ ] **Step 4: Test grün.** `node --test --test-reporter=dot test/conquest.test.js` → alle grün.
- [ ] **Step 5: Doku.** `docs/prd/eroberung.md`: Satz „Steht beim Abschluss der Ausbildung ein Gegner im Gebiet („umkämpft“) oder ist die Flagge verloren …“ ersetzen durch
  „Auch an einer **umkämpften** eigenen Flagge erscheinen sie dort (Paket „Erscheinen an umkämpften Flaggen“); erst wenn die Flagge nicht mehr dem Team gehört (neutral oder fremd),
  erscheint die Einheit am Gebäude und läuft zum Sammelpunkt; die Wahl bleibt bestehen.“ KI-Satz („an der eigenen, unbestrittenen Flagge“) bleibt.
  `docs/changes/erscheinen-umkaempft.md`:
  `**Erscheinen an umkämpften Flaggen** (§7 „Eroberung“): Neue Bodeneinheiten erscheinen an der gewählten Flagge, solange sie dem Team gehört, auch wenn Gegner im Gebiet stehen; erst eine neutrale oder fremde Flagge schickt sie ans Gebäude.`
- [ ] **Step 6: Prüfen.** `npm run test:quick`, dann `node --test --test-reporter=dot test/golden.test.js`; bei Abweichung `GOLDEN=print …` und neu setzen (gewollte Regeländerung). Dann `npm test` (alle grün, auch [langsam]).
- [ ] **Step 7: Commit** auf `claude/ecstatic-goodall-66yg4h`: `Erscheinen an umkämpften Flaggen: Nachschub an eigene Flagge auch im Gefecht`.
