# Frontline PRD – KI-Gegner: Luft, Truppentransport, Stadt-KI

> Teil des PRD, Abschnitt §10 (Teil 2). Grundsätze, Bauen, Ausbildung, Logistik, Angriff, Aufklärung, Eroberung: [ki.md](ki.md).
> Neue Regeln hier im passenden Unterabschnitt eintragen, die Version in [docs/changelog.md](../changelog.md).

## 10. KI-Gegner (Teil)

### Luft: Drohnen, Hubschrauber, Jets, Fliegerhorst

- **Luft (nicht auf Leicht, Paket K3, erweitert in „KI-Aufklärung und SEAD“):** Am Heliport bildet die KI eine Aufklärungsdrohne aus
  (ab 10 Kampfeinheiten und `DRONE_FROM` 240 s, mit 800 Geld danach, nach der Festung);
  sie fliegt eine vom Späher getrennte aktive Patrouillenroute (`patrolRoute` / `patrolFly`) und kehrt bei wenig Treibstoff heim.
  Kamikazedrohnen (höchstens `FPV_MAX` 2, ab 12 Kampfeinheiten, mit 600 Geld danach, unter Wahrung von `saveForJet` und freien Heliports)
  greifen innerhalb der Einsatzreichweite (`FPV_RANGE_SHARE` 0,85 × Einweg-Reichweite) in Prioritätsfolge (`FPV_TARGET_PRIO`)
  exponierte gegnerische `pzh`/`mlrs`, `sam`/`gepard`, `tank`, `commander` und `ifv` an —
  blockierende `sam`/`gepard` aus der SEAD-Schleife erhalten dabei höchsten Vorrang; alle 6 s bekommt jede bereite Drohne ein noch unbeschossenes Ziel.
  Die B-2 (Bomber, Paket „Bomber“) baut die KI nicht (`tools/ai-gaps.mjs`).
  Die A-10 (Fliegerhorst) ersetzt einen Teil der F-16, sobald die KI mindestens `CITY.ai.a10Heavy` 2 gegnerische schwere Fahrzeuge gesehen hat (gemerkt wie die Luftziele);
  Anteil `a10Share` 0,25, nur mit `a10Reserve` 400 Geld über dem Preis (Paket „KI-Luftschläge und Kerosin“, vorher 4 / 1000).
  Den Kampfhubschrauber (Gunship) baut die KI nicht.
- **Kampfhubschrauber und Su-27 (Paket „KI-Einheiten“, erweitert in „KI-Heliports und Kampfhubschrauber“):** Ab `GUN_FROM` (12) eigenen Kampfeinheiten
  hält die KI `GUNSHIPS` Kampfhubschrauber (Leicht 0, Normal 1, Schwer 2) am Heliport der Stadt. Den Festungs-Hubschrauber lässt er vor.
  Seit Paket „KI-Heliports und Kampfhubschrauber“ skaliert die Stadt ihre Heliport-Zielzahl nach Arbeitsstätten und Schwierigkeit (`heliportTarget`
  in `js/ai/city/need.js`): Basis `CITY.ai.producers.heliport` (2), ab `CITY.ai.heliMoreFrom` (12) je `CITY.ai.heliStep` (4) weitere Arbeitsstätten
  ein zusätzlicher Heliport bis `CITY.ai.heliMax` (Leicht 2, Normal 5, Schwer 6), damit Späher, Transporter, Drohne, Kampfhubschrauber und FPV sich
  nicht blockieren; zudem hält `kamikaze()` freie Heliports für fehlende Kampfhubschrauber frei (`reserveForGunship`).
  Stehen Heliports ohne `ktank` oder `mdepot` im Versorgungsradius (`CITY.air.supplyRadius` = 12 Zellen), baut `aiHeliDepots()` (`js/ai/city/airbase.js`)
  die fehlenden 2 × 2-Lager mit Straßenanschluss zum Lager (Polster `CITY.ai.heliDepotBm`, höchstens `heliDepotTries` Plätze, Pause `heliDepotRetry`);
  Späher und Aufklärungsdrohne landen bei Treibstoffmangel sauber auf ihrem versorgten Heliport (`returnHeliFuel`), statt über der Hauptstadt zu schweben.
  Ab `GUN_SAVE_FROM` (600 s), bei freiem Heliport, ohne Alarm und ohne laufendes Jet-/Bahn-Sparen spart `gunships()` begrenzt auf den Kampfhubschrauber
  (`saveForGunship` / `cityMem.gunSave`, höchstens `GUN_SAVE_MAX` 90 s, Pause `GUN_SAVE_PAUSE` 150 s, nach Bestellung `GUN_SAVE_COOLDOWN` 60 s).
  Bei den Mehrzweckjets wechseln F-16 und Su-27; Teams mit ungerader Nummer (Rot, Gelb) beginnen mit der Su-27.
  Paket „Hubschrauber im Gefecht“ (`gunshipOps` in `js/ai/army/combat.js`): Seit Paket „Kampfhubschrauber an der Front“ hat er 200 Treibstoff (250 s,
  rund 37 500 px, §6). Er zählt nicht mehr zu den Kampfeinheiten der Wellen. Er wartet am Heliport; alle `GUN_EVERY` s
  startet er betankt (ab `GUN_FUEL`) und munitioniert (ab `GUN_AMMO` 25 %, verhindert Leer-Start-Schleifen) gegen die beste gesehene Gruppe ab
  `GUN_MIN` (200, vorher 300) im Einsatzradius (`GUN_REACH` 0,45 × Reichweite, rund 16 875 px: ganze Karte einschließlich ferner Eroberungsflaggen),
  die Kontakt zu eigenen Truppen hat oder bis `GUN_HOME_R` an eigenen Gebäuden steht, und nicht unter reiner Flugabwehr (Flak, SAM, Gepard,
  Fliegerfaust, plus `GUN_AA_MARGIN`). In der Luft ohne Ziel greift er die nächste Gruppe bis `GUN_CHASE` px an, sonst landet er; unter
  `GUN_HP` landet er zur Reparatur und startet ab `GUN_HP_BACK`. Transporthubschrauber ohne Pendelauftrag landen auf ihrem Heliport.
  Gemessen (25 min, Seeds 3 & 7, Klassisch & Eroberung, Normal & Schwer, 16 KI-Teams, vorher → nachher): Kampfhubschrauber 1/16 Teams (1 Stück,
  8 Angriffe) → 14/16 Teams (24 Stück, 115 Angriffe; 8/8 Schwer, 8/8 Eroberung), Heliports mit Kerosintank und Munitionslager im Radius
  27/48 (56 %) → 87/88 (99 %). Tests: `test/ki-heliports.test.js`.
- **Fliegerhorst und F-16:** Die KI baut statt des Flughafens einen Fliegerhorst (Bahn 2 × 10, Stellplätze, Tower, Kerosintank, Munitionslager, §15 „Fliegerhorst“).
  Vorher: Ab 14 Arbeitsstätten und freigeschalteter F-16 baut die KI einen Flughafen (`CITY.ai.airportFrom`; weil er selten zwischen ihre Straßenreihen passt,
  sucht sie das nächste freie 10 × 10-Quadrat bis 60 Zellen um die Hauptstadt, `airportReach`, und legt an der Seite zur Hauptstadt eine Straße an, ohne etwas zu überbauen),
  dann hält sie 2 / 4 / 6 F-16 (Leicht / Normal / Schwer, `CITY.ai.jets`), wenn danach 400 Geld übrig bleiben (`jetReserve`).
  Alle 6 s schickt sie startbereite Jets zu zweit los (`JET_EVERY`, `JET_GROUP`):
  zuerst gegen gesehene Hubschrauber und Flugzeuge, dann gegen Fahrzeuge in der Zone oder nahe ihrer Basis, sonst auf Angriffsmarsch über die Zone.
  Ihre Wellen, Verteidigung und Rückzüge führen Jets nicht.
  Seit Paket „Aufklären und Luftschlag“ gilt für Jets mit Bodenwaffen (F-16, Su-27, A-10) ohne Luftziel: alle `STRIKE_EVERY` s höchstens ein
  Luftschlag (Befehl `airstrike`, die Jets landen danach) auf das beste Ziel aus `strikeTarget`: jede gesehene gegnerische Bodeneinheit mit
  dem Geldwert aller Gegner bis `STRIKE_CLUSTER_R` um sie, mal `STRIKE_CONTACT_MUL`, wenn eigene Bodeneinheiten bis `STRIKE_CONTACT_R`
  stehen (Feindkontakt), ab `STRIKE_MIN`; Ziele in Reichweite gesehener Flugabwehr gegen Jets (Waffen ab `STRIKE_AA_DMG` Schaden, plus
  `STRIKE_AA_MARGIN`) entfallen. Ohne solche Gruppe greift sie die gemerkte gegnerische FOB nächst der Zone an (nicht die Hauptstadt,
  nicht unter Flugabwehr). Ohne Ziel bleiben alle Jets startbereit stehen (kein Leer-Kreisen mehr).
  Paket „KI-Luftschläge und Kerosin“: `aiNeed()` baut mindestens eine Kerosin-Raffinerie, sobald ein Heliport oder eine Bahn steht, und
  begrenzt sie auf `CITY.ai.keroMax` (3, verhindert Wildwuchs). F-22 starten ohne gesehene Luftziele nicht mehr auf Leer-Patrouillen, sondern
  bleiben für die Alarmrotte bereit. Luftschläge auf Bodengruppen erfolgen als Flächenschlag ohne `targetId` (nur FOBs behalten `targetId`),
  mit `STRIKE_MIN` 450 und `STRIKE_CLUSTER_R` 320 px; günstige Aufklärer/Drohnen (`< STRIKE_AIR_MIN` 1000) lenken Mehrzweckjets nicht von
  einem verfügbaren Luftschlag ab. `canHit()` prüft `airReach > 0` (A-10 greift nie Luftziele an), `a10Heavy` 2 / `a10Reserve` 400.
  `aiAirport()` weicht bei engem Gelände auf `CITY.air.runwayMin` (8 Zellen) und `airportReachMax` (80 Zellen) aus und schickt den Späher
  auf bebaubare unerkundete Zellen. Gemessen (25 min, Seeds 3 & 7, Klassisch & Eroberung, Normal & Schwer, 16 KI-Teams, vorher → nachher):
  F-22-Leerpatrouillen 56 → 0 (F-22-Flugzeit −40 %), Kerosin-Raffinerien Spitze 10 → 3, Luftschläge 57 → 78 (Bodengruppen 12 → 35, +192 %),
  A-10 ausgebildet 0 → 1, Bahnen 16/16. Tests: `test/aiair.test.js`, `test/ai-luft.test.js`.
  Die U-2 fliegt reihum über Zone, gegnerische Hauptstadt und bis zu `RECON_FOBS` gesehene FOBs, alle `reconEvery` (30, vorher 300) s.
  Gemessen (30 min, Seeds 3, 7, 11): vorher 0 Luftschläge, die U-2 rund 5 % der Zeit in der Luft; danach 3 bis 6 Luftschläge je KI ohne
  Jetverlust, U-2 25 bis 45 % der Zeit in der Luft.
- **F-22 und U-2 :** Von ihren Kampfflugzeugen (`CITY.ai.jets`) bestellt die KI den Anteil `CITY.ai.f22Share` (0,4) als F-22, wenn Geld für F-22 und `jetReserve` da ist,
  sonst F-16 (`jets()` in `js/ai/army/combat.js`). Seit Paket „Jets und Späher“ nur, wenn sie gegnerische Luftfahrzeuge gesehen hat.
  F-22 fliegen nur gegen Luftziele (Hubschrauber, Flugzeuge, U-2); ohne gesehene Luftziele bleiben sie startbereit für die Alarmrotte
  (Paket „KI-Luftschläge und Kerosin“, kein Leer-Kreisen mehr über der Zone).
  Die U-2 (`recon()`) kauft sie höchstens einmal gleichzeitig (`reconMax`), ab `reconFrom` (Leicht nie), erst mit einem Kampfjet, nur auf einem ganz freien Stellplatz und mit `jetReserve` danach;
  die Stadt-KI hält dafür einen Stellplatz frei.
  Startbereit fliegt sie reihum über die Konfliktzone, die gegnerische Hauptstadt und gesehene FOBs und kreist dort; höchstens alle `reconEvery` s ein Flug.
- **Alarmrotte (Paket „Alarmrotte“):** Normal und Schwer lassen ihre Jets mit Luft-Luft-Waffe in Alarmbereitschaft (§15 „Alarmrotte“), Leicht schaltet sie ab
  (`BALANCE.difficulty[…].scramble`, Befehl `scramble` in `jets()`, `js/ai/army/combat.js`).
  Jets im Alarm schickt sie nicht zusätzlich auf eigene Einsätze.
- **Fliegerhorst mit Anschlusspflicht (Baugebiet):** Die Bahn braucht keinen Anschluss (Paket „Fliegerhorst-Anschluss“; einen Schalter dafür gibt es nicht mehr).
  Stellplätze und Tower legt die KI neben die Bahn, ohne Straße; die Reihe liegt unter bzw. rechts der Bahn oder, wenn nur diese Seite
  im eigenen Gebiet erlaubt ist, darüber bzw. links (Paket „Luftwaffe der KI“; vorher nur unten/rechts, die KI oben rechts fand oft keinen Platz).
  Kerosintank und Munitionslager legt sie neben die Bahn und zieht vorher eine Straße von ihnen zum Lager (`connectCells`, bezahlt;
  gelingt sie nicht, bleibt der Platz frei und ein späterer Takt versucht einen anderen).
  Die Bahn darf außerhalb des eigenen Gebiets liegen, die Stelle der ersten beiden Stellplätze daneben muss aber im Gebiet erlaubt sein (
  vorher entstand manchmal eine Bahn draußen, an der nie ein Stellplatz gebaut werden konnte).
  Fehlt ein Kerosintank oder Munitionslager, holt sie das in späteren Takten nach.
  Steht eine Bahn ohne jeden Stellplatz, an der keiner mehr passt, legt sie einen zweiten Fliegerhorst an (höchstens `CITY.ai.airportMax` = 2 Bahnen).
  Scheitert der Bau der Bahn an der besten Stelle, nimmt sie die nächste.
  Flugzeuge bestellt sie nur an Stellplätzen mit Versorgungsweg.
  Fehlt Stahl für ein Flugzeug, kauft sie ihn direkt vor der Bestellung am Markt zu (solange Preis und `jetReserve` bleiben).
  Solange sie eine U-2 haben darf und keine hat, hält sie einen ganz freien Stellplatz für sie frei.
  Ist eine F-22 fällig, spart sie auf sie, statt eine F-16 zu kaufen.
  Gemessen (30 min KI gegen KI, Normal): in Seed 7 je Team F-16, F-22 und eine U-2 im Aufklärungsflug;
  Gemessen im Paket „Luftwaffe der KI“ (30 min, alle Menü-Schalter, Seeds 3, 7, 11): vorher bestellte keine KI ein Flugzeug (die F-16 kostet 2600,
  ihr Geld blieb unter 2000) und die KI oben rechts baute nie eine Bahn; jetzt haben 5 von 6 einen versorgten Fliegerhorst (ab 710 bis 1150 s),
  3 bis 4 von 6 ihren ersten Jet (ab 1280 s).
- **Sparen auf den Fliegerhorst (Paket „KI-Fliegerhorst“):** Hat die KI genug Arbeitsstätten (`airportFrom`) und Baumaterial (`airportBm`), aber zu
  wenig Geld für die Bahn (`airportMoney` über der Reserve), bildet die Armee keine Kampfeinheiten aus und forscht nicht, bis es reicht
  (`CITY.ai.airportSave`: Leicht nein, Normal und Schwer ja); ebenso wartet die Forschung, solange sie auf den ersten Jet spart (`jetSave`).
  Findet die Suche danach keinen Platz, spart sie `airportWait` (120) s lang nicht und schickt ihren Späher zur nächsten unerkundeten Zelle im
  Suchradius (oft liegt das freie Land hinter der Hauptstadt noch im Dunkeln); danach fliegt er wieder an die Zone.
  Die Reihe aus Stellplätzen und Tower darf entlang der Bahn verschoben liegen, wenn sie am Anfang der Bahn nicht ins eigene Gebiet passt.
  Gemessen (30 min, alle Menü-Schalter, Normal, Seeds 3, 7, 11): vorher hatten 2 von 6 eine Bahn und 1 von 6 einen Jet (die Forschung und die
  Armee brauchten das Geld laufend auf, die KI kam nie auf 1200; in Seed 11 fand eine keinen Platz im Erkundeten); jetzt 6 von 6 eine Bahn
  (versorgte Stellplätze ab 570 bis 810 s) und 6 von 6 einen Jet (ab 770 bis 1750 s); Ausbildung und Abschüsse (`npm run metrics`) im Rahmen.
  Seit Paket „Kampfhubschrauber an der Front“ verlangt sie dafür 450 statt 800 BM (`airportBm`): eine Lagerhalle lässt nur 500 im Hauptlager
  (`warehouse.keep`), und gemessen baute Rot auf Seed 11 darum nie einen Fliegerhorst.
- **Sparen auf Kampfflugzeuge (Paket „Luftwaffe der KI“):** Hat die KI weniger als `CITY.ai.jetSave` Jets (Leicht 0, Normal 2, Schwer 3), einen
  freien versorgten Stellplatz und zu wenig Geld für den Jet mit `jetReserve`, bildet sie keine Bodentruppen aus, bis er bezahlt ist (`saveForJet`,
  wie beim Späher); die Stadt baut weiter. Weitere Jets nur aus Überschuss. Gemessen: Stadt nach 30 min gleich groß (−2 %),
  rund 20 % weniger ausgebildete Bodeneinheiten (der Preis des Jets).
  Paket „Jets und Späher“: `jets()` und `recon()` laufen vor `produce()`, beim Sparen warten auch Späher, Drohne und Kampfhubschrauber,
  `jetSave` Normal 1 → 2, Schwer 2 → 3. Gemessen (25 min, Seeds 3, 7, 11): vorher je KI höchstens ein Jet (eine F-16 kostet 2600 Geld,
  danach wollte sie meist eine F-22 für 3500 und kam nie hin), danach meist zwei bis drei Flugzeuge mit 4 bis 10 Einsätzen. Das Kerosin
  im Stadtlager steht oft auf 0, weil alles in die Kerosintanks fließt; die Tanks waren in keiner Probe leer (kein Engpass).
  Paket „KI-Sparlogik“: Während `saveForJet` (gespiegelt in `cityMem.jetSave`) oder `cityMem.airportSave` aktiv ist, pausiert `aiCity()`
  den nicht-kritischen Stadtausbau (`aiStation`, `aiWarehouse`, `aiHallTrainer`, nicht-kritische Zellen in `growCells`, sowie Stellplatz-Ausbau
  und weitere Stellplätze in `aiAirport`); kritische Maßnahmen laufen weiter (`aiMarket`, Straßenanschlüsse `aiEdge`/`extendNet`/`aiConnect`/`aiLanes`
  und Zellen aus `CITY.ai.saveAllow`, also Kraftwerke bei Strommangel). Ebenso pausieren Ausbildung von Pionieren (`sappers`), Kamikazedrohnen
  (`kamikaze`, bestehende Drohnen greifen weiter an), U-2 (`recon`) und Hausausbau (`fortifyHouses`); `steelFor()` kauft Stahl am Markt nur noch,
  wenn alle nötigen Lose plus Jet und Reserve bezahlbar sind (keine Teilkäufe mehr). Gegen endloses Einfrieren gelten eine Mindestarmee
  (`JET_SAVE_MIN_ARMY` 10, kein Alarm), ein Zeitlimit (`JET_SAVE_MAX` 120 s, danach Pause `JET_SAVE_PAUSE` 180 s; für die Bahn `CITY.ai.airportSaveMax`
  90 s mit Pause `airportWait` 120 s) sowie eine kurze Pause nach jeder Jet-Bestellung (`JET_SAVE_COOLDOWN` 60 s).
  Gemessen (25 min, Seeds 3 & 7, Klassisch & Eroberung, Normal & Schwer, 24 KI-Teams, vorher → nachher): `saveForJet` im Mittel 587 → 448 s
  (Spitze 1027 → 623 s), `airportSave` 108 → 35 s, erster Jet 20/24 (905 s) → 24/24 (761 s), zweiter Jet 17/24 (1128 s) → 22/24 (1001 s),
  Jets gesamt 69 → 96. Tests: `test/ai-sparlogik.test.js`.

### Truppentransport

- **Truppentransport (Paket „KI-Truppentransport“, `js/ai/army/transport.js`):**
  - *Mechanisierte Infanterie (`ifv`, Normal & Schwer):* Bilden Angriffswelle (`launchWave`) oder Überfall (`startRaid`) über weite Strecke
    (`MECH_MIN_DIST` 1800 px) eine Gruppe mit freien IFVs (`MECH_BOARD_HP` 60 %) und langsamer Infanterie (`MECH_INF_TYPES`: `flamer`, `at`,
    `rifleman`, mindestens `MECH_MIN_RIDERS` 2 je IFV im Umkreis `MECH_BOARD_R` 450 px), sitzen bis zu `ifv.def.seats` (6) Soldaten per `board`
    auf; voll beladen fährt der IFV per `dropoff` bis zum sicheren Absitzabstand (`MECH_DISMOUNT_DIST` 400 px vor Ziel bzw. feindlich besetztem
    Haus im Umkreis `MECH_HOUSE_R` 450 px). Bei schwerem Schaden (`MECH_EMERGENCY_HP` 45 %), Zielnähe (`MECH_DISMOUNT_TRIGGER` 450 px) oder
    nahem Feindkontakt (`MECH_CONTACT_DISMOUNT` 350 px) sitzt der IFV sofort ab.
  - *Hubschrauber-Luftlandung (`transporter`, Schwer & Normal):* Ist ein gesunder, betankter Transporthubschrauber (`HELI_ASSAULT_HP` 70 %,
    `HELI_ASSAULT_FUEL` 65 %) ohne dringende FOB-Frachtroute frei (ab `HELI_ASSAULT_ARMY` 8 Kampfeinheiten, Pause `HELI_ASSAULT_EVERY` 90 s
    bzw. `HELI_ASSAULT_EVERY_NORMAL` 150 s), lädt er `HELI_MIN_SQUAD`..`HELI_MAX_SQUAD` (3–5) freie Infanteristen nahe Hauptstadt/Heliport
    (`HELI_BOARD_R` 900 px) und setzt sie per `dropoff` an einer ungedeckten Flagge (`HELI_MAX_GUARDS` 1) bzw. klassischen Flankenkuppe
    (`HELI_FLANK_OFFSET` 700 px) außerhalb gesehener Flugabwehr (`aaCover` + SEAD mit `HELI_AA_MARGIN` 150 px) ab; Not-Absitzen unter
    `HELI_EMERGENCY_HP` (40 %).
  - *Fallschirmjäger (`c130` + `paradrop`, Schwer Spätspiel):* Ab `CITY.ai.c130From.hard` (720 s) baut der Fliegerhorst 1 Zusatz-Stellplatz
    (`c130Max` 1) und bildet bei hohem Geld-/Stahlüberschuss (`c130Reserve` 1500, `c130SteelReserve` 400, ab `PARA_MIN_ARMY` 14 Kampfeinheiten)
    optional 1 C-130 aus. Startbereit lädt sie alle `c130Every` (90 s) `PARA_MIN_SQUAD`..`PARA_MAX_SQUAD` (4–8) freie Infanteristen nahe dem
    Fliegerhorst (`PARA_BOARD_R` 1400 px) und springt per `paradrop` hinter den feindlichen Linien (ungedeckte Flagge oder Flanke einer
    gegnerischen FOB, `PARA_FOB_FLANK` 500 px) abseits gesehener Flugabwehr (`PARA_AA_MARGIN` 220 px) ab.
  - *Sicherheits-Timeouts:* Hängende `board`-Befehle enden nach `BOARD_TIMEOUT` (25 s), Passagiere in Transportern werden nach höchstens
    `TRANSPORT_MAX_HOLD` (90 s) oder im Leerlauf automatisch abgesetzt. Tests: `test/ai-truppentransport.test.js`.

### Stadt-KI

- **Stadt mit Anschlusspflicht (Schalter „Baugebiet“, Paket „Straßen“):** Die Stadt-KI baut Gebäude nur an Straßen mit Verbindung zum Lager der Hauptstadt und legt neue Straßen nur dort,
  wo sie dieses Netz verlängern.
  Liegen um ihren Anker weniger als 6 freie Anschlusszellen und hat das Lager mindestens 200 Baumaterial, legt sie eine Straße auf den Ausgang des Netzes mit dem meisten freien Land dahinter;
  ohne jede freie Anschlusszelle (z. B. ein FOB-Viertel) zieht sie eine Straße zur nächsten freien Zelle im Gebiet (`connectRoad`, höchstens 30 Zellen; gelingt das nicht, baut sie an der Hauptstadt).
  Sie lässt beim Bauen mindestens 2 Ausgänge offen, damit eigene Gebäude ihr Netz nicht einschließen;
  das gilt seit dem Paket „Offenes Netz“ auch ohne Baugebiet (dort ist das Netz sonst nach 8 bis 15 Minuten rundum bebaut, kein Platz mehr für den Industriepark).
  Sie schließt keine kleine freie Fläche ein (Paket „Stadt ohne Taschen“): trennt ein Gebäude eine Fläche ab, die ganz innerhalb von 24 Zellen
  (`CITY.ai.passReach`) endet, baut sie dort nicht; sonst saßen Einheiten einer Kaserne in der Kartenecke hinter der Hauptstadt fest.
  Den Fliegerhorst plant sie nur dort, wo die Bahn an eine Straße zum Lager grenzt.
  Straßen, Gleise, Bahn und Rollfeld sind von der Pflicht ausgenommen.
- **Einfuhr (Paket „Import“, Industriepark seit Paket „Industriepark“):** Erreicht kein Einfuhrpunkt die Stadt (keine eigene Straße am Kartenrand, kein angeschlossener Güterbahnhof),
  legt die Stadt-KI zuerst eine bezahlte Straße vom Netz am Lager zum Kartenrand (`aiEdge`, `connectEdge`, höchstens `CITY.transport.connectMax` = 30 Zellen).
  Ein Werk ohne Einfuhrweg bekommt einen Anschluss an das Netz der Einfuhrpunkte (`importReach`).
  Ein Werk an einer Straße ohne Weg zum Lager setzt sie nur, wenn von dort eine Zufahrt zum Netz des Lagers möglich ist (`linkField`,
  Breitensuche über Straßen und freie Zellen, höchstens 30 Schritte).
  **Industriepark** (`aiStation`, `parkSite`, `parkSpot`): Ab `stationFrom` (normal 300 s, schwer 240 s,
  leicht nie) und mit `stationWorks` = 2 Werken mit Leistung legt die KI vorausplanend einen Park an: Güterbahnhof 3 × 3 mit Straße an drei Seiten (Grundriss 9 × 5),
  vier 2 × 2-Werksplätze am Bahnhof (Rohwaren ohne Straße) und an der Parkstraße (Produkt über die Straße zum Lager),
  Zufahrt zum Netz des Lagers (höchstens `parkLink` = 12 Zellen) und Gleis zum Kartenrand (höchstens `railMax` = 40 Zellen); in der Eroberung nur im eigenen Viertel.
  Platzwahl: Gleislänge + `parkLinkCost` (2) × Zufahrt + `stationNear` (1) × Abstand zum nächsten Werk.
  Die Werksplätze bleiben frei;
  eine abgelehnte Werksstelle merkt sie sich 120 s. Einen zweiten Park (`stationMax` = 2) baut sie nur bei anhaltendem Einfuhrmangel (`importWait` 60 s unter `importLow` 0,7,
  bei Einfuhrskala ab `importScaleMin` 0,9) und wenn der erste voll umbaut oder ausgelastet ist (`stationBusy` 0,9).
  Geld: `stationMoney` 100 über der Reserve der Armee; Baumaterial: `stationBm` 200 nach dem Bau.
  Ohne Platz wartet sie `stationRetry` = 120 s. Gemessen (KI gegen KI, normal, Seeds 3/7/11, 25 min, Mittel je Stadt; vorher = Straßen 12 ohne Park, nachher = jetziger Stand):
  Ankunftsanteil 41 % → 73 % der Werksleistung, angekommen 37 → 44 je s, ausgebildete Einheiten 56 → 67, Abschüsse 77 → 69. Mit Park gegen ohne Park (beide Straßen mit Kapazität 24):
  angekommen 39 → 44 je s, Werke 22 → 35, Ausbildung und Abschüsse gleich.
- **Straßennetz (Paket „Straßennetz der KI“):** Vier Regeln, alle nur für die Stadt-KI (`js/ai/city/roads.js`, Einstieg `js/ai/cityai.js`, Werte `CITY.ai`).
  **(1) Angeschlossen heißt Transportweg:** Die KI misst ihr Netz mit `mainRoadReach` (`js/game/city/roadnet.js`),
  dem einzigen Maßstab für „an der Straße zum Lager“ (seit dem Paket „Fliegerhorst-Anschluss“ auch für Bau und Wachstum; Bahn und Rollfeld zählen nicht).
  Vorher zählte sie Bahn und Rollfeld des Fliegerhorsts als Straße (wie der Bauanschluss), setzte Werke an Straßen, die nur über die Bahn am Lager hingen,
  und hielt sie für angeschlossen (`aiConnect` tat nichts): gemessen die Ursache von rund zwei Dritteln der Werke ohne Weg.
  Tank und Munitionslager bekommen ihre Straße zum Lager vor dem Bau (`connectCells`), weil das Baugebiet den Anschluss verlangt.
  **(2) Wachstum vom Netz (`netRoads`):** An der Hauptstadt legt sie eine Straße ihres Musters nur,
  wenn die Zelle am Netz des Lagers liegt oder mit einer Zufahrt aus höchstens `roadLink` = 12 neuen Zellen im selben Takt angeschlossen wird (`linkPaths`);
  Gebäude kommen nur an Straßen dieses Netzes (Wohnen und Gewerbe auch über ein Nachbarhaus gleicher Art), Großbauten und Werke nie mehr an eine Straße ohne Weg.
  So entstehen an der Hauptstadt keine Straßen-Inseln.
  Viertel an vorderen FOBs bleiben eigene kleine Netze (Wohnen und Gewerbe, nie Werke).
  **(3) Spuren (`aiLanes`):** Liegt die Last einer Straßenzelle `laneTurns` = 2 Ausbautakte in Folge über `laneLoad` = 1,0 × Kapazität,
  legt die KI eine Straße daneben (Straßen nebeneinander = mehrspurig, §15), die am stärksten überlastete Zelle zuerst, höchstens `laneStep` = 2 Zellen je Takt,
  nur mit `laneBm` = 300 Baumaterial im Lager (Straßen kosten kein Geld); freie Zellen neben Straßen ab `laneKeep` = 0,6 × Kapazität bebaut sie nicht.
  Eine Zelle ohne Platz ruht `laneRetry` = 60 s. **(4) Überschuss (`highStock`):** Liegt eine Ware über 2500 im Lager,
  baut sie kein weiteres Werk dafür (es kostete nur Einfuhrgeld und Straßenkapazität).
  Gemessen (KI gegen KI, 25 min, Mittel je Stadt, vorher → nachher): klassisch normal (12 Seeds) Werke ohne Weg 7,2 → 0,0, Ankunftsanteil 68 % → 79 %, angekommene Rohwaren 55 → 74 je s,
  Werke 47 (davon 40 mit Weg) → 43, Ausbildung 54 → 55, Abschüsse 82 → 87; schwer (4 Seeds) 0,5 → 0, 62 % → 76 %, 50 → 99 je s, Werke 40 → 52, Ausbildung 70 → 64, Abschüsse 49 → 60;
  Baugebiet (4 Seeds) 1,8 → 0,1, 57 % → 64 %; Eroberung mit 4 KIs (3 Seeds) 4,9 → 0, 69 % → 72 %, 62 → 81 je s. Verworfen: Häuser für eine Spur abreißen (kein Gewinn, 4 Werke weniger),
  Zufahrt nur 1 oder 4 Zellen (Stadt bleibt klein: 24 bzw. 33 Werke), zusätzliche Straßenspalten alle 8 Zellen (kein Gewinn),
  Netzwachstum ohne Überschuss-Regel (Einfuhr 27 statt 17 Geld je s, Ausbildung 55 → 50).
  Straßen bleiben später der Engpass an Stellen, wo Werke beidseitig stehen (dort ist kein Platz für eine Spur).
  Tests: `test/citynet.test.js`.
- **Außenlager (Paket „Lagerhalle 3“, seit Paket „Ein Lagertyp“ ein Lager statt der Lagerhalle, `js/ai/city/warehouse.js`, Werte
  `CITY.ai.hall*`):** Ab `hallFrom` (Leicht nie, Normal 360 s, Schwer 300 s) baut die KI ein Lager im Radius ihrer zur Zone nächsten
  vorderen FOB (nicht weiter als `CITY.warehouse.feed.reach`, 1800 px), deren Lager bei einer Sorte unter `hallLow` (1000) liegt und die
  noch kein Außenlager in Reichweite hat; höchstens eines je vordere FOB. Fehlt das Hauptlager ganz, baut sie zuerst eines am Rathaus
  (`aiDepot`). Gemessen (Paket „Ein Lagertyp“, 25 min, Seeds 3, 7, 11): wie vorher mit der Lagerhalle baut keine KI eines, Kennzahlen gleich.
  Platz: der nächste freie, im Baugebiet erlaubte 2 × 2-Platz zur FOB; zuerst die Straße zum Lager (bis `hallConnect` 80 neue Zellen,
  bezahlt), dann der Bau; höchstens `hallTries` Plätze je Versuch, nach einem Fehlschlag `hallRetry` s Pause.
  Bis ihr erster Güterbahnhof steht, baut sie die Halle nur aus Geld über dessen Schwelle (Reserve + `stationMoney` + Preis), sonst verzögerte
  die billigere Halle den Industriepark (gemessen: von 385 auf 849 s).
  Gemessen (20 min, alle Menü-Schalter, Seeds 3, 7, 11): 5 von 6 KI-Städten bauen eine (nach 790 bis 1010 s); der mittlere Bestand der
  vorderen FOBs (Munition + Treibstoff ab Minute 10) stieg bei vier Teams um 25 bis 120, bei Seed 11 blieb er gleich; Ausbildung und
  Abschüsse etwa gleich; der Industriepark kommt so früh wie ohne Hallen.
  Paket „KI-Lagerhalle“: Sie plant den Weg zuerst und baut nur, wenn das Baumaterial für Straße (je Zelle `CITY.costBm.road`), Halle und
  `hallBm` reicht (sonst später). Findet sie im Baugebiet keinen Weg, weil das Land zwischen Stadt und FOB unerkundet ist, schickt sie den
  Späher zur ersten dunklen Zelle des Wegs (`exploreAt`, wie beim Fliegerhorst). Gemessen (20 min, Seeds 3, 5, 7, 9, 11, 13): Hallen bei 11
  statt 10 von 12 Teams; Seed 11 Team 0 baut bei 600 statt 1030 s; mittlerer FOB-Bestand 821 statt 810.
  Balance gemessen (20 min, Seeds 3, 5, 7, 11, je Variante): frühere Halle (`hallLow` 2000, `hallFrom` 240), doppelter Mindestzulauf (`fill`),
  doppelte Abgabe an FOBs (`feed.rate`) und `keep` 200 ändern FOB-Bestand (785 bis 792), Ausbildung und Abschüsse nicht über das Rauschen.
  Die Hallen sind leer (alles geht sofort an die FOBs), die Hauptstadt steht bei einer Sorte oft an `keep`: Engpass ist die Erzeugung von
  Munition und Treibstoff, nicht die Halle. Ohne Munition oder Treibstoff sind nur 0,4 % der Einheiten; darum bleiben die Werte.
- **Kaserne am Außenlager (Paket „Ausbildung an der Lagerhalle“, `aiHallTrainer` in `js/ai/city/warehouse.js`):** Ab `CITY.ai.hallTrainFrom`
  (Leicht nie, Normal 600 s, Schwer 480 s) baut die KI neben ein angeschlossenes Außenlager ohne Ausbildungsgebäude im Umkreis von `hallTrainNear`
  (12) Zellen eine Kaserne (`hallTrainer`), höchstens `hallTrainReach` (8) Zellen entfernt, mit Straße zum Lager; Geld und Baumaterial wie bei
  der Halle. Die Ausbildung nimmt die Kaserne mit der kürzesten Warteschlange, bei Gleichstand die nächste zur Zone.
  Gemessen (30 min, Normal, Seeds 3, 7, 11): alle 6 Teams bauen sie (nach 760 bis 1500 s), dort laufen 6 bis 11 Aufträge; Kennzahlen im Rahmen.
- **Ausbau der Fabrikhalle (Paket „Ausbildung: Warteschlange“, `js/ai/city/factory.js`):** Je Takt baut die Stadt-KI höchstens eine Fabrikhalle
  der niedrigsten Stufe aus (mehr Fertigungslinien), wenn danach `CITY.ai.factoryReserve` Geld (mindestens die Reserve der Stufe)
  und `CITY.ai.factoryBmBuffer` (1500) Baumaterial bleiben, damit der Stadt das Baumaterial nicht ausgeht.
- **Ausbildung der KI mit Warteschlange:** Die KI gibt einen Auftrag nur, wenn er sofort startet (freier Platz, Geld, Stahl, Einwohner,
  Limit; Befehl mit `now: true`), und nimmt hängende wartende Aufträge zurück. Wartende KI-Aufträge zögen sonst jedes eingehende Geld
  ab und die Stadt bliebe ohne Ausbau.
- **Überfälle auf Städte (Stadt-KI, `aiRaid`):** Ziel ist die Stadt des lebenden Gegners,
  dessen Hauptstadt der eigenen am nächsten liegt (bei Gleichstand das Team mit der kleineren Nummer; mit zwei Teams gibt es nur einen); in der Eroberung nur Städte mit offenem Viertel.
  Gegner bestimmt `enemiesOf` (`js/game/teams.js`), ausgeschiedene Teams zählen nicht.
