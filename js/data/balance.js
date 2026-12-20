// Alle globalen Spielzahlen. Einheiten: units.js, Gebäude: buildings.js, KI: ai.js, Kartengenerator: mapgen.js (alle in js/data/). Wegweiser: docs/wo-aendern.md.
//
// Inhalt (Suche nach dem Schlüssel):
//   QUICK            Schnelleinstellungen: die Werte, die man am häufigsten ändert (gleich hier oben)
//   Partie und Sieg  map, tickRate, winPoints, pointInterval
//   Geld             startRes, walletMax, bounty, zone, conquest, hot, crates
//   Einheiten        slotCap, startUnits, reinforce, queueMax, trainSlots, fuelSlowMul, leash, scanInterval
//   FOB und Bauen    fob, construction, demolishRefund
//   Logistik         logistics, shortageWarn, baseAttackWarn
//   KI-Schwierigkeit difficulty (weitere KI-Werte: ai.js)
//   Kampf, Gelände   height, slope, airFire, sightHeight, fogInterval, stealth, garrison, fortress, commander, formation, jets
//   Wetter, Technik  weather, river (Forschung: js/data/research.js)
//   Nur Optik        scars, animals, effects, graphics, detail3d, townWarm3d, roadBuild, shadows3d, lights3d, wrecks3d, gloss3d, water3d, ruin3d
//   Bewegung, Sicht  move, path (Wegsuche), fog, formation, scanStagger, spawnRing, shellSpeed, combat, notify (Meldedauern)
//   Startmenü        menuDefaults
//   Replays          replay (Prüfsummen, Dateiendung)
//   Texte, Farben    resNames, teamNames, teamColors

// == SCHNELLEINSTELLUNGEN ==
// Hier ändern; BALANCE unten liest diese Werte. Danach PRD und Hilfetexte (js/ui/helptext.js, js/ui/menu/start-html.js) anpassen (CLAUDE.md, Regel 7).
export const QUICK = {
  unitLimit: 300, // Einheitenlimit in Plätzen je Team (Soldat, LKW, Hubschrauber 1, SPz 3, KPz 5, Flak/SAM 2: `slots` in units.js)
  startMoney: 800, // Startgeld (die Kasse bleibt von Runde zu Runde, höchstens walletMax)
  walletMax: 5000, // Obergrenze der Kasse, die von Runde zu Runde bleibt
  moneyPerUnitZone: 0.4, // Geld je Sekunde und eigene Einheit in der Konfliktzone
  moneyPerUnitHot: 0.8, // Geld je Sekunde und Einheit in der Hot Zone (statt moneyPerUnitZone, nicht zusätzlich)
  moneyPerCrate: 1, // Geld je Sekunde und eingelagerte Versorgungskiste
  winPoints: 100, // Siegpunkte (Standard; im Startmenü 25, 50 oder 100)
  pointEvery: 30, // Sekunden Zonenkontrolle je Siegpunkt
  maxFobs: 10, // FOBs je Team, mit Hauptstadt
  fobStartStock: 0.2, // Anteil des Lagers je Sorte (storeCap), mit dem eine aufgebaute FOB startet (FOB-Fahrzeug, units.js fobTruck)
  storeCap: 3000, // Lager je Sorte (Baumaterial, Munition, Treibstoff) und vordere FOB
  capitalCap: 100000, // Lager je Sorte der Hauptstadt (mit Stadt füllen es die Werke bis hierhin; ohne Stadt wird es immer wieder aufgefüllt)
  truckLoad: 400, // Ladung eines LKW (Summe aller Sorten)
  trainSlots: 2, // so viele Einheiten bildet die Hauptstadt gleichzeitig aus
  queueMax: 10, // Länge der Ausbildungs-Warteschlange (bezahlt wird erst beim Start eines Eintrags)
  reinforceEvery: 6, // Sekunden je kostenloser Schütze, solange weniger als reinforce.soldierMin Soldaten leben
  // Startarmee: 2 Kampfpanzer (10 Plätze), 3 Schützenpanzer (9), 3 LKW und 1 Baufahrzeug (4), 29 Soldaten (22 Schützen, 7 Panzerabwehr) = 52 Plätze;
  // dazu der Kommandeur (0 Plätze, hinten an der Hauptstadt)
  startUnits: ['truck', 'truck', 'truck', 'engineer', 'tank', 'tank', 'ifv', 'ifv', 'ifv', ...Array(22).fill('rifleman'), ...Array(7).fill('at'), 'commander'],
};

export const BALANCE = {
  // Kartengröße (px). Seit v5.14 11072 statt 9024: die Konfliktzone (zone.r) bleibt gleich groß und sitzt in der Mitte, rundum
  // kommen 1024 px (16 Stadtzellen) dazu, so liegt der Fluss doppelt so weit von der Hauptstadt (Platz für die Stadt).
  // Bedingungen: Vielfaches von 128 plus 64 (Kartenmitte auf einer Stadtzellenmitte, Zonenstraßen genau auf Zellreihen) und von
  // RELIEF.res (64, Höhenraster). Ältere gespeicherte Karten mit kleinerer Größe werden beim Laden mittig eingesetzt (mapdata.js).
  map: { width: 11072, height: 11072, tile: 32 },
  tickRate: 20, // Simulationsschritte/s
  winPoints: QUICK.winPoints,
  // Geld für Abschüsse und Bauten (Anteil am Geldpreis der Einheit bzw. am Baumaterialpreis des Gebäudes)
  bounty: { inf: 0.25, vehicle: 0.6, building: 0.2, built: 0.2, notify: 100 },
  walletMax: QUICK.walletMax, // Obergrenze der Kasse, die von Runde zu Runde bleibt
  // Match-Start (docs/prd/konto.md): Gültigkeit eines Tokens in Tagen ab Ausgabe; Spiegel FL_MATCH_TOKEN_DAYS in api/lib/match.php
  match: { tokenDays: 7 },
  pointInterval: QUICK.pointEvery,
  startRes: { money: QUICK.startMoney }, // Startgeld; die Hauptstadt hat unendlich Baumaterial, Munition und Treibstoff
  // Einheitenlimit in Plätzen je Team: Soldat/LKW/Baufahrzeug/Hubschrauber 1, Schützenpanzer 3, Kampfpanzer 5, Flak und SAM 2 (`slots` in units.js)
  slotCap: QUICK.unitLimit,
  startUnits: QUICK.startUnits,
  // Startaufstellung nach Truppengattung getrennt um die Hauptstadt. angle = Grad von der Richtung zur Kartenmitte (0 = vorn,
  // 90 = links, 180 = hinten), dist = Abstand des Ankerpunkts zur FOB-Mitte (px), gap = Lücke zwischen den Einheiten (px).
  // Eine Gattung füllt von ihrem Ankerpunkt aus die nächsten freien Plätze; Typen ohne Gruppe nehmen `fallback`.
  startLayout: {
    maxDist: 700, // weiter als so viele px von der FOB-Mitte wird nichts aufgestellt
    minDist: 60, // näher als so viele px an der FOB-Mitte wird nichts aufgestellt (die FOB-Mitte liegt im Gebäude)
    step: 12, // Rastergröße der Startplätze (px)
    groups: [
      { types: ['tank', 'ifv'], angle: 0, dist: 330, gap: 26 }, // Panzer vorn
      { types: ['rifleman', 'sniper'], angle: 60, dist: 300, gap: 14 }, // Schützen links
      { types: ['at'], angle: -60, dist: 300, gap: 14 }, // Panzerabwehr rechts
      { types: ['truck', 'engineer', 'fobTruck'], angle: 180, dist: 330, gap: 24 }, // Versorgung hinten
      { types: ['flak', 'sam'], angle: -130, dist: 330, gap: 26 }, // Luftabwehr hinten rechts
      { types: ['littlebird', 'transporter', 'gunship'], angle: 130, dist: 380, gap: 40 }, // Hubschrauber hinten links
      { types: ['commander'], angle: 180, dist: 130, gap: 10 }, // Kommandeur dicht hinter der FOB
    ],
    fallback: { angle: 0, dist: 200, gap: 14 },
  },
  // Geld je Sekunde und lebende eigene Einheit in der Konfliktzone (auch umkämpft, ohne Deckel)
  // zone.r: Radius des Kreises der klassischen Zone (px). In der Eroberung ist die Zone ein Quadrat mit dieser halben Kante (conquest.half).
  zone: { r: 3300, unitIncome: QUICK.moneyPerUnitZone },
  // Eroberung (seit dem Paket „Eroberung“, docs/prd/eroberung.md): 2 bis 4 Spieler, jeder gegen jeden. Die Konfliktzone ist ein Quadrat
  // aus grid × grid gleich großen Flaggengebieten, die Karte außerhalb ist in Viertel geteilt (je Startecke eines, für Fremde gesperrt).
  conquest: {
    half: 3300, // halbe Kantenlänge der quadratischen Konfliktzone (px); gleich zone.r, damit Stadt und Hot Zone ganz darin liegen
    grid: 4, // Gebiete je Kante (4 × 4 = 16 Flaggen A bis P)
    capTime: 20, // Sekunden, um eine Flagge bei 1 Einheit Vorsprung zu neutralisieren bzw. danach einzunehmen
    capMaxMul: 3, // Tempo der Einnahme = Vorsprung in Einheiten (2 Einheiten = 2 ×), höchstens so vielfach schneller
    flagIncome: 1.5, // Geld je Sekunde und gehaltener Flagge (kleines Zusatzeinkommen, vor dem Einkommensfaktor der KI)
    ticketMul: 3, // Start-Tickets ohne eigene Angabe (Tests, alte Stände) = Siegpunkte × ticketMul
    ticketChoices: [75, 150, 300, 1000], // Auswahl der Start-Tickets im Startmenü (1000 für lange Partien)
    ticketDefault: 300, // Vorauswahl im Startmenü
    tickEvery: 10, // Sekunden je Ticket-Takt
    behindLoss: 1, // Ticket-Verlust je Takt für Teams mit weniger Flaggen als an der Spitze
    noFlagLoss: 1, // zusätzlicher Ticket-Verlust je Takt, wenn ein Team gar keine Flagge hält (und ein anderes eine hält)
    lockGrace: 300, // so viele Sekunden ohne Flagge (während ein anderes Team eine hält), dann fällt die Sperre des eigenen Viertels für den Rest der Partie
    spawnMin: 0.4, // Anteil von spawnRing, ab dem Einheiten erscheinen (nicht direkt am Mast)
    spawnRing: 90, // Einheiten erscheinen zwischen spawnMin (40 %) und 100 % dieses Umkreises um den Flaggenmast (px)
    flagRing: 120, // Freiraum um den Flaggenmast (px, Kartenbau); der Sockel am Mast ist ein Drittel davon (nur Darstellung). Das Gebiet (Quadrat) zeigt die Bodenlinie
    slotCap: { 2: 500, 3: 500, 4: 500 }, // Einheitenlimit je Team nach Spielerzahl (klassisch QUICK.unitLimit); viele Einheiten kosten Bildrate
    reinforce: false, // kostenloser Soldaten-Nachschub der Hauptstadt (BALANCE.reinforce): in der Eroberung aus, Truppen kosten immer Geld
    names: 'ABCDEFGHIJKLMNOP', // Buchstaben der Flaggen, zeilenweise von links oben
    // Feste und eigene Karten (Paket „Feste Karten“): Flaggen frei gesetzt, Gebiet ein Kreis um den Mast statt des 4 × 4-Rasters
    mapFlagR: 520, // Halbmesser des Flaggengebiets (px), wenn die Karte keinen eigenen angibt
    mapFlagRange: [250, 1000], // kleinster und größter erlaubter Halbmesser eines Flaggengebiets (px)
    mapFlagGap: 120, // so viel Abstand (px) halten zwei Flaggengebiete mindestens voneinander (Prüfung im Editor)
  },
  // Hot Zone: kleiner Kreis in der Konfliktzone, wandert zufällig oder zu aktiven Bohrern.
  // Einheiten darin bringen statt unitIncome das Doppelte (unitIncome = 2 × zone.unitIncome, nicht zusätzlich).
  // drillMinFuel = Mindestvorrat der FOB, um einen Bohrer zu starten; arrive = so nah (px) am Wanderziel sucht sich die Hot Zone ein neues
  hot: { r: 300, speed: 40, wanderSpeed: 40 / 3, unitIncome: QUICK.moneyPerUnitHot, wanderMin: 25, wanderMax: 45, drillMinFuel: 10, arrive: 8 },
  // Bauradien eigener FOBs dürfen sich nicht überlappen (minDistOwn = 2 × buildRadius); höchstens 10 FOBs mit der Hauptstadt
  // startStock: eine neue FOB (aufgebautes FOB-Fahrzeug) hat sofort diesen Anteil von storeCap je Sorte im Lager;
  // deploySnap: ist die Stelle des Fahrzeugs blockiert (Baum, Haus), baut es bis so viele px daneben auf
  // capitalRadius (Paket „Hauptstadtradius“): Bau- und Sichtradius der Hauptstadt (größer als bei einer vorderen FOB)
  fob: { buildRadius: 450, capitalRadius: 1000, minDistOwn: 900, minDistEnemy: 700, max: QUICK.maxFobs, startStock: QUICK.fobStartStock, deploySnap: 128 },
  queueMax: QUICK.queueMax,
  trainSlots: QUICK.trainSlots, // Ausbildungsplätze der Hauptstadt: so viele Einträge der Warteschlange werden gleichzeitig ausgebildet
  baseAttackWarn: 20, // s zwischen zwei Meldungen „Basis wird angegriffen“
  shortageWarn: 20, // s zwischen zwei Meldungen je Sorte und Team
  // Straßen der Karte (Stadtraster und Feldwege): Bodenfahrzeuge fahren darauf schneller; abseits verbrauchen sie mehr Treibstoff
  roads: { speedMul: 1.35, offroadFuel: 1.15, defaultWidth: 40 }, // defaultWidth: Breite (px) einer Kartenstraße ohne eigene Angabe, für „auf der Straße“
  // Bagger (seit v5.35): Sekunden Arbeit je Stadtzelle beim Baggern und Abstand (px) zur Zellmitte, ab dem er arbeitet
  excavator: { digTime: 6, reach: 54 },
  fuelSlowMul: 0.25, // Tempo von Fahrzeugen ohne Treibstoff
  // Soldaten-Nachschub (§12): kostenloser Schütze an der Hauptstadt alle `interval` s, solange weniger als `soldierMin` Infanterie lebt
  reinforce: { interval: QUICK.reinforceEvery, soldierMin: 29, unit: 'rifleman' },
  demolishRefund: 0.25, // Abriss fertiger Gebäude (Baustellen: voll)
  scanInterval: 0.25, // Zielsuche
  fogInterval: 0.25,
  leash: 300, // Idle-Einheiten verfolgen max. so weit vom Ankerpunkt
  // Logistik (§11.1–11.3)
  logistics: {
    storeCap: QUICK.storeCap, // Obergrenze je Sorte und Lager einer vorderen FOB
    capitalCap: QUICK.capitalCap, // Obergrenze je Sorte im Lager der Hauptstadt (ohne Stadt wird sie darauf immer wieder aufgefüllt)
    truckCapacity: QUICK.truckLoad, // Ladung eines LKW (Summe)
    transferRate: 100, // Laden/Entladen je s
    transferReach: 140, // LKW muss so nah an der FOB-Mitte stehen
    resupplyRate: 4, // Nachfüllen Treibstoff je s und Einheit
    bmRate: 20, // Nachfüllen Baumaterial der Soldaten je s (bmCap)
    ammoRate: 60, // Nachfüllen Munition je s und Einheit (Lagereinheiten; Waffen füllen der Reihe nach)
    resupplyInterval: 0.5, // Takt des Nachfüllens (s)
    truckSupplyRange: 180, // Nachfüllen/Mauerbau aus LKW-Ladung
    boardReach: 45, // Infanterie steigt ein, wenn sie so nah am Hubschrauber ist
    dropRing: 26, // Absetzen: Abstand der Passagiere um den Hubschrauber
    dropArrive: 40, // Absetzen: so nah (px) am Absetzpunkt gilt der Transporthubschrauber als angekommen
  },
  // Bau und Reparatur (§11.8)
  construction: {
    helperRange: 90, // Bauer zählt, wenn ≤ 90 px vom Gebäuderand
    standRange: 60, // Bauer fährt bis hierher heran
    maxBuilders: 3,
    autoHelpRange: 400, // idle Bauer hilft automatisch
    autoRepairRange: 300, // idle Baufahrzeug repariert automatisch
    assignInterval: 1, // s, Takt der automatischen Zuweisung
    repairRate: 0.02, // Anteil maxHp je s und Baufahrzeug
    repairCostShare: 0.5, // Baumaterial-Kosten = cost.bm × geheilt/maxHp × 0.5
    siteHp: 0.1, // Anteil der Trefferpunkte, mit dem eine neue Baustelle beginnt (wächst mit dem Baufortschritt)
    siteHpGrow: 0.9, // Baustellen-HP wächst um 90 % über die Bauzeit (Start 10 %)
    siteSight: 150, // Baustellen sehen weniger
    wallMax: 40, // höchstens so viele Zellen je Mauerzug (Befehl buildWall; die Vorschau kürzt darauf, längere Befehle werden abgelehnt)
  },
  difficulty: {
    // Schwierigkeit über Verhalten: ab normal Späher und Konter-Mix, ab schwer Überfälle und Gruppen-Rückzug; hart ohne Einkommensbonus.
    // Je Schlüssel eine Zeile (docs/prd/ki-konstanten.md liest sie für die Tabelle „Je Schwierigkeit“):
    // think: Takt des Denkschritts (s)
    // incomeMult: Einkommensfaktor (einziges Sonderrecht der KI)
    // attackStrength: Wert der angreifenden Einheiten in Geld, ab dem eine Welle losgeht
    // scout: Späher, Aufklärungsdrohne und weitere Luft- und Sondereinheiten (alles „nicht auf Leicht“)
    // mines: Pioniere legen und räumen Minen
    // counter: Konter-Mix gegen die gesehene Gegnerarmee
    // raid: Flanken-Überfälle mit den Werten für Schwer (RAID_*), sonst *_NORMAL
    // fallback: Gruppen-Rückzug bei Übermacht (FALLBACK_*)
    // weather: nutzt das Wetter (bei schlechter Sicht früher ein Späher)
    // research: [Spielzeit (s), ab der die KI forscht, (frei)]
    // upgrades: false = Forschung nur mit doppelter Reserve (Leicht)
    // fobCap: FOBs mit Hauptstadt (höchstens fob.max)
    // cratePickers: so viele Soldaten holen oder tragen gleichzeitig Versorgungskisten
    // fort: baut ab Spielzeit `from` (s) bis zu `fobs` FOBs zur Festung aus (Mauerring, Tore, `towers` Türme mit Besatzung und Dachaufbau)
    // houseStorm: stürmt vom Gegner besetzte Häuser in der Konfliktzone, wenn genug freie Infanterie daneben steht
    // houseWorks: baut eigene Besatzungshäuser aus (Sandsäcke, MG-Nest, Stacheldraht)
    // scramble: lässt ihre Jets mit Luft-Luft-Waffe in Alarmbereitschaft (Alarmrotte, CITY.air.scramble); false = schaltet sie ab
    // Weitere KI-Werte: js/data/ai.js (Armee), CITY.ai in js/data/city.js (Stadt).
    easy: { think: 3.0, incomeMult: 0.8, attackStrength: 2500, scout: false, mines: false, counter: false, raid: false, fallback: false, weather: false, research: [240, 720], upgrades: false, fobCap: 3, cratePickers: 1, fort: { from: Infinity, fobs: 0, towers: 0 }, houseStorm: false, houseWorks: false, scramble: false },
    normal: { think: 2.0, incomeMult: 1.0, attackStrength: 2000, scout: true, mines: true, counter: true, raid: false, fallback: false, weather: true, research: [150, 540], upgrades: true, fobCap: 5, cratePickers: 2, fort: { from: 600, fobs: 1, towers: 1 }, houseStorm: true, houseWorks: true, scramble: true },
    hard: { think: 1.0, incomeMult: 1.0, attackStrength: 1600, scout: true, mines: true, counter: true, raid: true, fallback: true, weather: true, research: [90, 420], upgrades: true, fobCap: 7, cratePickers: 3, fort: { from: 420, fobs: 2, towers: 2 }, houseStorm: true, houseWorks: true, scramble: true },
  },
  // Gelände (§7): wer höher steht, trifft härter (Direktfeuer, ab `dead` Höhenunterschied, voll ab `full`), tiefer stehend schwächer
  height: { bonus: 0.25, dead: 6, full: 36 },
  // Flugabwehr gegen Luftziele (Flak, SAM in units.js): Trefferchance je Schuss = hitChance der Waffe × Tempo-Faktor × Entfernungs-Faktor.
  // Tempo-Faktor (nur Waffen mit speedRef): speedRef / (speedRef + Zielgeschwindigkeit in px/s), so treffen schnelle Ziele selten.
  // Entfernungs-Faktor: 1 am Waffenrand verliert `falloff` (Anteil), direkt davor 1.
  airFire: {
    falloff: 0.3,
    // Wärmesuchraketen (Paket „Wärmesuchraketen“, Waffen mit heat, js/game/heatseeker.js): die Rakete fliegt nach dem Abschuss als eigenes
    // Objekt mit speed px/s auf das Ziel zu und folgt ihm; nach life s ohne Treffer zerlegt sie sich. Flugzeuge mit Flares (def.flares)
    // werfen einen Täuschkörper, sobald eine solche Rakete näher als flareRange px ist; mit Chance decoy folgt sie dem Täuschkörper
    // und verfehlt. Wie lange ein Täuschkörper brennt (nur Bild): effects.life.flare. hitRadius: ab diesem Abstand (px) zum Ziel trifft sie.
    heat: { speed: 900, life: 3, flareRange: 240, decoy: 0.6, hitRadius: 12 },
  },
  // Sicht im Gelände: Weitsicht von oben (+ (Höhe − base) / per, höchstens max), Kämme verdecken, was dahinter liegt.
  // eye = Augenhöhe über dem Boden (Infanterie, Fahrzeuge, Gebäude), target = Höhe, ab der ein Ziel hinter einer Kuppe auftaucht,
  // near = Gelände näher als das verdeckt nichts (man tritt an die Hangkante und schaut hinab)
  sightHeight: { base: 40, per: 350, max: 0.4, eye: { inf: 16, veh: 20, bld: 30 }, target: 12, near: 72 },
  // Tempo am Hang: Faktor = 1 − Steigung × up (bergab: 1 + Gefälle × down), begrenzt auf min … max; Fahrzeuge spüren es stärker
  slope: { upVeh: 1.5, upInf: 0.8, downVeh: 0.6, downInf: 0.3, min: 0.55, max: 1.2, pathCost: 1.2 },
  // Wegsuche der Einheiten (movement.js, pathfinding.js findUnitPath, seit v5.61), in untersuchten Zellen:
  // budget: je Simulationsschritt; ist es aufgebraucht, warten weitere Einheiten einen oder wenige Schritte auf ihren Weg.
  // (8000 → 50000: bei 4 Teams warteten Befehle bis 2 s; Schrittzeit unverändert, p99,9 unter 9 ms)
  // slice: so viel darf eine Suche am Stück; braucht sie mehr, läuft sie als lange Suche (eine zur Zeit) je Schritt um slice weiter.
  // pocket: so viele Zellen flutet die Prüfung, ob ein Ziel in einer abgeschlossenen Tasche liegt (dann gilt die nächste freie
  // Zelle außerhalb); ring: so weit (Zellen) sucht sie um ein versperrtes Ziel nach der nächsten freien Zelle.
  // Geteilte Wege (pathplan.js): Start höchstens shareStart px und Ziel höchstens shareGoal px von einem eben gefundenen Weg entfernt
  // → die Einheit übernimmt ihn; shareKeep Wege bleiben je Schritt gemerkt.
  path: { budget: 50000, prioBudget: 15000, slice: 50000, pocket: 4096, pocketAfter: 256, ring: 64, shareStart: 320, shareGoal: 256, shareKeep: 32, shareTtl: 1.0,
    hWeight: 1.05, // A*: Gewicht der Heuristik bei Hangkosten
    flatWeight: 1.001, // A* (findUnitPath): winziger Tie-Breaker auf flachen Karten gegen Rauten-Expansion
    minMove: 2, // px: Mindestabstand innerhalb derselben Kachel, ab dem ein direkter Mikroschritt geplant wird
    costDiv: 10, // Hangkosten je Zelle in Zehnteln: Zellenkosten = 1 + Hangwert / costDiv (auch Raster: Hangwert = Steigung × pathCost × costDiv)
    pullMul: 1.02, // Wegglättung (String-Pulling) mit Hangkosten: eine Abkürzung darf höchstens so viel × der Wegkosten kosten …
    pullAdd: 0.3, // … plus so viele Kosteneinheiten
    joinLook: 3, // geteilte Wege: so viele erste Wegpunkte werden auf freie Sicht vom Einstieg geprüft
  },
  // Häuserkampf (§7): Infanterie besetzt Stadthäuser (cap Plätze, hp hält das Haus aus), schießt von dort mit Reichweite ab Hauswand
  // und steht `floor` px höher (Höhenvorteil). Schwere Waffen (Schaden gegen Gebäude ab `heavy`: Kanone, RPG, Granaten, Mörser)
  // treffen Häuser × heavyMult, Handwaffen nur × lightMult. Stürzt ein Haus ein, fallen die Besatzer mit ejectDamage (Anteil der
  // vollen HP) Schaden heraus. minSize: kleinere Gebäude (Mauern) sind keine Häuser; enterReach: Abstand zur Wand beim Betreten.
  garrison: {
    kinds: {
      house: { cap: 4, hp: 700, name: 'Wohnhaus' },
      hall: { cap: 8, hp: 1200, name: 'Halle' },
      factory: { cap: 10, hp: 1800, name: 'Fabrik' },
      station: { cap: 8, hp: 1200, name: 'Bahnhof' },
      plant: { cap: 16, hp: 3000, name: 'Große Fabrikhalle' }, // feste Karten (East Europe Railway): Festung an Flagge F
    },
    // Große Gebäude der Kartenstadt (kind 'house' ab 2×2, z. B. Bürokomplex, Supermarkt, Einkaufszentrum): mehr HP und Plätze
    largeHouse: [
      { area: 100000, hp: 2800, cap: 14 }, // 8×4 Einkaufszentrum (512 × 256)
      { area: 50000, hp: 2000, cap: 10 }, // 4×4 Einkaufszentrum / Fachmarktzentrum (256 × 256)
      { area: 14000, hp: 1200, cap: 6 }, // 2×2 Gebäude (128 × 128)
    ],
    minSize: 40,
    floor: 24,
    ejectDamage: 0.35,
    enterReach: 56,
    restApproach: 40, // px: beim Befehl „Gebäude besetzen“ stellt sich der Rest der Gruppe (Plätze voll) so weit unterhalb der Hauswand auf
    heavy: 25,
    heavyMult: 1.5,
    lightMult: 0.5,
    // Besatzer sind nicht ganz unverwundbar: `spill` (Anteil) jedes Hausschadens trifft zusätzlich die Besatzer, gleichmäßig verteilt
    // (Splitter, Schutt). Sandsäcke halbieren das (siehe works).
    spill: 0.2,
    // Stürmen: Infanterie läuft an ein gegnerisch besetztes Haus und kämpft an der Wand (Granaten, Nahkampf). Jeder Beteiligte macht
    // `dps` Schaden je Sekunde an der anderen Seite (der Reihe nach, einer nach dem anderen); die Besatzer stecken nur `cover` (Anteil)
    // des Schadens ein. Ist niemand mehr drin, ziehen die Stürmer ein und halten das Haus.
    storm: { dps: 14, cover: 0.7 },
    // Ausbau zur Stellung (Befehl 'fortifyHouse', einmal je Haus und Art, nur mit eigener Besatzung, `time` s Bauzeit, `cost` Geld):
    // sandbags = hp × hpMult (der Zuwachs kommt sofort dazu) und spill × spillMult; mgnest = Besatzer schießen mit `fire`-facher Feuerrate;
    // wire = Stürmer machen nur `stormMult` (Anteil) ihres Schadens.
    works: {
      sandbags: { name: 'Sandsäcke', cost: { money: 120 }, time: 14, hpMult: 1.5, spillMult: 0.5 },
      mgnest: { name: 'MG-Nest', cost: { money: 200 }, time: 18, fire: 1.35 },
      wire: { name: 'Stacheldraht', cost: { money: 80 }, time: 10, stormMult: 0.6 },
    },
    // Besetztes Haus in der Konfliktzone (seit v5.66): zusätzlich zu den Besatzern zählt es zoneWeight Gewicht für die Zonenkontrolle
    // (je Zone und je Hot Zone, die die Hausmitte erreicht; in der Hot Zone also doppelt). Keine Stimme, kein Geld.
    zoneWeight: 2,
    // Ausguck (seit v5.66): Besatzer sehen sightMul-mal so weit (nur Nebel aufdecken; Waffenreichweite bleibt).
    sightMul: 1.25,
    // Deckung an Ruinen (seit v5.66): Infanterie außerhalb von Häusern, höchstens r px vom Rand einer eingestürzten Stadthausruine,
    // nimmt nur mul des Schadens (direkte Treffer und Granaten, nicht Splitter und nicht Fahrzeuge).
    ruinCover: { r: 40, mul: 0.7 },
    // Feuerbereich (seit v5.67): Fensterseite = Seite, deren Mittelpunkt höchstens streetReach px von einer Stadtstraße entfernt ist
    // (game.map.town.roads ohne Feldwege). Besatzer schießen und zielen nur durch Fensterseiten; ein Haus ohne Straße in der Nähe ist rundum offen.
    streetReach: 60,
  },
  // Festung (§5a): Befehl 'fortify' an einer FOB baut einen Mauerring mit je einem Tor in der Mitte jeder Seite und `towers` Gefechtstürme
  // an den Ecken, die zum Gegner zeigen. ring = Abstand der Mauer von der FOB-Mitte (Zellen); floor = Höhenvorteil der Turmbesatzung (px);
  // ejectDamage = Schaden (Anteil der vollen HP) an der Besatzung, wenn der Turm fällt
  fortress: { ring: 4, towers: 2, floor: 40, ejectDamage: 0.35, towerShift: 3 }, // towerShift: so viele Zellen darf ein Turm nach innen ausweichen, wenn seine Ecke belegt ist (seit v5.03)
  // Tarnung (Scharfschütze): Gegner sehen die Einheit nur nahe an eigenen Einheiten/Gebäuden oder kurz nach einem Schuss.
  // Liegend (Paket „Scharfschütze“, Befehl sniper): nur noch aus proneDetect px Nähe oder von einem gegnerischen Scharfschützen in
  // dessen Sicht; ein Schuss im Liegen verrät ihn nur proneReveal s (flach am Boden kaum Mündungsfeuer)
  stealth: { detectRange: 160, revealTime: 4, proneDetect: 20, proneReveal: 1.5 },
  // Versorgungskisten (§3, nach den Reliquien aus Age of Empires II): liegen abseits der Zone (pairs Paare, punktsymmetrisch).
  // Ein Soldat hebt eine auf (pickReach), trägt sie mit carrySpeed-Tempo und ohne zu schießen zur nächsten eigenen fertigen FOB
  // (deliverReach zur Wand); jede eingelagerte Kiste bringt dem Team `income` Geld/s. Fällt der Träger oder die FOB, liegt sie wieder am Boden.
  // stuckHold = s, die ein Träger ohne Weg zur FOB wartet, bis er es neu versucht; stallTime = s ohne Fortkommen (Gedränge an der FOB): dann gilt die Kiste als abgeliefert, …; stallReach = … wenn der Träger so nah an der FOB-Wand steht
  crates: { pairs: 3, income: QUICK.moneyPerCrate, carrySpeed: 0.75, pickReach: 40, deliverReach: 100, stuckHold: 5, stallTime: 3, stallReach: 320,
    freeRadius: 30, // Zellen: so weit sucht eine abgelegte Kiste die nächste freie Zellmitte
    restApproach: 40, // px: beim Aufheben-Befehl stellt sich der Rest der Gruppe so weit unterhalb der Kiste auf
    // Plätze der eingelagerten Kisten im Hof einer FOB: slotCols je Reihe, ab der unteren linken Ecke (slotX px nach rechts, slotY px nach oben),
    // je Kiste slotDx px nach rechts, je Reihe slotDy px nach oben
    slotCols: 4, slotX: 14, slotY: 12, slotDx: 17, slotDy: 15,
  },
  // Sichtbarer Schaden (rein optisch): Wracks zerstörter Fahrzeuge und Gebäude (wreckLife s, die letzten wreckFade s blassen sie aus,
  // höchstens wreckMax), Krater von Mörsereinschlägen (Radius craterR) und Brandflecken unter Wracks (craterLife s, höchstens craterMax).
  scars: { wreckLife: 240, wreckFade: 30, wreckMax: 80, craterLife: 180, craterFade: 30, craterMax: 150, craterR: 22,
    craterUnitMul: 1.5, // Brandfleck unter einem Fahrzeugwrack: Radius = Einheitenradius × so viel
    craterBuildingMul: 0.6, // Brandfleck unter einem Gebäudewrack: Radius = größere Kante der Grundfläche × so viel
  },
  // Formationen (§8, nach Age of Empires II): Abstand = größter Durchmesser + gap (spacingMin … spacingMax px); Linie höchstens
  // lineMax breit, Kolonne ab columnSingle Einheiten zweireihig. Geschlossen fahren: wer mehr als lead px (Restweg) vor dem Median
  // liegt, bremst (je brake px weiter voraus stärker, bis slowest × Grundtempo); wer mehr als lag px zurückliegt, fährt eigenes Tempo.
  formation: { gap: 12, spacingMin: 26, spacingMax: 44, lineMax: 10, columnSingle: 8, lead: 16, brake: 80, slowest: 0.1, lag: 80, stuck: 3, stuckDist: 8,
    wedgeBack: 0.85, // Keil: Abstand der Reihen nach hinten (× Platzabstand)
    minGap: 0.6, // Mindestabstand zweier Zielplätze (× Platzabstand)
    ringStep: 0.5, // Suche nach einem freien Platz: Ringe im Abstand von so viel × Platzabstand …
    ringMax: 4, // … bis höchstens so viel × Platzabstand
    ringSpots: 12, // Punkte je Ring der Platzsuche
    spotStep: 24, // Rasterweite (px) der Zielpunkte für Marsch- und Angriffsbefehle ohne Formation
    spotRingExtra: 4, // Zellen Reserve um die Mindestgröße des Zielfeldes (Wurzel der Einheitenzahl + so viel)
  },
  // Kommandeur (Held, einer je Team): Aura-Radius, Feuerrate darin (×), Heilung der Infanterie darin (HP/s, erst healDelay s nach dem
  // letzten Treffer); fällt er, bekommt der Gegner deathPoints Punkte
  commander: { aura: 300, fireRate: 1.1, heal: 1.5, healDelay: 6, deathPoints: 5 },
  // Wetter und Jahreszeiten (nach Empire Earth II, im Startmenü; ohne Angabe aus): Sichtweite × sight je Wetter; Bodenfahrzeuge
  // × vehicle bei Schneefall, × winter auf Winterboden. Ein Wetter hält phase s (Zufall je Art), Übergänge blenden über fade s.
  // Häufigkeit (Gewichte) des nächsten Wetters je Jahreszeit: odds (nie dasselbe Wetter zweimal hintereinander).
  // Nebel als Wetter gibt es seit Paket „Ohne Wetternebel“ nicht mehr.
  weather: {
    sight: { clear: 1, rain: 0.8, snow: 0.8 },
    vehicle: 0.8,
    winter: 0.9,
    phase: { clear: [180, 360], rain: [100, 200], snow: [100, 200] },
    fade: 20,
    odds: {
      summer: { clear: 6, rain: 3 },
      autumn: { clear: 3, rain: 4 },
      winter: { clear: 4, snow: 4 },
    },
  },
  // Forschung: eigene Datei js/data/research.js (seit v5.04: 10 Stufen, seit v5.19 8 Äste, Wirkungen je Einheitengruppe)
  // Fluss mit Brücken und Furten (Zufallskarte, im Startmenü; ohne Angabe aus): Furten sind passierbar, Bodeneinheiten dort × ford
  // so schnell, die Wegsuche zahlt fordCost (Zehntel je Zelle) dazu und nimmt lieber eine Brücke. Wasser bis fordDepth unter dem
  // Spiegel zählt in einer Furt als seicht. Brücken (deck px breit) haben bridgeHp und nehmen nur auf Befehl Schaden (Häuser-Faktoren:
  // schwere Waffen mehr, Handwaffen weniger). Zerstört sperren sie; ein Baufahrzeug baut sie für rebuildCost Geld in rebuild s wieder
  // auf (mehrere schneller, höchstens construction.maxBuilders), es arbeitet bis reach px vom Brückenkopf.
  river: { ford: 0.5, fordCost: 30, fordDepth: 12, deck: 80, bridgeHp: 2400, rebuildCost: 200, rebuild: 30, reach: 90 },
  // Pionier und Panzerminen (Paket E8, js/game/mines.js): Mine kostet Munition aus dem Teamlager; sie ist für Gegner getarnt
  // (sichtbar innerhalb spotNear durch einen eigenen Pionier, sonst innerhalb spotAny durch eine eigene Einheit).
  sapper: {
    mineCost: { mun: 40 }, // Munition je Mine
    maxMines: 6, // aktive Minen je Pionier
    mineTrigger: 18, // px: gegnerisches Fahrzeug in diesem Umkreis löst aus
    mineDamage: { heavy: 600, light: 400 }, // Schaden je Panzerung des auslösenden Fahrzeugs
    spotNear: 60, // px: Sicht durch einen eigenen Pionier
    spotAny: 25, // px: Sicht durch irgendeine eigene Einheit
    clearRange: 40, // px: gegnerischer Pionier räumt die Mine
    clearTime: 3, // s Räumzeit
    layReach: 30, // px: der Pionier läuft bis auf diese Nähe zur Klickstelle, dann legt er die Mine (Befehl layMine)
    layNear: 40, // px: endet der Weg des Planers (Zellenraster) etwas davor, legt er trotzdem, wenn er so nah steht
  },
  // Kampfflugzeuge (seit v5.03, PRD §6 „F-16“, §15 „Fliegerhorst“): In der Luft dreht ein Jet
  // höchstens turn rad/s und kreist im Abstand orbit (px) um seinen Befehlspunkt. Er fliegt zurück, wenn der Treibstoff für den
  // Heimweg × reserve plus margin s nicht mehr reicht oder keine Rakete mehr da ist; landet über eine Platzrunde auf Bahn 2 (Werte unten).
  // Am Boden tanken und munitionieren sie nach den Raten in CITY.air (Tank, Munitionslager); repair × maxHp je s wird repariert.
  jets: {
    turn: 2.4,
    orbit: 280,
    reserve: 1.3,
    margin: 8, // s Treibstoff Reserve über dem Heimweg (seit v5.15 8 statt 4: Platzrunde und Rollen)
    repair: 0.04,
    lift: 92,
    // Bombenanflug der Bomber (Paket „Bomber“, aircraft.js bombRun): nach dem Überflug so viele s geradeaus weg, dann Wende und neuer Anflug;
    // ein Anflug gilt als vorbei, wenn das Ziel näher als bombPass px ist oder mehr als bombBehind (rad) seitlich/hinten liegt und näher als bombNear px
    bombExtend: 2.2,
    bombPass: 60,
    bombBehind: 1.1,
    bombNear: 320,
    // Start und Landung (seit v5.15, aircraft.js): Rollen am Boden, Startlauf, Steigflug, Platzrunde, Gleitpfad, Ausrollen
    taxi: 60, // Rolltempo am Boden (px/s)
    taxiTurn: 3, // Drehrate am Boden (rad/s)
    taxiWait: 12, // s, so lange wartet ein rollender Jet höchstens hinter einem anderen
    gap: 40, // Abstand zum Vordermann beim Rollen (px)
    keepRight: 16, // Rechtsverkehr am Boden: so weit rollt ein Jet rechts neben der Mitte von Rollfeld und Straße (px), Gegenverkehr fährt aneinander vorbei
    accel: 110, // Beschleunigung im Startlauf und danach (px/s²)
    rotate: 0.62, // Anteil des Reisetempos, bei dem er abhebt
    climb: 3, // s vom Boden bis zur Reiseflughöhe
    downwind: 0.75, // Tempo im Gegenanflug (Anteil des Reisetempos)
    approach: 0.55, // Tempo im Endanflug (Anteil)
    slow: 90, // Verzögerung in der Luft (px/s²)
    decel: 120, // Bremsen nach dem Aufsetzen (px/s²)
    final: 700, // Länge des Endanflugs vor der Schwelle (px)
    base: 500, // erst westlich von Schwelle − base dreht er in den Endanflug ein (px)
    pattern: 260, // seitlicher Abstand des Gegenanflugs zur Landebahn (px)
    glide: 520, // Gleitpfad: auf so vielen px vor der Aufsetzmarke sinkt er von Reiseflughöhe auf den Boden
    touch: 40, // Aufsetzmarke hinter der Schwelle von Bahn 2 (px)
    zone: 220, // Aufsetzzone: bis so weit hinter der Marke darf er noch aufsetzen, sonst Durchstarten (px)
    planRoom: 600, // Landerichtung: vor der Schwelle braucht die Platzrunde final + base + planRoom px bis zum Kartenrand
    outbound: 400, // Gegenanflug: so weit über den Eindrehpunkt (Schwelle − final − base) hinaus fliegt er (px)
    lead: 300, // Zielpunkt so weit voraus im Endanflug und im Steigflug nach dem Start (px)
    alignHead: 0.95, // ausgerichtet: Kosinus des Winkels zwischen Nase und Landerichtung mindestens so groß (1 = genau in Landerichtung)
    alignCross: 30, // ausgerichtet: höchstens so weit seitlich der Mittellinie (px), dann sinkt er im Gleitpfad
    finalHead: 0.85, // im Endanflug: Kosinus des Winkels zwischen Nase und Landerichtung mindestens so groß
    finalCross: 80, // im Endanflug: höchstens so weit seitlich der Mittellinie (px)
    turnIn: 1.5, // Eindrehen: vor der Aufsetzmarke braucht er Seitenablage × turnIn + Gleitpfad × turnGlide px
    turnGlide: 0.6,
    taxiAhead: 0.6, // Rollen: ein Jet gilt als „im Weg“, wenn der Vordermann im Winkel liegt, dessen Kosinus über so viel liegt (1 = genau voraus)
    taxiSameDir: 0.3, // … und seine Nase höchstens so weit abweicht (Kosinus der Winkeldifferenz mindestens so groß)
    taxiAlign: 0.05, // Startlauf: erst wenn die Nase höchstens so viele rad von der Startrichtung abweicht, beschleunigt er
    centerPull: 4, // Landung: Zug auf die Mittellinie der Bahn (je s, höchstens 1 je Schritt)
    circleLead: 0.7, // Kreisen: Zielpunkt so viele rad voraus auf dem Kreis
    nearFinal: 2.5, // „nahe am Endanflug“: Abstand zur Schwelle höchstens final × so viel (px)
    lockAhead: 60, // px vor Beginn des Gleitpfads belegt er schon die Landebahn (sonst kreist er weiter)
    edge: 100, // px: Abstand der Platzrunde vom Kartenrand (Zielpunkte werden darauf begrenzt)
    touchAlt: 0.02, // aufgesetzt, sobald die Flughöhe (Anteil der Reiseflughöhe) höchstens so groß ist
    goAroundReset: 1.5, // Durchstarten endet, sobald er mehr als base × so viel vor der Schwelle ist
  },
  // Tiere (rein optisch, nach den Jagdtieren aus Age of Empires II): `pairs` Rudelpaare (punktsymmetrisch) außerhalb der Zone, Rehe
  // (deer Tiere je Rudel) und Wildschweine (boar). Sie grasen und ziehen langsam (walk px/s) weiter; kommt eine Einheit näher als
  // scare (je Art: Infanterie, Fahrzeug, Hubschrauber) oder knallt es in boom px, flieht das ganze Rudel (run px/s) flee px weit.
  animals: {
    pairs: 6, // seit v5.14 mit der größeren Karte 6 statt 4
    deer: [3, 5],
    boar: [2, 4],
    walk: 26,
    run: { deer: 170, boar: 130 },
    scare: { inf: 180, vehicle: 320, air: 280, boom: 380 },
    flee: [350, 520],
    think: 0.25,
    wander: 110, // so weit grast ein Tier um die Rudelmitte
    migrate: [16, 34], // s, nach so langer Zeit zieht das Rudel weiter
    migrateDist: [220, 480], // px, so weit zieht das Rudel dann
    zoneGap: 250, // Abstand der Weiden zur Zonenkante
    spawnGap: 1400, // Abstand der Rudel zu den Startpunkten
    groupGap: 1100, // Abstand der Rudel untereinander
    edge: 60, // px: Abstand zum Kartenrand, den Tiere nicht betreten
    lineStep: 32, // px: Schrittweite der Prüfung, ob die Strecke zu einem Ziel offen ist
    placeTries: 300, // Versuche je Rudelpaar, einen Platz zu finden
    margin: 500, // px: Rudelmitten liegen mindestens so weit vom Kartenrand
    spotTries: 6, // Versuche je Tier (× Rudelgröße), einen freien Startplatz um die Rudelmitte zu finden
    spotMin: 12, // px: Mindestabstand eines Tiers von der Rudelmitte beim Start …
    spotSpread: 50, // … plus ein Zufallsanteil bis so viel px
    startGraze: [1, 6], // s: so lange grasen die Tiere am Anfang (Zufall von … bis)
    fleeAngles: [0, 0.5, -0.5, 1, -1, 1.5, -1.5], // rad: Richtungen zur Wahl bei der Flucht (0 = genau weg von der Gefahr), in dieser Reihenfolge
    fleeJitter: 0.2, // rad: Zufallsabweichung (±) der Fluchtrichtung
    refleeDist: 60, // px: ein fliehendes Tier sucht sich ein neues Ziel, wenn das alte nur noch so nah ist
    runJitter: [0.9, 1.1], // Zufallsfaktor auf das Fluchttempo (von … bis)
    migrateTries: 8, // Versuche, einen neuen Weideplatz zu finden, wenn das Rudel weiterzieht
    arriveFlee: 20, // px: ein Fliehender gilt ab so nah am Ziel als angekommen
    restFlee: [2, 5], // s: Rast nach der Flucht (Zufall von … bis)
    arriveWalk: 6, // px: ein Gehender gilt ab so nah am Ziel als angekommen
    graze: [3, 9], // s: Grasen zwischen zwei Wegen (Zufall von … bis)
    wanderTries: 6, // Versuche, ein neues Ziel in der Nähe der Rudelmitte zu finden
    walkJitter: [0.8, 1.2], // Zufallsfaktor auf das Gehtempo (von … bis)
  },
  // Bewegung der Einheiten (js/game/movement.js): Neuplanung, Ankunftsradien, Formationsplatz, Austritt aus Häusern, Suchradius
  move: {
    repath: 1.0, // s: Neuplanung des Wegs bei Verfolgung eines Ziels
    chaseRepath: 0.2, // s: schnelle Neuplanung bei Verfolgung, wenn kein aktiver Pfad mehr vorliegt
    blockRepath: 0.5, // s: Neuplanung nach einem blockierten Wegpunkt
    arrive: 0.5, // px: ein Wegpunkt gilt so nah als erreicht
    microArrive: 6, // px: Endziel bei Einzel- und Mikro-Befehlen (ohne 32-px-Totzone)
    finalArrive: 32, // px: das Endziel gilt so nah als erreicht (Einheiten am selben Sammelpunkt drängeln sich sonst ewig in „move“)
    settleDone: 4, // px: Formation: so nah am eigenen Platz gilt er als erreicht
    settleTime: 3, // s: höchstens so lange rückt eine Einheit am Ende auf ihren Formationsplatz nach
    corner: 48, // px: nahe einer Wegecke geht es bei freier Sicht gleich zum nächsten Wegpunkt (sonst Stau an der Ecke)
    exitFan: 5, // Winkelplätze beim Verlassen eines Hauses ohne Zielrichtung (Einheit-ID reihum, der mittlere zeigt genau zum Ziel)
    exitFanStep: 0.3, // rad zwischen zwei Winkelplätzen beim Verlassen eines Hauses
    exitGap: 14, // px: so weit steht eine Einheit vor der Hauswand, wenn sie das Haus verlässt
    passableRadius: 30, // Zellen: so weit sucht eine Einheit in einer gesperrten Zelle die nächste passierbare
    maxQueue: 16, // maximale Anzahl vorgemerkter Wegpunkte je Einheit (Shift-Warteschlange)
    yieldShare: 0.75, // Anteil der Trennung, den eine stehende (idle) eigene Einheit beim Ausweichen übernimmt
    yieldSlide: 0.45, // seitliches Vorbeigleiten (Anteil der Überlappung) zwischen fahrender und stehender eigener Einheit
  },
  // Nebel des Krieges (js/game/fog.js; Takt: fogInterval): cell = Kantenlänge einer Nebelzelle (px); Sichtstrahlen im Abstand rayGap (px) am
  // Rand der Sichtweite (kleiner als eine Zelle), mindestens minRays Strahlen je Einheit, Schrittweite entlang eines Strahls rayStep (px)
  fog: { cell: 64, rayGap: 44, rayStep: 24, minRays: 16 },
  // Zielsuche verteilen: eine Einheit mit der ID i beginnt ihre Zielsuche nach (i % slots) × step s (verteilt die Last über die Zeit)
  scanStagger: { slots: 5, step: 0.05 },
  spawnRing: 3, // Zellen: so weit rings um das Ausbildungsgebäude sucht eine neue Einheit ihren Platz
  shellSpeed: 300, // px/s: Flugtempo eines Mörsergeschosses, wenn die Waffe keines nennt (Haubitze schneller)
  // Kampf: cityMargin = zusätzlicher Suchradius (px) nach Stadtgebäuden als Ziel; cannonDamage = Schaden gegen leichte Panzerung, ab dem ein
  // Schuss als Kanonenschuss gilt (Geschoss plus kleine Explosion im Bild)
  // wallOther: Anteil des Gebäudeschadens (struct) gegen Mauern (Schadensklasse wall) für Waffen ohne eigenen Wert wall, z. B. Gewehr
  // 4 → 0,4 je Treffer (Paket „Mauern“): Handwaffen kratzen Mauern nur; Explosionen (Splash) treffen sie voll mit struct
  combat: { cityMargin: 32, cannonDamage: 60, wallOther: 0.1 },
  // Effekte (rein optisch): Lebensdauer je Art in s, ohne Eintrag lifeDefault
  effects: { life: { tracer: 0.12, shell: 0.3, explosion: 0.5, intercept: 0.4, muzzle: 0.1, death: 0.1, flare: 2.2 }, lifeDefault: 0.3 }, // flare: Täuschkörper der Flugzeuge (airFire.heat)
  // Schatten der Ansicht 3D (rein optisch, render3d/sun3d.js; Pausenmenü „Schatten (3D)“): Sonne mit Schattenkarte über dem Bildausschnitt.
  // levels: je Stufe Kantenlänge der Schattenkarte (Texel) und Weichzeichnung (PCF-Radius in Texeln); off = gemalte Schatten wie in Iso.
  // phone/desktop: Startstufe ohne gemerkte Wahl (Handy = grobe Zeiger). margin: so weit (Welt-px) reicht die Karte über den Bildrand,
  // damit Schatten von Einheiten knapp außerhalb noch hereinfallen. snap: Ausdehnung der Karte auf Vielfache davon (Welt-px), damit sie
  // beim Verschieben gleich bleibt. opacity: Deckkraft des Schattens je Lichtstimmung (none = ohne Stimmung); nachts schwächer, weil
  // drawMood ohnehin abdunkelt. bias: Versatz gegen Schattenakne (Tiefe der Karte, 0 … 1).
  // Grafik-Einstellungen (Pausenmenü, nur Darstellung): Erkennung schwacher Geräte und Detailstufen der Ansicht 3D
  graphics: {
    // Schwaches Gerät: höchstens so viele Prozessorkerne (navigator.hardwareConcurrency) oder GB Speicher (navigator.deviceMemory,
    // nur Chrome). Gilt nur für die Standardwerte, eine gemerkte Wahl bleibt; Bildauflösung startet dann mit „Leistung“.
    weak: { cores: 4, memoryGB: 4 },
  },
  // Kamera der Ansicht 3D (nur Bild, Paket „Perspektive“): fov = senkrechter Bildwinkel in Grad. Ferne Dinge werden kleiner, nahe größer;
  // auf Höhe der Bildmitte bleibt der Maßstab wie beim Zoom. 0 = parallel ohne Fluchtpunkte (wie früher; Karteneditor, Tests, ?fov=0).
  camera3d: { fov: 20 },
  // Detail (3D): treeLod = Zoom, unter dem Bäume die groben Formen zeigen (99: immer grob); bushLod = ebenso für Büsche (Fernform ohne
  // 3D-Beeren, Farn mit 5 statt 9 Wedeln, kahle Sträucher mit 4 statt 7 Ruten); particles = Anteil der Regentropfen,
  // Schneeflocken und Spritzer; smoke = Anteil der Schwaden je Rauch- und Dampfsäule (mindestens 2)
  detail3d: {
    levels: {
      // outline: Umrisslinien an Objekten (render3d/outline3d.js, zeichnet Gelände und Objekte ein zweites Mal als Tiefe)
      // post: Nachbearbeitung (Dunst, Farbabstimmung, render3d/post3d.js), ao: dazu Kontaktschatten (16 Tiefenproben je Pixel);
      // outline: Tiefenbild dafür (Linien nur ohne post oder mit post3d.lines)
      // softFx: weicher, wolkiger Rauch mit Rauschrand (render3d/fx3d.js, Form SMOKE); after: Anteil der Nachwirkungen von Einschlägen
      // (Nachrauch, Staub, Erdklumpen, BALANCE.fx3d), 0 = keine
      // land: Boden mit Rauschflecken und weichen, erdigen Rändern an Straßen und Plätzen (ground3d.js, ways3d.js, BALANCE.land3d);
      // grass: Anteil der Grasbüschel im Wind (render3d/grass3d.js, BALANCE.grass3d), 0 = keine
      // wear: Stärke der Verwitterung an Gebäuden (Schmutz, Streifen, Dachflecken; render3d/kit3d.js, BALANCE.build3d), 0 = aus
      // hdr: Zwischenbild mit Fließkomma (Lichter über 1, Tonkurve post3d.hdr; nur mit post und wenn das Gerät es kann);
      // bloom: Leuchten heller Stellen (render3d/bloom3d.js, post3d.bloom; nur mit hdr); aa: Kantenglättung (render3d/aa3d.js, post3d.aa; nur mit post)
      // dof: Tilt-Shift, Unschärfe zum oberen und unteren Bildrand (render3d/dof3d.js, post3d.dof; nur mit post und Tiefenbild; Pausenmenü „Tiefenschärfe“)
      // gloss: Glanz und Himmelsspiegelung der Objekte (render3d/shade3d.js, BALANCE.gloss3d); aus = alle Klassen matt (Bild wie ohne Glanz)
      // tracks: Spurenkarte mit Fahrspuren, Brand und Asche (render3d/tracks3d.js)
      // fog: Höhennebel in Senken und über Wasser (render3d/fog3dpost.js, post3d.fog; nur mit post und Tiefenbild; ?fog=0)
      // shafts: Lichtschächte, Schatten im Höhennebel (render3d/fog3dpost.js Shafts3D, post3d.fog.shafts; nur mit fog und Sonnenschatten)
      // pointLights: Gefechtslicht, so viele der stärksten Punktlichtquellen (Explosionen, Mündungsfeuer, Brände) beleuchten Boden und Objekte
      // (shade3d.js, lights3d.flash; höchstens lights3d.flash.pointMax, 0 = aus). Gesamtabnahme: je Licht kostet die Schleife im schlimmsten Fall
      // so viel wie die ganze übrige Beleuchtung eines Bildpunkts (Mikrotest), daher Mittel (Telefone) 4, Hoch 8
      low: { tracks: false, treeLod: 99, bushLod: 99, buildLod: 99, particles: 0.35, smoke: 0.5, outline: false, post: false, ao: false, softFx: false, after: 0, land: false, grass: 0, wear: 0, hdr: false, bloom: false, aa: false, dof: false, gloss: false, fog: false, shafts: false, pointLights: 0 },
      mid: { tracks: true, treeLod: 0.8, bushLod: 0.8, buildLod: 0.7, particles: 0.65, smoke: 0.75, outline: true, post: true, ao: true, softFx: true, after: 0.5, land: true, grass: 0, wear: 1, hdr: true, bloom: false, aa: true, dof: false, gloss: true, fog: true, shafts: false, pointLights: 4 },
      high: { tracks: true, treeLod: 0.55, bushLod: 0.55, buildLod: 0.5, particles: 1, smoke: 1, outline: true, post: true, ao: true, softFx: true, after: 1, land: true, grass: 1, wear: 1, hdr: true, bloom: true, aa: true, dof: true, gloss: true, fog: true, shafts: true, pointLights: 8 },
    },
    phone: 'mid',
    desktop: 'high',
    weak: 'low',
  },
  // Gebäude der Ansicht 3D (rein optisch, Paket „Grafik: Gebäude“, render3d/kit3d.js WEAR_GLSL): Verwitterung im Shader. wall: tint =
  // Helligkeit je Gebäude ±, blotch = fleckiger Putz (Abdunklung, Fleckgröße blotchScale Welt-px), base = Schmutz am Sockel bis Höhe baseH
  // (Welt-px), streak = Schmutzstreifen (Breite streakW, Länge streakL Welt-px). roof: tint = Helligkeit je Dach ±, hue = rötlicher/bläulicher ±,
  // patch = Deckkraft der verwitterten Flecken (Farbfaktor moss, Fleckgröße scale Welt-px), bleach = ausgeblichene hellere Stellen.
  // gloss (Paket „Glanz – Gebäude“, Klassen in gloss3d): Verwitterung macht matter, roof = Anteil des Glanzes, der auf verwitterten und
  // ausgeblichenen Dachflecken verloren geht, wall = an Sockelschmutz und Schmutzstreifen; litNight = so viel weniger Spiegelung haben
  // nachts beleuchtete Fenster (das Innenlicht überstrahlt sie); window = Verstärkung der Himmelsspiegelung an Fensterglas (aus der Draufsicht
  // stehen Fenster schräg zum Blick, Fresnel allein ließe nur ≈ 5 % sehen)
  build3d: {
    gloss: { roof: 0.7, wall: 0.6, litNight: 0.9, window: 3 },
    wall: { tint: 0.08, blotch: 0.14, blotchScale: 9, base: 0.32, baseH: 5, streak: 0.24, streakW: 1.6, streakL: 9 },
    roof: { tint: 0.12, hue: 0.07, patch: 0.55, moss: [0.72, 0.8, 0.62], scale: 10, bleach: 0.25 },
  },
  // Schaden an Gebäuden der Ansicht 3D (rein optisch, Paket „Zerstörung – Grundlage“, render3d/damage3d.js, kit3d.js): Stadtzellen, Häuser
  // der Kartenstadt und Militärgebäude zeigen ihren Schadensanteil (1 − hp/maxHp) in Stufen. stages = ab welchem Anteil Stufe 1, 2, 3 gilt
  // (1: Einschüsse und Ruß, 2: Löcher in Wänden und Dach, 3: großteils verkohlt, Dach weitgehend offen). Je Stufe 0 … 3 (Listen):
  // wall/roof = Anteil der Wand- bzw. Dachfläche, der offen ist (Loch, auch in der Schattenkarte); soot = Anteil mit Rußflecken;
  // shots = Anteil der Rasterzellen (shotSize Welt-px) mit einem Einschuss (nur Wände, in Gruppen). scale = Größe der Löcher und Flecken
  // (Welt-px), brick = Stein [Länge, Höhe] (Welt-px): Lochränder folgen dem Mauerverband (Dach: Raster der Länge), floor = Höhe des
  // dunklen Innenbodens (Schutt, Welt-px; nur durch Löcher zu sehen),
  // minH = Löcher erst ab dieser Höhe über dem Boden (Welt-px; der Sockel bleibt stehen), sootDark = Farbfaktor im Ruß, rim = Breite
  // des verkohlten Rands um Löcher (Anteil der Fläche), inside = Farbe der Innenseiten (durch Löcher zu sehen), lit = Anteil der
  // beleuchteten Fenster, die je Stufe noch brennen
  ruin3d: {
    stages: [0.25, 0.5, 0.75],
    wall: [0, 0, 0.16, 0.34],
    roof: [0, 0, 0.3, 0.6],
    soot: [0, 0.18, 0.3, 0.55],
    shots: [0, 0.1, 0.14, 0.1],
    shotSize: 3.5,
    scale: 11,
    brick: [2.2, 1.1],
    minH: 4.5,
    floor: 4,
    sootDark: 0.38,
    rim: 0.1,
    inside: [0.1, 0.082, 0.064],
    lit: [1, 0.7, 0.35, 0],
  },
  // Landschaft der Ansicht 3D (rein optisch, Paket „Grafik: Landschaft“). spots: Stärke der Rauschflecken im Boden (Helligkeit und Ton,
  // 0 = aus); fringe: Deckkraft des erdigen Saums an Straßen, Wegen und Plätzen; trees: Streuung der Bäume (size: Größe ±, stretch: Höhe
  // zu Breite ±, lean: Schräglage in Grad, tint: Helligkeit des Laubs ±, hue: Ton gelblich/bläulich ±)
  land3d: { spots: 1, fringe: 0.55, trees: { size: 0.14, stretch: 0.12, lean: 3, tint: 0.1, hue: 0.06 } },
  // Lagekarte: Platzabzeichen unter diesem Zoom, Nachzüglerabstand in Weltpixeln, Fingerweg in CSS-Pixeln.
  strategic: { badges: 0.6, radius: 600, pinch: 24 },

  // Gras der Ansicht 3D (rein optisch, render3d/grass3d.js): Büschel aus Halmen auf Wiesen in der Nähe der Kamera, wiegen sich im Wind.
  // cell: Rasterweite (Welt-px, je Zelle ein Büschel); minZoom: darunter kein Gras (ab minZoom + fade voll); max: Büschel je Bild höchstens;
  // blades: Halme je Büschel; height: Halmhöhe (Welt-px) mit Streuung spread; wind: Auslenkung der Spitze (Welt-px), gust: Böen dazu,
  // speed: Takt des Wiegens
  grass3d: { cell: 6, minZoom: 1.1, fade: 0.5, max: 30000, blades: 6, height: 2.4, spread: 0.45, wind: 0.8, gust: 0.7, speed: 1.6 },
  // Spurenkarte (nur Darstellung): texel = Welt-px je Texel, maxSize = größte Texturkante; minMove/maxMove = kürzeste
  // Strecke / größte Strecke ohne Sprung (Welt-px). Offset = Spurabstand zur Fahrzeugmitte × Radius, Width = halbe Stempelbreite.
  // impactRadius = Brandradius in Welt-px vor Effektgrößenfaktor, craterScale = Faktor für Kraterradius. fadeEvery = Spielsekunden
  // je Verblassdurchlauf, fadeSteps = dabei abgezogene 8-Bit-Stufen für Spur, Brand, Asche, Frische.
  // dirtDark/snowDark = Abdunklung der Spur auf Erde/Schnee, grassBurn = Brandstärke ab der kein Gras wächst.
  tracks3d: {
    texel: 6, maxSize: 2048, minMove: 5, maxMove: 90, trackOffset: 0.64, wheelOffset: 0.63, trackWidth: 7.5, wheelWidth: 5.2,
    impactRadius: 36, craterScale: 1.6, fadeEvery: 8, fadeSteps: [4, 5, 4, 26], dirtDark: 0.5, snowDark: 0.62, grassBurn: 0.24,
  },
  // Kampfeffekte der Ansicht 3D (rein optisch, render3d/fx3d.js): Nachwirkungen eines Einschlags, nachdem der Feuerball (effects.life.explosion)
  // vorbei ist; Zeiten in Spielsekunden (Pause hält sie an), Maße in Welt-px × Größe des Einschlags (SIZE in render/fx.js).
  fx3d: {
    smoke: { life: 6, puffs: 9, rise: 18, spread: 2.2, wind: 6, k: 0.6 }, // Nachrauch: Dauer (s), Schwaden, Steigen (px/s), Wachstum des Halbmessers, Drift (px/s), Deckkraft am Anfang
    dust: { life: 2.4, puffs: 8, reach: 40, k: 0.5 }, // Staubring am Boden: Dauer (s), Schwaden, wie weit er sich ausbreitet (px), Deckkraft
    clods: { life: 1.3, n: 9, speed: 70, up: 110, fall: 190 }, // Erdklumpen: Flugzeit (s), Anzahl, seitlich und aufwärts (px/s), Fall (px/s²)
    max: 48, // so viele Einschläge merkt sich die Ansicht höchstens (älteste fallen weg)
    columnSpread: 2.6, // Rauchsäulen mit weichem Rauch: Halbmesser wächst bis zum (1 + so viel)-fachen (sonst 1,8)
    // Dichte, geneigte Rauchsäulen (Paket FX, nur Detailstufe Mittel/Hoch mit weichem Rauch; Niedrig bleibt wie vorher): puffs Faktor der Schwaden je
    // Säule, height Höhe der Säule (Welt-px je Größe, vorher 6,2), lean Neigung nach rechts (vorher 2,2), alpha Faktor der Deckkraft, foot Faktor
    // des Halbmessers am Fuß (breiterer, dichterer Fuß); lit Aufhellung der Sonnenseite (Anteil bis Weiß, vorher 0,32), die Schattenseite wird auf
    // (1 − 1,25 × lit) abgedunkelt (vorher 0,6): mehr Kontrast, die Säule liest sich als Körper (Form SMOKE)
    plume: { puffs: 1.4, height: 12, lean: 4.6, alpha: 1.7, foot: 1.2, lit: 0.45 },
    // Staubfahne hinter fahrenden Kettenfahrzeugen und Radfahrzeugen (Paket FX, nur Mittel/Hoch): speedMin ab diesem Tempo (px/s), puffs Schwaden
    // je Fahrzeug bei vollem Tempo, spacing Abstand der Schwaden hinter dem Fahrzeug (Welt-px je Fahrzeugradius), speedFull Tempo für volle Fahne,
    // rise Steigen am Ende (Welt-px), k Deckkraft, max Fahrzeuge je Bild (Obergrenze gegen Spitzen, sonst die nächsten an der Bildmitte)
    trail: { speedMin: 22, speedFull: 60, puffs: 4, spacing: 0.9, rise: 9, k: 0.34, max: 36 },
    // Kamerawackeln bei großen Einschlägen nahe der Bildmitte (render3d/camera3d.js shakeOffset; nur three-Kamera, Klicks und Minikarte bleiben):
    // amp Ausschlag (CSS-px) bei Größe 1 in der Mitte, max größter Gesamtausschlag (CSS-px), life Dauer (s, höchstens effects.life.explosion),
    // freq Schwingungen je s (Hz), reach Entfernung von der Bildmitte (Welt-px) bis 0, minSize kleinste Größe (SIZE in render/fx.js; hit 0,75 wackelt nicht)
    shake: { amp: 6, max: 14, life: 0.45, freq: 22, reach: 800, minSize: 1 },
    // Feuerschein im weichen Rauch (Form SMOKE in render3d/fx3d.js) über Feuer, brennenden Wracks und Häusern: Stärke am Tag und bei Nacht
    // (dazwischen nach lights3d.night), reach Höhe in der Rauchsäule (Phase 0 … 1), color Lichtfarbe (RGB); bei HDR mit post3d.emit.fire
    fireLit: { day: 0.22, night: 0.85, reach: 0.72, color: [255, 118, 34] },
    // Zerstörung – Trümmer und Brand (Paket „Zerstörung – Trümmer und Brand“, render3d/fx3d.js, lights3d.js, camera3d.js;
    // ausgelöst von renderer.damageEvents, nur Darstellung, Obergrenzen je Bild gegen Spitzen bei Bombenteppichen):
    // refSize Bezugsgröße eines normalen Gebäudes (Welt-px, eine Stadtzelle) für die Skalierung minScale … maxScale;
    // maxBursts gleichzeitig gemerkte Ereignisse, maxPerFrame neue je Bild, maxParticles Teilchen je Bild, maxFires brennende Stufe-3-Gebäude;
    // dust Staubwolke aus Öffnungen (life s, puffs Schwaden, rise Steigen, spread Ausbreitung, radius Halbmesser, k Deckkraft);
    // debris Trümmer im Bogen (chunks Brocken, bricks Ziegel, glass glitzerndes Glas, speed/up/fall Bahn, collapseMul Faktor bei Einsturz);
    // collapse Einsturz-Staubwalze am Boden (life s, puffs, reach Reichweite, rise, radius, k) und kurzes Kamerawackeln (shakeSize, shakeLife s);
    // fire Stufe-3-Fensterbrände (flames Öffnungen, size Flammengröße, smokePuffs/smokeScale/smokeAlpha dichter Rauch, lightR/lightK Gefechtslicht,
    // sootSize/sootAlpha Rußkragen über jeder Öffnung: Größe in Flammengrößen und Deckkraft, nur weicher Rauch)
    ruin: {
      refSize: 64,
      minScale: 0.6,
      maxScale: 2.4,
      maxBursts: 24,
      maxPerFrame: 8,
      maxParticles: 640,
      maxFires: 20,
      dust: { life: 2.2, puffs: 7, rise: 16, spread: 24, radius: 10, k: 0.62 },
      debris: { life: 1.5, chunks: 6, bricks: 6, glass: 5, speed: 58, up: 92, fall: 185, collapseMul: 1.6 },
      collapse: { life: 3.4, puffs: 14, reach: 66, rise: 18, radius: 14, k: 0.72, shakeSize: 1.35, shakeLife: 0.35 },
      fire: { flames: 3, size: 7.5, smokePuffs: 6, smokeScale: 11.5, smokeAlpha: 0.65, lightR: 120, lightK: 0.78, sootSize: 1.5, sootAlpha: 0.6 },
    },
  },
  // Nachbearbeitung der Ansicht 3D (rein optisch, render3d/post3d.js; an ab Detailstufe Mittel; ersetzt dort die Umrisslinien).
  // ao: Kontaktschatten aus der Tiefe (k Stärke 0 … 1, radius Abstand der Proben in CSS-Pixeln, range Welt-px: weiter vorne liegende
  // Nachbarn zählen nicht, damit Ränder vor dem Hintergrund keinen Hof bekommen). haze: Luftdunst ab start bis end Bildhöhen hinter
  // der Bildmitte. grade.contrast: Anteil der S-Kurve. mood: je Lichtstimmung Dunstfarbe (haze), Dunststärke (hazeK), Sättigung
  // (sat, 1 = unverändert) und warm (> 0: Lichter wärmer, Schatten kühler).
  post3d: {
    // lines: dunkle Umrisslinien (comichaft) zusätzlich zeichnen; aus: ihr Tiefenbild dient nur Dunst und Kontaktschatten
    lines: false,
    ao: { k: 0.75, radius: 9, range: 60 },
    haze: { start: 0.1, end: 1.6 },
    grade: { contrast: 0.18 },
    mood: {
      morning: { haze: [214, 200, 196], hazeK: 0.34, sat: 1.03, warm: 0.03, contrast: 0.16 },
      day: { haze: [196, 210, 222], hazeK: 0.28, sat: 1.02, warm: 0.02, contrast: 0.18 },
      evening: { haze: [226, 178, 142], hazeK: 0.30, sat: 1.10, warm: 0.03, contrast: 0.16 },
      night: { haze: [54, 70, 104], hazeK: 0.28, sat: 1.08, warm: 0, contrast: 0.10 },
    },
    // HDR-Bildkette (Paket „Grafik HDR – Grundlage“, nur bei Detailstufe mit hdr und Fließkomma-Zwischenbild): Tonkurve auf den hellsten
    // Farbkanal. Bis knee unverändert, darüber weiche Schulter gegen 1 (Farbton bleibt); whiten: Anteil, um den sehr helle Werte Richtung
    // Weiß laufen (Feuerkern weißgelb). knee höher = Schnee und weiße Dächer bleiben heller, Lichter über 1 enger zusammengedrückt;
    // 0,95 statt 0,85: weiße Dächer im Winter verlieren so unter 1 Farbstufe (bei 0,85 im Mittel 3 bis 4,5 Stufen)
    hdr: { knee: 0.95, whiten: 0.25 },
    // Leuchten heller Stellen (render3d/bloom3d.js, Paket „Grafik HDR – Bloom“): k Stärke (0 = aus, Gewichte der Stufen ergeben 1, k hängt
    // nicht von levels ab), threshold Helligkeit (hellster Kanal), ab der es leuchtet (1 = nur, was über Weiß hinausgeht), knee Breite des
    // weichen Einsatzes über threshold (Helligkeitseinheiten), radius Breite (gröbere Stufe zählt mit radius / (1 + radius), 1 = Mitte),
    // levels Stufen der Verkleinerungskette, scale Größe der ersten Stufe zum Bild
    bloom: { k: 0.6, threshold: 1, knee: 0.5, radius: 1, levels: 5, scale: 0.5 },
    // Kantenglättung (render3d/aa3d.js, Paket „Grafik HDR – Kantenglättung“): edge Kontrastschwelle relativ zur Helligkeit, edgeMin Schwelle
    // in dunklen Bereichen, sub Stärke der Glättung innerhalb eines Pixels (0 … 1). Abnahme: sub 0,25 statt 0,75 und höhere Schwellen glätten
    // Dachkanten und Antennen gleich gut, weichen aber Gras, Putz und Schnee kaum auf (Kantenenergie −7 % statt −14 % gegenüber ohne)
    aa: { edge: 0.166, edgeMin: 0.0625, sub: 0.25 },
    // Leuchtende Quellen (render3d/fx3d.js, lights3d.js, Paket „Grafik HDR – Leuchtende Quellen“): Helligkeitsfaktor je Quelle, wirkt nur
    // mit HDR (Werte über 1 bleiben erhalten statt abgeschnitten); 1 = wie ohne HDR. Er multipliziert nur die Farbe, nie die Deckkraft.
    // fire: Feuerball, heißer Kern, Flammen, Glut und Schein des Feuers; flash: Blitz und Funken der Explosion, Mündungsfeuer, Abfangblitz;
    // tracer: Leuchtspur, Raketenflamme und -kopf, Glut der Granate, Täuschkörper; windows: leuchtende Fenster und Lampen der Gebäude bei
    // Nacht; lamps: Leuchtköpfe der Laternen und Lichterketten. Rauch, Staub, Erdklumpen, Brocken und Nebelwände leuchten nie.
    // Die Tonkurve (hdr) drückt alles über knee 0,95 auf höchstens 1 zusammen und lässt den Farbton: über etwa 1,3 bleibt vom Faktor nur
    // noch die Aufhellung dunklerer Ränder und der Bloom; zu große Werte brennen die weichen Ränder der Flecken zu harten Scheiben aus.
    emit: { fire: 1.6, flash: 2, tracer: 2, windows: 2, lamps: 2.5 },
    // Tilt-Shift (render3d/dof3d.js, Paket „Tilt-Shift“; nur Stufe high, Pausenmenü „Tiefenschärfe“, ?dof=0): Unschärfe zum oberen und
    // unteren Bildrand (Miniatur-Look einer Luftaufnahme). Der Unschärfekreis kommt aus der Tiefe, gemessen als Abstand zur Tiefe der
    // Bildmitte in Bildhöhen auf dem Boden (0 Mitte, ±0,5 Bildrand; unabhängig von Neigung und Zoom). band: Halbbreite des Bandes um die Mitte,
    // in dem nie unscharf wird; reach: Weite, über die der Kreis von 0 auf radius wächst; radius: größter Kreis in CSS-Pixeln (× Pixeldichte);
    // zoomFar: bis zu diesem Zoom volle Stärke (weit herausgezoomt), zoomNear: ab diesem Zoom nur noch min (nah gezoomt fast aus), dazwischen
    // weich; taps: Proben je Pixel der Faltung (höchstens 32); scale: Größe der Faltung zum Bild (0,5 = halbe Auflösung); blend: ab diesem
    // Kreishalbmesser (CSS-Pixel) ist ganz die Faltung zu sehen, darunter wird zum scharfen Bild gemischt
    dof: { band: 0.32, reach: 0.38, radius: 2.6, zoomFar: 0.6, zoomNear: 1.6, min: 0.05, taps: 24, scale: 0.5, blend: 1.2 },
    // Höhennebel (render3d/fog3dpost.js, Paket „Bodennebel und Lichtschächte“; Stufe fog, ?fog=0): Nebelschicht über dem Gelände, unten
    // dicht, nach oben dünner; liegt in Senken, Tälern und über Wasser, Hügel ragen heraus. Wird mit dem Luftdunst zu einer Mischung
    // zusammengeführt. base: Boden der Schicht in Welt-px über dem Wasserspiegel (MAPGEN.relief.water); thick: Dicke der Schicht (Welt-px,
    // darüber kein Nebel); scale: Höhe (Welt-px), auf der die Dichte auf gut ein Drittel fällt (kleiner = dünnere, flachere Schicht).
    // mood: je Lichtstimmung k Dichte (je Welt-px Weg am Boden der Schicht; 0 = kein Nebel), max größte Deckkraft (0 … 1), color Farbe
    // (0 … 255, nach der Lichtstimmung: nachts dunkel). Morgens deutlich, mittags kaum, abends warm, nachts bläulich.
    fog: {
      base: 0,
      thick: 110,
      scale: 35,
      mood: {
        morning: { k: 0.045, max: 0.45, color: [204, 202, 198] },
        day: { k: 0.01, max: 0.3, color: [210, 218, 226] },
        evening: { k: 0.026, max: 0.4, color: [236, 186, 150] },
        night: { k: 0.028, max: 0.38, color: [60, 78, 118] },
      },
      // Lichtschächte (Stufe shafts, nur mit Sonnenschatten): Schatten von Bäumen und Häusern im Nebel. k: Abdunklung der Nebelfarbe, wo der
      // Strahl ganz im Schatten liegt (0 = aus, 1 = schwarz); steps: Proben je Strahl in der Schicht (höchstens 16); scale: Auflösung des
      // Durchlaufs zum Bild (0,5 = halb); sigma: Tiefenunterschied (Welt-px), ab dem beim Hochskalieren ein Nachbar kaum noch zählt (Kanten)
      shafts: { k: 0.7, steps: 10, scale: 0.5, sigma: 6 },
    },
  },
  // Glanz der Objekte (render3d/shade3d.js, Paket „Glanz – Grundlage“, nur Bild): Sonnenglanz (Blinn-Phong) und Spiegelung des Himmels
  // mit Fresnel (Schlick). classes: Materialklassen; ihre Reihenfolge ist der Wert des Eckattributs aGloss (0 = matte = Bild wie ohne
  // Glanz), darum neue Klassen nur hinten anfügen. gloss 0 … 1: Glätte (0 = kein Glanz, auch bei metal; höher = schmaler, hellerer
  // Glanzpunkt und stärkere Spiegelung); metal 0 … 1: Metall (Glanz und Spiegelung in der eigenen Farbe, weniger eigene Farbe).
  // f0: Spiegelanteil senkrecht draufgesehen bei Nichtmetall (Lack, Glas ≈ 0,04); pMin, pMax: Breite des Glanzpunkts (Exponent) bei
  // gloss 0 und 1; sun: Stärke des Sonnenglanzes je Lichtstimmung (Farbe der Sonne, 0 … 255, mal k); env: Stärke der Himmelsspiegelung;
  // ground: Helligkeit des gespiegelten Bodens (Blick nach unten) als Anteil der Horizontfarbe; sky: Himmel je Lichtstimmung als Verlauf
  // Horizont (h) → Zenit (z), 0 … 255, nachts fast schwarz (kaum Spiegelung); none: Wert ohne Lichtstimmung.
  // hdrMax: Glanz darf mit HDR (Detail „hdr“) bis 1 + hdrMax über Weiß gehen (Bloom), 0 = bei 1 begrenzt wie ohne HDR.
  gloss3d: {
    classes: {
      matte: { gloss: 0, metal: 0 }, // matt: Bild wie ohne Glanz (Körper ohne Angabe)
      paint: { gloss: 0.45, metal: 0 }, // Lack (seidenmatt), Teamlack der Fahrzeuge
      metal: { gloss: 0.7, metal: 1 }, // blankes Metall (Rohre, Ketten, Felgen)
      glass: { gloss: 0.95, metal: 0 }, // Glas (Fenster, Kanzeln)
      sheet: { gloss: 0.55, metal: 0.5 }, // Blech (Dächer, Wellblech)
      brick: { gloss: 0.1, metal: 0 }, // Ziegel
      plaster: { gloss: 0.05, metal: 0 }, // Putz, Beton
      leaves: { gloss: 0.25, metal: 0 }, // Laub
      wet: { gloss: 0.85, metal: 0 }, // nass (Asphalt, Pflaster bei Regen)
      puddle: { gloss: 0.97, metal: 0 }, // Pfütze bei Regen (Paket „Glanz – Nässe“: Boden und Wege, render3d/weather3d.js)
    },
    f0: 0.04,
    pMin: 8,
    pMax: 512,
    sun: {
      k: 2.5,
      none: [255, 248, 235],
      morning: [255, 222, 190],
      day: [255, 248, 235],
      evening: [255, 190, 130],
      night: [72, 88, 124],
    },
    env: 1,
    ground: 0.45,
    sky: {
      none: { h: [205, 218, 228], z: [110, 152, 205] },
      morning: { h: [236, 206, 190], z: [120, 150, 200] },
      day: { h: [205, 218, 228], z: [110, 152, 205] },
      evening: { h: [240, 176, 128], z: [92, 104, 150] },
      night: { h: [34, 42, 64], z: [14, 20, 36] },
    },
    hdrMax: 1,
  },
  // Wasser der Ansicht 3D (rein optisch, Paket „Wasser“, render3d/ground3d.js FS_WATER, render3d/fx3d.js):
  // Spiegelung des Himmels über envColor (shade3d.js) mit Fresnel, Sonnenglitzern (bei HDR über 1 für Bloom),
  // zwei wandernde Wellen-Rauschlagen (Flussrichtung oder Wind), Farbe nach Tiefe mit durchscheinendem Grund,
  // weicher Uferschaum, Einschlag-Fontäne und Gischt im Wasser sowie Spritzer und Kielwelle für Fahrzeuge in Furten.
  water3d: {
    // Wellen: zwei wandernde Rauschlagen; wind = Windrichtung [x, y] (wenn keine Flussrichtung vorliegt),
    // scale1/2 = Kachelgröße des Rauschens, speed1/2 = Geschwindigkeit (Welt-px/s), angle2 = Winkel der zweiten Lage (rad),
    // warp = leichte Wellenkrümmung (Welt-px), normal = Neigungsstärke für Spiegelung und Glitzern, calmDepth = Tiefe bis volle Wellen
    wave: {
      wind: [0.9, 0.43],
      scale1: 2.5,
      speed1: 24,
      scale2: 1.45,
      speed2: 17,
      angle2: 0.55,
      warp: 8,
      normal: 1.55,
      calmDepth: 3.5,
    },
    // Tiefe und Grund: shallow/deep = Wasserfarbe [r, g, b] 0…1, bed = durchscheinender Grund (Sand/Kies) im Flachen,
    // bedDepth = Tiefe (px) für den Grund, bedAlpha = Sichtbarkeit des Grundes, deepDepth = Tiefe bis volles Tiefwasser,
    // deepDark = Abdunklung im tiefen Wasser
    depth: {
      shallow: [0.3, 0.51, 0.5],
      deep: [0.09, 0.2, 0.3],
      bed: [0.48, 0.52, 0.4],
      bedDepth: 12,
      bedAlpha: 0.45,
      deepDepth: 48,
      deepDark: 0.38,
    },
    // Fresnel-Spiegelung des Himmels (envColor): f0 = senkrechter Anteil, pow = Steilheit, strength = Stärke,
    // shallowMul = Anteil im flachen Wasser (tief = 1)
    fresnel: { f0: 0.05, pow: 3.5, strength: 0.85, shallowMul: 0.42 },
    // Sonnenglitzern (Blinn-Phong, bei HDR bis 1 + gloss3d.hdrMax über Weiß für Bloom):
    // broadPow/broadK = breiter Schimmer, sharpPow/sharpK = scharfes Funkeln, winterMul = Abschwächung im Winter
    glint: { broadPow: 18, broadK: 0.11, sharpPow: 260, sharpK: 1.65, winterMul: 0.5 },
    // Uferschaum: width = Grundbreite (px Tiefe), vary = Rausch-Streuung, edge = weicher heller Ufersaum, k = Deckkraft
    foam: { width: 3.4, vary: 2.0, edge: 2.0, k: 0.72 },
    // Einschlag im Wasser (render3d/fx3d.js): Fontäne, Gischt und Wellenring statt Erdklumpen und Staub
    splash: {
      life: 1.6, // Flugdauer der Wasserfontäne (s)
      jets: 12, // aufsteigende Wasserstrahlen und Tropfen
      up: 145, // Aufwärtsgeschwindigkeit (Welt-px/s)
      speed: 42, // seitliche Streuung (Welt-px/s)
      fall: 230, // Fallbeschleunigung (Welt-px/s²)
      mistLife: 2.2, // Dauer der Gischt-Wolke (s)
      mistPuffs: 8, // Gischt-Schwaden
      mistReach: 34, // Ausbreitung der Gischt (Welt-px)
      mistK: 0.62, // Deckkraft der Gischt
      ringLife: 2.0, // Dauer des Wellenrings am Einschlagort (s)
      ringReach: 44, // größter Radius des Wellenrings (Welt-px)
    },
    // Fahrzeuge in Furten (render3d/fx3d.js): Spritzer und V-Kielwelle bei Bewegung durch seichtes Wasser
    ford: {
      minSpeed: 8, // Mindestbewegung (Welt-px/s), ab der Kielwelle und Spritzer entstehen
      wakeLen: 38, // Länge der V-Kielwelle hinter dem Fahrzeug (Welt-px)
      wakeSpread: 0.52, // Öffnung der V-Kielwelle (Breite / Länge)
      wakeAlpha: 0.58, // Deckkraft der Kielwelle
      splashes: 5, // Spritzer je Fahrzeug (skaliert mit Detailstufe)
      splashH: 13, // maximale Spritzhöhe (Welt-px)
      splashAlpha: 0.72, // Deckkraft der Spritzer
    },
  },
  // Bildrate (Pausenmenü „Bildrate“, nur Darstellung): höchstens so viele Bilder je Sekunde (0 = frei, so schnell wie der Bildschirm).
  // 60 reichen für ein Echtzeit-Strategiespiel und schonen Grafikkarte, Lüfter und Akku auf 120- bis 144-Hz-Bildschirmen.
  frameCap: {
    levels: { 30: 30, 60: 60, off: 0 },
    phone: '60',
    desktop: '60',
    weak: '60',
  },
  // Vorbau der Stadt-Geometrien in 3D (Paket „Static“, Town3D.warmStep): Bauabschnitte, Werksstufen und Hausstufen werden in freien
  // Bildern in den Zwischenspeicher gebaut statt im Bild des Erscheinens (2 bis 9 ms je Schlüssel, mehrere zugleich bis 13 ms).
  townWarm3d: {
    budgetMs: 2, // je Bild höchstens so lange neue Stücke anfangen (ein Stück läuft zu Ende)
    startBelowMs: 5, // nur, wenn das Bild bis zum Ende der Objekte weniger als so viele ms gebraucht hat
  },
  roadBuild: {
    budgetMs: 2, // Straßenpfade (render/citylayer.js): nach einer Änderung der Straßen je Bild höchstens so lange neu bauen (ein Schritt läuft zu Ende); der Rest folgt in den nächsten Bildern
  },
  shadows3d: {
    levels: { off: null, mid: { size: 1024, radius: 1.5 }, high: { size: 2048, radius: 2 } },
    phone: 'mid',
    desktop: 'high',
    weak: 'off', // schwaches Gerät (BALANCE.graphics.weak): Standard ohne Schattenkarte
    margin: 96,
    snap: 128,
    opacity: { none: 0.4, day: 0.4, morning: 0.35, evening: 0.34, night: 0.16 },
    bias: -0.0005,
    // Weiche Schatten (Paket „Weiche Schatten“, sun3d.js passt THREE.ShaderChunk.shadowmap_pars_fragment zentral an):
    // Stufe high nutzt PCSS (Blockersuche + Halbschatten nach Abstand Empfänger–Blocker und Sonnengröße),
    // Stufe mid feste weiche Poisson-Filterung (billiger, ohne Rauschen je Bildpixel).
    // sunSize: scheinbare Sonnengröße (Schattenkarten-Breiten je Tiefeneinheit, größer = weicherer Halbschatten mit Abstand)
    // blockerSamples: Proben der Blockersuche auf Stufe high (PCSS, zusätzlich zum Mittelpunkt gegen schmale Werfer)
    // filterSamples: Poisson-Proben der Filterung je Stufe (mid fest auf Hardware-PCF, high variabel nach Halbschattenbreite)
    // minPenumbra / maxPenumbra: kleinste und größte Halbschattenbreite in Texeln der Schattenkarte (high)
    soft: {
      sunSize: 0.05,
      blockerSamples: 12,
      filterSamples: { mid: 8, high: 16 },
      minPenumbra: 1.0,
      maxPenumbra: 10.0,
    },
    // Kleinkram ohne Schatten (Paket „Schattenwerfer und Fernform 3D“): Arten, deren ganze Sätze auf dieser Stufe nicht in die
    // Schattenkarte kommen (Ebene CAST aus, im Bild unverändert, kein zusätzlicher Draw-Call). bench Parkbank, bale Heuballen, crate
    // Versorgungskiste (Props3D), fern Farn (Nature3D). Stufe fehlt: alles wirft. Auf Mittel (1024 Texel) sind ihre Schatten nur ein
    // paar Texel groß, kosten aber je Satz einen Draw-Call in der Karte.
    noCast: { mid: ['bench', 'bale', 'crate', 'fern'] },
  },
  // Tag und Nacht der Ansicht 3D (rein optisch, render3d/lights3d.js, Durchlauf „Lichter“ nach der Lichtstimmung, additiv).
  // elev: Sonnenhöhe je Lichtstimmung (z-Anteil des Lichtvektors; ohne Stimmung wie render/ground.js LIGHT_ELEV 0,62): morgens und
  // abends flacher, also längere Schatten. night: Nachtanteil der Fenster (0 … 1, kit3d uNight; ab 0,4 brennen auch Laternen,
  // Schaufenster, Glaskanzeln). glow: Stärke des Lichter-Durchlaufs je Stimmung (fehlt = aus). windows: Helligkeit der leuchtenden
  // Fenster und Lampen im Durchlauf (kommt zur abgedunkelten Farbe dazu), windowColor ihre Farbe (warm, gelblich). max: höchstens so viele Lichtflecken
  // je Bild (die der Bildmitte nächsten). lamp: Laterne der Karte (r Radius des Lichtflecks in Welt-px, k Stärke, color, head Radius
  // und z Höhe des Leuchtkopfs); house: warmer Schein um ein Haus mit Fenstern (Stadt und Kartenstadt; r über die halbe Grundfläche hinaus).
  lights3d: {
    elev: { morning: 0.42, day: 0.62, evening: 0.38, night: 0.62 },
    night: { evening: 0.45, night: 1 },
    glow: { evening: 0.4, night: 1 },
    windows: 0.42,
    windowColor: [255, 190, 110],
    max: 160,
    lamp: { r: 78, k: 0.46, color: [255, 212, 146], head: 5, z: 33.2 },
    house: { r: 44, k: 0.36, color: [255, 190, 114] },
    // Mündungsfeuer als Lichtquelle: jeder Schuss (Effekt shell, tracer, muzzle) wirft für `time` s einen flackernden Schein auf den
    // Boden um den Schützen; Stärke × mood der Lichtstimmung (tags schwach, nachts voll); höchstens max je Bild, die nächsten zuerst
    flash: {
      time: 0.1,
      max: 48,
      mood: { none: 0.35, day: 0.35, morning: 0.55, evening: 0.85, night: 1 },
      cannon: { r: 72, k: 0.95, color: [255, 196, 112] }, // Kanone (Panzer, Panzerabwehr): Effekt shell
      mortar: { r: 60, k: 0.8, color: [255, 186, 100] }, // Mörser: Effekt muzzle
      flak: { r: 44, k: 0.6, color: [255, 170, 110] }, // Flugabwehr: Leuchtspur mit FLAK-Klang
      gun: { r: 30, k: 0.45, color: [255, 214, 140] }, // Gewehr und MG: Leuchtspur
      // Explosion (Effekt explosion, ohne Baggerstaub dig): Schein am Einschlag, leuchtet boomTime s nach; r und k × Größe der
      // Explosion (SIZE in render/fx.js: Treffer 0,75, Granate 1, Gebäude 1,7; k höchstens × boomKMax)
      boomTime: 0.45,
      // spotK: Faktor auf die additiven Bodenflecken der Gefechtslichter (Mündungsfeuer, Explosionen, Brände, die nicht als 3D-Punktlicht
      // laufen; auf Detailstufe low alle). Ohne Tonkurve addieren sie direkt auf 8 Bit und brennen bei Abendrot zu gelben Scheiben aus.
      spotK: 0.65,
      boom: { r: 105, k: 1.05, color: [255, 160, 72] },
      boomKMax: 1.3,
      // Gefechtslicht (Paket „Gefechtslicht“, render3d/shade3d.js, lights3d.js): Die stärksten pointMax Quellen (Explosionen,
      // Mündungsfeuer, Brände; nahe der Bildmitte bevorzugt) beleuchten Boden und Objekte als 3D-Punktlichter mit Abfall und Glanz;
      // alle übrigen Quellen bleiben additive Bodenflecken. Nur Stufen mid/high (detail3d.levels.*.pointLights).
      pointMax: 8, // höchstens so viele 3D-Punktlichter in der gemeinsamen Uniform-Liste (Schleife in den Fragment-Shadern)
      pointHeight: 16, // Standardhöhe (Welt-px über dem Boden) für Mündungsfeuer-Punktlichter
      boomHeight: 22, // Höhe (Welt-px über dem Boden) für Explosions-Punktlichter
      pointDiffuse: 1.8, // Diffusstärke der Punktlichter auf Flächen
      pointSpec: 1.2, // Glanzstärke der Punktlichter (shadeSpec) auf glänzenden Flächen (Metall, Lack, Glas, Nässe)
      pointHdr: 1.35, // Verstärkung bei HDR (Werte über 1 für Tonkurve und Bloom über glossOut/glossLift; ohne HDR 1)
      // Feuer (brennende Wracks, Häuser und Gebäude) als ruhig flackernde Gefechtslicht-Quellen (render3d/lights3d.js fireSources):
      // r/k Wracks und Fahrzeuge, houseR/houseK Häuser und Gebäude, z Höhe über Boden, flicker Anteil, speed Takt (rad/s)
      fire: { r: 85, k: 0.58, houseR: 115, houseK: 0.72, color: [255, 145, 55], z: 14, flicker: 0.14, speed: 5.5 },
    },
  },
  // Fahrzeugwracks in 3D (rein optisch, render3d/wrecks3d.js): Turm deterministisch aus w.id verdreht und leicht verrutscht,
  // ein Teil (blowShare) abgesprengt neben der Wanne am Boden; sinken in den letzten wreckFade Sekunden ein (sinkMin).
  wrecks3d: {
    blowShare: 0.3, // Anteil der Wracks mit Turm, bei denen der Turm abgesprengt neben der Wanne am Boden liegt
    shiftMax: 2.5, // kleiner Versatz eines auf der Wanne verbliebenen Turms (Modell-px)
    tiltMax: 0.14, // leichte Schräglage eines aufgesetzten Turms (rad)
    blowDistMin: 8, // kleinster Abstand eines abgesprengten Turms von der Mitte (Modell-px)
    blowDistMax: 14, // größter Abstand eines abgesprengten Turms von der Mitte (Modell-px)
    blowTiltMax: 0.28, // Schräglage eines abgesprengten Turms am Boden (rad)
    sinkMin: 0.35, // kleinste Höhenstreckung beim Einsinken und Verblassen am Lebensende
  },
  // Meldungen mit Drosselung (game.notify): Mindestabstand in s zwischen zwei gleichen Meldungen je Team (ohne Eintrag shortageWarn)
  notify: {
    crateGone: 5, // „Der Gegner hat die Kiste zuerst“
    crateStuck: 10, // „Kein Weg zur FOB“
    crateDrop: 5, // „Kistenträger gefallen“
    houseTaken: 3, // „Gebäude ist vom Gegner besetzt“
    houseFull: 3, // „Gebäude ist voll“
    noUni: 30, // „Forschung ruht: keine Universität“
  },
  // Standards im Startmenü (das Menü merkt sich die letzte Wahl je Gerät). new Game() ohne Angabe schaltet alles aus (Tests).
  // Replays (Paket „Replays“, PRD §16a): Aufzeichnung der Spielerbefehle, Abspielen rechnet die Partie neu
  replay: {
    sumEvery: 60, // Abstand der Prüfsummen in Spielsekunden (Abweichung beim Abspielen wird ab dieser Minute gemeldet)
    ext: '.flreplay', // Dateiendung der Replay-Dateien (gzip-gepacktes JSON)
  },
  // Verbände (Paket GRP, docs/superpowers/specs/frontline6-grp.md): geführte Steuergruppen im Spielzustand. Status je Schritt:
  // im Gefecht (Ziel oder Treffer vor weniger als combatHold s), füllt auf (unter Soll, fehlender Typ in Ausbildung), geschwächt, bereit
  squad: {
    slots: 10, // Plätze je Team (Ziffern 1–9 und 0)
    nameMax: 24, // höchste Länge des Namens (Zeichen)
    combatHold: 5, // so viele s nach dem letzten Treffer eines Mitglieds gilt der Verband noch als „im Gefecht“
    weakFrac: 0.6, // „geschwächt“ unter diesem Anteil: Summe der Lebensanteile (hp/maxHp) der Mitglieder durch Summe der Sollstärke
    holdMs: 500, // Touch: so lange einen Chip halten öffnet das Menü des Platzes (ms)
    plusMin: 2, // Plus-Chip (Touch) ab so vielen gewählten eigenen Einheiten
  },
  // Routineautomatik (AUTO): optionale Hilfen für geführte Verbände und die Armee.
  auto: {
    every: 2, // Sekunden zwischen Entscheidungen der Routineautomatik
    repairBelow: 0.55, // Bodenfahrzeug fährt bei weniger als 55 % Lebenspunkten zur Reparatur
    supplyBelow: 0.30, // Nachschub für weniger als 30 % Munition oder Treibstoff
    cityLowStock: 200, // Vorrat unter diesem Wert erhält bei knapper Kasse zuerst Rohwaren
  },
  menuDefaults: { conquest: true, opponents: 1, difficulty: 'normal', weather: 'random', research: true, river: true, buildRules: true }, // buildRules: Baugebiet der Stadt (seit v5.78)
  resNames: { money: 'Geld', bm: 'Baumaterial', mun: 'Munition', fuel: 'Treibstoff' },
  teamNames: ['Blau', 'Rot', 'Grün', 'Gelb'], // Team 2 und 3 nur im Modus Eroberung (bis zu 4 Spieler)
  // Teamfarben (Paket MAT, docs/prd/art-direction.md §4): rot-grün-sicher, Abstand nach Machado-Simulation (Deuteranopie 0,400, Protanopie 0,429),
  // dazu die Form-Codes ▲ ◆ ■ ● (render/sprites.js drawUnitSymbol, render3d/units3d.js Dachzeichen) und der dunkle Rand BALANCE.teamMark.rim.
  teamColors: ['#3b82f6', '#c9362c', '#1ea886', '#f0c946'],
  // Bodenabnutzung der Bodenfahrzeuge (Paket MAT, render3d/units3d.js + solids3d.js): Staub und Schlamm an Ketten, Rädern und Unterwanne
  unitDirt: {
    height: 0.6, // so hoch (Anteil der Wannenhöhe über dem Boden) reicht der Schmutz; darüber ist der Lack sauber
    amount: 0.75, // Anteil Schmutzfarbe ganz unten (0 … 1)
    color: '#5f4f3b', // Staub und Schlamm (art-direction §3: Bodenschmutz an Ketten)
    glossCut: 0.65, // so viel des Glanzes (Lack, Metall) nimmt der Schmutz weg am Boden (0 … 1)
    grain: 0.45, // Fleckigkeit: Anteil, um den der Schmutz je nach Stelle schwankt (0 gleichmäßig)
  },
  // Teammarkierung an den 3D-Modellen (Paket MAT, render3d/solids3d.js, units3d.js, render/unitpaint.js)
  teamMark: {
    rim: '#14181c', // dunkler Kontrastrand um jede Markierung und jedes Symbol (art-direction §4)
    rimGrow: 1.4, // Randplatte hinter einer Markierungsfläche: so viel größer als die Fläche (Faktor um ihre Mitte)
    rimDepth: 0.03, // Randplatte liegt so viele Modellpixel hinter der Markierungsfläche
    emblemMax: 6.5, // Dachzeichen (▲ ◆ ■ ●): größte Kantenlänge in Modellpixeln
    emblemMin: 2.4, // kleinere Zeichen entfallen (Modell zu klein)
    emblemFill: 0.5, // Kantenlänge des Zeichens als Anteil der kleineren Modellkante (Turm bzw. Wanne)
    emblemFlat: 1.1, // so viel darf das Dach unter dem Zeichen höhenmäßig schwanken (Modellpixel), sonst sucht es weiter
    emblemLift: 0.15, // Zeichen schwebt so viele Modellpixel über dem höchsten Dachpunkt unter ihm
    emblemSkip: ['f16', 'f22', 'su27', 'u2', 'a10', 'b2', 'c130', 'fpv'], // Luftfahrzeuge mit eigener Flügel-/Leitwerksmarkierung und Kamikazedrohne
  },
};
