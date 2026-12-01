# Symbol-Index data (Teil 3 von 3, ai.js bis units.js)

Erzeugt von `npm run index` (tools/index.mjs), nicht von Hand ändern. Ordner: `js/data/`. Pfade relativ zu `js/data/`.

## ai.js (Fortsetzung)
- RECON_FOBS – so viele gesehene gegnerische FOBs überfliegt die U-2 reihum mit Zone und Haupt…
- STRIKE_AA_DMG – Schaden je Treffer gegen Flugzeuge, ab dem eine Waffe als Flugabwehr gilt (MG z…
- JET_QUEUE – so viele F-16 höchstens in der Warteschlange eines Fliegerhorsts
- CQ_HOLD – Eroberung (js/ai/army/conquest.js, PRD §7 „Eroberung“): Flaggen als Angriffszie…
- CQ_EVERY – s zwischen zwei Marschbefehlen an dieselbe Flaggengruppe
- CQ_LEADER – px, um die eine Flagge des führenden Gegners näher wirkt (der Führende wird gez…
- CQ_NEUTRAL – px, um die eine neutrale Flagge näher wirkt (leichte Beute zuerst)
- CQ_GUARD – px Zuschlag je gegnerischer Einheit im Gebiet (stark besetzte Flaggen später)
- CQ_SPAWN_EVERY – s, so oft wählt die KI die Flagge, an der neue Einheiten erscheinen (nicht auf…
- CQ_TAKEN_MALUS – Vielfaches der Zonengröße: eine Flagge, die eine andere Gruppe schon anfliegt,…
- CQ_CONTACT – px: Kontaktradius; wer im Gebiet ohne Gegner in diesem Umkreis steht, rückt auf…
- CQ_MAST_SHARE – Anteil der Zonengröße: wer weiter als das vom Fahnenmast der Flagge steht, rück…
- FIELD_EVERY – Deckung (Paket „Deckung“, js/ai/army/cover.js, PRD §10): Infanterie gräbt sich…
- FIELD_MAX – so viele eigene Sandsack-Stellungen hält die KI höchstens (alle Teile der Karte…
- FIELD_R – px: steht im Umkreis einer untätigen Infanterie in der Zone keine eigene Stellu…
- FIELD_AHEAD – px: so weit vor dem Bauer, Richtung Feind, entsteht die Stellung
- FIELD_TRIES – so viele Plätze (gefächert um die Feindrichtung) probiert sie, wenn der erste b…
- FIELD_FAN – Bogenmaß zwischen zwei probierten Richtungen
- FIELD_FOE_R – px: der nächste gesehene Gegner bestimmt die Feindrichtung, sonst die Richtung…
- COVER_EVERY – s zwischen zwei Befehlen „in die Stellung“
- COVER_R – px: untätige Infanterie so nah an einer freien eigenen Stellung geht hinein
- COVER_SEATS – so viele Soldaten passen in eine Sandsack-Stellung
- COVER_SEAT_R – px um die Mitte: wer so nah steht, sitzt schon in der Stellung
- COVER_SEAT_OFF – px: zwei Plätze links und rechts der Mitte, entlang der Längsseite

## balance.js (46 KB)
- QUICK – == SCHNELLEINSTELLUNGEN == Hier ändern; BALANCE unten liest diese Werte
- BALANCE

## buildings.js (6.6 KB)
- BUILDINGS

## city.js (46 KB)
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
