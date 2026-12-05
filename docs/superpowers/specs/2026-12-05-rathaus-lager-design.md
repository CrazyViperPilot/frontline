# Rathaus und Lager (umgesetzt)

Wunsch (Daniel, 2026-12-05): Die erste FOB ist keine FOB, sondern das **Rathaus**: nur Bau- und Sichtradius (1000 px, seit v5.374
`BALANCE.fob.capitalRadius`). Der Vorrat zieht aus dem Rathaus in ein eigenes **Lager**.

## Entscheidungen (Daniel)

- **Ein Lager** je Team, Kapazität 100.000 je Sorte (wie heute `capitalCap`). Zum Start steht schon eines.
- **LKW laden am Lager**, wenn dort etwas vorhanden ist.
- **Lager zerstört:** Der Vorrat darin ist verloren.

## Vorschlag zur Umsetzung (offen für Abnahme)

- **Rathaus = heutige Hauptstadt-FOB** (`type 'fob'`, `main: true`, `game.mainFob(team)`): Position, Regierungsviertel, Gebiet,
  Bauradius, Sicht, Forschung, Verstärkung, Niederlage („Hauptstadt gefallen“), Schutz vor Abriss bleiben unverändert. Neu: kein
  Vorrat (`store` leer, LKW laden dort nicht).
- **Lager = neue Stadtzellenart `depot`** (Großbau wie die Lagerhalle, Register `js/data/citykinds.js`, Rezept
  `docs/rezepte/neue-stadtzellenart.md`): Ziel-Entity mit `store` (BM, MUN, TS), Obergrenze `capitalCap`. Höchstens eines je
  Team; nur im Rathausradius; kostet nur Geld (ohne Lager gibt es kein Baumaterial). Neuer Helfer `game.depotOf(team)`.
- **Startlager:** `createCity` setzt es ins Startviertel an die Straße (`startQuarter`, `CITY.startQuarter.big`); `CITY.startStock`
  geht ins Lager statt ins Rathaus.
- **Werke liefern zum Lager:** `mainAccess` (`js/game/city/cells.js`) liefert die Straßenzellen am Lager (`accessCells`) statt am
  Rathaus. Damit folgen Lieferweg (`transport.js`), Anschlusspflicht (`roadLinked`, `roadnet.js`), Gewerbe, Lagerhallen,
  Fliegerhorst und die Stadt-KI ohne eigene Änderung. Ohne Lager: `credit` falsch, Waren verfallen (gibt es schon).
- **Alle Vorratszugriffe** `game.mainFob(t).store` → `game.depotOf(t)?.store`: `city/commands.js` (Baukosten, Markt, Ausbau),
  `city/economy.js`, `flow.js`, KI (`ai/city/need.js`, `station.js`, `market.js`, `roads.js`, `build.js`), `ui/citypanel.js`,
  `ui/controller/cards.js`, `ui/hud/info.js`, `logistics.js` (`storeCapOf`).
- **Bezahlen und Nachfüllen im Rathausradius:** `payerFor`, `fobsInRadius`, `supplierOf` (`game.js`) und `findSource`
  (`logistics.js`) nehmen für Punkte im Rathausradius das Lager als Zahler bzw. Quelle.
- **LKW:** Ladequelle wie die Lagerhalle (`logistics.js`, Ziel `type 'city'`).
- **KI:** Fehlt das Lager, baut die Stadt-KI zuerst ein neues (vor allem anderen); Armee-KI greift gegnerische Lager an wie
  andere Stadtgebäude.
- **Anzeige:** Infofeld Rathaus ohne Lagerzeilen; Infofeld Lager mit allen Sorten (BM, MUN, TS, dazu Stahl und Kerosin aus dem
  Stadtlager, wie seit v5.374 an der Hauptstadt). 3D-Modell des Lagers: zunächst wie die Lagerhalle, größer.
- **Spielstände:** Alte Stände (Vorrat im Rathaus) beim Laden ins Startlager umbuchen oder als veraltet ablehnen (`savegame.js`).

## Entschieden (Daniel)

1. Stahl und Kerosin ziehen mit ins Lager (gehen mit ihm verloren).
2. Das Lager kostet nur Geld (300).
3. Großbau 2 × 2.

## Abweichung bei der Umsetzung

Straßen am Rathaus zählen weiter als Anschluss zum Lager (`townHallCells`): Sonst schloss das Rathaus als Klotz das Netz der
Stadt-KI ein (Seed 3, Rot wuchs ab Minute 4 nicht mehr). Gemessen mit `npm run metrics`: Wachstum wieder wie vorher.

## Umfang und Risiko

37 Stellen `mainFob(` in `js/`, 151 in `test/` und `tools/` (davon viele über `.store`). Prüfsummen (`test/golden.test.js`) und
KI-Referenzwerte (`npm run metrics -- --update`) ändern sich; vorher an Seeds messen, dass die KI ihr Lager hält und neu baut.
