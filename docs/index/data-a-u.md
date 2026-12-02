# Symbol-Index data (Teil 4 von 4, ai.js bis units.js)

Erzeugt von `npm run index` (tools/index.mjs), nicht von Hand ändern. Ordner: `js/data/`. Pfade relativ zu `js/data/`.

## ai.js (Fortsetzung)
- MECH_ARRIVE_R – px: Abstand zum Absitzpunkt, ab dem ein beladener IFV absitzt
- MECH_CONTACT_DISMOUNT – px: sichtbare bewaffnete Bodengegner so nah an einem beladenen IFV lösen sofort…
- MECH_EMERGENCY_HP – Anteil maxHp, unter dem ein beladener IFV sofort absitzt (schützt Passagiere vo…
- HELI_ASSAULT_EVERY – s Pause zwischen zwei Hubschrauber-Luftlandungen (Schwer)
- HELI_ASSAULT_EVERY_NORMAL – s Pause zwischen zwei Hubschrauber-Luftlandungen (Normal)
- HELI_ASSAULT_ARMY – Mindestzahl eigener Kampfeinheiten für eine Hubschrauber-Luftlandung
- HELI_ASSAULT_HP – Anteil maxHp, ab dem ein Transporthubschrauber für Luftlandungen startet
- HELI_ASSAULT_FUEL – Treibstoffanteil, ab dem ein Transporthubschrauber für Luftlandungen startet
- HELI_ASSAULT_REACH – Anteil der Flugreichweite als maximaler Einsatzradius für Hubschrauber-Luftland…
- HELI_BOARD_R – px: Suchradius um Transporthubschrauber bzw. Hauptstadt für die Luftlandegruppe
- HELI_MIN_SQUAD – Mindestzahl Infanteristen für eine Hubschrauber-Luftlandung
- HELI_MAX_SQUAD – Höchstzahl Infanteristen je Hubschrauber-Luftlandung (begrenzt auf seats)
- HELI_AA_MARGIN – px über die Reichweite gesehener Flugabwehr hinaus: dort landet der Transporthu…
- HELI_LZ_SAFE_R – px: Umkreis um die Hubschrauber-Landezone ohne sichtbare bewaffnete Bodengegner
- HELI_MAX_GUARDS – höchstens so viele gegnerische Einheiten an einer Flagge für eine Hubschrauber-…
- HELI_FLANK_OFFSET – px: seitlicher Abstand einer Flankenkuppe von der Zonenmitte für klassische Luf…
- HELI_FLANK_HIGH_R – px: Suchradius nach einer Kuppe am klassischen Luftlandepunkt
- HELI_EMERGENCY_HP – Anteil maxHp, unter dem ein beladener Transporthubschrauber sofort absetzt
- PARA_MIN_ARMY – Mindestzahl eigener Kampfeinheiten für C-130-Fallschirmjäger (Schwer Spätspiel)
- PARA_MIN_SQUAD – Mindestzahl Infanteristen für einen Fallschirmabsprung aus der C-130
- PARA_MAX_SQUAD – Höchstzahl Infanteristen je Fallschirmabsprung (begrenzt auf seats)
- PARA_BOARD_R – px: Suchradius um die abgestellte C-130 am Fliegerhorst für Fallschirmjäger
- PARA_AA_MARGIN – px über die Reichweite gesehener Flugabwehr hinaus: dort springen Fallschirmjäg…
- PARA_LZ_SAFE_R – px: Umkreis um den Absprungpunkt ohne sichtbare bewaffnete Bodengegner
- PARA_FOB_FLANK – px: Flankenabstand hinter/neben einer gemerkten gegnerischen FOB für den Abspru…
- PARA_ZONE_BEHIND – Anteil des Zonenradius hinter der Konfliktzone Richtung Gegner für klassische A…
- BOARD_TIMEOUT – s: Höchstzeit im Befehl „board“, bevor Einsteiger abgebrochen bzw. beladene Tra…
- TRANSPORT_MAX_HOLD – s: Höchstzeit, die Passagiere in einem Transporter sitzen, bevor zwangsweise ab…

## balance.js (46 KB)
- QUICK – == SCHNELLEINSTELLUNGEN == Hier ändern; BALANCE unten liest diese Werte
- BALANCE

## buildings.js (6.6 KB)
- BUILDINGS

## city.js (47 KB)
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

## mapgen.js (27 KB)
- MAPGEN – Werte des Kartengenerators (js/game/map.js, landscape.js, relief.js, river.js,…

## props.js (24 KB)
- PROPS – Props der Karte (Deko und Gelände: Zäune, Mauern, später Sandsäcke, Container,…

## research.js (12 KB)
- RESEARCH

## units.js (36 KB)
- UNITS
