# Symbol-Index data (Teil 5 von 5, ai.js bis units.js)

Erzeugt von `npm run index` (tools/index.mjs), nicht von Hand ändern. Ordner: `js/data/`. Pfade relativ zu `js/data/`.

## ai.js (Fortsetzung)
- STRAT_FOB_EVERY – s zwischen zwei Wellen auf eine FOB; sie setzen die Geduld der Zonenwellen (las…

## balance.js (77 KB)
- QUICK – == SCHNELLEINSTELLUNGEN == Hier ändern; BALANCE unten liest diese Werte
- BALANCE

## buildings.js (6.7 KB)
- BUILDINGS

## city.js (52 KB)
- CITY

## citykinds.js (16 KB)
- CITY_KINDS – Register der Stadtzellenarten (Review-Paket P6, Befunde E-01, Q-03, A-02): eine…
- KIND – Eintrag je Schlüssel (auch das Werkzeug Räumen)
- KINDS – Zellenarten nach Code (Code = Index + 1; 0 = leer)
- KIND_ID
- KIND_NAME
- WORKS – Werke (Verarbeitung nach CITY.chain)
- SUPPLIER_KINDS – Lieferanten (Förderung und Werke): ihr Ausstoß fährt über die Straße zu einem W…
- WORKPLACE_KINDS – Arbeitsstätten mit Pendlerweg (alle Arten mit Arbeitsplätzen)
- FLAT_KINDS – Flache Zellen (Straße, Bahn, Rollfeld): sofort fertig, kein Gebäude
- KIND_COLOR – Farbe und Symbol je Werkzeug (Zellenarten und Räumen) für Baumenü, Grundstücke…
- KIND_ICON
- BUILD_MENU – Baumenü: [[Gruppe, [Werkzeug …]] …] in der Reihenfolge des Registers, ohne nich…

## goods.js (4.3 KB)
- GOODS – Register der Waren der Stadt (Review-Paket P6, Befunde E-01, Q-04): eine Quelle…
- STORED_GOODS – Waren mit Lager (Hauptstadt oder Stadtlager)
- CITY_STORE_GOODS – Waren im Stadtlager (Stahl heißt intern metal)
- MARKET_GOODS – Waren am Markt
- GOOD_NAME – Name, Kürzel und Farbe je Ware
- GOOD_SHORT
- GOOD_COLOR
- IMPORTS – Rohwaren (Paket „Import“): kommen von außerhalb der Karte über eine eigene Stra…
- IMPORT_GOODS – Rohwaren in der Reihenfolge des Registers

## housestyles.js (9.0 KB)
- CITY_HOUSE_STYLES – Haustypen der Kartenstadt aus der Spielerstadt und der Großstadt (Karteneditor,…

## mapgen.js (31 KB)
- MAPGEN – Werte des Kartengenerators (js/game/map.js, landscape.js, relief.js, river.js,…

## props.js (24 KB)
- PROPS – Props der Karte (Deko und Gelände: Zäune, Mauern, später Sandsäcke, Container,…

## research.js (16 KB)
- RESEARCH

## units.js (42 KB)
- UNITS
- hasTracks(u) – Hat das sichtbare Modell der Einheit Ketten?
