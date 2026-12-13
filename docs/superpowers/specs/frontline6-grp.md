# Frontline 6 – Entwurf GRP: Persistente Verbände

Paket **GRP** aus [frontline6immersion](../plans/frontline6immersion.md). Stand 2026-12-13.
Grundlagen: UI-Vertrag [frontline6-ux.md](frontline6-ux.md) (§2–§5, §9), Replay-/Spielstand-Vertrag [frontline6-replay.md](frontline6-replay.md)
(§3, §4, §6, §7), WORK No-Go (Simulation im Hauptthread). Gegen beide Verträge geprüft (Tabelle am Ende); kein Widerspruch.

## 1. Datenmodell

`game.squads`: Liste der Verbände aller Teams (einfache Objekte, keine Klasse; leer in jeder neuen Partie). Ein Verband:

| Feld | Bedeutung |
|---|---|
| `team` | Team (Spieler; die KI legt in GRP keine Verbände an) |
| `slot` | Platz 0–9 (Ziffer), je Team eindeutig |
| `name` | Name, Standard „Verband 2“, höchstens `BALANCE.squad.nameMax` Zeichen |
| `ids` | Mitglieder-Ids in der Reihenfolge des Verbands (Eintritt) |
| `target` | Sollstärke je Einheitentyp `{ tank: 4, ifv: 2 }`, nur Typen mit Zahl > 0 |
| `formation` | `loose`, `line`, `wedge`, `column` (`game/formation.js`) |
| `manual` | Ids der Mitglieder mit Einzelbefehl (übergehen Verbandsformation und später AUTO) |
| `status` | `ready`, `combat`, `weak`, `refill`; jeder Schritt neu gerechnet (`updateSquads`) |
| `auto` | Platz für AUTO, in GRP immer `null` (nicht gebaut, nicht in der Prüfsumme) |

Regeln:
- Eine Einheit gehört höchstens **einem** Verband an (sonst stritten zwei Sollstärken bzw. Automatiken um sie). Bilden oder Hinzufügen nimmt
  sie aus ihrem bisherigen Verband. Einfache Gruppen (Oberfläche) dürfen sich weiter überschneiden.
- **Verlust:** Am Ende jedes Schritts (nach `cleanup`) fallen Mitglieder heraus, die nicht mehr leben. Eingestiegene Einheiten
  (`alive = false`, an Bord eines Trägers) bleiben Mitglieder. Ein leerer Verband bleibt mit Sollstärke stehen; nur `squadDisband` löst auf.
- **Status** (Schwellen in `BALANCE.squad`), Vorrang in dieser Reihenfolge:
  1. `combat` – im Gefecht: ein Mitglied hat ein Ziel (`targetId`) oder wurde vor weniger als `combatHold` s getroffen (`lastHitTime`).
  2. `refill` – füllt auf: weniger Mitglieder als Soll, und das Team bildet gerade einen fehlenden Typ aus (Warteschlange).
  3. `weak` – geschwächt: Stärke (Summe der Lebensanteile hp/maxHp durch Summe der Sollstärke) unter `weakFrac`.
  4. `ready` – bereit.
  Der Status hat kein Gedächtnis (er entsteht jeden Schritt aus Einheiten, Zeit und Warteschlangen) und gehört nach Replay-Vertrag R2 nicht
  in `stateValue`; im Spielstand steht er trotzdem (bitgleich nach dem Laden).
- **Einzelbefehl:** `game.issue` markiert nach einem erfolgreichen Befehl mit `ids` (außer Verbandsbefehlen) die betroffenen Mitglieder als
  `manual`, wenn der Befehl nur einen Teil der lebenden Mitglieder trifft; trifft er alle, wird `manual` geleert (Befehl an den ganzen
  Verband, UX §5). Teams ohne Verband: keine Arbeit, KI-Partien unverändert.

## 2. Befehle (`game.issue`, Handler in `js/game/squads.js`)

| Befehl | Felder | Wirkung |
|---|---|---|
| `squadForm` | `slot, ids, name?` | Verband führen: neuer Verband auf dem Platz, Soll = Zusammensetzung jetzt. Abgelehnt, wenn der Platz schon einen Verband führt. |
| `squadMembers` | `slot, ids, op` | `op = 'set'` ersetzen, `'add'` hinzufügen, `'remove'` entfernen. Soll bleibt. |
| `squadRename` | `slot, name` | umbenennen (gekürzt auf `nameMax`, leer = Standardname) |
| `squadTarget` | `slot, target?` bzw. `now: true` | Sollstärke setzen bzw. „Soll = jetzt“ |
| `squadFormation` | `slot, formation` | Formation des Verbands |
| `squadRecall` | `slot` | „Zurückholen“: `manual` leeren; die manuellen Mitglieder marschieren zum Schwerpunkt der übrigen (Verbandsformation) |
| `squadDisband` | `slot` | Verband auflösen (Spielzustand). „Gruppe statt Verband“ ist dieselbe Wirkung; die Oberfläche behält dann die Gruppe. |

Alle sind Spielerbefehle ohne Kartenziel (`WORLD_FREE`), nur eigene, lebende Einheiten. Vorlagen in `test/cmdfuzz.test.js`; die KI nutzt sie
nicht (Eintrag in `tools/ai-gaps.mjs`). Marsch: Die Oberfläche schickt bei gewähltem Verband dessen Formation im `move`/`attackMove`.

## 3. Spielstand, Replay, Prüfsumme

- **Spielstand:** `game.squads` sind einfache Objekte und gehen mit `snapshotGame` mit. `restoreGame`: `game.squads ??= []` (alte Stände ohne
  Verbände). `SAVE_FORMAT` bleibt 6, keine neue Klasse in `CLASSES`, keine Getter.
- **Replay:** Alle Änderungen sind Befehle → aufgezeichnet. `REPLAY_FORMAT` bleibt 1 (Vertrag §7).
- **`stateValue`:** nur wenn es Verbände gibt (R3), Schlüssel `squads`: je Verband sortiert nach Team und Platz
  `[team, slot, name, ids, target als sortierte [Typ, Zahl], formation, manual]`. Ohne Verbände bleibt die Prüfsumme gleich (Golden, metrics,
  econ zahlengleich). Steuergruppen, Chips, Status nicht.
- **Negativtests (§6):** Mitglied entfernt, Sollstärke eines Typs, Formation, Name → je andere Summe, zurück → gleiche Summe.

## 4. Oberfläche

- `js/ui/controller/squads.js` (neu, Mixin des Controllers, kein DOM): Plätze (Gruppe oder Verband), Strg/Shift/Strg+Shift+Ziffer, Verband
  führen, Gruppe statt Verband, Auflösen, Formation (F bei gewähltem Verband → `squadFormation`), Plus-Chip. `view.groups` bleibt Oberfläche.
- `js/ui/hud/squadbar.js` (neu, Mixin des HUD): Verbandsleiste links (Chips: Ziffer, Typzeichen, Stärkebalken, Status mit Farbe **und**
  Zeichen, Hinweispunkt), Plus-Chip (Touch), Kontextmenü (Rechtsklick bzw. Halten 0,5 s), Verbandskarte statt Infofeld, Umbenennen in einem
  kleinen Feld der Karte. Zahnrad-Chip und Automatik-Zeile gehören AUTO (nicht gebaut).
- `js/ui/input.js`: `e.code` für Shift+Ziffer und Strg+Shift+Ziffer.
- **Replay ansehen** (`controller.watchOnly`): Leiste und Karte zeigen die Verbände des aufgezeichneten Spielers; Chips wählen aus, Menü und
  Knöpfe sind aus.
- Schwellen und Größen: `BALANCE.squad` (`js/data/balance.js`); Chipgrößen in `css/style.css` nach UX §3.

## 5. Prüfung gegen die Verträge

| Vertrag | Punkt | Erfüllt durch |
|---|---|---|
| UX §2 | Platz hält Gruppe oder Verband | Verband hat Vorrang auf dem Platz; Gruppe bleibt `view.groups` |
| UX §3–§5 | Leiste, Karte, Tasten, Touch, Plus-Chip, Kontextmenü | §4 |
| UX §9 | Verbände im Spielzustand, Befehle über `game.issue`, Status von der Simulation | §1, §2 |
| Replay §3 R1–R4 | Zustand mit Gedächtnis, nur bei Abweichung vom Standard, Ids, feste Reihenfolge | §3 |
| Replay §4 | keine Befehle aus der Simulation für Spieler-Teams | `updateSquads` ändert nur Mitgliederliste und Status, ruft kein `game.issue` |
| Replay §6 | Negativtests, ohne Merkmal gleich, Replay, Spielstand | Tests in `test/squads.test.js` |
| Replay §7 | `SAVE_FORMAT`/`REPLAY_FORMAT` bleiben | §3 |
