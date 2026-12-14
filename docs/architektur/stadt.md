# Architektur der Stadt: Simulationsschritt und Datenmodelle

Ausgelagert aus `ARCHITEKTUR.md` (§3 Schritt 3a, §5 Stadt und Straßentransport). Lesen, wenn es um `updateCity`, die Felder von `game.city[team]` oder den Straßentransport geht.
Dateiliste der Stadt: `js/game/city/CLAUDE.md`. Regeln: PRD §15 (`docs/prd/stadt*.md`).

## Schritt 3a: `updateCity` (`js/game/city/economy.js`)
**Rathaus und Lager:** Das Rathaus ist `game.mainFob(team)` (Radius, Forschung, Niederlage). Der Vorrat liegt im Objekt
`mainFob.store`, gebucht am Hauptlager (Stadtzelle `depot`, `game.depotOf(team)`, Anker `c.depotMain` über `depotCell(c)` in `cells.js`):
`syncDepot` hängt je Schritt `store` an seine Entity; fällt es, setzt er Vorrat, `c.metal` und `c.kero` auf 0 und macht das dem Rathaus
nächste Lager zum Hauptlager (dessen eigener Vorrat kommt dazu). Jedes andere Lager ist ein Außenlager (`isHall`, eigenes `store`). Ziel der Werke (`mainAccess`,
`mainZone`): Straßen am Lager und am Rathaus (`townHallCells`).
Schritt 3a (`updateCity`) läuft in fester Reihenfolge der Phasen: Gebiet, Ruinen, Treffer, Einwohner, Wachstum, Wirtschaft, Pflege.
Einfuhr der Rohwaren: je Werk vom nächsten Einfuhrpunkt, bezahlt je angekommener Einheit, mit Durchsatz des Güterbahnhofs und Kassendeckel (`runWorks`).
Ketten (Werk → Lager) und Pendler laufen über die Straßenwege aus `transport.js`: `beginLoads` (Last auf 0), Flüsse und Pendler eintragen (`addLoad`),
Gutschrift mit der Wirkung des Weges (`pathEff`), `settleLoads` (Stau glätten, wirkt im nächsten Schritt). Wege werden nur neu gerechnet, wenn sich die Stadt
ändert (`c.ver`, auch bei Flucht und Rückkehr der Bewohner); der geglättete Stau-Faktor je Zelle liegt in `c.congestion` (gespeichert).

## Datenmodell Stadt (`game.city[team]`)
**Stadt** (`game.city[team]`, nur mit Stadt, angelegt in `js/game/city/create.js`): Raster `cols, rows, cell`, je Zelle `kind[]` (Index in `KINDS`), `level[]`, `flee[]`, `blocked[]`, `felled`,
`list` (belegte Zellen), `ver` (Zähler:
steigt bei jeder Änderung an Zellen, Wege werden dann neu gerechnet), `hitLog`, `mapRoads` (Stadtstraßen der Karte), Eroberung `own` (je Zelle 1 = eigenes Viertel; nur dort wird gebaut).
Vorräte im Stadtlager: `metal` (Stahl,
Schlüssel bleibt `metal`), `kero` (Kerosin). `stats` ist nur Anzeige: je Schritt neu gesetzt (eingeführte Rohwaren je s `raw` mit Geld je s `importCost` und je Rohware `importCostBy`,
`importScale` = Anteil der Einfuhr,
den das Geld zulässt, `importNone` = Werke ohne Einfuhrpunkt, `cap` = Leistung je Produkt, `inp` = Produkt-Gegenwert der angekommenen Rohware je s, `gross` = Ausstoß, `n` = fertige Gebäude je Art,
Gewerbe-Versorgung `shopSupply`,
`lost` = Waren ohne Weg je s, `jam` = kleinster Stau-Faktor).

## Straßentransport (`js/game/transport.js`)
**Straßentransport** (`transportOf(game, c)` in `js/game/transport.js`): Zustand je Stadtobjekt in einer `WeakMap` (`STATE`). Er enthält `routes` (Lieferweg je Werk zum Lager: Ziel, Weg, Länge),
`imports` (Einfuhrweg je Werk zum nächsten Einfuhrpunkt: `from` = `'edge'` für den Kartenrand oder Anker des Güterbahnhofs, Weg, Länge; `null` = keiner),
`stations` (Güterbahnhöfe mit Gleis zum Kartenrand),
`depot` (Wege zu Kerosintank und Munitionslager), `store` (Weg Außenlager ↔ Hauptlager, Pakete „Lagerhalle“, „Ein Lagertyp“), `commute` (Pendlerweg je Arbeitsstätte, `null` = keine Wohnung), `shop` (Weg Gewerbe und Markt zum Lager), `load`, `factor`,
`cap` je Stadtzelle und `list` (Straßenzellen).
Der Zustand liegt nicht im Objektgraphen und damit nicht im Spielstand; nach dem Laden wird er beim ersten Zugriff neu berechnet.

## Suchen der Stadt-KI und ihre Zwischenspeicher (Paket CITYPERF)
Die teuren Prüfungen der Stadt-KI sind reine Lesezugriffe und laufen innerhalb eines Simulationsschritts auf unverändertem Stand; das Ergebnis ändert sich durch die Zwischenspeicher nicht:
- `parkSite` (`js/ai/city/park.js`, Platzsuche des Industrieparks) rechnet `roadOk`, `railOk`, `houseOk` und `open` je Zelle einmal je Aufruf (Uint8Array 0 = offen, 1 = ja, 2 = nein); die Startzellen der Zufahrt kommen aus einer Maske der Zellen neben dem Netz zum Lager (aufsteigend wie vorher, die Reihenfolge der Breitensuche bleibt).
- `enemyNear` (`js/game/city/cells.js`, Feindnähe je Team) gilt je Spielschritt; Gültigkeit ohne Zeichenkette prüfen (`sameFoeVer`), Scheiben je Zeile als Bereich füllen (`stampDisc`) statt jede Zelle einzeln.
- Messung: `node tools/f6-cityperf.mjs spitzen|profil|summe` (Seed, Minuten, Modus); `summe` liefert die Prüfsumme der Partie zum Vergleich vor und nach einem Umbau.
