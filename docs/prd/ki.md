# Frontline PRD – KI-Gegner

> Teil des PRD, Abschnitte §10 mit Tabelle „KI-Konstanten“. Einstieg und Übersicht aller Teile: [PRD.md](../../PRD.md).
> Neue Regeln hier im passenden Abschnitt eintragen, die Version in [docs/changelog.md](../changelog.md).

## 10. KI-Gegner

Im Modus **Eroberung** (bis zu drei KIs, jeder gegen jeden) ersetzt der Flaggenkampf die Angriffswelle auf die Zonenmitte; alles andere (Ausbau, Ausbildung, Logistik, Verteidigung) bleibt gleich.
Regeln: [eroberung.md](eroberung.md), Abschnitt „KI“.

Gleiche Regeln und Befehls-Schnittstelle wie der Spieler (Sonderrecht nur: Einkommensfaktor bei Leicht 0,8, sonst 1; die KI
ignoriert den Nebel bei der Zielwahl, Mörser brauchen aber Sicht).
Verhalten: FOB-Fahrzeuge gründen FOBs (eins zur Zeit, die KI spart darauf, außer bei Alarm an der Hauptstadt; es fährt zum Ziel und baut dort auf, ein gescheitertes Ziel ist 240 s gesperrt),
Baufahrzeug baut Verteidigung, Schützen bauen Mauern aus getragenem Baumaterial; **zuerst eine FOB in der Konfliktzone**,
dann Relais-FOBs auf dem Weg (1000 px Abstand) und Flanken-FOBs um die Zonen-FOB (Grenze je Schwierigkeit 3/5/7 FOBs);
gemischte Armee aus der Hauptstadt → Zone halten → Verteidigung (Mörser/Flak/Mauern) an vorderen FOBs.
Die Startarmee rückt sofort aus; ein Fünftel bleibt als Reserve an der Hauptstadt.
**Logistik:** Pendler-LKW bringen Baumaterial, Munition und Treibstoff aus der Hauptstadt zu den vorderen FOBs, ein Versorger-LKW folgt der Armee; Einheiten ohne Munition ziehen sich zurück.
Seit v5.70 holen Pendler auch am **eigenen Werk mit Ausgangslager** (§15 „Werkslager“) ab,
wenn keine FOB Überschuss hat oder das Werk höchstens `WORK_SOURCE_NEAR` (0,5) so weit von der Bedarfsfront liegt wie die beste FOB-Quelle; höchstens `WORK_SOURCE_TRUCKS` (1) KI-LKW je Werk,
nie für die Hauptstadt.
Ein Werk ist nur Quelle, wenn es gerade liefert: Ausstoß je s mindestens `WORK_SOURCE_MIN_RATE` (0,2 Ware je s, Merker `c.workOut` am Anker) oder Ausgangslager mindestens `SURPLUS_MIN`;
eine laufende Route ab Werk endet nach `ROUTE_HOLD`, wenn das Werk nicht mehr liefert und der LKW nicht über 50 geladen hat.
- **Angriffswellen** (klassisch; in der Eroberung Flaggenangriffe, [eroberung.md](eroberung.md)): Die KI bündelt ihre Angriffe.
  Hält der Gegner die Zone, greift sie erst an, wenn ihr Wert mindestens das 1,2-Fache der geschätzten Besatzung (Anzahl × 150) beträgt, nie darunter.
  Ging lange keine Welle los, sinkt die geforderte Stärke bis auf 60 % (nach 10 min).
  Für die Stärke einer Welle zählt nur, wer noch nicht in der Zone steht.
- **Hot Zone und Bohrer (Paket „KI-Hot-Zone“, Klassisch, `army` / `buildDrill` / `manageDrills`):**
  Im Klassikmodus (`!game.conquest && game.hot`) nutzt die KI die wandernde Hot Zone (2× Zonengeld und 2× Siegpunkte):
  Ohne sichtbare Gegner in der Zone zielen Angriffswellen auf eine Kuppe in `game.hot` (`HOT_HIGH_SHARE`); bei gegnerfreier oder verstreuter Zone
  (`HOT_SCATTER_FOES`, `HOT_SCATTER_DIST`) rückt ein Teil der freien Zonenverteidiger (`HOT_HOLD_SHARE`, mind. `HOT_HOLD_MIN`, alle `HOT_HOLD_EVERY` s)
  der Hot Zone nach (`HOT_INSIDE_SHARE`), ohne dass Einheiten in der Hot Zone von der Entklumpung weggestreut werden.
  Hält der Gegner `game.hot` (oder kämpft darin), priorisiert `army()` den Vorstoß in die Hot Zone (auch im Nebel).
  Auf Normal und Schwer baut `buildDrill()` 1 Bohrer (`DRILL_MAX`, `drill`) auf der eigenen Seite im Bauradius der fertigen Zonen-FOB, sobald diese
  mindestens `DRILL_BM_MIN` Baumaterial und `DRILL_FUEL_MIN` Treibstoff lagert (nicht bei Alarm); FOBs mit Bohrer erhalten `DRILL_WANT_FUEL`
  zusätzlichen Treibstoff-Sollbestand für Pendler. `manageDrills()` startet bereite Bohrer (`{ type: 'drill', ids }`), sobald die versorgende FOB
  mindestens `DRILL_ACTIVATE_FUEL` Treibstoff hält und die KI die Zone hält oder den FOB-Bereich (`DRILL_GUARD_R`) mit mindestens `DRILL_MIN_GUARDS`
  Bodeneinheiten behauptet (`DRILL_CONTEST_RATIO`). Tests: `test/ai-hot-zone.test.js`.
- **Späher:** Ab 3 min Spielzeit und mit mindestens 10 Kampfeinheiten spart die KI auf einen Little Bird (unbewaffnet).
  Seit Paket „KI-Aufklärung und SEAD“ fliegen Späher (`littlebird`) und Aufklärungsdrohne (`drone`) **getrennte aktive Patrouillenrouten**
  (`patrolRoute` / `patrolFly`) statt auf demselben Punkt zu schweben: klassisch Zonenmitte-Gegnerseite (`SCOUT_EDGE`), linke und rechte Flanke
  (`PATROL_FLANK_FWD` / `PATROL_FLANK_LAT`) sowie Blick in den gegnerischen Anmarsch-/FOB-Korridor (`PATROL_PEEK_FWD` / `PATROL_PEEK_LAT`,
  FOB-Abstand `PATROL_FOB_STANDOFF`, gegengleiche Reihenfolge und seitlich versetzt); in der Eroberung alle ungesperrten umkämpften, feindlichen und neutralen Flaggen, nach geraden/ungeraden
  Indizes überschneidungsfrei auf Späher und Drohne aufgeteilt. Wegpunkte schalten bei Ankunft (`PATROL_ARRIVE` 180 px) oder nach `PATROL_HOLD`
  (25 s) weiter. Beide bleiben dabei außer Reichweite gesehener Waffen gegen Luftziele (`safeSpot` mit `SCOUT_MARGIN`, Rückzug je `SCOUT_STEP`),
  weichen aus (`airSafety`) und landen unter `SCOUT_HP` am Heliport (Start ab `SCOUT_HP_BACK`).
  Ist ein Großteil der Besatzer (70 %) zu sehen, schätzt die KI die Stärke aus deren echtem Geldwert statt aus Anzahl × 150 (klassisch; der Späher fliegt in beiden Modi).
  Unter 35 % Treibstoff fliegt er heim und tankt auf 90 %.
  Gemessen (Paket „KI-Aufklärung und SEAD“, 25 min KI gegen KI, Seeds 3 & 7, Klassisch & Eroberung, Normal & Schwer, 16 Teams, vorher → nachher):
  erkannte gegnerische FOBs 55,0 % → 64,6 % (Klassisch Normal Team 1: 0 % → 68 %), erkannte Flugabwehr 11,4 % → 13,9 % (Klassisch SEAD-Artillerieschüsse 0 → 24),
  `strikeTarget`-Treffer 113/173 (65 %) → 132/178 (74 %), `noEnemy` 52 → 35 (−33 %; Klassisch 18 → 1), `blockedAA` 1 → 0,
  FPV-Starts 18 → 43 (+139 %, ausgebildet 23 → 35), abgedeckte 400-px-Zellen Little Bird 450 → 1497 (+233 %), Drohne 226 → 473 (+109 %).
  Tests: `test/ai-aufklaerung-sead.test.js`.
- **Situativ gebaut:** Bagger, Brückenleger und C-130 baut die KI nur situativ (siehe „Truppentransport“ und „Pioniertechnik und Straßenkrieg“).
  Flak, SAM und Scharfschützen baut sie seit v5.71 (siehe Luftabwehr und Scharfschützen).
- **Konter-Mix:** Sieht die KI mindestens 8 gegnerische Kampfeinheiten am Boden, verschiebt sie die Grundmischung (50 % Schützen, 20 % PAK, 20 % Schützenpanzer, 10 % Panzer):
  viele Gepanzerte → mehr PAK und Panzer, viel Infanterie → mehr Schützen und Schützenpanzer (jede Sorte mindestens 5 %).
  Seit Paket „KI-Panzer und Stahl“ gewichtet `counterBase()` das Verhältnis aus gepanzerten Gegnern und Infanterie nach **Geldwert** statt Kopfzahl,
  damit kostenlose Nachschub-Schützen den Panzeranteil nicht zerdrücken; in `counterMix()` bleibt zudem mindestens `TANK_MIN_SHARE` (10 %) der Gesamtmischung
  für Kampfpanzer geschützt (aus dem Rest der Grundmischung, Sonderziele bleiben unverändert).
- **Ausbildungsreihenfolge (seit Paket „Balance-Preise“, erweitert in „KI-Panzer und Stahl“):** Nach dem Defizit kommt der wichtigste Typ dran.
  Fehlt nur das Geld, spart sie ab `SAVE_DEFICIT` (0,5) auf den Typ mit dem größten Defizit.
  Fehlt bei einem stahlpflichtigen Typ mit Defizit über `SAVE_STEEL_DEFICIT` (0,5) der Stahl im Stadtlager (`CITY.metalCost`), hält die KI den Stahl zurück
  und meldet den Bedarf für den Markt (`cityMem.steelWant`), statt ihn für günstigere Fahrzeuge auszugeben; Infanterie ohne Stahlkosten bildet weiter aus.
  Die Stadt-KI erweitert Stahlwerke proaktiver (`CITY.ai.lowMetal` 700 statt 300).
  Gemessen (25 min KI gegen KI, Seeds 3 & 7, Klassisch Normal/Schwer & Eroberung Normal, 12 Teams, vorher → nachher):
  ausgebildete Kampfpanzer 10 → 31 (0,8 → 2,6 je Team; 9/12 statt 5/12 Teams mit Panzern),
  stahlbedingte Ausbildungs-Fehlschläge 1858 → 246 (−87 %, 0 bei Kampfeinheiten in `produce()`), mittlerer Stahlbestand 525 → 560.
  Tests: `test/ai-panzer-stahl.test.js`.
- **Stahl am Markt (Paket „Knappes Geld“):** Die KI kauft Stahl nur,
  wenn eine Ausbildung in den letzten `CITY.ai.steelWait` (40) s am fehlenden Stahl scheiterte (Bedarf, gemerkt in `cityMem.steelWant`, Fahrzeuge mit Stahlkosten wie Panzer und Schützenpanzer),
  und nur, solange Geld für Fahrzeug und Los reicht und der Lospreis höchstens `metalMaxPrice` (1,3) × Grundpreis beträgt.
  Fehlt der Stahl für den Festungs-Hubschrauber, gilt dafür der höhere Deckel `metalMaxPriceHeli` (2,0);
  bis er da ist, spart die KI den Stahl (Trucks und Ingenieure können ihn vorher verbrauchen) und baut keine Drohne, die denselben Heliport-Platz belegen würde.
  Späher, Drohnen und FPV bestellen ohne Stahlkauf (nur eigener Stahl).
- **Flankenangriff und Überfälle (Paket „KI-Manöver und Flanken“, Klassisch & Eroberung):** Die KI merkt sich gesehene gegnerische FOBs
  (Standort bleibt bekannt, bis er eingesehen und leer ist oder die FOB zerstört wird). Ist die Zone gegnerfrei (bzw. stehen in der Eroberung
  genug Reserven frei), zweigt `startRaid()` ab `RAID_MIN` 6 freien Einheiten auf Schwer (`RAID_SHARE` 30 %, Pause `RAID_EVERY` 45 s) bzw.
  verkleinert ab `RAID_MIN_NORMAL` 8 auf Normal (`RAID_SHARE_NORMAL` 25 %, Pause `RAID_EVERY_NORMAL` 75 s) die schnellsten mobilen Einheiten
  (`FLANK_TYPES`: `scout`, `ifv`, `tank`) ab und greift ungedeckte gegnerische FOBs (< `RAID_MAX_GUARDS` 4 Verteidiger im Umkreis
  `RAID_GUARD_R` 450 px) oder ersatzweise erkundete gegnerische Stadtränder über eine 2-Wegpunkt-Flanke an. Ist das Ziel zerstört, rücken die
  Überlebenden wieder in die Armee ein. Gemerkte FOBs gehen vor: Läuft ein Überfall auf ein nachrangiges Ziel (Stadtrand, ungemerkte Außen-FOB)
  und taugt inzwischen eine gemerkte FOB als Ziel, endet er; der nächste Überfall greift die FOB an (Paket „Main grün“).
- **Zangenmanöver (`launchWave`, Normal und Schwer):** Hat eine Angriffswelle mindestens `FLANK_WAVE_MIN` 6 Einheiten und mindestens
  `FLANK_MOBILE_MIN` 2 schnelle mobile Einheiten (`scout`, `ifv`, `tank`), spaltet sie ~28 % (`FLANK_SHARE`, mindestens `FLANK_MAIN_MIN` 3
  bleiben im Hauptangriff) als Flankengruppe ab und schickt sie per 2-Wegpunkt-Pfad (Kolonne zu einem passierbaren seitlichen Wegpunkt
  `FLANK_OFFSET` 550 px quer zur Angriffsachse, danach `queue: true` Angriffsmarsch in Linie in Flanke/Rücken `FLANK_REAR_PUSH` 180 px oder
  auf sichtbare gegnerische Artillerie bis `FLANK_ARTY_R` 900 px). Die Flankenseite wechselt deterministisch über `this.rng` und meidet
  bekannte Verteidigungsbauten (`FLANK_DEF_BLDGS` im Umkreis `FLANK_DEF_R` 450 px). Gemessen (15 min KI gegen KI, Seeds 3 & 7, Klassisch &
  Eroberung, Normal & Schwer, 8 Partien, vorher → nachher): `startRaid` 0 → 21, Wegpunkte (`queue: true`) 0 → 49, Formationen Keil/Linie/Kolonne
  280/0/0 → 75/366/182, Seiten-/Hecktreffer auf Fahrzeuge 21,6 % → 36,5 % (auf Panzer 16,4 % → 39,4 %, Hecktreffer 1 → 27). Tests: `test/ai-manoever.test.js`.
- **Gruppen-Rückzug:** Steht eine Gruppe im Feuer (mindestens 4 Gegner sichtbar) und ist der Wert der Gegner mindestens 1,8-mal so hoch wie der der eigenen Einheiten dort,
  zieht die ganze Gruppe 1400 px Richtung Basis ab (nicht bei Angriff auf die Basis).
  30 s lang gibt die KI danach keine Angriffsbefehle, damit sich die Gruppe sammelt; ein laufender Überfall wird abgebrochen.
  Einheiten werden im Spiel nicht geheilt, der Rückzug rettet sie also nur vor dem Tod.
- **Zonen-FOB-Verteidigung:** Mörser und Flugabwehr der Zonen-FOB setzt die KI zur Gegnerseite hin (andere FOBs wie bisher zur Zone hin;
  in der Eroberung zur fernen Seite der Zone, [eroberung.md](eroberung.md)); die Zonen-FOB bekommt zwei Mörser statt einem.
- **Phalanx CIWS (Normal und Schwer, Paket „KI-Phalanx und Feldstellungen“, `buildPhalanx` in `js/ai/army/build.js`):** Die KI baut
  höchstens `PHALANX_MAX` (1) Phalanx an der Zonen-FOB (oder an der Hauptstadt bei Granaten-/Lufttreffern) und nur dann, wenn
  (a) gegnerisches Steilfeuer (`PHALANX_THREAT_UNITS`: `pzh`, `mlrs`, `mortarteam`, `gunship`; `PHALANX_THREAT_BLDGS`: `mortar`/Mörserturm,
  gemerkt `AIR_MEMORY` s) gesichtet wurde bzw. die FOB kürzlich Granaten- oder Lufttreffer abbekam (`PHALANX_HIT_WINDOW` 60 s, `lastShellHit`
  oder feindliche Granate im Anflug) und (b) die Kasse mindestens Preis + `PHALANX_MONEY_RESERVE` (1000) sowie das zahlende FOB-Lager
  mindestens Preis + `PHALANX_BM_RESERVE` (100) BM und Preis + `PHALANX_MUN_RESERVE` (100) Munition halten. Eine FOB mit Phalanx fordert
  `PHALANX_WANT_MUN` (150) zusätzliche Munition über Pendler an. Tests: `test/ai-phalanx-feldstellungen.test.js`.
- **Luftabwehr (nicht auf Leicht):** Die KI merkt sich getrennt gesehene gegnerische **Hubschrauber** und **Flugzeuge** (je 120 s, `AIR_MEMORY`).
  Gesamtanteil Luftabwehr = min(25 %, Luftziele × 4 %, `AIR_MAX`, `AIR_PER`) der Kampfeinheiten, verteilt nach `AIR_SPLIT`:
  gegen Hubschrauber Gepard 60 % und Flak 40 %, gegen Flugzeuge SAM 70 % und Gepard 30 %, gewichtet mit dem Anteil der Luftart.
  Die Flak trifft Hubschrauber, die SAM Flugzeuge; der Gepard beides.
- **Scharfschützen (Normal und Schwer, Paket „KI-Einheiten-Mikro“):** Sieht die KI mindestens 10 gegnerische Soldaten (`SNIPER_FROM`)
  und hat selbst mindestens 12 Kampfeinheiten (`SNIPER_ARMY`), kommen 4 % Scharfschützen in die Mischung (`SNIPER_SHARE`).
  In `sniperMicro()` laufen sie nicht in Frontalwellen mit, sondern beziehen `SNIPER_BEHIND` (160 px) hinter dem Frontanker Stellung
  (Kuppen im Umkreis `SNIPER_HIGH_R` 140 px), legen sich bei guter Schussweite oder untätig in Stellung hin (`sniper`, `prone: true`)
  und weichen bei nahen Bodengegnern (`SNIPER_DANGER` 220 px) um `SNIPER_RETREAT_STEP` (240 px) Richtung Basis aus.
- **Panzerhaubitze (nicht auf Leicht):** Ab 15 eigenen Kampfeinheiten bildet sie Panzerhaubitzen aus (6 %, `ART_SHARE`, `ART_FROM`).
  Die Anteile der Luftabwehr, Scharfschützen und Haubitzen sind genaue Zielanteile; die Grundmischung schrumpft entsprechend.
  Alle indirekten Artillerie-Einheiten (Mörsertrupp, Panzerhaubitze, Raketenwerfer) fahren nicht in den Wellen mit, sondern beziehen hinter dem
  Frontanker (umkämpfte Zone bzw. umkämpfte Flagge in der Eroberung, bei Alarm die Basisangreifer; ohne Feldtruppen Fallback `ART_BEHIND` hinter der Armee)
  Richtung nächste eigene FOB auf der eigenen Seite Stellung – je nach eigener Waffenreichweite bei 75 % (`ART_RANGE_SHARE`, streng über `minRange` + `ART_MIN_MARGIN`,
  Stellungswechsel höchstens alle 5 s). Kommen sichtbare gegnerische Bodeneinheiten unter den Gefahrenabstand (`max(minRange + ART_DANGER_PAD, ART_DANGER_MIN)`),
  ziehen sie sofort zurück (`ART_RETREAT_STEP`, alle `ART_FLEE_EVERY` 2 s).
- **Unterstützer (nicht auf Leicht, Paket K1 / „KI-Einheiten-Mikro“):** Die Mischung nimmt Sanitäter (1 je 8 eigene Infanterie, höchstens 3, `MEDIC_EVERY`, `MEDIC_MAX`),
  MANPADS-Soldaten (gegen gemerkte Luftziele, 40 % des Luftabwehr-Anteils, höchstens 4, `MANPADS_SPLIT`, `MANPADS_MAX`),
  Flammenwerfer (höchstens 3, solange gesehene Gegner Häuser besetzen, `FLAMER_MAX`), ein Aufklärungsfahrzeug (ab 10 Kampfeinheiten, `RECON_ARMY`),
  einen Bergepanzer (ab 5 eigenen Fahrzeugen, `RECOVERY_VEH`) und einen Störsender (wenn gemerkte gegnerische Flugabwehr
  SAM, Gepard, MANPADS oder ein SAM-Turm da ist und die KI Luftfahrzeuge hat, `JAM_TARGETS`).
  Die Anzahlen werden als Anteil an den Kampfeinheiten gerechnet.
  Alle Sonderziele zusammen höchstens 60 % (`SHARE_CAP`).
  Sanitäter, Störsender und Bergepanzer folgen der Armee (`ESCORT_TYPES`, alle 10 s `ESCORT_EVERY` ab `ESCORT_DIST` 250 px);
  bei erkannter gegnerischer Lenk-Flugabwehr rückt der Störsender seit „KI-Aufklärung und SEAD“ gezielt mit dem vorderen Frontstoß
  (`JAM_PUSH_AHEAD` 120 px Richtung Flugabwehr/Zone); Bergepanzer folgen bevorzugt gepanzerten Fahrzeugen und brechen laufende Reparaturen
  im Umkreis `pickupRange` nicht ab.
- **HP-Rückzug (Paket „KI-Einheiten-Mikro“, `retreat()`):** Außer bei Basis-Alarm ziehen schwer beschädigte teure Fahrzeuge
  (`RETREAT_HP_VEH`: `tank`, `pzh`, `mlrs`, `gepard`, `ifv` unter `RETREAT_HP` 35 % HP) zum nächsten Bergepanzer bzw. zur Fabrikhalle
  (Fallback FOB) ab und kehren erst ab `RETREAT_HP_BACK` (75 % HP) zurück; verwundete Infanterie (< `RETREAT_INF_HP` 35 % HP) zieht
  zu einem Sanitäter oder Krankenhaus ab, sofern vorhanden.
- **Fokusfeuer (Normal und Schwer, Paket „KI-Einheiten-Mikro“, `focusFire()`):** Alle `FOCUS_EVERY` (4 s) greift eine kleine Teilgruppe
  (höchstens `FOCUS_MAX` 4) naher untätiger oder vorrückender Einheiten im Umkreis `FOCUS_RANGE` (450 px) sichtbare Hochwertziele
  (`FOCUS_TYPES`: `commander`, `fobTruck`, `pzh`, `mlrs`) gezielt per `attack` an.
  Gegen besetzte gegnerische Häuser werden bevorzugt Flammenwerfer und schwere Anti-Gebäude-Einheiten (`damage.struct` ≥ `FOCUS_STRUCT_DMG` 60,
  höchstens `FOCUS_HOUSE_MAX` 3 im Umkreis `FOCUS_HOUSE_RANGE` 450 px) angesetzt. Tests: `test/ai-mikro.test.js`.
- **Artillerie (nicht auf Leicht, Paket K2 / „KI-Artillerie an der Front“ / SEAD):** Ab 12 eigenen Kampfeinheiten bildet die KI
  Mörsertrupps (Kaserne, höchstens 2, `MORTAR_MAX`, ab Preis + `ARTY_MONEY` 200)
  und einen Raketenwerfer (Fabrikhalle, höchstens 1, `MLRS_MAX`, ab Geld über `ARTY_MONEY`, damit die Produktion auf ihn spart) aus.
  Alle 4 s (`ARTY_FIRE_EVERY`) wählt jede indirekte Einheit (`ARTY_FIRE_TYPES`: `mortarteam`, `pzh`, `mlrs`) ein Ziel in ihrer Reichweite (`minRange` bis `range × rangeMul`):
  zuerst gesichtete/gemerkte gegnerische Flugabwehr aus der **SEAD-Schleife** (`updateSead`, `SEAD_UNIT_TYPES`: `sam`, `gepard`, `flak`, `manpads`;
  `SEAD_BLDG_TYPES`: `aa`; Türme mit `SEAD_ROOFS`: `sam`/`flak`; blockierende AA zuerst, dann `SEAD_PRIO`, Gedächtnis `SEAD_MEMORY` 45 s),
  dann die wertvollste gegnerische Bodengruppe (mindestens 2 Fahrzeuge `ARTY_VEH_GROUP` oder 3 Einheiten `ARTY_GROUP` im Umkreis `ARTY_GROUP_R` 140 px),
  dann das am stärksten besetzte gesehene feindliche Haus (`game.houses`), dann gesehene gegnerische Artillerie/Flugabwehr (`ARTY_HV_TYPES`) sowie Verteidigungsgebäude und FOBs (`ARTY_DEF_BLDGS`),
  sonst übrige gesehene gegnerische Gebäude. Ohne Ziel oder bei naher Bodenbedrohung stellt sie das Feuer ein (Befehl `mortarTarget`), damit sie wieder verlegt bzw. ausweicht.
- **Luft (nicht auf Leicht, Paket K3, erweitert in „KI-Aufklärung und SEAD“):** Am Heliport bildet die KI eine Aufklärungsdrohne aus
  (ab 10 Kampfeinheiten und `DRONE_FROM` 240 s, mit 800 Geld danach, nach der Festung);
  sie fliegt eine vom Späher getrennte aktive Patrouillenroute (`patrolRoute` / `patrolFly`) und kehrt bei wenig Treibstoff heim.
  Kamikazedrohnen (höchstens `FPV_MAX` 2, ab 12 Kampfeinheiten, mit 600 Geld danach, unter Wahrung von `saveForJet` und freien Heliports)
  greifen innerhalb der Einsatzreichweite (`FPV_RANGE_SHARE` 0,85 × Einweg-Reichweite) in Prioritätsfolge (`FPV_TARGET_PRIO`)
  exponierte gegnerische `pzh`/`mlrs`, `sam`/`gepard`, `tank`, `commander` und `ifv` an —
  blockierende `sam`/`gepard` aus der SEAD-Schleife erhalten dabei höchsten Vorrang; alle 6 s bekommt jede bereite Drohne ein noch unbeschossenes Ziel.
  Die A-10 (Fliegerhorst) ersetzt einen Teil der F-16, sobald die KI mindestens `CITY.ai.a10Heavy` 2 gegnerische schwere Fahrzeuge gesehen hat (gemerkt wie die Luftziele);
  Anteil `a10Share` 0,25, nur mit `a10Reserve` 400 Geld über dem Preis (Paket „KI-Luftschläge und Kerosin“, vorher 4 / 1000).
  Den Kampfhubschrauber (Gunship) baut die KI nicht.
- **Pioniere (nicht auf Leicht, Paket K4, repariert in „KI-Pioniere reparieren“):** Ab `SAPPER_ARMY` 12 Kampfeinheiten bildet die KI in der Kaserne höchstens `SAPPER_MAX` 2 Pioniere aus,
  nur mit `SAPPER_MONEY` 800 Geld danach.
  Jeder nicht einquartierte Pionier (`!u.house`), der untätig ist, keine Mine räumt und weniger als `BALANCE.sapper.maxMines` Minen liegen hat,
  bekommt alle `MINE_EVERY` 15 s einen Befehl `layMine` auf eine zahlbare Stelle (`payerFor`) im Bauradius der vordersten versorgten FOB Richtung Zone bzw. Gegner
  (`MINE_FROM` 0,3 bis `MINE_TO` 0,85 des Bauradius, seitliche Streuung `MINE_SPREAD` 60 px).
  Straßen und Feldwege höchstens `MINE_ROAD` 60 px davon haben Vorrang; keine Mine näher als `MINE_BLDG` 50 px an eigenen Gebäuden oder dicht auf eigenen Minen.
  Pioniere mit offenen Minen, beim Räumen sowie mindestens ein Reserve-Pionier bleiben aus Frontalwellen (`army`, `conquestArmy`), Häuserbesetzung, Haussturm und Kistensuche heraus.
  Sind gegnerische Pionier-Minen sichtbar (`mineVisible`) und stehen keine sichtbaren bewaffneten Gegner näher als `MINE_SWEEP_SAFE` 300 px,
  schickt die KI alle `MINE_SWEEP_EVERY` 4 s einen freien Pionier bis in `clearRange` zum Räumen.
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
- **Formation (Paket „KI-Manöver und Flanken“):** Die KI wählt kontextabhängig alle drei Formationen (§8): **Kolonne** (`column`) für lange
  unbedrängte Anmärsche (ab `FORM_COLUMN_DIST` 1400 px), Rückzüge, Nachziehen zum Sammelpunkt und Flanken-Anmärsche; **Keil** (`wedge`) für
  Durchbrüche in verteidigte Stellungen; **Linie** (`line`) für Verteidigungsperimeter (FOB-Verteidigung, Zonenring), Flanken-Einbrüche und
  offene Gefechte gegen breite gegnerische Linien (ab `FORM_LINE_FOES` 4 Gegnern mit Streuung `FORM_LINE_SPREAD` 220 px oder Artillerie).
- **Kommandeur:** zieht nie mit der Welle, sondern steht 220 px hinter dem Schwerpunkt der Armee draußen (Richtung Hauptstadt;
  in der Eroberung Schwerpunkt der größten Kampfgruppe `mainCluster` mit `CLUSTER_R` 650 px, Paket „KI-Eroberung bündeln“),
  damit seine Aura wirkt; ohne Armee draußen wartet er am Sammelpunkt.
  Ebenso folgen Begleiter (`escort`) und Versorger (`manageVersorger`) in der Eroberung der größten Kampfgruppe.
  Sind sichtbare bewaffnete Gegner näher als 450 px, weicht er zur Hauptstadt aus.
  Fällt er, bildet die KI ab 90 s Spielzeit einen neuen aus, sobald danach noch 300 Geld übrig bleiben.
  Er holt keine Kisten und besetzt keine Häuser.
- **Eroberung bündeln (Paket „KI-Eroberung bündeln“, `js/ai/army/conquest.js`):** Auf gesicherten eigenen Flaggen bleiben die
  `CQ_HOLD` (2) günstigsten Einheiten als Wache, alle übrigen bilden einen gemeinsamen Reservepool.
  Bedrohte eigene Flaggen (`contested` oder `p < 1`) erhalten in `flagTarget()` höchste Dringlichkeit (`CQ_DEFEND` 3000 px plus
  `CQ_DEFEND_LOSS` 1500 px je verlorenem Balkenanteil) und ziehen nahe Reserven (`CQ_DEFEND_R` 2,5 × Zonengröße, ab
  `CQ_DEFEND_MIN` 2 bzw. einzeln unter `CQ_DEFEND_URGENT` 0,7) sofort zum Entsatz heran.
  Übrige Reserven sammeln sich an der vordersten sicheren Flagge (wie `flagSpawn`, Umkreis `CQ_STAGE_R` 1,15 × Zonengröße;
  ferne Reserven ziehen alle `CQ_RALLY_EVERY` 8 s nach) und greifen besetzte oder feindliche Flaggen erst als verbundene
  Einsatzgruppe (ab `CQ_GROUP_MIN` 5 Einheiten und `max(attackStrength × CQ_WAVE_SHARE, Gegner × THREAT_PER_UNIT × CQ_ODDS)` mit
  Geduld `CQ_PATIENCE` 90 s bis `CQ_PATIENCE_MIN` 0,45 bzw. ab `CQ_TIMEOUT_MIN` 3 nach Ablauf) geschlossen im Keil an;
  unverteidigte neutrale Flaggen dürfen kleine schnelle Abteilungen (`CQ_SNATCH_MIN` 3 bis `CQ_SNATCH_MAX` 4) vorab einnehmen.
  Beim Zonen-FOB-Bau (`driveFobTruck`, `zoneSite`) prüft die KI in der Eroberung die lokale Gegnerdichte am Bauplatz
  (`ZONE_HELD_MIN` im Flaggengebiet oder im Umkreis `CQ_FOB_ENEMY_R` 900 px) statt der Gesamtbesatzung im ganzen 4×4-Quadrat.
  Gemessen (25 min KI gegen KI, Eroberung Seeds 3 & 7, Normal & Schwer, 8 Teams, vorher → nachher): mittlere Angriffsgröße
  3,84 → 5,30 Einheiten (gewichtet 4,0 → 6,4), Typenvielfalt 1,75 → 2,31 Arten (gemischte Vorstöße ≥ 2 Typen 41 % → 75 %,
  Kleinstvorstöße ≤ 2 Einheiten 60 % → 33 %), Kommandeur-Aura 1,73 → 6,51 Einheiten (0 statt 3 Verluste), Begleiter/Versorger
  an Kampfeinheiten 0,89/1,60 → 7,50/7,35, verlorene Flaggen 93 → 52 (−44 %), Zonen-FOB-Bauten 11 → 14.
  Tests: `test/ki-eroberung.test.js`.
- **Wetter** (Normal und Schwer): Bei schlechter Sicht (unter 90 %, also Regen oder Schnee) bildet die KI den Späher schon ab 90 s Spielzeit und 5 Kampfeinheiten aus.
- **Forschung** (wenn eingeschaltet): ab 150 s (Leicht 240 s, Schwer 90 s) Stufe für Stufe durch den Baum, in jeder Stufe die Äste nach `UPGRADES`,
  nur aus Überschuss (400 Geld Reserve, Leicht 800) und mit höchstens einer wartenden Forschung (§7 „Forschung“).
- **Forschungs-Fähigkeiten (Paket „KI-Fähigkeiten“, Normal und Schwer, `useAbilities` / `popSmoke` in `js/ai/army/combat.js`):**
  Ist **Nebelwerfer** (`log5`, `smoke`) erforscht, zünden bereite Bodenfahrzeuge (`SMOKE_VEH_TYPES`: `tank`, `ifv`, `pzh`, `gepard`, `sam`) und fliegende Hubschrauber
  bei aktivem Beschuss (`SMOKE_HIT_WINDOW` 4 s) unter `SMOKE_HP` (75 %), beim Gruppen-Rückzug (`fallBack`) oder im Nahkontakt mit mindestens `SMOKE_HEAVY_FOES` (3) bewaffneten Gegnern
  innerhalb `SMOKE_CLOSE_R` (420 px) Nebel (`{ type: 'smoke' }`), schwerstbeschädigte zuerst; überlappende eigene Wolken innerhalb `RESEARCH.smoke.r` werden vermieden.
  Ist **Minenleger** (`log7`, `mines`) erforscht, legen untätige, bereite Baufahrzeuge nahe einer vorderen FOB (`ENG_MINE_FOB_R` 650 px) oder einer Straßenzufahrt Richtung Zone/Gegner
  (`ENG_MINE_ROAD_R` 120 px) abseits der Hauptstadt (`ENG_MINE_HOME_CLEAR` 360 px, nicht im Korridor) und bestehender eigener Minen (`ENG_MINE_SPACE` 80 px)
  alle `ENG_MINE_EVERY` (15 s) Forschungs-Minen (`{ type: 'mine' }`) bis `RESEARCH.mine.max`.
  Tests: `test/ai-faehigkeiten.test.js`.
- **Brücken** (Fluss an): Alle 10 s prüft die KI eingestürzte Brücken, die näher an ihrer Hauptstadt als am gegnerischen Start liegen, und schickt das nächste freie Baufahrzeug zum Wiederaufbau,
  wenn danach noch 150 Geld übrig bleiben.
  Sie sprengt selbst keine Brücken; Wege über Furten nimmt ihre Wegsuche von selbst, wenn die Brücken fehlen.
- **Pioniertechnik und Straßenkrieg (Paket „KI-Pioniertechnik und Straßenkrieg“):**
  - *Brückenleger* (`bridgeLayers` in `js/ai/army/build.js`, Flusskarten, Normal und Schwer): Ist eine zerstörte Schlüsselbrücke auf der Angriffsachse (`BRIDGELAYER_AXIS_R`, `BRIDGELAYER_ZONE_PAD`)
    umkämpft (`BRIDGELAYER_CONTEST_R`), fern/gegnerseitig (`BRIDGELAYER_FAR_DIST`) oder ohne Baufahrzeug-Wiederaufbau, bildet die KI alle `BRIDGELAYER_EVERY` (12 s) bis zu `BRIDGELAYER_MAX` (1)
    Brückenleger (`BRIDGELAYER_RESERVE` 250 Geld Reserve) aus und legt per `layBridge` eine Behelfsbrücke auf eine sichere (`BRIDGELAYER_SAFE_R`) Flusszelle am Ufer als Flankenquerung.
  - *Straßenkrieg* (`shellEnemyRoads` in `js/ai/army/combat.js` und `aiRaid` in `js/ai/city/raid.js`, nur Schwer): Sind erkundete hochwertige gegnerische Stadtstraßen (neben Werken/Ausbildern oder
    nahe der feindlichen Hauptstadt, `ROAD_SHELL_HQ_R`) in Reichweite einer freien `pzh` oder `mlrs` ohne dringende Kampfziele, erteilt die KI alle `ROAD_SHELL_EVERY` (12 s) `shellRoad`;
    bei einem dringenden Kampfziel wechselt `artilleryFire()` sofort per `stop` + `mortarTarget` zurück. Zudem beschießt jeder `CITY.ai.raidRoadEvery`-te Stadt-Überfall (`aiRaid`) auf Schwer
    eine sichere (`ROAD_SHELL_SAFE_R`) gegnerische Versorgungsstraße per `shellRoad`.
  - *Feldstellungen räumen* (`clearEnemyProps` in `js/ai/army/combat.js`, Normal und Schwer): Alle `PROP_FIRE_EVERY` (6 s) bekämpfen nahe Panzer (`PROP_FIRE_RANGE`) oder freie Artillerie
    (`PROP_FIRE_UNITS`: `tank`, `pzh`, `mlrs`, höchstens `PROP_FIRE_MAX` 2 je Stellung) gesichtete gegnerische Feldstellungen (`PROP_FIRE_KINDS`: `sandbag_nest`, `hesco`, `jersey`),
    die gegnerische Infanterie decken (`PROP_FIRE_INF_R`) oder eigene Fahrzeugwege blockieren (`PROP_FIRE_VEH_R`), per `attackProp`.
  - *Bagger* (`excavators` in `js/ai/army/build.js` und `growCells` in `js/ai/city/grow.js`, Normal und Schwer, situativ): Findet das Stadtwachstum um die Hauptstadt `CITY.ai.excavFails` (3)
    Takte in Folge weniger als `CITY.ai.excavMinFree` (4) freie Zellen oder baut nichts wegen räumbarer Hindernisse (Bäume/leere Kartenhäuser), merkt `cityMem.digCells` bis zu `CITY.ai.excavBatch`
    (4) Zellen vor; `excavators()` bildet alle `EXCAV_EVERY` (15 s) bis zu `EXCAV_MAX` (1) Bagger (`EXCAV_RESERVE` 300 Geld Reserve) aus und erteilt `dig` auf sichere (`EXCAV_SAFE_R`) Zellen.
    Bagger zählen nicht zur Kampfarmee (`combat`). Tests: `test/ai-pionier-strassenkrieg.test.js`.
- **Festung:** Ab 10 min (Schwer 7 min, Leicht nie) baut die KI die Hauptstadt zur Festung aus (Normal 1 FOB mit 1 Turm, Schwer bis zu 2 FOBs mit je 2 Türmen;
  die zweite ist die vorderste FOB, bevorzugt die Zonen-FOB).
  Alle 15 s ruft sie `fortify` auf, sobald das FOB-Lager mindestens 250 Baumaterial hat (nicht bei Alarm),
  setzt Dachaufbauten in der Reihenfolge Mörser, SAM, Flak (SAM zuerst, sobald sie gegnerische Luftziele sieht).
  Die Turmbaustellen baut nur ein Baufahrzeug; baut die Stadt ihm unterwegs in den Weg, plant es neu (`docs/prd/zone-gelaende.md` „Wegsuche ohne Ruckeln“),
  sonst blieben die Türme Baustellen (Paket „Festung auf Seed 2“: vorher auf Seed 2 kein Turm, auf Seed 19 drei offene Baustellen).
- **Turmbesatzung** (Paket „Turmbesatzung“): Jeden Denkschritt schickt die KI untätige oder zum Sammelpunkt laufende Schützen aus 800 px
  Umkreis (`FORT_CREW_RANGE`) in eigene Türme mit freien Plätzen; diese Schützen nimmt die Angriffswelle nicht mit.
  Fehlen Schützen in der Nähe, bildet sie alle 90 s (`FORT_CREW_EVERY`) so viele aus, wie Plätze fehlen.
  Wer 60 s nach dem Befehl (`FORT_CREW_GIVEUP`) nicht im Turm ist (eingeschlossen), zählt nicht mehr als unterwegs.
  Mörser und Flak der FOB baut sie außerhalb des Mauerrings (`FORT_CLEAR` 224 px), sonst blockieren sie die Ringzellen.
  Ist ein Turm fertig, spart sie auf einen Transporthubschrauber (keine neuen Kampfeinheiten, bis 600 + 300 Geld da sind; gekauft wird ab seinem Preis),
  der wie ein LKW-Pendler Baumaterial und Munition zwischen den FOBs fliegt; ausgebaute FOBs haben einen höheren Soll-Lagerstand (+150 Baumaterial, +150 Munition),
  die LKW-Pendler versorgen sie entsprechend.
  Werte: `BALANCE.difficulty.<stufe>.fort`, `FORT_*` in `js/data/ai.js`.
- **Häuserkampf:** Bis zu 40 % der Infanterie in der Zone besetzen Häuser in der Nähe und halten sie (§7).
  Seit v5.67 stürmt sie besetzte gegnerische Häuser in der Zone (seit „KI stürmt Häuser wirklich“ auch mit Infanterie,
  die gerade in einer Welle in die Zone marschiert) und baut eigene Besatzungshäuser aus (Sandsäcke, Stacheldraht, MG-Nest), nicht auf Leicht.
  Seit Paket „KI-Einheiten-Mikro“ räumt `ungarrisonSmart()` beschossene eigene Häuser und Gefechtstürme unter `UNGARRISON_HP` (25 % HP,
  Treffer innerhalb `UNGARRISON_HIT_RECENT` 6 s) sofort per `ungarrison` und evakuiert in der Eroberung Häuser an sicheren Hinterland-Flaggen
  (Abstand > `UNGARRISON_REAR_DIST` 1,4 × Flaggengröße zu fremden Flaggen, keine Gegner bis `UNGARRISON_SAFE_R` 1200 px).
- **Deckung (Paket „Deckung“, erweitert in „KI-Phalanx und Feldstellungen“, `js/ai/army/cover.js`):** Nach den Armeebefehlen gräbt sich
  untätige Infanterie im umkämpften Gebiet (klassisch Konfliktzone, Eroberung Flaggenquadrat) ein: Steht im Umkreis `FIELD_R` keine eigene
  Sandsack-Stellung, baut ein Soldat mit genug getragenem Baumaterial eine `FIELD_AHEAD` vor sich Richtung Feind (nächster gesehener Gegner,
  sonst weg von der Hauptstadt), einer nach dem anderen, alle `FIELD_EVERY` s, höchstens `FIELD_MAX` Stellungen. Untätige Infanterie bis
  `COVER_R` an einer eigenen Stellung mit freiem Platz (`COVER_SEATS`) geht hinein. Stehen mindestens `SANDBAG_LINE_INF` (2) untätige
  Infanteristen an einer statischen Front, legen Schützen ergänzend kurze Sandsacklinien (`sandbag`, `SANDBAG_LINE_LEN` 3 Kacheln, höchstens
  `SANDBAG_LINE_MAX` 12) an. Untätige Baufahrzeuge (`engineerFieldworks`, Normal und Schwer, alle `ENG_FIELD_EVERY` 15 s) errichten ohne
  offene Baustellen, eigene Brücken- oder Schutt-Aufträge und bei BM-Überschuss einer vorderen FOB (≥ `ENG_FIELD_BM_MIN` 450) kurze
  `hesco`-Barrieren vor befestigten vorderen FOBs (`ENG_FIELD_FOB_DIST` 260 px) bzw. `jersey`-Sperren vor umkämpften Engpässen/Flaggen
  (`ENG_FIELD_CHOKE_DIST` 180 px, `ENG_FIELD_LEN` 3 Kacheln, insgesamt höchstens `ENG_FIELD_MAX` 12); Hauptstadt-Gasse (`inCorridor`,
  `ENG_FIELD_HOME_CLEAR` 360 px), eigene Stadtstraßen (`ENG_FIELD_ROAD_CLEAR` 48 px) und direkte FOB-Nachschubwege (`ENG_FIELD_SUPPLY_CLEAR`
  110 px) bleiben frei. Gemessen (25 min KI gegen KI, Seeds 3, 7, 11): schießende Infanterie hatte vorher nie Prop-Deckung, danach je Team
  1 bis 19 % der Zeit; die Props der Karte liegen meist über 400 px vom Kampf entfernt. Tests: `test/ai-phalanx-feldstellungen.test.js`.
- **Versorgungskisten:** Alle 6 s (nach den Angriffsbefehlen) schickt die KI freie Soldaten (untätig oder auf dem Weg zum Sammelpunkt,
  nicht in Häusern oder beim Überfall) zu Kisten aus ihrem Lagebild (§7) im Umkreis von 5500 px; Soldaten in der Zone gelten als 800 px weiter weg (sie verdienen dort Geld).
  Kisten mit sichtbaren Gegnern in der Nähe lässt sie liegen.
  Gleichzeitig holen oder tragen Leicht 1, Normal 2, Schwer 3 Soldaten.
  Kistenträger zählen nicht zur Armee.
- **Schwierigkeit über Verhalten:** *Leicht*: langsame Denkschritte (3 s), hohe Angriffsschwelle, kein Späher, kein Konter-Mix, keine Überfälle, kein Rückzug, kein Wetter, Einkommen ×0,8.
  *Normal*: 2 s, Späher, Konter-Mix und Wetter.
  *Schwer*: 1 s, niedrigere Angriffsschwelle, dazu Überfälle und Gruppen-Rückzug; **kein Einkommensbonus mehr**.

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
- **Straßen:** Schutt ihrer eigenen Straßen räumt die KI mit einem freien Baufahrzeug (alle 10 s, der Schutt nächst der Hauptstadt zuerst, nicht in der Nähe sichtbarer Gegner).
  Sie beschießt selbst keine Straßen und reißt keine gegnerischen ab.
- **Keine Su-27:** Die KI baut die Su-27 (Paket „Su-27“, §6) nicht, auch nicht, wenn Geld übrig ist; sie kauft weiterhin nur F-16, F-22 und A-10.
- **Überfälle auf Städte (Stadt-KI, `aiRaid`):** Ziel ist die Stadt des lebenden Gegners,
  dessen Hauptstadt der eigenen am nächsten liegt (bei Gleichstand das Team mit der kleineren Nummer; mit zwei Teams gibt es nur einen); in der Eroberung nur Städte mit offenem Viertel.
  Gegner bestimmt `enemiesOf` (`js/game/teams.js`), ausgeschiedene Teams zählen nicht.
- **F-22 und U-2 (seit v5.83):** Von ihren Kampfflugzeugen (`CITY.ai.jets`) bestellt die KI den Anteil `CITY.ai.f22Share` (0,4) als F-22, wenn Geld für F-22 und `jetReserve` da ist,
  sonst F-16 (`jets()` in `js/ai/army/combat.js`). Seit Paket „Jets und Späher“ nur, wenn sie gegnerische Luftfahrzeuge gesehen hat.
  F-22 fliegen nur gegen Luftziele (Hubschrauber, Flugzeuge, U-2); ohne gesehene Luftziele bleiben sie startbereit für die Alarmrotte
  (Paket „KI-Luftschläge und Kerosin“, kein Leer-Kreisen mehr über der Zone).
  Die U-2 (`recon()`) kauft sie höchstens einmal gleichzeitig (`reconMax`), ab `reconFrom` (Leicht nie), erst mit einem Kampfjet, nur auf einem ganz freien Stellplatz und mit `jetReserve` danach;
  die Stadt-KI hält dafür einen Stellplatz frei.
  Startbereit fliegt sie reihum über die Konfliktzone, die gegnerische Hauptstadt und gesehene FOBs und kreist dort; höchstens alle `reconEvery` s ein Flug.
- **Fliegerhorst mit Anschlusspflicht (Baugebiet):** Die Bahn braucht keinen Anschluss (Paket „Fliegerhorst-Anschluss“; der frühere Schalter `CITY.ai.runwayLink` ist entfallen).
  Stellplätze und Tower legt die KI neben die Bahn, ohne Straße; die Reihe liegt unter bzw. rechts der Bahn oder, wenn nur diese Seite
  im eigenen Gebiet erlaubt ist, darüber bzw. links (Paket „Luftwaffe der KI“; vorher nur unten/rechts, die KI oben rechts fand oft keinen Platz).
  Kerosintank und Munitionslager legt sie neben die Bahn und zieht vorher eine Straße von ihnen zum Lager (`connectCells`, bezahlt;
  gelingt sie nicht, bleibt der Platz frei und ein späterer Takt versucht einen anderen).
  Die Bahn darf außerhalb des eigenen Gebiets liegen, die Stelle der ersten beiden Stellplätze daneben muss aber im Gebiet erlaubt sein (seit v5.116;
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
- **Lagerhalle (Paket „Lagerhalle 3“, `js/ai/city/warehouse.js`, Werte `CITY.ai.hall*`):** Ab `hallFrom` (Leicht nie, Normal 360 s,
  Schwer 300 s) baut die KI eine Lagerhalle in Reichweite (`CITY.warehouse.feed.reach`, 1800 px) ihrer zur Zone nächsten vorderen FOB,
  deren Lager bei einer Sorte unter `hallLow` (1000) liegt und die noch keine Halle in Reichweite hat; höchstens eine je vordere FOB.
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
- **Kaserne an der Lagerhalle (Paket „Ausbildung an der Lagerhalle“, `aiHallTrainer` in `js/ai/city/warehouse.js`):** Ab `CITY.ai.hallTrainFrom`
  (Leicht nie, Normal 600 s, Schwer 480 s) baut die KI neben eine angeschlossene Lagerhalle ohne Ausbildungsgebäude im Umkreis von `hallTrainNear`
  (12) Zellen eine Kaserne (`hallTrainer`), höchstens `hallTrainReach` (8) Zellen entfernt, mit Straße zum Lager; Geld und Baumaterial wie bei
  der Halle. Die Ausbildung nimmt die Kaserne mit der kürzesten Warteschlange, bei Gleichstand die nächste zur Zone.
  Gemessen (30 min, Normal, Seeds 3, 7, 11): alle 6 Teams bauen sie (nach 760 bis 1500 s), dort laufen 6 bis 11 Aufträge; Kennzahlen im Rahmen.
- **Bewusst nicht genutzt (Paket „KI-Einheiten“, gemessen):** Bagger (die nächste Stelle, deren Abriss den Weg zu einer gegnerischen Lagerhalle
  trennt, lag über 5000 px hinter der eigenen Front; mit 48 px/s kam er nie an), Brückenleger (in KI-Partien bricht keine Brücke, zerstörte baut
  das Baufahrzeug wieder auf), C-130 mit Fallschirmjägern (3000 Geld und 380 Stahl ohne Ladung; das Geld der KI blieb unter 1700, Sparen
  darauf ließe die Armee verhungern wie beim Kampfhubschrauber).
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
- **Fliegerhorst und F-16:** Seit v5.35 baut die KI statt des Flughafens einen Fliegerhorst (Bahn 2 × 10, Stellplätze, Tower, Kerosintank, Munitionslager, §15 „Fliegerhorst“).
  Bis v5.34: Ab 14 Arbeitsstätten und freigeschalteter F-16 baut die KI einen Flughafen (`CITY.ai.airportFrom`; weil er selten zwischen ihre Straßenreihen passt,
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
- **Alarmrotte (Paket „Alarmrotte“):** Normal und Schwer lassen ihre Jets mit Luft-Luft-Waffe in Alarmbereitschaft (§15 „Alarmrotte“), Leicht schaltet sie ab
  (`BALANCE.difficulty[…].scramble`, Befehl `scramble` in `jets()`, `js/ai/army/combat.js`).
  Jets im Alarm schickt sie nicht zusätzlich auf eigene Einsätze.

### KI-Konstanten (Quelle: `js/data/ai.js` (Armee), `CITY.ai` in `js/data/city.js` (Stadt), `BALANCE.difficulty` in `js/data/balance.js`; hier zum Nachschlagen für Erweiterungen)

Seit dem Paket „Struktur“ stehen auch die übrigen Stellwerte der Armee-KI (Abstände, Schwellen, Takte; 76 Konstanten wie `RETREAT_*`, `CLUMP_*`, `DEF_RING_*`, `PEND_*`) in `js/data/ai.js`,
je Zeile mit Kommentar; die Tabelle nennt nur die wichtigsten.

| Bereich | Konstante | Wert |
|---|---|---|
| Takt | Denkschritt `think` | Leicht 3 s · Normal 2 s · Schwer 1 s |
| Luftabwehr (seit v5.71) | Anteil je gesehenem Luftziel `AIR_PER` · höchstens `AIR_MAX` · Aufteilung `AIR_SPLIT` (Hubschrauber: Gepard 60 %, Flak 40 %; Flugzeuge: SAM 70 %, Gepard 30 %) · Gedächtnis je Luftart `AIR_MEMORY` | 4 % · 25 % · 120 s |
| Scharfschützen (seit v5.71) | ab gesehenen Soldaten `SNIPER_FROM` · ab eigenen Kampfeinheiten `SNIPER_ARMY` · Anteil `SNIPER_SHARE` (nicht auf Leicht) | 10 · 12 · 4 % |
| Artillerie (K2 / Front) | Ab `ARTY_ARMY` 12 · `MORTAR_MAX` 2 · `MLRS_MAX` 1 · `ARTY_MONEY` 200 · Zielwahl `ARTY_FIRE_EVERY` 4 s (`ARTY_FIRE_TYPES`) | siehe §10 |
| Artillerie (Ziele) | Gruppen `ARTY_GROUP` 3 / `ARTY_VEH_GROUP` 2 im Umkreis `ARTY_GROUP_R` 140 px · Hochwertziele `ARTY_HV_TYPES` / `ARTY_DEF_BLDGS` | siehe §10 |
| Luft (seit K3) | Drohne ab `DRONE_ARMY` 10 und `DRONE_FROM` 240 s, Geld `DRONE_MONEY` 800 | siehe §10 |
| Luft (K3 / Aufklärung & SEAD) | Kamikazedrohnen `FPV_MAX` 2 ab `FPV_ARMY` 12, Geld `FPV_MONEY` 600, Reichweite `FPV_RANGE_SHARE` 0,85, Priorität `FPV_TARGET_PRIO`, Takt `FPV_EVERY` 6 s | siehe §10 |
| Aufklärung (Patrouille) | Flanken `PATROL_FLANK_FWD` / `PATROL_FLANK_LAT` · Korridor `PATROL_PEEK_FWD` / `PATROL_PEEK_LAT` / `PATROL_FOB_STANDOFF` · Weiterschalten `PATROL_ARRIVE` / `PATROL_HOLD` · Rand `PATROL_MARGIN` | 0,35 / 0,55 · 0,92 / 0,25 / 320 px · 180 px / 25 s · 160 px |
| SEAD-Schleife | Einheiten `SEAD_UNIT_TYPES` · Gebäude `SEAD_BLDG_TYPES` / `SEAD_ROOFS` · Gedächtnis `SEAD_MEMORY` / `SEAD_STALE_R` · Zone `SEAD_ZONE_PAD` · Störsender `JAM_PUSH_AHEAD` | 45 s / 120 px · 450 px · 120 px |
| Luft (seit K3) | A-10 ab `CITY.ai.a10Heavy` 2 gesehenen schweren Fahrzeugen, `CITY.ai.a10Share` 0,25, Geld `CITY.ai.a10Reserve` 400 | siehe §10 |
| Pioniere (K4 / Minen) | ab `SAPPER_ARMY` 12 · höchstens `SAPPER_MAX` 2 · Geld `SAPPER_MONEY` 800 · alle `MINE_EVERY` 15 s · Bauradius `MINE_FROM` 0,3 bis `MINE_TO` 0,85 · Straße `MINE_ROAD` 60 px · Abstand `MINE_BLDG` 50 px | siehe §10 |
| Pioniere (Räumen) | sichtbare gegnerische Minen alle `MINE_SWEEP_EVERY` 4 s · sicher ab `MINE_SWEEP_SAFE` 300 px | siehe §10 |
| Unterstützer (seit K1) | Sanitäter `MEDIC_EVERY` 8 · `MEDIC_MAX` 3 · MANPADS `MANPADS_SPLIT` 40 % · `MANPADS_MAX` 4 · Flammenwerfer `FLAMER_MAX` 3 · Aufklärungsfahrzeug ab `RECON_ARMY` 10 | siehe §10 |
| Unterstützer (seit K1) | Bergepanzer ab `RECOVERY_VEH` 5 Fahrzeugen · Störsender `JAM_TARGETS` · Begleiter `ESCORT_EVERY` 10 s, `ESCORT_DIST` 250 px · Sonderziele zusammen `SHARE_CAP` 60 % | siehe §10 |
| Artillerie (Stellung) | Anteil `ART_SHARE` · ab `ART_FROM` · Reichweite `ART_RANGE_SHARE` · Rand `ART_MIN_MARGIN` · Fallback `ART_BEHIND` · Takt `ART_EVERY` | 6 % · 15 · 75 % · 120 px · 450 px · 5 s |
| Artillerie (Rückzug) | Gefahr `ART_DANGER_PAD` / `ART_DANGER_MIN` · Strecke `ART_RETREAT_STEP` · Takt `ART_FLEE_EVERY` · Front `ART_ZONE_PAD` / `ART_ENGAGE_R` | +80 / 260 px · 420 px · 2 s · 400 / 1600 px |
| Angriff | `attackStrength` (Wert der angreifenden Einheiten in Geld) | Leicht 2500 · Normal 2000 · Schwer 1600 |
| Angriff | Verhältnis zur Zonenbesatzung (`WAVE_ODDS`) | 1,2 |
| Angriff | Geduld bis zur Untergrenze (`WAVE_PATIENCE` / `WAVE_MIN`) | 600 s / 60 % |
| Deckung (`cover.js`) | Bauauftrag alle `FIELD_EVERY` · höchstens `FIELD_MAX` Stellungen · Umkreis ohne Stellung `FIELD_R` | 8 s · 12 · 220 px |
| Deckung (`cover.js`) | vor dem Bauer `FIELD_AHEAD` · Richtungen `FIELD_TRIES` im Fächer `FIELD_FAN` · Feind bis `FIELD_FOE_R` | 48 px · 5 · 0,6 rad · 1500 px |
| Deckung (`cover.js`) | „in die Stellung“ alle `COVER_EVERY` · bis `COVER_R` · Plätze `COVER_SEATS` · sitzt ab `COVER_SEAT_R` · Platz `COVER_SEAT_OFF` | 4 s · 180 px · 2 · 16 px · 10 px |
| Eroberung (§7 „Eroberung“, `js/ai/army/conquest.js`) | Wache je eingenommener Flagge `CQ_HOLD` · Takt der Marschbefehle `CQ_EVERY` · Flagge des Führenden wirkt näher `CQ_LEADER` | 2 · 6 s · 1500 px |
| Eroberung (§7 „Eroberung“, `js/ai/army/conquest.js`) | neutrale Flagge näher `CQ_NEUTRAL` · Zuschlag je gegnerischer Einheit im Gebiet `CQ_GUARD` · Takt der Wahl des Erscheinungsorts `CQ_SPAWN_EVERY` | 1000 px · 220 px · 15 s |
| Eroberung (Entsatz, `conquest.js`) | bedrohte eigene Flagge näher `CQ_DEFEND` (+ `CQ_DEFEND_LOSS`) · Entsatzradius `CQ_DEFEND_R` · ab `CQ_DEFEND_MIN` (einzeln unter `CQ_DEFEND_URGENT`) | 3000 (+1500) px · 2,5 × Größe · 2 (0,7) |
| Eroberung (Einsatzgruppe, `conquest.js`) | Sammelradius `CQ_STAGE_R` · Nachziehen `CQ_RALLY_EVERY` · ab `CQ_GROUP_MIN` (Timeout `CQ_TIMEOUT_MIN`) · Stärke `CQ_WAVE_SHARE` / `CQ_ODDS` · Geduld `CQ_PATIENCE` bis `CQ_PATIENCE_MIN` | 1,15 × Größe · 8 s · 5 (3) · 0,65 / 1,2 · 90 s (0,45) |
| Eroberung (Schnellvorstoß, FOB, Cluster) | neutrale Flagge `CQ_SNATCH_MIN`–`CQ_SNATCH_MAX` · lokaler FOB-Prüfkreis `CQ_FOB_ENEMY_R` · Hauptcluster-Radius `CLUSTER_R` | 3–4 · 900 px · 650 px |
| Angriff | Reserve an der Hauptstadt (`RESERVE`, ab `RESERVE_FROM` Einheiten) · Welle bei neutraler Zone schon ab (`WAVE_NEUTRAL`) | 20 % ab 5 · 60 % der Stärke |
| Besatzungsschätzung | mittlerer Einheitenwert (`THREAT_PER_UNIT`) | 150 Geld |
| Sammelpunkt | Abstand von der Hauptstadt zur Zone / von der Zonen-FOB zur Basis | 300 px / 150 px |
| Armeemischung | Schützen / PAK / SPz / KPz (`MIX`) · Mindestanteil KPz (`TANK_MIN_SHARE`) | 50 / 20 / 20 / 10 % · 10 % |
| Konter-Mix | Mindestzahl gesehener Gegner / Gewicht / Mindestanteil (`COUNTER_MIN`, `COUNTER_WEIGHT`, `COUNTER_FLOOR`; nach Geldwert gewichtet) | 8 / 0,8 / 5 % |
| Späher | Start ab / Mindestarmee / Heimflug unter / Tankziel / Flugbefehl alle (`SCOUT_EVERY`) ab Abstand (`SCOUT_MOVE`) | 180 s / 10 Einheiten / 35 % / 90 % / 8 s ab 120 px |
| Späher, Drohne | landet unter `SCOUT_HP`, startet ab `SCOUT_HP_BACK` · Abstand über Flugabwehr `SCOUT_MARGIN` · Rückzugsschritt `SCOUT_STEP` · Ausweichen alle `SCOUT_FLEE_EVERY` | 60 % / 95 % · 80 px · 100 px · 2 s |
| Wetter | schlechte Sicht unter (`WX_SCOUT_SIGHT`): Späher ab / Mindestarmee | 90 % : 90 s / 5 Einheiten |
| Forschung | ab Spielzeit (`research[0]`) · doppelte Reserve ohne `upgrades` | Leicht 240 s · Normal 150 s · Schwer 90 s · Leicht doppelt |
| Forschung | Reserve danach (`UPGRADE_RESERVE`) · Reihenfolge der Äste (`UPGRADES`) | 400 Geld · Kampfpanzer, Infanterie, Schützenpanzer/Flugabwehr, Elektronik, Stellungen, Luftwaffe, Logistik |
| KI-Fähigkeiten (Nebel, `log5`) | Typen `SMOKE_VEH_TYPES` · Beschussfenster `SMOKE_HIT_WINDOW` · HP-Schwelle `SMOKE_HP` · Nahfeuer `SMOKE_HEAVY_FOES` in `SMOKE_CLOSE_R` | 5 Typen + Helis · 4 s · 75 % · ≥ 3 in 420 px |
| KI-Fähigkeiten (Minen, `log7`) | vordere FOB `ENG_MINE_FOB_R` · Straße `ENG_MINE_ROAD_R` · Basisabstand `ENG_MINE_HOME_CLEAR` · Minenabstand `ENG_MINE_SPACE` · Takt `ENG_MINE_EVERY` | 650 px · 120 px · 360 px · 80 px · 15 s |
| Brücken | Takt (`BRIDGE_EVERY`) / Geld danach (`BRIDGE_RESERVE`) | 10 s / 150 Geld |
| Flanken-Überfall (`startRaid`) | Mindestzahl Schwer/Normal (`RAID_MIN`/`RAID_MIN_NORMAL`) · Anteil (`RAID_SHARE`/`RAID_SHARE_NORMAL`) · Takt (`RAID_EVERY`/`RAID_EVERY_NORMAL`) · Schutz (`RAID_GUARD_R`/`RAID_MAX_GUARDS`) | 6 / 8 · 30 / 25 % · 45 / 75 s · 450 px / 4 |
| Zangenmanöver (`launchWave`) | Welle ab `FLANK_WAVE_MIN` · mobile `FLANK_TYPES` ab `FLANK_MOBILE_MIN` · Anteil `FLANK_SHARE` (Hauptgruppe ≥ `FLANK_MAIN_MIN`) · Distanz/Versatz `FLANK_MIN_DIST`/`FLANK_OFFSET` | 6 · `scout`/`ifv`/`tank` ≥ 2 · 28 % (≥ 3) · 600 / 550 px |
| Zangenmanöver (Geometrie) | Achse `FLANK_FORWARD` · Rücken `FLANK_REAR_PUSH` · Artillerie `FLANK_ARTY_R` · Abwehr `FLANK_DEF_R` (`FLANK_DEF_BLDGS`) · Rand `FLANK_MARGIN` | 0,65 · 180 px · 900 px · 450 px · 160 px |
| Formationen (`pickFormation`) | Kolonne ab `FORM_COLUMN_DIST` · Linie im offenen Feld ab `FORM_LINE_FOES` Gegnern mit Streuung `FORM_LINE_SPREAD` | 1400 px · 4 · 220 px |
| Gruppen-Rückzug | Wertverhältnis / Mindestgegner / Strecke / Angriffssperre | 1,8 / 4 / 1400 px / 30 s |
| Expansion | FOB-Grenze Leicht/Normal/Schwer · Relais-Abstand · Flanken-FOB-Abstand | 3/5/7 · 1000 px · 1000 px |
| Zonen-FOB | Sperre nach Verlust (`ZONE_BAN`) · Suche bis Zonenradius + (`ZONE_REACH`) | 150 s · 900 px |
| Ausbildung | Warteschlange je Gebäude ab Geld (`QUEUE_RICH`): lang / sonst (`QUEUE_LONG`, `QUEUE_SHORT`) · Sparen Geld / Stahl (`SAVE_DEFICIT`, `SAVE_STEEL_DEFICIT`) · Stadt-Stahlschwelle (`CITY.ai.lowMetal`) | ab 900: 4 / 2 · 0,5 / 0,5 · 700 |
| LKW | Versorger ab Kampfeinheiten (`SUPPLY_FROM`) · Pendler je Außen-FOBs, höchstens (`PEND_PER`, `PEND_MAX`) · Soll-Lager Zonen-FOB / Hauptstadt / übrige BM·MUN·TS (`FOB_WANT`, Festung `FORT_WANT` dazu) | 15 · 2, 3 · 400·300·150 / 300·200·200 / 300·150·80 |
| Pendler am Werk (seit v5.70) | Werk als Quelle, wenn es höchstens so weit wie die beste FOB-Quelle × `WORK_SOURCE_NEAR` von der Bedarfs-FOB liegt (oder keine FOB Überschuss hat) | 0,5 |
| Pendler am Werk (seit v5.70) | KI-LKW je Werk höchstens `WORK_SOURCE_TRUCKS` | 1 |
| Pendler am Werk (seit v5.70) | Werk liefert, wenn Ausstoß ≥ `WORK_SOURCE_MIN_RATE` (Ware je s) oder Ausgangslager ≥ `SURPLUS_MIN` | 0,2 je s / 120 |
| Bedrohung | Reaktionsreichweite / FOB-Gefahrenradius | 900 px / 600 px |
| FOB-Fahrzeug | gleichzeitig (`FOBV_MAX`) / Aufbau-Nähe (`DEPLOY_REACH`) / Neuversuche (`FOBV_RETRY`) / Sperre fehlgeschlagener Orte (`BAD_TIME`) | 1 / 64 px / 3 / 240 s |
| Mauer | Abstand von der Hauptstadt / halbe Länge / Pause nach fertiger Linie (`WALL_RETRY`) | 4 / 3 Zellen (Tor aus 2 Feldern in der Mitte) / 110 s |
| Rückzug (Vorrat) | Einheiten unter diesem Vorratsanteil ziehen sich zurück | 20 % |
| Häuserkampf | Anteil der Infanterie in der Zone / Umkreis / Takt (`GARRISON_SHARE`, `GARRISON_RANGE`, `GARRISON_EVERY`) | 40 % / 500 px / 8 s |
| Häuserkampf II (seit v5.67) | Sturm: Takt / Umkreis / Stürmer je Besatzer (`STORM_EVERY`, `STORM_RANGE`, `STORM_RATIO`, Stacheldraht `STORM_WIRE`) | 8 s / 450 px / 2 (×1,5) |
| Häuserkampf II (seit v5.67) | mindestens (`STORM_MIN`) / höchstens (`STORM_MAX`) / auch Infanterie im Angriffsmarsch mit Ziel in der Zone (`STORM_MARCH`) | 3 / 8 / ja |
| Häuserkampf II (seit v5.67) | Ausbau: Takt / Reserve nach dem Preis (`HOUSE_WORK_EVERY`, `HOUSE_WORK_RESERVE`) / Reihenfolge (`HOUSE_WORK_ORDER`) | 10 s / 400 Geld / Sandsäcke, Stacheldraht, MG-Nest |
| Versorgungskisten | Takt / Umkreis / Holer gleichzeitig Leicht–Normal–Schwer (`CRATE_EVERY`, `CRATE_RANGE`, `difficulty.cratePickers`) | 6 s / 5500 px / 1–2–3 |
| F-22-Anteil an den Kampfflugzeugen (seit v5.83) | `CITY.ai.f22Share` | 0,4 |
| U-2 zur Aufklärung (seit v5.83) | höchstens gleichzeitig (`reconMax`) · ab Spielzeit (`reconFrom`, Leicht nie) · Takt der Flüge (`reconEvery`) | 1 · 600 s (Schwer 480 s) · 30 s |
| Kampfhubschrauber (`gunshipOps`) | Takt `GUN_EVERY` · Landung unter `GUN_HP`, Start ab `GUN_HP_BACK`, `GUN_FUEL` und `GUN_AMMO` · Mindestwert `GUN_MIN` · Radius `GUN_REACH` | 4 s · 50 % · 90 % · 90 % · 25 % · 200 · 0,45 |
| Kampfhubschrauber (`gunshipOps`, Sparen) | Abstand `GUN_AA_MARGIN` · Gebäude `GUN_HOME_R` · Nachsetzen `GUN_CHASE` · Sparen ab `GUN_SAVE_FROM` (`GUN_SAVE_MAX`/`PAUSE`/`COOLDOWN`) | 100 / 600 / 800 px · ab 600 s (90/150/60 s) |
| Heliports (Stadt-KI) | ab `CITY.ai.heliMoreFrom` je `heliStep` bis `heliMax` (Leicht/Normal/Schwer) · Lager `heliDepotBm` / `heliDepotTries` / `heliDepotRetry` | ab 12 je 4 bis 2/5/6 · 100 BM / 12 / 60 s |
| Luftschlag (`strikeTarget`) | Takt `STRIKE_EVERY` · Mindestwert `STRIKE_MIN` · Gruppe `STRIKE_CLUSTER_R` · Kontakt `STRIKE_CONTACT_R` × `STRIKE_CONTACT_MUL` | 20 s · 450 · 320 px · 500 px × 1,5 |
| Luftschlag (`strikeTarget`) | Abstand zur Flugabwehr `STRIKE_AA_MARGIN` ab Schaden `STRIKE_AA_DMG` · Luftziel-Schwelle `STRIKE_AIR_MIN` · FOBs der U-2 `RECON_FOBS` | 150 px ab 20 · 1000 · 2 |
| Flugzeuge (seit v5.03) | Fliegerhorst ab Arbeitsstätten (`CITY.ai.airportFrom`) · Suchradius (`airportReach`/`airportReachMax`) · Kerosin-Werke (`keroMax`) · Jets (`jets`) · Geld (`jetReserve`) | 14 · 60/80 · max 3 · 2/4/6 · 400 |
| Sparlogik („KI-Sparlogik“) | Mindestarmee (`JET_SAVE_MIN_ARMY`) · Zeitlimit/Pause/Kaufpause (`JET_SAVE_MAX`, `JET_SAVE_PAUSE`, `JET_SAVE_COOLDOWN`) · Bahn (`airportSaveMax`, `saveAllow`) | 10 · 120/180/60 s · 90 s, Kraftwerk |
| Stadt: Anschlusspflicht (Paket „Straßen“; Netz verlängern nur mit Baugebiet, offene Ausgänge auch ohne, Paket „Offenes Netz“) | Netz verlängern unter so vielen freien Anschlusszellen (`CITY.ai.linkSpare`) · Baumaterial-Polster (`linkBm`) | 6 / 200 BM |
| Stadt ohne Taschen | abgetrennte freie Fläche gilt als Tasche, wenn sie innerhalb von (`CITY.ai.passReach`) endet | 24 Zellen |
| Stadt: Anschlusspflicht (Paket „Straßen“; Netz verlängern nur mit Baugebiet, offene Ausgänge auch ohne, Paket „Offenes Netz“) | Versuche je Takt / Pause nach Fehlschlag (`linkTries`, `linkRetry`) · offene Ausgänge (`linkOutlets`) | 4, 120 s / 2 |
| Stadt: Einfuhr (Paket „Import“) | Straße zum Kartenrand, wenn kein Einfuhrpunkt erreicht (`aiEdge`) · Länge (`CITY.transport.connectMax`) | 30 Zellen |
| Stadt: Industriepark, Bau (Paket „Industriepark“) | ab `CITY.ai.stationFrom` je Schwierigkeit (leicht nie) · Werke mit Leistung vorher `stationWorks` · Geld über der Reserve `stationMoney` | 300 s normal, 240 s schwer · 2 · 100 |
| Stadt: Industriepark, Bau (Paket „Industriepark“) | Baumaterial nach dem Bau `stationBm` · Pause nach abgelehntem Befehl oder ohne Platz `stationRetry` | 200 BM · 120 s |
| Stadt: Industriepark, Platz und Anschluss | Gleiskette bis zum Kartenrand `railMax` · Zufahrt zum Lagernetz höchstens `parkLink` · Gewicht je Zelle Zufahrt `parkLinkCost` · Gewicht Abstand zum nächsten Werk `stationNear` | 40 Zellen · 12 · 2 · 1 |
| Stadt: zweiter Park | höchstens `stationMax` · Einfuhrmangel unter `importLow` (Anteil der Leistung) für `importWait` · Einfuhrskala ab `importScaleMin` · ausgelastet ab `stationBusy` (Anteil des Durchsatzes) | 2 · 0,7, 60 s · 0,9 · 0,9 |
| Stadt: Straßennetz (Paket „Straßennetz der KI“) | Wachstum nur vom Netz des Lagers (`CITY.ai.netRoads`) · längste Zufahrt einer Musterstraße (`roadLink`) · Überschuss: kein weiteres Werk über (`highStock`) | an · 12 Zellen · 2500 |
| Stadt: Spuren | überlastet ab Last ÷ Kapazität (`laneLoad`) · Takte in Folge (`laneTurns`) · Zellen je Takt (`laneStep`) · geprüfte Zellen je Takt (`laneTries`) | 1,0 · 2 · 2 · 12 |
| Stadt: Spuren | Baumaterial im Lager (`laneBm`) · Platz freihalten ab (`laneKeep`) · Pause ohne Platz (`laneRetry`) | 300 BM · 0,6 · 60 s |
| Stahl am Markt (Paket „Knappes Geld“) | Kauf nur bei offenem Stahlbedarf einer Ausbildung (`steelWait`) · Geld für Fahrzeug und Los · Lospreis höchstens `metalMaxPrice` × Grundpreis |
| Festung (seit v5.164) | Verteidigung außerhalb des Rings ab `FORT_CLEAR` 224 px · Hubschrauber vor Drohne · Stahldeckel für den Hubschrauber `CITY.ai.metalMaxPriceHeli` 2,0 |
| Turmbesatzung | Umkreis (`FORT_CREW_RANGE`) · Ausbildung höchstens alle (`FORT_CREW_EVERY`) · aufgeben nach (`FORT_CREW_GIVEUP`) | 800 px · 90 s · 60 s |
| Straßen räumen (Paket „Straßen“) | Takt (`ROAD_REPAIR_EVERY`) · kein Räumen bei sichtbaren Gegnern näher als (`ROAD_REPAIR_SAFE`) | 10 s / 400 px |
| Stellwerte der Armee-KI (Paket „KI-Zahlen in die Daten“) | Höhensuche: Punkte auf dem Kreis (`HIGH_SAMPLES`) · Zonen-FOB gilt bis `ZONE_FOB_R` + `ZONE_FOB_SLACK` · Haubitzen je Reihe (`ART_COLS`) · Verteilen an der Zone ab (`CLUMP_MIN`) Einheiten | 8 · 16 px · 3 · 2 |
| Stellwerte der Armee-KI (Paket „KI-Zahlen in die Daten“) | „draußen“ ab `GATHER_DIST` × `FIELD_MUL` · Kommandeur am Ziel bis `CMD_MOVE` × `CMD_ARRIVED` · Stahl-Lose vor einer Flugzeugbestellung (`JET_STEEL_LOTS`) | 2 · 0,5 · 10 |
| Stellwerte der Stadt-KI (Paket „KI-Zahlen in die Daten“) | Ausbau-Umkreis (`CITY.ai.growRing` × `territory.building`) · Ring × `ringWeight` + Abstand · Großbau-Versuche (`bigTries`) · Reihe an der Bahn (`airportRow`) | 4 · 100 · 8 · 2 Stellplätze, Tower |
| Stellwerte der Stadt-KI (Paket „KI-Zahlen in die Daten“) | Grundriss des Industrieparks `CITY.parkPlan` (9 × 5, Bahnhof in der Mitte, Gleis nach unten) · Fliegerhorst-Geometrie aus `CITY.air.runwayWidth` und `CITY.size.stand` | – |
| Hot Zone (Paket „KI-Hot-Zone“, Klassisch) | Kuppen-Anteil `HOT_HIGH_SHARE` · Verteidiger-Anteil/Min/Takt (`HOT_HOLD_SHARE`/`MIN`/`EVERY`) · Innenanteil `HOT_INSIDE_SHARE` · Verstreut (`HOT_SCATTER_FOES`/`DIST`) | 0,5 · 40 % / 2 / 6 s · 0,85 · 3 / 450 px |
| Bohrer (Paket „KI-Hot-Zone“, Normal & Schwer) | Max `DRILL_MAX` · Bau ab BM/Treibstoff (`DRILL_BM_MIN`/`FUEL_MIN`) · Startpuffer `DRILL_ACTIVATE_FUEL` · Extra-Soll `DRILL_WANT_FUEL` · Schutz (`DRILL_GUARD_R`/`MIN_GUARDS`/`CONTEST_RATIO`) | 1 · 250 / 80 · 90 · +100 · 600 px / 2 / 0,5 |
| Phalanx CIWS („KI-Phalanx und Feldstellungen“) | max. `PHALANX_MAX` · Trefferfenster `PHALANX_HIT_WINDOW` · Reserven Geld/BM/Mun (`PHALANX_MONEY_RESERVE`, `PHALANX_BM_RESERVE`, `PHALANX_MUN_RESERVE`) · Soll `+PHALANX_WANT_MUN` | 1 · 60 s · 1000 / 100 / 100 · +150 |
| Feldstellungen („KI-Phalanx und Feldstellungen“) | Baufz. Takt/Max/Länge/BM (`ENG_FIELD_EVERY`/`MAX`/`LEN`/`BM_MIN`) · FOB/Engpass (`ENG_FIELD_FOB_DIST`/`CHOKE_DIST`) · Sandsacklinie (`SANDBAG_LINE_INF`/`LEN`/`MAX`) | 15 s / 12 / 3 / 450 · 260 / 180 px · 2 / 3 / 12 |

Prüftest `test/literals.test.js` („js/ai: keine Spielwerte als Zahlenliterale“, ebenso für `js/game`): in `js/ai` sind außer 0, 1, 2 und 0,5 keine Zahlenliterale
erlaubt; Ausnahmen (Geometrie, Rechengenauigkeit, Sortierschlüssel) stehen begründet in `ALLOWED`.
