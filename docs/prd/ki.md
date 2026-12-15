# Frontline PRD – KI-Gegner

> Teil des PRD, Abschnitt §10 (Teil 1). Luft, Truppentransport und Stadt-KI: [ki-luft-stadt.md](ki-luft-stadt.md). Alle Stellwerte der KI (erzeugt aus den Daten): [ki-konstanten.md](ki-konstanten.md).
> Neue Regeln hier im passenden Unterabschnitt eintragen, die Version in [docs/changelog.md](../changelog.md).

## 10. KI-Gegner

### Grundsätze und Schwierigkeit

Im Modus **Eroberung** (bis zu drei KIs, jeder gegen jeden) ersetzt der Flaggenkampf die Angriffswelle auf die Zonenmitte; alles andere (Ausbau, Ausbildung, Logistik, Verteidigung) bleibt gleich.
Regeln: [eroberung.md](eroberung.md), Abschnitt „KI“.

Gleiche Regeln und Befehls-Schnittstelle wie der Spieler (Sonderrecht nur: Einkommensfaktor bei Leicht 0,8, sonst 1; die KI
ignoriert den Nebel bei der Zielwahl, Mörser brauchen aber Sicht).
Verhalten: FOB-Fahrzeuge gründen FOBs (eins zur Zeit, die KI spart darauf, außer bei Alarm an der Hauptstadt; es fährt zum Ziel und baut dort auf, ein gescheitertes Ziel ist 240 s gesperrt),
Baufahrzeug baut Verteidigung, Schützen bauen Mauern aus getragenem Baumaterial; **zuerst eine FOB in der Konfliktzone**,
dann Relais-FOBs auf dem Weg (1000 px Abstand) und Flanken-FOBs um die Zonen-FOB (Grenze je Schwierigkeit 3/5/7 FOBs);
gemischte Armee aus der Hauptstadt → Zone halten → Verteidigung (Mörser/Flak/Mauern) an vorderen FOBs.
Die Startarmee rückt sofort aus; ein Fünftel bleibt als Reserve an der Hauptstadt.

- **Schwierigkeit über Verhalten:** *Leicht*: langsame Denkschritte (3 s), hohe Angriffsschwelle, kein Späher, kein Konter-Mix, keine Überfälle, kein Rückzug, kein Wetter, Einkommen ×0,8.
  *Normal*: 2 s, Späher, Konter-Mix und Wetter.
  *Schwer*: 1 s, niedrigere Angriffsschwelle, dazu Überfälle und Gruppen-Rückzug; **kein Einkommensbonus mehr**.

### Strategieebene (Paket AISTR)

Über den Fachmodulen wählt die KI auf **Normal** ein Strategieziel (`js/ai/strategy.js`, Werte `STRAT_*` in `js/data/ai.js`, `STRAT_DIFFS`);
*Leicht* und *Schwer* spielen ohne Strategie wie vorher (Prüfsummen gleich; Schwer war mit Strategie in KI-gegen-KI-Messungen schwächer).
- **Ziele:** ausbauen (FOBs), Wirtschaft (Stadt), Forschung, Luft (Jets und Kampfhubschrauber), Angriff, verteidigen; es gilt immer genau eines.
- **Wahl:** alle `STRAT_EVERY` s (je Team versetzt) und sofort, wenn ein Alarm beginnt oder das Angriffsziel fällt.
  Punkte je Ziel aus Merkmalen der Lage (Alarm, Zone verloren, Stärke, fehlende FOBs, Kasse, Rückstand bei Forschung und Stadt,
  gesehene gegnerische Fahrzeuge gegen gesichtete Flugabwehr, Spielbeginn) mit Gewichten je Ziel.
  Ein Ziel gilt mindestens `STRAT_HOLD` s (Verteidigen ausgenommen); ein neues braucht `STRAT_MARGIN` mehr Punkte.
- **Wirkung über Prioritäten** (Faktor je Bereich, Standard 1): Das Ziel verschiebt vorhandene Schwellen, schaltet aber nichts ab.
  Angriff senkt die Wellenschwelle und die Reserve, Verteidigen hebt beide und baut die Festung früher,
  Ausbauen erlaubt eine FOB mehr, Wirtschaft beschleunigt die Stadt-KI und bildet sparsamer aus,
  Forschung beginnt früher mit kleinerer Reserve, Luft spart früher und länger auf Kampfhubschrauber und Jets.
- **Wellenziel FOB (Klassisch):** Im Ziel Angriff darf eine Welle eine gesehene gegnerische FOB nahe der Zone angreifen (nie die Hauptstadt),
  wenn die KI die Zone mit Überzahl hält; es rückt nur ein Teil der freien Einheiten aus, höchstens alle `STRAT_FOB_EVERY` s (`STRAT_FOB_*`);
  sonst bleibt die Zone das Wellenziel. In der Eroberung wählt `flagTarget` die Flaggen.
- **Sicht:** Die Strategie nutzt nur, was die KI ohnehin weiß (eigene Lage, gesehene Gegner, gesehene FOBs und Flugabwehr, Zone, Flaggen, Spielzeit).
- **Spielstand und Replay:** Ziel, Angriffsziel und Prioritäten stehen im Spielstand und in der Prüfsumme der Aufzeichnung;
  ältere Stände beginnen mit dem Startziel. Der Spieler sieht das Ziel der KI nicht.

### Persönlichkeiten (Paket STYLE)

Jede KI mit Strategieebene (heute *Normal*; *Schwer* war mit Strategie in Duellen nicht stärker und bleibt ohne)
bekommt zu Partiebeginn eine von sechs Persönlichkeiten (`STYLE_KEYS`, Werte `STYLE_*` in `js/data/ai.js`),
gezogen mit dem Zufall des Spiels: je Seed gleich, unabhängig von der Schwierigkeit. Der Spieler sieht sie nicht.
- **Gewichtssatz:** Eine Persönlichkeit ersetzt einzelne Gewichte und Faktoren der Ziele (Profil `default` aus AISTR) und legt Faktoren
  fest, die in jedem Ziel gelten (`all`); keine eigene Logik je Persönlichkeit.
- **Aggressor** greift früh und oft an (Wellenschwelle niedriger, kleine Reserve), **Verteidiger** wartet mit großer Reserve, baut die
  Festung früh und erforscht zuerst Flugabwehr und Mörser, **Ökonom** baut vor allem die Stadt aus und bildet sparsamer aus,
  **Technologe** forscht früh und mit kleiner Reserve, **Luftwaffe** erforscht zuerst Hubschrauber und Jets und hält doppelt so viele
  Kampfhubschrauber und Jets (`fleet`), **Opportunist** baut mehr FOBs und greift an, sobald er überlegen ist.
- **Spielstand und Replay:** Die Persönlichkeit steht im Spielstand, in der Prüfsumme und im Start der Aufzeichnung; ältere Stände
  spielen mit `default`. Leicht hat keine Strategie und zieht keine Persönlichkeit.

### Bauen: FOBs, Verteidigung, Festung, Brücken

- **Zonen-FOB-Verteidigung:** Mörser und Flugabwehr der Zonen-FOB setzt die KI zur Gegnerseite hin (andere FOBs wie bisher zur Zone hin;
  in der Eroberung zur fernen Seite der Zone, [eroberung.md](eroberung.md)); die Zonen-FOB bekommt zwei Mörser statt einem.
- **Phalanx CIWS (Normal und Schwer, Paket „KI-Phalanx und Feldstellungen“, `buildPhalanx` in `js/ai/army/build.js`):** Die KI baut
  höchstens `PHALANX_MAX` (1) Phalanx an der Zonen-FOB (oder an der Hauptstadt bei Granaten-/Lufttreffern) und nur dann, wenn
  (a) gegnerisches Steilfeuer (`PHALANX_THREAT_UNITS`: `pzh`, `mlrs`, `mortarteam`, `gunship`; `PHALANX_THREAT_BLDGS`: `mortar`/Mörserturm,
  gemerkt `AIR_MEMORY` s) gesichtet wurde bzw. die FOB kürzlich Granaten- oder Lufttreffer abbekam (`PHALANX_HIT_WINDOW` 60 s, `lastShellHit`
  oder feindliche Granate im Anflug) und (b) die Kasse mindestens Preis + `PHALANX_MONEY_RESERVE` (1000) sowie das zahlende FOB-Lager
  mindestens Preis + `PHALANX_BM_RESERVE` (100) BM und Preis + `PHALANX_MUN_RESERVE` (100) Munition halten. Eine FOB mit Phalanx fordert
  `PHALANX_WANT_MUN` (150) zusätzliche Munition über Pendler an. Tests: `test/ai-phalanx-feldstellungen.test.js`.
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
- **Straßen:** Schutt ihrer eigenen Straßen räumt die KI mit einem freien Baufahrzeug (alle 10 s, der Schutt nächst der Hauptstadt zuerst, nicht in der Nähe sichtbarer Gegner).
  Sie beschießt selbst keine Straßen und reißt keine gegnerischen ab.

### Ausbildung und Armeemischung

- **Ausbildungsreihenfolge (seit Paket „Balance-Preise“, erweitert in „KI-Panzer und Stahl“):** Nach dem Defizit kommt der wichtigste Typ dran.
  Fehlt nur das Geld, spart sie ab `SAVE_DEFICIT` (0,5) auf den Typ mit dem größten Defizit.
  Fehlt bei einem stahlpflichtigen Typ mit Defizit über `SAVE_STEEL_DEFICIT` (0,5) der Stahl im Stadtlager (`CITY.metalCost`), hält die KI den Stahl zurück
  und meldet den Bedarf für den Markt (`cityMem.steelWant`), statt ihn für günstigere Fahrzeuge auszugeben; Infanterie ohne Stahlkosten bildet weiter aus.
  Die Stadt-KI erweitert Stahlwerke proaktiver (`CITY.ai.lowMetal` 700 statt 300).
  Gemessen (25 min KI gegen KI, Seeds 3 & 7, Klassisch Normal/Schwer & Eroberung Normal, 12 Teams, vorher → nachher):
  ausgebildete Kampfpanzer 10 → 31 (0,8 → 2,6 je Team; 9/12 statt 5/12 Teams mit Panzern),
  stahlbedingte Ausbildungs-Fehlschläge 1858 → 246 (−87 %, 0 bei Kampfeinheiten in `produce()`), mittlerer Stahlbestand 525 → 560.
  Tests: `test/ai-panzer-stahl.test.js`.
- **Konter-Mix:** Sieht die KI mindestens 8 gegnerische Kampfeinheiten am Boden, verschiebt sie die Grundmischung (50 % Schützen, 20 % PAK, 20 % Schützenpanzer, 10 % Panzer):
  viele Gepanzerte → mehr PAK und Panzer, viel Infanterie → mehr Schützen und Schützenpanzer (jede Sorte mindestens 5 %).
  Seit Paket „KI-Panzer und Stahl“ gewichtet `counterBase()` das Verhältnis aus gepanzerten Gegnern und Infanterie nach **Geldwert** statt Kopfzahl,
  damit kostenlose Nachschub-Schützen den Panzeranteil nicht zerdrücken; in `counterMix()` bleibt zudem mindestens `TANK_MIN_SHARE` (10 %) der Gesamtmischung
  für Kampfpanzer geschützt (aus dem Rest der Grundmischung, Sonderziele bleiben unverändert).
- **Stahl am Markt (Paket „Knappes Geld“):** Die KI kauft Stahl nur,
  wenn eine Ausbildung in den letzten `CITY.ai.steelWait` (40) s am fehlenden Stahl scheiterte (Bedarf, gemerkt in `cityMem.steelWant`, Fahrzeuge mit Stahlkosten wie Panzer und Schützenpanzer),
  und nur, solange Geld für Fahrzeug und Los reicht und der Lospreis höchstens `metalMaxPrice` (1,3) × Grundpreis beträgt.
  Fehlt der Stahl für den Festungs-Hubschrauber, gilt dafür der höhere Deckel `metalMaxPriceHeli` (2,0);
  bis er da ist, spart die KI den Stahl (Trucks und Ingenieure können ihn vorher verbrauchen) und baut keine Drohne, die denselben Heliport-Platz belegen würde.
  Späher, Drohnen und FPV bestellen ohne Stahlkauf (nur eigener Stahl).
- **Situativ gebaut:** Bagger, Brückenleger und C-130 baut die KI nur situativ (siehe „Truppentransport“ in [ki-luft-stadt.md](ki-luft-stadt.md) und „Pioniertechnik und Straßenkrieg“).
  Flak, SAM und Scharfschützen baut sie (siehe Luftabwehr und Scharfschützen).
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
- **Keine Su-27:** Die KI baut die Su-27 (Paket „Su-27“, §6) nicht, auch nicht, wenn Geld übrig ist; sie kauft weiterhin nur F-16, F-22 und A-10.
- **Bewusst nicht genutzt (Paket „KI-Einheiten“, gemessen):** Bagger (die nächste Stelle, deren Abriss den Weg zu einer gegnerischen Lagerhalle
  trennt, lag über 5000 px hinter der eigenen Front; mit 48 px/s kam er nie an), Brückenleger (in KI-Partien bricht keine Brücke, zerstörte baut
  das Baufahrzeug wieder auf), C-130 mit Fallschirmjägern (3000 Geld und 380 Stahl ohne Ladung; das Geld der KI blieb unter 1700, Sparen
  darauf ließe die Armee verhungern wie beim Kampfhubschrauber).
- **Forschung** (wenn eingeschaltet): ab 150 s (Leicht 240 s, Schwer 90 s) zuerst auf die nächste gesperrte Einheit aus `UNLOCK_ORDER` hin (Vorgänger im Strang zuerst),
  sonst Stufe für Stufe durch den Baum, in jeder Stufe die Stränge nach `UPGRADES`,
  nur aus Überschuss (400 Geld Reserve, Leicht 800) und mit höchstens einer wartenden Forschung (§7 „Forschung“).
  Gesperrte Einheiten (Paket „Einheiten erforschen“) bestellt sie nie und spart nicht auf sie (`unitOk`, `pickProducer`).
  Ihr Anteil an der Mischung (`MIX`) bleibt stehen: die freien Sorten wachsen nur bis zu ihrem eigenen Anteil, der Rest des Geldes bleibt für Stadt und Forschung.
  Ohne diese Regel füllte billige Infanterie den Anteil der Panzer (Seed 3, 10 min: 121 statt 43 Einheiten), band Einwohner, und die Stadt stockte.
  Den Fliegerhorst baut die Stadt-KI erst, wenn F-16 oder Su-27 erforscht sind oder gerade erforscht werden (`unitSoon`).
  Gemessen (30 min, Eroberung, Seeds 1 Normal, 7 Schwer, 42 Leicht): Kampfpanzer kommen etwa gleich früh (14–21 min), Schützenpanzer auf Normal und Schwer früher,
  auf Leicht später (9–11 statt 1–2 min); die erste F-16 erst nach 23–28 min statt 8–16 min, F-22 in 30 min keine.
- **Forschungs-Fähigkeiten (Paket „KI-Fähigkeiten“, Normal und Schwer, `useAbilities` / `popSmoke` in `js/ai/army/combat.js`):**
  Ist **Nebelwerfer** (`log5`, `smoke`) erforscht, zünden bereite Bodenfahrzeuge (`SMOKE_VEH_TYPES`: `tank`, `ifv`, `pzh`, `gepard`, `sam`) und fliegende Hubschrauber
  bei aktivem Beschuss (`SMOKE_HIT_WINDOW` 4 s) unter `SMOKE_HP` (75 %), beim Gruppen-Rückzug (`fallBack`) oder im Nahkontakt mit mindestens `SMOKE_HEAVY_FOES` (3) bewaffneten Gegnern
  innerhalb `SMOKE_CLOSE_R` (420 px) Nebel (`{ type: 'smoke' }`), schwerstbeschädigte zuerst; überlappende eigene Wolken innerhalb `RESEARCH.smoke.r` werden vermieden.
  Ist **Minenleger** (`log7`, `mines`) erforscht, legen untätige, bereite Baufahrzeuge nahe einer vorderen FOB (`ENG_MINE_FOB_R` 650 px) oder einer Straßenzufahrt Richtung Zone/Gegner
  (`ENG_MINE_ROAD_R` 120 px) abseits der Hauptstadt (`ENG_MINE_HOME_CLEAR` 360 px, nicht im Korridor) und bestehender eigener Minen (`ENG_MINE_SPACE` 80 px)
  alle `ENG_MINE_EVERY` (15 s) Forschungs-Minen (`{ type: 'mine' }`) bis `RESEARCH.mine.max`.
  Tests: `test/ai-faehigkeiten.test.js`.

### Logistik

**Logistik:** Pendler-LKW bringen Baumaterial, Munition und Treibstoff aus der Hauptstadt zu den vorderen FOBs, ein Versorger-LKW folgt der Armee; Einheiten ohne Munition ziehen sich zurück.
Pendler holen auch am **eigenen Werk mit Ausgangslager** (§15 „Werkslager“) ab,
wenn keine FOB Überschuss hat oder das Werk höchstens `WORK_SOURCE_NEAR` (0,5) so weit von der Bedarfsfront liegt wie die beste FOB-Quelle; höchstens `WORK_SOURCE_TRUCKS` (1) KI-LKW je Werk,
nie für die Hauptstadt.
Ein Werk ist nur Quelle, wenn es gerade liefert: Ausstoß je s mindestens `WORK_SOURCE_MIN_RATE` (0,2 Ware je s, Merker `c.workOut` am Anker) oder Ausgangslager mindestens `SURPLUS_MIN`;
eine laufende Route ab Werk endet nach `ROUTE_HOLD`, wenn das Werk nicht mehr liefert und der LKW nicht über 50 geladen hat.

- **Versorgungskisten:** Alle 6 s (nach den Angriffsbefehlen) schickt die KI freie Soldaten (untätig oder auf dem Weg zum Sammelpunkt,
  nicht in Häusern oder beim Überfall) zu Kisten aus ihrem Lagebild (§7) im Umkreis von 5500 px; Soldaten in der Zone gelten als 800 px weiter weg (sie verdienen dort Geld).
  Kisten mit sichtbaren Gegnern in der Nähe lässt sie liegen.
  Gleichzeitig holen oder tragen Leicht 1, Normal 2, Schwer 3 Soldaten.
  Kistenträger zählen nicht zur Armee.

### Angriff und Gefecht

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
- **Formation (Paket „KI-Manöver und Flanken“):** Die KI wählt kontextabhängig alle drei Formationen (§8): **Kolonne** (`column`) für lange
  unbedrängte Anmärsche (ab `FORM_COLUMN_DIST` 1400 px), Rückzüge, Nachziehen zum Sammelpunkt und Flanken-Anmärsche; **Keil** (`wedge`) für
  Durchbrüche in verteidigte Stellungen; **Linie** (`line`) für Verteidigungsperimeter (FOB-Verteidigung, Zonenring), Flanken-Einbrüche und
  offene Gefechte gegen breite gegnerische Linien (ab `FORM_LINE_FOES` 4 Gegnern mit Streuung `FORM_LINE_SPREAD` 220 px oder Artillerie).
- **Gruppen-Rückzug:** Steht eine Gruppe im Feuer (mindestens 4 Gegner sichtbar) und ist der Wert der Gegner mindestens 1,8-mal so hoch wie der der eigenen Einheiten dort,
  zieht die ganze Gruppe 1400 px Richtung Basis ab (nicht bei Angriff auf die Basis).
  30 s lang gibt die KI danach keine Angriffsbefehle, damit sich die Gruppe sammelt; ein laufender Überfall wird abgebrochen.
  Einheiten werden im Spiel nicht geheilt, der Rückzug rettet sie also nur vor dem Tod.
- **HP-Rückzug (Paket „KI-Einheiten-Mikro“, `retreat()`):** Außer bei Basis-Alarm ziehen schwer beschädigte teure Fahrzeuge
  (`RETREAT_HP_VEH`: `tank`, `pzh`, `mlrs`, `gepard`, `ifv` unter `RETREAT_HP` 35 % HP) zum nächsten Bergepanzer bzw. zur Fabrikhalle
  (Fallback FOB) ab, an der Fabrikhalle auf einen freien Platz der Werkstatt (Befehl `workshop`, sonst in die Nähe),
  und kehren erst ab `RETREAT_HP_BACK` (75 % HP) zurück; verwundete Infanterie (< `RETREAT_INF_HP` 35 % HP) zieht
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
- **Pioniere (nicht auf Leicht, Paket K4, repariert in „KI-Pioniere reparieren“):** Ab `SAPPER_ARMY` 12 Kampfeinheiten bildet die KI in der Kaserne höchstens `SAPPER_MAX` 2 Pioniere aus,
  nur mit `SAPPER_MONEY` 800 Geld danach.
  Jeder nicht einquartierte Pionier (`!u.house`), der untätig ist, keine Mine räumt und weniger als `BALANCE.sapper.maxMines` Minen liegen hat,
  bekommt alle `MINE_EVERY` 15 s einen Befehl `layMine` auf eine zahlbare Stelle (`payerFor`) im Bauradius der vordersten versorgten FOB Richtung Zone bzw. Gegner
  (`MINE_FROM` 0,3 bis `MINE_TO` 0,85 des Bauradius, seitliche Streuung `MINE_SPREAD` 60 px).
  Straßen und Feldwege höchstens `MINE_ROAD` 60 px davon haben Vorrang; keine Mine näher als `MINE_BLDG` 50 px an eigenen Gebäuden oder dicht auf eigenen Minen.
  Pioniere mit offenen Minen, beim Räumen sowie mindestens ein Reserve-Pionier bleiben aus Frontalwellen (`army`, `conquestArmy`), Häuserbesetzung, Haussturm und Kistensuche heraus.
  Sind gegnerische Pionier-Minen sichtbar (`mineVisible`) und stehen keine sichtbaren bewaffneten Gegner näher als `MINE_SWEEP_SAFE` 300 px,
  schickt die KI alle `MINE_SWEEP_EVERY` 4 s einen freien Pionier bis in `clearRange` zum Räumen.
- **Kommandeur:** zieht nie mit der Welle, sondern steht 220 px hinter dem Schwerpunkt der Armee draußen (Richtung Hauptstadt;
  in der Eroberung Schwerpunkt der größten Kampfgruppe `mainCluster` mit `CLUSTER_R` 650 px, Paket „KI-Eroberung bündeln“),
  damit seine Aura wirkt; ohne Armee draußen wartet er am Sammelpunkt.
  Ebenso folgen Begleiter (`escort`) und Versorger (`manageVersorger`) in der Eroberung der größten Kampfgruppe.
  Sind sichtbare bewaffnete Gegner näher als 450 px, weicht er zur Hauptstadt aus.
  Fällt er, bildet die KI ab 90 s Spielzeit einen neuen aus, sobald danach noch 300 Geld übrig bleiben.
  Er holt keine Kisten und besetzt keine Häuser.
- **Häuserkampf:** Bis zu 40 % der Infanterie in der Zone besetzen Häuser in der Nähe und halten sie (§7).
  Sie stürmt besetzte gegnerische Häuser in der Zone (seit „KI stürmt Häuser wirklich“ auch mit Infanterie,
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

### Aufklärung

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
- **Wetter** (Normal und Schwer): Bei schlechter Sicht (unter 90 %, also Regen oder Schnee) bildet die KI den Späher schon ab 90 s Spielzeit und 5 Kampfeinheiten aus.

### Eroberung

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

### KI-Konstanten

Alle Stellwerte der KI mit Wert und Bedeutung stehen erzeugt in [ki-konstanten.md](ki-konstanten.md): Armee-KI (`js/data/ai.js`),
Stadt-KI (`CITY.ai` in `js/data/city.js`) und je Schwierigkeit (`BALANCE.difficulty` in `js/data/balance.js`).
Neue Werte dort nicht von Hand eintragen, sondern mit Kommentar in die Datendatei schreiben und `npm run docs` ausführen.

Prüftest `test/literals.test.js` („js/ai: keine Spielwerte als Zahlenliterale“, ebenso für `js/game`): in `js/ai` sind außer 0, 1, 2 und 0,5 keine Zahlenliterale
erlaubt; Ausnahmen (Geometrie, Rechengenauigkeit, Sortierschlüssel) stehen begründet in `ALLOWED`.
