// Stadt (SimCity-Teil, seit v4.75): Werte der Zonenstadt (seit v4.82 auf der ganzen Karte, im eigenen Gebiet). Regeln: PRD §15. Kein DOM.
// Alle Zahlen hier einstellbar; nach Änderungen PRD §15 und Hilfetexte prüfen.
// Werte je Zellenart (Preis, Baumaterial, Größe, Strom, KI-Zielwert) stehen seit v5.59 im Register js/data/citykinds.js, Werte je Ware
// (Ertrag, Marktpreise) und je Rohware (Einfuhrpreis) in js/data/goods.js; die Tabellen hier werden daraus abgeleitet (gleiche Schlüssel wie bisher).
import { CITY_KINDS } from './citykinds.js';
import { GOODS, IMPORTS } from './goods.js';

/** Tabelle Zellenart → Wert des Feldes `field` im Register (nur Arten mit Wert; Räumen ist keine Zellenart). */
const byKind = (field) => Object.fromEntries(CITY_KINDS.filter((e) => e.id && e[field] !== undefined).map((e) => [e.key, e[field]]));
/** Tabelle Ware → Wert des Feldes `field` im Warenregister. */
const byGood = (field) => Object.fromEntries(Object.entries(GOODS).filter(([, d]) => d[field] !== undefined).map(([g, d]) => [g, d[field]]));

export const CITY = {
  // ---- Schnelleinstellungen ----
  cell: 64, // Kantenlänge einer Stadtzelle auf der Karte (px, Vielfaches der Kachel 32); das Stadtraster deckt seit v4.82 die ganze Karte
  fobMargin: 64, // um jede Hauptstadt bleibt so viel Platz frei (px; dort erscheinen neue Einheiten)
  // Gebiet (seit v4.82): gebaut werden darf nur in Zellen im eigenen Gebiet. Radien in Zellen.
  territory: { main: 10, fob: 4, building: 2, interval: 1 }, // um die Hauptstadt, um jede andere fertige FOB, um jedes fertige Stadtgebäude; Neuberechnung alle interval s
  // Baugebiet (seit v5.78, Schalter „Baugebiet“ im Startmenü; nur mit `buildRules` im Spiel, Regel in js/game/city/cells.js `buildWhy`):
  // Stadtgebäude nur im eigenen Gebiet, nur auf erkundetem Gelände, nicht nahe sichtbarem Feind, nicht in der Konfliktzone.
  build: {
    fobClaim: 6, // Gebietsradius (Zellen) einer FOB mit dieser Regel; ohne sie gilt territory.fob (4), damit die KI ohne Regel gleich bleibt
    // Großbauten, für die das Gebiet nur als ganze Fläche zählt (Paket „Großbau am Gebietsrand“): eine Zelle des Quadrats im Gebiet genügt,
    // die übrigen dürfen beliebig weit hinausragen. Erkundung, Konfliktzone, Feind und Viertel gelten weiter für jede Zelle, die Anschlusspflicht wie bei allen Großbauten.
    anyClaim: ['barracks', 'factory'],
    buildingClaim: 3, // Gebietsradius (Zellen) um jedes fertige Stadtgebäude mit dieser Regel, bei Großbauten ab ihrem Rand (seit v5.90; ohne Regel territory.building = 2 ab der Ankerzelle)
    enemyR: 500, // Abstand (px), in dem keine Stadtzelle an sichtbare gegnerische Bodeneinheiten oder gegnerische Gebäude grenzt
    noZone: true, // Schalter: Stadtzellen nicht in der Konfliktzone (Kreis game.zone)
    // Anschlusspflicht (Paket „Straßen“, Teil 1): Stadtgebäude nur auf Zellen, die an eine Straße mit Verbindung zum Lager der
    // Hauptstadt grenzen (Großbau: eine Randzelle genügt). Straße, Gleis, Bahn und Rollfeld sind frei.
    needRoad: true,
  },
  // Einwohner als Truppen (seit v4.82): ausgebildete Einheiten brauchen so viele freie Einwohner (Startarmee und Nachschub nicht)
  crew: { default: 1, fobTruck: 2, ifv: 3, tank: 3, tank2: 3, flak: 2, sam: 2, gepard: 3, pzh: 4, mlrs: 4, excavator: 2, bridgelayer: 2, recovery: 2, jammer: 2, littlebird: 2, transporter: 2, gunship: 2, f16: 2, f22: 2, u2: 2, su27: 2, a10: 2, b2: 2, c130: 3 },
  // Flucht (seit v4.82): Wohnzellen in der Konfliktzone leeren sich, wenn in ihnen oder den Nachbarzellen geschossen wird
  flee: { reach: 1, calm: 60 }, // Nachbarschaft (Zellen) und Ruhezeit (s), bis die Bewohner zurückziehen dürfen
  startStock: { bm: 1500, mun: 600, fuel: 1000 }, // Startlager der Hauptstadt bei eingeschalteter Stadt (sonst unendlich)
  yield: byGood('yield'), // Register js/data/goods.js: höchster Ertrag je Arbeiter und Sekunde in Werken (BM-Werk, Munitionswerk, Raffinerie, Kerosin-Raffinerie, Stahlwerk), begrenzt durch die angelieferten Rohwaren
  sight: 160, // Sichtradius (px) jedes fertigen Stadtgebäudes ab seinem Rand (seit v5.25; Großbauten + halbe Diagonale): hebt den Kriegsnebel um die eigene Stadt auf
  taxPop: 0.03, // Geld/s je Einwohner
  taxCom: 0.07, // Geld/s je Arbeiter im Gewerbe (seit v5.20 0,07, vorher 0,15); wirkt nur mit Versorgung, siehe CITY.shop
  // Steuerbremse (seit Paket Balance-Steuern): Die Steuer der Stadt zählt bis `from` Geld/s voll; jeder Teil darüber zählt nur zu `rest`.
  // So wächst das Steuereinkommen in großen Städten nicht mehr beliebig schnell. `from: Infinity` schaltet die Bremse ab.
  taxBrake: { from: 15, rest: 0.3 },
  // Gewerbe und Markt (seit v5.20, AP3b): Sie brauchen Baumaterial aus dem Lager der Hauptstadt, über die Straße angeliefert.
  // need: Baumaterial je Arbeiter und Sekunde; base: Anteil von Steuer und Zufriedenheit ohne Versorgung (mit voller Versorgung zählt alles);
  // per: Gewerbe wächst (neue Stufe) nur, solange seine Arbeitsplätze höchstens so viele sind wie arbeitsfähige Einwohner × per.
  shop: { need: 0.004, base: 0.3, per: 0.25 },

  // ---- Bau ----
  cost: byKind('cost'), // Register js/data/citykinds.js (Feld cost): Geld je Zelle, bei Großbauten (size) je Gebäude (Abriss kostenlos, keine Erstattung)
  // Großbauten (seit v5.00): Kantenlänge in Zellen (fehlt = 1; seit v5.03 auch gerade). Ein Großbau ist ein Gebäude: eine Stufe, ein
  // Ziel mit Trefferpunkten hp × Kantenlänge, Arbeitsplätze und Strom wie eine Zelle; Straße an irgendeiner Außenzelle reicht.
  // Seit v5.08 sind auch die Werke (BM-Werk, Munitionswerk, Raffinerie, Stahlwerk) 2 × 2 groß, mit eigenem Aussehen (render/works.js).
  size: byKind('size'), // Register js/data/citykinds.js (Feld size)
  // Nicht mehr baubar: der Flughafen 10 × 10 (bis v5.34), ersetzt durch den Fliegerhorst aus Bausteinen (seit v5.35: Bahn, Stellplatz,
  // Tower, Kerosintank, Munitionslager; CITY.air). Die Zellenart bleibt nur als Platzhalter in KINDS (Nummer 17), damit die Nummern
  // der späteren Arten gleich bleiben; Werkzeug, Bild und Daten gibt es seit v5.56 nicht mehr (Stände im aktuellen Format mit so einer
  // Zelle laden, Stände anderen Formats nicht: SAVE_FORMAT).
  retired: CITY_KINDS.filter((e) => e.retired).map((e) => e.key), // Register js/data/citykinds.js (Feld retired): ['airport']
  // Räumen reißt seit v5.16 auch diese Gebäude der Karte ab (Häuser, Hallen, Fabriken der Zonenstadt und außerhalb), kostenlos wie das
  // übrige Räumen; besetzte Häuser nicht. Wachtürme, Zug, Mauern, Fels und Wasser bleiben.
  clearable: ['house', 'hall', 'factory'],
  costBm: byKind('bm'), // Register js/data/citykinds.js (Feld bm): Baumaterial je Zelle aus dem Lager der Hauptstadt (seit v4.83: Straßen kosten Baumaterial statt Geld)

  // ---- Ausbildung (seit v4.96, PRD §15) ----
  // Mit Stadt bilden nur diese Stadtgebäude Truppen aus (die Hauptstadt nicht mehr). Sie bezahlen direkt aus der Stadt:
  // Geld aus der Kasse, Metall aus dem Stadtlager, Einwohner als Truppen; kein LKW nötig, egal wo sie stehen.
  produces: {
    barracks: ['rifleman', 'medic', 'at', 'manpads', 'flamer', 'mortarteam', 'sniper', 'sapper', 'commander'], // Kaserne: Soldaten
    factory: ['truck', 'scout', 'engineer', 'fobTruck', 'ifv', 'tank', 'tank2', 'flak', 'sam', 'gepard', 'pzh', 'mlrs', 'excavator', 'bridgelayer', 'recovery', 'jammer'], // Fabrikhalle: alle Fahrzeuge (auch das FOB-Fahrzeug)
    heliport: ['littlebird', 'transporter', 'gunship', 'drone', 'fpv'], // Heliport: Hubschrauber (seit E10 auch die Aufklärungsdrohne, seit E11 die Kamikazedrohne)
    stand: ['f16', 'f22', 'u2', 'su27', 'a10', 'b2', 'c130'], // Stellplatz/Hangar (seit v5.35, F-22 seit v5.82, U-2 seit v5.83, Su-27 im Paket „Su-27“): je Stellplatz zwei Kampfflugzeuge (CITY.air.standJets, F-16, F-22 und Su-27 teilen sich die Plätze); die U-2 belegt den ganzen Stellplatz (standSlots), die dort auch stehen, tanken und nachladen
  },
  trainSlots: [0, 2, 3, 4], // gleichzeitige Ausbildungen von Kaserne, Heliport und Stellplatz je Stufe (Stufe 1 wie früher die Hauptstadt)
  factoryLines: [0, 1, 2, 3], // Fertigungslinien der Fabrikhalle je Stufe: so viele Fahrzeuge baut sie gleichzeitig
  // Ausbau der Fabrikhalle auf Stufe 2 bzw. 3 (Befehl cityUpgrade, sofort fertig): Geld und Baumaterial aus dem Lager der Hauptstadt.
  // Sie wächst nicht von selbst; der Ausbau soll spürbar kosten
  factoryUpgrade: { 2: { money: 1000, bm: 1000 }, 3: { money: 3000, bm: 3000 } },
  // Einwohner der Stadt, ab denen Kaserne und Heliport die Stufe 2 bzw. 3 erreichen (danach upgradeTime s Ausbau); kein Abstieg,
  // wenn die Einwohner später sinken
  trainerPop: [0, 0, 300, 900],

  // ---- Heilen und Reparieren (seit v5.01, PRD §15) ----
  // Ausbildungsgebäude pflegen ihre Einheiten: Kaserne heilt Soldaten, Fabrikhalle repariert Bodenfahrzeuge, Heliport Hubschrauber.
  // Das Krankenhaus heilt nur Soldaten, schneller und weiter. Wirkt auf eigene Einheiten, deren Mitte im Umkreis liegt
  // (radius Felder um das Gebäude, ein Feld = CITY.cell), erst delay s nach dem letzten Treffer; mehrere Gebäude zählen nicht doppelt.
  care: {
    delay: 6, // s ohne Treffer, bevor geheilt oder repariert wird
    levelMul: [0, 1, 1.5, 2], // Tempo × je Stufe des Gebäudes
    metalShare: 0.5, // Reparatur kostet Metall aus dem Stadtlager: metalCost der Einheit × repariert/maxHp × metalShare (Soldaten gratis)
    by: {
      barracks: { units: 'inf', radius: 2, rate: 0.02 }, // Soldaten, Anteil maxHp je s (Stufe 1: 50 s von 0 auf voll)
      factory: { units: 'ground', radius: 2, rate: 0.02 }, // Bodenfahrzeuge
      heliport: { units: 'air', radius: 2, rate: 0.03 }, // Hubschrauber
      hospital: { units: 'inf', radius: 3, rate: 0.05 }, // Krankenhaus: Soldaten (Stufe 1: 20 s von 0 auf voll)
    },
    // Werkstatt der Fabrikhalle (Paket „Werkstatt“): die südliche Zellenreihe des 5 × 5-Quadrats ist für eigene Einheiten befahrbar,
    // darin n Reparaturplätze nebeneinander. Rechtsklick auf die eigene Fabrikhalle (Befehl workshop) schickt Fahrzeuge auf freie Plätze.
    // Maße in px ab der Mitte der Fabrikhalle (gleich im 3D-Modell, render/bigplan.js): Plätze ab x0, je w breit, Haltepunkt bei y.
    workshop: {
      kind: 'factory', // Großbau mit Werkstatt
      n: 5, // Reparaturplätze
      x0: -150, // linke Kante des ersten Platzes (px ab Mitte)
      w: 60, // Breite je Platz (px)
      y: 124, // Haltepunkt der Fahrzeuge (px südlich der Mitte, in der südlichen Zellenreihe)
      mul: 1.5, // Reparatur auf einem Platz × so schnell wie im Umkreis der Fabrikhalle
    },
  },

  // ---- Einfuhr (Paket „Import“, PRD §15) ----
  // Rohwaren (Register IMPORTS in js/data/goods.js) kommen von außerhalb der Karte. Einfuhrpunkte: jede eigene Straßenzelle in der
  // äußersten Zeile oder Spalte des Stadtrasters (Durchsatz nur durch Straßenkapazität und Stau begrenzt, CITY.transport) und jeder
  // fertige Güterbahnhof, den eine durchgehende Kette aus Gleisen (4er-Nachbarschaft) mit einem Gleis am Kartenrand verbindet.
  // Werke fordern je Schritt so viel an, wie sie verarbeiten (need × Leistung), vom nächsten Einfuhrpunkt über die Straße; bezahlt wird
  // je angekommener Einheit (price), solange Geld da ist. Ein Werk mit vollem Lager für sein Produkt fordert nichts an.
  import: {
    station: [0, 40, 80, 140], // Rohwaren je s je Stufe eines angeschlossenen Güterbahnhofs (alle Sorten zusammen), mal Besetzung, Strom und Stimmung wie jedes Gebäude
    price: Object.fromEntries(Object.entries(IMPORTS).map(([g, d]) => [g, d.price])), // Register js/data/goods.js (Feld price): Geld je angekommener Einheit
  },
  // Ressourcenkette (seit v5.08, seit Paket „Import“ mit Bedarf je Rohware) für Werke und Flussanzeige (Knopf „Ressourcen“, js/game/flow.js,
  // PRD §15 „Ressourcenanzeige“): Werk → need = Rohwaren je Einheit Produkt (alle nötig: Ausstoß = kleinster Anteil), to = Produkt.
  // Bei jeder Änderung an Rohwaren, Werken oder Waren hier und in updateCity (js/game/city/economy.js) mitpflegen; test/flow.test.js prüft beides.
  chain: {
    bm: { need: { raw: 1 }, to: 'bm' }, // Baumaterial-Werk: Rohmaterial → Baumaterial
    steel: { need: { ore: 2 }, to: 'metal' }, // Stahlwerk: Eisen → Stahl (Schlüssel metal, bleibt im Stadtlager)
    fuel: { need: { oil: 1 }, to: 'fuel' }, // Raffinerie: Öl → Treibstoff
    kero: { need: { oil: 1.2 }, to: 'kero' }, // Kerosin-Raffinerie (seit v5.20): Öl → Kerosin (Stadtlager)
    mun: { need: { ore: 0.5, expl: 0.5 }, to: 'mun' }, // Munitionswerk: Eisen und Sprengstoff → Munition (seit Paket „Import“ kein Stahl mehr)
  },
  // Startviertel (seit v4.84): steht zu Beginn fertig (Stufe 1) neben der Hauptstadt; seit Paket „Import“ führt eine Straße von ihm zum
  // nächsten Kartenrand, damit die Raffinerie ab Sekunde 0 Öl einführt (keine Ölquelle mehr)
  // Seit v5.03: über der Straße die Großbauten Kaserne (4 × 4) und Fabrikhalle (seit v5.33 5 × 5, vorher 8 × 8) nebeneinander, big = [Art, Spalte ab Straßenanfang]
  // Ein Großbau in row (seit v5.08 die 2 × 2-Raffinerie) beginnt an seiner Spalte und reicht nach rechts und unten (dort null).
  // Straßenlänge, die Zellen darunter, die Großbauten darüber; search: Zellen um die Hauptstadt, in denen das ganze Viertel Platz sucht
  // (dazu die Höhe der Großbauten); looseSearch: Zellen um die Hauptstadt für die Großbauten einzeln, wenn das Viertel nirgends passt
  // depot (Paket „Rathaus und Lager“): das Startlager steht über der Straße rechts neben der Fabrikhalle
  startQuarter: { road: 12, row: ['res', 'fuel', null, 'res'], big: [['barracks', 0], ['factory', 4], ['depot', 10]], search: 8, looseSearch: 36 },
  // Grundriss des Industrieparks der Stadt-KI (Paket „Industriepark“, js/ai/city/park.js), 9 × 5 Zellen, Gleis nach unten, gedreht in vier
  // Richtungen: r = Straße, S = Güterbahnhof (Kantenlänge size.station), W = Werksplatz (2 × 2, grenzt an den Bahnhof und an eine Straße),
  // g = erste Gleiszelle (von dort zum Kartenrand), . = frei
  parkPlan: ['rrrrrrrrr', 'rWWSSSWWr', 'rWWSSSWWr', 'rWWSSSWWr', 'rWW.g.WWr'],
  startMetal: 400, // Stahl im Hauptlager zu Beginn (Stahl bleibt dort, LKW fahren es nicht; Schlüssel metal)
  startKero: 300, // Kerosin im Stadtlager zu Beginn (seit v5.20; F-16 und Hubschrauber tanken es)
  // Metall je ausgebildeter Einheit (zusätzlich zum Geld); fehlt die Sorte, kostet sie kein Metall
  // seit Paket Balance-Preise (Metall alt→neu): ifv 60→120, tank 120→250, pzh 140→280, mlrs 160→300, gepard 100→180, flak 60→80, sam 80→110, littlebird 60→120, gunship 120→250, transporter 80→120, drone 30→50, fpv 30→50, f16 160→320, su27 160→330, a10 180→360, u2 150→300, c130 200→380, f22 220→450
  metalCost: { truck: 20, scout: 30, engineer: 20, fobTruck: 80, ifv: 120, tank: 250, tank2: 280, flak: 80, sam: 110, gepard: 180, pzh: 280, mlrs: 300, excavator: 80, bridgelayer: 70, recovery: 40, jammer: 40, littlebird: 120, drone: 50, fpv: 50, transporter: 120, gunship: 250, f16: 320, f22: 450, u2: 300, su27: 330, a10: 360, b2: 600, c130: 380 },
  // Markt: handelt in Losen; verkaufen bringt wenig, kaufen kostet viel (Geld je Los)
  // surge: Aufschlag auf den Kaufpreis einer Ware für das Team, je gekauftem Los (multiplikativ: 8 %); calm: Anteil des Aufschlags, der je s
  // abklingt (1 %, unter heatMin fällt er ganz weg). Verkaufspreise bleiben fest. Paket „Knappes Geld“.
  market: { lot: 100, maxCount: 100, surge: 0.08, calm: 0.01, heatMin: 0.001, sell: byGood('sell'), buy: byGood('buy') }, // maxCount: höchstens so viele Lose je Befehl (Knöpfe ×10, ×100 im Marktmenü); Preise je Ware im Register js/data/goods.js

  mapRoadReach: 0.75, // Straßen der Karte im Stadtraster: eine Zelle gilt als Straße, wenn die Straßenmitte höchstens so viele Zellkanten entfernt liegt
  hitFresh: 1.5, // ein Treffer gilt als frisch (für den Trefferspeicher der Stadt-KI), wenn er höchstens so viele Schritte (× dt) zurückliegt
  // Anzeige des Ressourcenflusses (js/game/flow.js): window = Messfenster (s), minSpan = Mindestmessdauer vor der Anzeige von Raten (s).
  // Hinweise: weight = Gewicht beim Sortieren (größer = weiter oben). Die Schwellen sind Anteile von 1.
  flow: {
    window: 60, // s: Messfenster der Verbrauchsanzeige
    minSpan: 5, // s: Mindestmessdauer, bevor Raten angezeigt werden
    stopWeight: 2.5, // Gewicht „Werk steht“ (keine Arbeiter oder kein Strom)
    inputShort: 0.85, // Einfuhr-Engpass: Zufluss unter so viel Anteil der Kapazität
    importNoneWeight: 2.4, // Gewicht „kein Einfuhrpunkt“
    importMoneyWeight: 3, // Gewicht „Geld reicht nicht für die Einfuhr“
    fullWeight: 0.8, // Gewicht „Lager der Hauptstadt voll“
    soon: 600, // s: Lager sinkt und wäre in so viel s leer → Warnung (zugleich Maß für das Gewicht)
    sinkWeight: 3.5, // Gewicht „Lager sinkt“ (abzüglich Restzeit ÷ soon)
    fillOk: 0.95, // Arbeitsplätze: unter so viel Anteil besetzt → Hinweis
    fillBad: 0.7, // Arbeitsplätze: unter so viel Anteil besetzt → starkes Gewicht
    fillBadWeight: 3.5, // Gewicht bei stark unbesetzten Arbeitsplätzen
    fillWeight: 2.6, // Gewicht bei leicht unbesetzten Arbeitsplätzen
    powerBad: 0.7, // Strom: unter so viel Anteil gedeckt → starkes Gewicht
    powerBadWeight: 3.4, // Gewicht bei starkem Strommangel
    powerWeight: 2.5, // Gewicht bei leichtem Strommangel
    moodWeight: 0.9, // Gewicht „Zufriedenheit niedrig“
    jamOk: 0.95, // Stau: unter so viel Anteil Durchfluss → Hinweis
    lostWeight: 1.4, // Gewicht „Waren ohne Straßenweg“
  },

  // ---- Straßentransport (seit v5.20, Werte für AP2/AP3; PRD §15 „Straßentransport“) ----
  // cap: Einheiten je s, die eine eigene Straßenzelle (je Spur) trägt; mapCap: Stadtstraßen der Karte. Paket „Industriepark“: 24/40 (vorher
  // 12/20). Gemessen KI gegen KI (Seeds 3, 7, 11, 25 min): bei 12 kamen nach 15 min nur rund 60 % des Rohwarenbedarfs an, bei 24 rund 85–90 %,
  // nach 25 min noch rund 75–80 % mit Straßenlast bis zum Doppelten der Kapazität (Straßen bleiben der Engpass; mehrspurig bauen oder
  // Güterbahnhof); 30 und 40 ließen kaum noch Stau. commute: Last je Arbeiter zum Wohnen (je s).
  // maxDist: längster Weg in Zellen (weiter = kein Ziel); smooth: s, bis der Stau-Faktor folgt. Die Wege werden neu gerechnet, sobald sich
  // die Stadt ändert (Bau, Abriss, Wachstum, Ruinen, Flucht der Bewohner), nicht nach Zeit (seit dem Review von v5.20, vorher reroute 3 s).
  // connectMax (seit v5.20, AP4): längster neuer Anschluss an die Straße zum Lager in Zellen (Startviertel und KI, connectRoad in city.js).
  // maxLanes (seit v5.38): Straßen nebeneinander bilden ein mehrspuriges Band; Kapazität je Zelle × Spuren je Richtung, höchstens so viele
  // Knopf „Straße zum Lager“ (Paket „Straße zum Lager“): so viele neue Straßenzellen legt der Befehl höchstens (Kosten je Zelle wie eine
  // Straße, CITY.cost.road und costBm.road); die Hauptstadt liegt von der nächsten Kartenstraße rund 80 Zellen entfernt
  playerConnect: 160,
  transport: { cap: 24, mapCap: 40, maxLanes: 4, commute: 0.05, maxDist: 260, smooth: 2, connectMax: 30 }, // maxDist seit Paket „Straßen“ 260 (vorher 160): die Kartenmitte ist ohne Umwege schon 150 Zellen entfernt
  // Versorgung der Ausbildungsgebäude über das Straßennetz (Paket „Straßen“, Teil 2, PRD §15 „Straßentransport“): Kaserne, Fabrikhalle,
  // Heliport und Stellplatz bilden nur so schnell aus, wie ihr Straßenweg zum Lager der Hauptstadt es erlaubt. Versorgungsgrad
  // v = max(min, 1 − perCell × max(0, d − free)), d = Straßenzellen des Wegs; Tempo = v × Stau-Faktor des Wegs; ohne Weg 0 (Ausbildung
  // steht). Jeder laufende Ausbildungsplatz legt Stahl je s (CITY.metalCost ÷ Ausbildungszeit × Tempo) als Last auf den Weg.
  supply: { free: 15, perCell: 0.006, min: 0.3 },
  // Straßen zerstören und räumen (Paket „Straßen“, Teil 3, js/game/roadwar.js): nur auf ausdrücklichen Befehl („Straße beschießen“, E)
  // beschießen Einheiten mit Granaten oder Raketen (Waffe mit damage.struct ≥ minStruct) eine Straßenzelle (eigene Straßen beider Teams
  // und Stadtstraßen der Karte; nicht Brücken, Bahn, Rollfeld). hp: Trefferpunkte je Zelle (Schaden = damage.struct der Waffe);
  // rangeMul: Anteil der Waffenreichweite, bis zu dem sie heranfahren; craterR: Krater beim Einsturz (px). Schutt räumen Baufahrzeuge
  // („Schutt räumen“, R) in clearTime s aus clearReach px, Bagger mit „Baggern“ (BALANCE.excavator.digTime).
  roadWar: { hp: 300, minStruct: 20, rangeMul: 0.9, craterR: 26, clearTime: 5, clearReach: 54 },

  // ---- Werkslager (seit v5.69, PRD §15 „Werke und LKW am Werk“) ----
  // Jedes Werk der Arten in `kinds` (Zellenart-Schlüssel; Ware aus CITY.chain[Art].to) hat ein kleines Ausgangslager für seine Ware.
  // share: Anteil des Ausstoßes, der dorthin geht, solange es nicht voll ist (ohne Straßenweg, ohne Verlust) und dem Werk gerade ein
  // eigener LKW zugeteilt ist (Ladeauftrag oder Route ab dem Werk). Ohne LKW läuft der ganze Ausstoß wie bisher zur Hauptstadt; was im
  // Ausgangslager liegt, bleibt bis zur nächsten Abholung. cap: Obergrenze je Werk. LKW holen die Ware dort ab (Rechtsklick auf das Werk,
  // Befehl load mit work). wait: s, die ein LKW auf einer Route ab dem Werk mit Teilladung am leeren Werk wartet, bevor er abfährt
  // (voll fährt er sofort).
  pickup: { cap: 400, share: 0.5, kinds: ['bm', 'mun', 'fuel'], wait: 60 },

  // ---- Wissen (seit v4.88, Stufe 5) ----
  // Seit v5.04: ohne fertige Universität ruht jede Forschung (eine reicht, ihre Stufe zählt nicht). Rechenzentren beschleunigen sie:
  // Tempo × (1 + dcSpeed × Summe der Stufen aller Rechenzentren), höchstens maxSpeed; Strommangel bremst (js/data/research.js).
  jobsUni: [0, 8, 16, 28], // Studenten und Lehrer je Stufe (zählen als Arbeitsplätze)
  jobsDc: [0, 6, 12, 20], // Arbeitsplätze je Stufe im Rechenzentrum
  research: { dcSpeed: 0.2, maxSpeed: 3 },

  // ---- Strom und Zufriedenheit (seit v4.88, Stufe 3) ----
  // Strom wirkt stadtweit (keine Leitungen). Angebot: base (Notstrom der Hauptstadt) + Kraftwerke (supply je Stufe × Besetzung).
  // Bedarf je Stufe und Zellenart; reicht der Strom nicht, arbeiten Werke, Güterbahnhof und Forschung nur im Verhältnis Angebot/Bedarf.
  power: {
    base: 40,
    supply: [0, 60, 120, 200],
    use: byKind('power'), // je Zellenart im Register js/data/citykinds.js (Feld power)
  },
  // Zufriedenheit 0 … 1 = base + shops × Versorgung (Gewerbe-Arbeiter je Einwohner, voll ab shopPer) + safety × Sicherheit
  // (weniger Treffer auf die Stadt in den letzten hitWindow s, null ab hitsBad; gezählt werden höchstens CITY.ai.hitLog Treffer) + power × Strom.
  // Wirkung: Erträge und Steuern × (lo + span × Zufriedenheit), Zuzug × (0,5 + Zufriedenheit).
  happy: { base: 0.2, shops: 0.35, shopPer: 0.1, safety: 0.25, hitsBad: 10, hitWindow: 60, power: 0.2, lo: 0.7, span: 0.4 },

  // ---- Fliegerhorst (seit v5.35, PRD §15 „Fliegerhorst“; Logik js/game/aircraft.js) ----
  // Start-/Landebahn: Zellen wie Straßen (sofort fertig); in jeder Gruppe Bahnzellen ist der längste gerade Streifen runwayWidth breit die
  // Bahn, wenn er mindestens runwayMin lang ist (waagrecht oder senkrecht), der Rest Rollfeld (seit v5.37; dazu Werkzeug „Rollfeld“ taxi). Jeder Start und jede Landung sperrt die Bahn sep s, mit Tower im Umkreis atcRadius Zellen sepAtc s.
  // Stellplatz (2 × 2): je ein Flugzeug, bildet es aus; Schaden an einem abgestellten Flugzeug × shelter[Stufe] (1 offen, 2 Überdachung,
  // 3 Stahlbeton). Kerosintank und Munitionslager (2 × 2) werden über die Straße aus dem Stadtlager bzw. dem Lager der Hauptstadt
  // befüllt (fill je s, Stufe × Rate), Flugzeuge auf Stellplätzen im Umkreis supplyRadius Zellen tanken und laden daraus (rate je s).
  // Außenlager (Paket „Lagerhalle“, seit Paket „Ein Lagertyp“ jedes Lager außer dem Hauptlager; PRD docs/prd/stadt-transport.md): füllt
  // sich über seinen Straßenweg aus dem Hauptlager (Last auf der Straße, Tempo × Entfernung und Stau wie die Werke), je Sorte (Baumaterial,
  // Munition, Treibstoff) bis BALANCE.logistics.capitalCap; LKW laden dort wie an einer FOB, Einheiten im Umkreis füllen daraus nach.
  warehouse: {
    // Zulauf (Paket „Zulauf nach Straße“): so viel, wie ihr Straßenweg nach allen anderen Flüssen frei hat, mindestens aber fill je Sorte (wie
    // vor dem Paket: auch auf voller Straße, dann mit Stau), alle Sorten zusammen höchstens fillMax je s und Stufe, gleich auf die Sorten verteilt.
    // Gemessen (KI, 20 min): nur mit freier Kapazität kam weniger an als mit festem Zulauf, ihre Straßen am Lager sind meist voll
    fill: [0, 3, 6, 9],
    fillMax: [0, 30, 45, 60],
    keep: 500, // so viel je Sorte bleibt mindestens im Hauptlager (es läuft nicht leer)
    radius: 450, // px: Einheiten in diesem Umkreis füllen aus dem Außenlager nach (wie der Bauradius einer FOB)
    perFob: 1, // höchstens so viele Lager im Radius jeder eigenen vorderen FOB (im übrigen Stadtgebiet frei baubar)
    // Paket „Lagerhalle 2“ (Variante 1): sie füllt eigene fertige vordere FOBs bis reach px selbst auf, auch in der Konfliktzone (dort darf sie
    // nicht stehen). Je Sorte gibt sie zusammen höchstens rate je s ab (mindestens so viel, wie gerade ankommt), die nächste FOB zuerst;
    // jede FOB bekommt höchstens rate × Faktor:
    // bis near px 1, dann linear bis min bei reach (weiter weg nichts).
    feed: { reach: 1800, near: 450, min: 0.3, rate: [0, 3, 6, 9] },
  },
  air: {
    runwayMin: 8,
    runwayWidth: 2,
    sep: 14,
    sepAtc: 7,
    atcRadius: 14,
    atcSight: 360, // Sicht (px) des Towers ab seinem Rand statt CITY.sight (Radar, seit v5.57): überblickt Bahn und Anflug, nicht die Front
    supplyRadius: 12,
    // Flugzeuge je Stellplatz (Daniels Wunsch): so viele F-16 passen auf einen Stellplatz, Warteschlange und Flugzeuge zusammen.
    // Jedes Flugzeug hat seinen festen Platz (u.jet.slot, der kleinste freie); die Plätze liegen nebeneinander, Nase nach Norden.
    standJets: 2,
    // Abstand der Plätze von der Mitte des Stellplatzes (Anteil einer Zelle, je Seite): 0,4 = 25 px nach links und rechts (im Shelter
    // bleibt so Platz zwischen Tragfläche und Wand)
    standSlot: 0.4,
    shelter: [1, 1, 0.5, 0.15],
    // Ausbau der Stellplätze (seit v5.39, Daniels Wunsch): nicht mehr von selbst, nur über „Ausbauen“ am gewählten Stellplatz.
    // Stufe 2 Überdachung (Stahldach auf Stützen), Stufe 3 Stahlbeton-Shelter (Hardened Aircraft Shelter); Kosten je Stufe
    // (Geld, Baumaterial aus dem Lager der Hauptstadt, Stahl aus dem Stadtlager). Die KI baut aus, wenn danach upgradeAiReserve Geld
    // und CITY.ai.upgradeBuffer Baumaterial und Stahl bleiben.
    upgrade: { 2: { money: 300, bm: 150, steel: 0 }, 3: { money: 700, bm: 300, steel: 150 } },
    upgradeAiReserve: 1200,
    standName: ['', 'Offener Stellplatz', 'Überdachter Stellplatz', 'Stahlbeton-Shelter'],
    // Heliport als Landeplatz (seit v5.51, Daniels Wunsch, Logik js/game/helipad.js): ein Hubschrauber je Heliport, dort ausgebildet,
    // startet und landet senkrecht (liftTime s), tankt und lädt gelandet aus Kerosintank und Munitionslager im Umkreis supplyRadius
    // (Raten wie bei den Jets, tank.rate/depot.rate je Stufe des Lagers). Start und Landung sperren alle Heliports im Umkreis sepRadius
    // Zellen sep s, mit Tower (atcRadius) sepAtc s. Heimflug, wenn der Treibstoff nur noch für den Heimweg × home + reserve s reicht
    // oder die Bordwaffen leer sind.
    heli: { liftTime: 2.5, sep: 6, sepAtc: 2, sepRadius: 6, home: 1.3, reserve: 6, arrive: 40 }, // arrive: so nah (px) über dem Heliport gilt der Landeanflug als angekommen
    // Alarmrotte (Paket „Alarmrotte“, Logik js/game/scramble.js, PRD docs/prd/stadt-luft.md): Jets mit Luft-Luft-Waffe in Bereitschaft
    // starten von selbst, sobald ein für das Team sichtbares feindliches Luftfahrzeug im Alarmradius liegt. Gemessen an KI gegen KI
    // (Seeds 3, 7, 11, 21, bis 40 min): feindliche Luftfahrzeuge kamen nie näher als rund 4400 px an die Hauptstadt; der Radius schützt
    // darum Stadt und Fliegerhorst gegen Überfälle (Spieler), nicht die Front.
    scramble: {
      radius: 2000, // px um jeden fertigen Tower: deckt Fliegerhorst, Stadt und Anflug (rund 5 s Flug einer F-16), weit über atcSight
      radiusNoAtc: 900, // px um jeden fertigen Stellplatz (Fliegerhorst ohne Tower: kleiner, kein Radar)
      react: 4, // s vom Erfassen bis zum Losrollen (Reaktionszeit der Besatzung), danach normaler Start über Rollweg und Bahn
      maxJets: 4, // höchstens so viele Jets je Team gleichzeitig im Alarm (je Ziel einer, mindestens einer)
      cooldown: 60, // s Sperrzeit nach einem Alarmstart, bis derselbe Jet wieder von selbst startet; ebenso Abstand der Meldungen je Team
      mark: 8, // s, so lange markiert die Minimap den Ort des letzten Alarms (nur Anzeige)
    },
    // Luftschlag (Paket „Luftschlag“, Logik js/game/airstrike.js, PRD docs/prd/stadt-luft.md): ein Befehl schickt die startbereiten
    // Jets mit Bodenwaffen auf ein Ziel oder einen Punkt; danach landen sie wieder
    strike: {
      maxJets: 4, // höchstens so viele Jets je Luftschlag (die nächsten zum Ziel zuerst)
      linger: 3, // s, so lange suchen sie am Zielpunkt nach Gegnern, bevor sie heimfliegen
    },
    tank: { cap: [0, 300, 600, 1000], rate: [0, 3, 6, 10], fill: [0, 6, 12, 20] }, // Kerosin: Lager, Tanken je s, Befüllen je s
    depot: { cap: [0, 400, 800, 1400], rate: [0, 6, 12, 20], fill: [0, 10, 20, 32] }, // Munition: Lager, Nachladen je s, Befüllen je s
  },

  // ---- Angriff (seit v4.83) ----
  hp: [0, 300, 500, 800], // Trefferpunkte eines Stadtgebäudes je Stufe
  ruinTime: 30, // s, so lange liegt eine Ruine, bevor die Zelle neu wächst
  bountyBm: 100, // Wert je Stufe für die Abschussprämie (davon BALANCE.bounty.building)

  // ---- Wachstum ----
  maxLevel: 3, // Ausbaustufen eines Gebäudes
  growTime: 15, // s von der Ausweisung bis zum Gebäude Stufe 1 (nur mit Straßenanschluss)
  upgradeTime: 45, // s je weitere Stufe (nur bei Bedarf, siehe demand)
  demand: 0.8, // Wohnen wächst, wenn Arbeitsplätze >= Einwohner x demand; Arbeitsstätten, wenn Einwohner >= Arbeitsplätze x demand
  housing: [0, 8, 20, 40], // Wohnplätze je Stufe (Index = Stufe)
  jobs: [0, 8, 20, 40], // Arbeitsplätze je Stufe in Werken
  jobsCom: [0, 6, 14, 28], // Arbeitsplätze je Stufe im Gewerbe
  immigration: 2, // Einwohner/s, die einziehen (oder abwandern), bis die Wohnplätze gefüllt sind
  startPop: 4, // Einwohner ohne jeden Arbeitsplatz (nur ein Anfang)
  // Zusammengelegte Grundstücke für Wohnen und Gewerbe (gleiche Art, gleiche Stufe): mehrere Nachbarzellen bilden ein gemeinsames
  // größeres Gebäude (z. B. 2 × 2 Supermarkt/Bürokomplex/Park-Villa, 4 × 8 Einkaufszentrum). Fällt es, stürzen alle seine Zellen ein.
  // chance: Grundwahrscheinlichkeit je Kandidat (deterministisch aus Lage und Seed), solo: wenn der Block genau frei steht; styles: Varianten je Größe.
  plots: {
    intactHp: 0.99, // ab diesem Anteil der vollen Trefferpunkte gilt eine Zelle als unbeschädigt und darf zusammenwachsen
    minHpFrac: 0.01, // kleinster Anteil der Trefferpunkte, den ein neu zusammengelegtes oder getrenntes Gebäude übernimmt
    collapseBlasts: 4, // Explosionen beim Einsturz eines zusammengelegten Gebäudes (über seine Zellen verteilt)
    hpExp: 0.5, // Trefferpunkte = hp[Stufe] × (Breite × Höhe)^hpExp (2 × 2 = 2×, 4 × 8 ≈ 5,7×; bewusster Schwachpunkt gegenüber Einzelhäusern)
    com: [
      { w: 8, h: 4, chance: 0.95, solo: 1, styles: 2 }, // Großes Einkaufszentrum (waagrecht)
      { w: 4, h: 8, chance: 0.95, solo: 1, styles: 2 }, // Großes Einkaufszentrum (senkrecht)
      { w: 4, h: 4, chance: 0.68, solo: 0.9, styles: 2 }, // Mittleres Einkaufszentrum / Fachmarktzentrum
      { w: 2, h: 2, chance: 0.6, solo: 0.85, styles: 2 }, // Supermarkt / Autohaus / Bürokomplex / Hotel / Doppelturm
      { w: 2, h: 1, chance: 0.45, solo: 0.65, styles: 2 }, // Ladenzeile / Tankstelle / Geschäftshaus / Bankzentrale (waagrecht)
      { w: 1, h: 2, chance: 0.45, solo: 0.65, styles: 2 }, // … (senkrecht)
    ],
    res: [
      { w: 2, h: 2, chance: 0.4, solo: 0.65, styles: 2 }, // Park-Villa / Wohnanlage mit Innenhof / Winkel-Plattenbau / Wohnturm-Ensemble
      { w: 2, h: 1, chance: 0.45, solo: 0.6, styles: 2 }, // Reihenhaus-Zeile / Sozialbau-Riegel / Großer Plattenbau (waagrecht)
      { w: 1, h: 2, chance: 0.45, solo: 0.6, styles: 2 }, // … (senkrecht)
    ],
  },

  // Megawerk (PRD §15 „Megawerk“): vier fertige, unbeschädigte Stufe-3-Werke derselben Art (WORKS) im lückenlosen 4 × 4-Quadrat
  // verschmelzen deterministisch zu einem 4 × 4-Großwerk. Leistung = mul × einzelnes Stufe-3-Werk (Rohwarenbedarf wächst mit);
  // Arbeitsplätze, Strombedarf und Trefferpunkte bleiben die Summe der vier Einzelwerke.
  mega: {
    size: 4, // Kantenlänge des Megawerks in Zellen (2 × 2 Werke à 2 × 2 Zellen)
    works: 4, // Zahl der verschmolzenen Einzelwerke (Arbeitsplätze und Strombedarf = works × Einzelwerk)
    mul: 8, // Leistungsfaktor gegenüber einem einzelnen Stufe-3-Werk (doppelt so viel wie vier getrennt)
    hpMul: 4, // Trefferpunkte = hpMul × Trefferpunkte eines Stufe-3-Werks (4 × 1600 = 6400)
    pickupCap: 1600, // Ausgangslager (CITY.pickup) eines Megawerks (4 × Einzelwerk)
    bountyMul: 4, // Abschussprämie = bountyMul × Einzelwerk
    level: 3, // erforderliche Stufe aller vier Werke
    damageEps: 0.99, // Mindestanteil der Trefferpunkte (unbeschädigt, wie bei plots.js)
  },

  // ---- KI ----
  ai: {
    interval: { easy: 12, normal: 8, hard: 5 }, // Takt (s)
    reserve: { easy: 500, normal: 300, hard: 200 }, // Geld, das sie für die Armee übrig lässt
    perStep: 4, // so viele Zellen je Takt
    growRing: 4, // Ausbau-Umkreis an der Hauptstadt: territory.main + growRing × territory.building Zellen
    ringWeight: 100, // Reihenfolge der Ausbauzellen: Ring (Abstand in Zellen) × ringWeight + Summe der Abstände; muss größer sein als jede Summe, damit der Ring zuerst zählt
    bigTries: 8, // Großbau ohne Platz: so viele Arten probiert sie je Zelle nacheinander (aiNeed ohne die schon gescheiterten)
    roadEvery: 3, // jede so vielte Zeile (vom Anker aus) wird Straße, dazu eine Straßenspalte durch den Anker
    quarter: 3, // Radius (Zellen) der kleinen Viertel an vorderen FOBs
    quarterEvery: 3, // jeder so vielte Takt baut an einer vorderen FOB statt an der Hauptstadt
    mix: { com: 2, bm: 2, mun: 3, fuel: 3, kero: 1, steel: 2, market: 0.3 }, // Verhältnis der Arbeitsstätten (Kraftwerk, Uni, Rechenzentrum nach Bedarf); Paket „KI-Munition“: BM 3 → 2, MUN und TS 2 → 3 (BM lag im Überfluss, MUN und TS an keep)
    powerMargin: 1.15, // baut ein Kraftwerk, wenn das Stromangebot unter Bedarf × powerMargin + powerSpare fällt
    powerSpare: 10, // fester Strompuffer dazu
    // Wohnen: weist Wohnzellen aus, solange es weniger als resPerWork je Arbeitsstätte gibt, oder (bis höchstens resMax je Arbeitsstätte),
    // wenn Wohnplätze für die eingezogenen Soldaten + draftSpare fehlen oder freie Einwohner knapp sind (lowFree, lowFill)
    resPerWork: 1.5, // Paket „KI-Munition“ 1.2 → 1.5: die Werke liefen mit zu wenig Arbeitern nur zu 50 bis 70 %
    resMax: 2,
    draftSpare: 20,
    uniFrom: 6, // Arbeitsstätten, ab denen sie eine Universität baut
    dcFrom: 16, // … ein Rechenzentrum (nach der Uni)
    sellAbove: 2700, // verkauft am Markt, wenn eine Sorte im Hauptlager darüber liegt
    // Stahl am Markt (Paket „Knappes Geld“): nur, wenn eine Ausbildung in den letzten steelWait s am fehlenden Stahl scheiterte
    // (cityMem.steelWant, produce.js trainOrWant), bis der Stahl dafür reicht, und nur, solange der Lospreis höchstens metalMaxPrice × Grundpreis beträgt
    steelWait: 40, // s, so lange gilt ein Stahlbedarf als offen
    metalMaxPrice: 1.3, // höchstes Vielfache des Grundpreises (CITY.market.buy.metal), zu dem sie Stahl kauft (jedes Los hebt den Preis)
    metalMaxPriceHeli: 2.0, // dasselbe, wenn der Stahl für den Transporthubschrauber der Festung fehlt (sonst bleibt die Festung ohne Hubschrauber)
    buyBmBelow: 120, // kauft Baumaterial am Markt, wenn das Lager der Hauptstadt darunter liegt und genug Geld (reserve + Preis) bleibt
    raidEvery: { easy: 0, normal: 240, hard: 150 }, // s zwischen Angriffen auf die gegnerische Stadt (0 = nie)
    raidSize: 4, // so viele Fahrzeuge greifen an
    // Freie Planung: Engpässe heben das Gewicht einer Zone im Mix
    lowStock: 800, // BM, MUN, TS im Hauptlager darunter = knapp
    highStock: 2500, // BM, MUN, TS (Lager der Hauptstadt), Stahl, Kerosin (Stadtlager) darüber = Überschuss: kein weiteres Werk für diese Ware (es kostete nur Einfuhrgeld und Straßenkapazität; Paket „Straßennetz der KI“)
    lowMetal: 700, // Stahl darunter = knapp (Paket „KI-Panzer und Stahl“, vorher 300: höherer Puffer für Panzer, Artillerie und Jets)
    lowKero: 200, // Kerosin im Stadtlager darunter = knapp
    keroMax: 3, // höchstens so viele Kerosin-Raffinerien baut die KI (Paket „KI-Luftschläge und Kerosin“: verhindert Wildwuchs bei leerem Stadtlager)
    lowFree: 8, // freie Einwohner darunter = Wohnen knapp
    lowFill: 0.8, // Anteil besetzter Arbeitsplätze darunter = Wohnen zuerst (auch, wenn eine Arbeitsstätte keine Wohnung über die Straße erreicht)
    lowMoney: 400, // Geld darunter = Gewerbe knapp
    boost: 4, // so viel stärker zählt eine knappe Zone
    dangerTime: 90, // s, so lange meidet sie Zellen nahe einem Treffer auf ihre Stadt
    dangerRadius: 3, // Zellen um den Treffer
    hitLog: 20, // so viele Treffer auf die eigene Stadt merkt sie sich (auch für die Zufriedenheit, CITY.happy.hitWindow)
    hitRecent: 4, // s: ein Stadtgebäude, das so kurz vorher getroffen wurde, gilt als angegriffen (Verteidigung)
    defendSize: 6, // so viele Einheiten schickt sie zu einem angegriffenen Stadtgebäude
    defendRange: 2500, // px, nur Einheiten in diesem Abstand
    defendCooldown: 12, // s zwischen zwei Verteidigungsbefehlen
    // Angriffsziele: Wert je Zellenart geteilt durch (1 + Entfernung / raidDist); Werke und Güterbahnhof zuerst
    raidDist: 1000,
    targetValue: byKind('target'), // je Zellenart (Feld target in js/data/citykinds.js)
    // Ausbildungsgebäude: so viele will sie haben; ab moreFrom Arbeitsstätten je eins mehr (Heliport erst, wenn Hubschrauber freigeschaltet sind)
    producers: { barracks: 1, factory: 1, heliport: 2 }, // zwei Heliports (Späher, Transporter); skaliert ab heliMoreFrom bis heliMax[Schwierigkeit]
    moreFrom: 14,
    heliMoreFrom: 12, // Arbeitsstätten, ab denen die Stadt weitere Heliports baut (Paket „KI-Heliports und Kampfhubschrauber“, vorher 20)
    heliStep: 4, // je so viele zusätzliche Arbeitsstätten ab heliMoreFrom ein weiterer Heliport bis heliMax[Schwierigkeit]
    heliMax: { easy: 2, normal: 5, hard: 6 }, // Höchstzahl Heliports je Schwierigkeit: Späher, Transporter, Drohne, GUNSHIPS[Schwierigkeit] und FPV-Platz
    heliDepotBm: 100, // Baumaterial-Polster nach dem Bau eines Kerosintanks oder Munitionslagers für Heliports (aiHeliDepots)
    heliDepotTries: 12, // höchstens so viele 2 × 2-Plätze prüft aiHeliDepots je Versuch
    heliDepotRetry: 60, // s Pause nach erfolgloser Platzsuche für ein Heliport-Lager (ktank / mdepot)
    hospitalFrom: 10, // Arbeitsstätten, ab denen sie ein Krankenhaus baut (eins reicht)
    airportFrom: 14, // Arbeitsstätten, ab denen sie einen Fliegerhorst baut (aus Bahn, Stellplätzen, Tower, Kerosintank, Munitionslager; einer reicht)
    airportReach: 60, // so viele Zellen um die Hauptstadt sucht sie Platz für die Bahn mit ihren Bauten (runwayLen × 4 Zellen plus Rand)
    airportReachMax: 80, // erweiterter Suchradius (Zellen) für die kürzere Ausweichbahn (CITY.air.runwayMin), wenn im Standardradius kein Platz frei ist
    airportMoney: 900, // Geld über der Reserve, ab dem sie den Fliegerhorst anlegt
    airportBm: 450, // … und Baumaterial im Lager der Hauptstadt (seit Paket „Kampfhubschrauber an der Front“, vorher 800: unter warehouse.keep,
    // sonst baute eine KI mit Lagerhalle nie einen Fliegerhorst; die Bahn kostet 300, Stellplätze und Lager prüfen ihr Baumaterial selbst)
    // Sparen auf den Fliegerhorst (Paket „KI-Fliegerhorst“): hat sie genug Arbeitsstätten und Baumaterial, aber zu wenig Geld für die Bahn,
    // bildet die Armee keine Kampfeinheiten aus, bis airportMoney über der Reserve liegt (sonst gab sie alles laufend aus und baute nie eine
    // Bahn). Findet die Suche danach keinen Platz, spart sie airportWait s lang nicht.
    airportSave: { easy: false, normal: true, hard: true },
    airportSaveMax: 90, // s: längste Sparphase je Versuch auf die Bahn des Fliegerhorsts; danach Pause wie airportWait (Paket „KI-Sparlogik“)
    saveAllow: ['power'], // Zellenarten, die growCells auch während einer Sparphase (jetSave, airportSave) noch ausweist (Strommangel beheben)
    airportWait: 120,
    airportMax: 2, // höchstens so viele Bahnen: einen zweiten Fliegerhorst nur, wenn am ersten nie ein Stellplatz entstehen kann (Notausgang, aiAirport)
    runwayLen: 10, // Länge (Zellen) der Bahn, die sie anlegt
    airportRow: ['stand', 'stand', 'atc'], // Bauten in der Reihe neben der neuen Bahn, von ihrem Anfang an (je size.stand Zellen breit)
    standBuffer: 100, // Baumaterial, das nach einem weiteren Stellplatz im Lager der Hauptstadt bleiben muss
    factoryReserve: 1500, // Geld, das nach dem Ausbau der Fabrikhalle bleiben muss
    factoryBmBuffer: 1500, // Baumaterial, das danach im Lager der Hauptstadt bleiben muss (sonst fehlt es dem Ausbau der Stadt)
    upgradeBuffer: { bm: 200, steel: 200 }, // Baumaterial und Stahl, die nach dem Ausbau eines Stellplatzes bleiben müssen (Geld: CITY.air.upgradeAiReserve)
    jets: { easy: 2, normal: 4, hard: 6 }, // so viele F-16 hält sie (je Stellplatz so viele wie CITY.air.standJets, die KI baut so viele Stellplätze)
    jetReserve: 400, // Geld, das nach dem Kauf einer F-16 übrig bleiben muss
    // Sparen auf Kampfflugzeuge (Paket „Luftwaffe der KI“): hat sie weniger als jetSave Jets und einen freien versorgten Stellplatz,
    // bildet sie keine Bodentruppen aus, bis der nächste bezahlt ist (die Stadt baut weiter); weitere Jets nur aus Überschuss
    jetSave: { easy: 0, normal: 2, hard: 3 }, // seit Paket „Jets und Späher“ (vorher 0 / 1 / 2): mit nur einem Jet flog sie kaum
    // F-22: Anteil der F-22 an ihren Kampfflugzeugen (Zahl nach CITY.ai.jets). Ist der Anteil darunter und das Geld für
    // eine F-22 mit jetReserve da, bestellt die KI eine F-22, sonst eine F-16. F-22 greifen nur Luftziele an (Hubschrauber, Flugzeuge, U-2).
    // Seit Paket „Jets und Späher“ nur, wenn sie gegnerische Luftfahrzeuge gesehen hat (sonst F-16 bzw. Su-27).
    f22Share: 0.4,
    // U-2 zur Aufklärung (Logik js/ai/army/combat.js recon): höchstens reconMax gleichzeitig (ganzer Stellplatz, nur mit
    // jetReserve Geld danach), ab reconFrom[Schwierigkeit] s Spielzeit (null = nie), höchstens alle reconEvery s ein Flug, abwechselnd
    // über die Konfliktzone und die gegnerische Hauptstadt, dort kreisend.
    reconMax: 1,
    reconFrom: { easy: null, normal: 600, hard: 480 },
    reconEvery: 30, // seit Paket „Aufklären und Luftschlag“ (vorher 300): die U-2 stand meist am Boden; jetzt startet sie nach dem Tanken bald wieder
    // A-10 (Paket K3, angepasst in „KI-Luftschläge und Kerosin“): statt eines Teils der F-16, wenn die KI schwere gegnerische Fahrzeuge sieht (gemerkt AIR_MEMORY s, Anzahl ab a10Heavy);
    // Anteil an den Kampfflugzeugen a10Share (Zahl nach CITY.ai.jets), nur mit a10Reserve Geld nach dem Kauf
    a10Heavy: 2, // gleichzeitig gesehene gegnerische schwere Fahrzeuge, ab denen die KI A-10 bestellt (vorher 4: in 25-min-Partien fast nie erreicht)
    a10Share: 0.25, // Anteil der A-10 an den Kampfflugzeugen
    a10Reserve: 400, // Geld, das nach dem Kauf einer A-10 übrig bleiben muss (wie jetReserve; vorher 1000)
    // C-130 Fallschirmjäger (Paket „KI-Truppentransport“, Logik js/ai/army/transport.js paratroops): im Spätspiel auf Schwer optional
    // 1 C-130 bei freiem Stellplatz (aiAirport baut ab c130From 1 Zusatz-Stellplatz) und hohem Geld-/Stahlüberschuss
    c130Max: 1,
    c130From: { easy: null, normal: null, hard: 720 },
    c130Reserve: 1500, // Geld, das nach dem Kauf der C-130 übrig bleiben muss
    c130SteelReserve: 400, // Stahl, der nach dem Kauf der C-130 im Stadtlager übrig bleiben muss
    c130Every: 90, // s Pause zwischen zwei Fallschirmjäger-Einsätzen der C-130
    roadTries: 4, // so viele Gebäude ohne Lieferweg oder Pendlerweg prüft die KI je Takt auf einen Straßenanschluss
    connectNear: 5, // Werke ohne Straße zum Lager nur an Straßen höchstens so viele Zellen vom Lagernetz entfernt (sonst wird der Anschluss zu weit)
    connectRing: 1, // Zellen neben einer Straße zum Lager zählen so viele Ringe näher (Großbauten und Werke bevorzugt dort)
    // Anschlusspflicht (Paket „Straßen“, nur mit Baugebiet): hat die KI im Ausbau-Umkreis weniger freie Zellen an einer Straße zum Lager
    // als linkSpare, zieht sie je Takt eine Straße zur nächsten freien Zelle ohne Anschluss (höchstens linkTries Versuche, je bis
    // transport.connectMax Zellen); so wächst ihr Netz auch dort, wo ihr Straßenraster nicht ans Lager grenzt.
    linkSpare: 6,
    linkTries: 4,
    linkRetry: 120, // s: eine Startzelle, von der aus kein Weg ging (eingeschlossene Lücke), so lange nicht erneut versuchen
    linkBm: 200, // Baumaterial, das im Lager der Hauptstadt bleiben muss, bevor die KI ihr Netz verlängert (Anschlüsse der Werke gehen vor)
    passReach: 24, // Zellen: eine freie Fläche, die ein neues Gebäude abtrennen würde und die innerhalb dieses Umkreises endet, ist eine Tasche; die KI baut dort nicht (Paket „Stadt ohne Taschen“: Einheiten aus Kasernen saßen sonst fest)
    linkOutlets: 2, // so viele Ausgänge (freie Zelle am Netz mit freiem Nachbarn außerhalb) lässt die KI beim Bauen offen, damit ihr Netz nicht eingeschlossen wird; seit Paket „Offenes Netz“ gilt das auch ohne Baugebiet (gemessen: 4 oder 6 Ausgänge bremsen die Werke, 2 hält das Netz offen)
    // Güterbahnhof der KI (Paket „Import“, seit Paket „Industriepark“ als Park, Logik aiStation in js/ai/city/station.js, parkSite in js/ai/city/park.js). Den ersten
    // Park legt sie voraus an (später ist das Netz am Lager rundum bebaut und es fehlt der Platz), einen zweiten (stationMax) nur bei
    // anhaltendem Einfuhrmangel (Stau, nicht Geld) und wenn der erste voll umbaut oder ausgelastet ist. Ein Güterbahnhof wächst mit den
    // Einwohnern selbst. Gemessen (Paket „Industriepark“, Seeds 3, 7, 11, 25 min, normal, Straße 24 je Spur): angekommene Rohwaren
    // 39 → 44 je s, 22 → 35 Werke, Ausbildung und Abschüsse gleich. Vorher (Bahnhof allein am Rand) kein messbarer Gewinn, deshalb war er aus.
    stationFrom: { easy: null, normal: 300, hard: 240 }, // Spielsekunde, ab der sie den Industriepark anlegt (null = nie; leicht baut keinen)
    stationWorks: 2, // so viele Werke mit Leistung braucht sie zuerst (vorher lohnt der Güterbahnhof nicht)
    importLow: 0.7, // Einfuhr-Anteil (tatsächlich ÷ Leistung der Werke, ohne volle Lager) darunter gilt die Einfuhr als knapp
    importScaleMin: 0.9, // Einfuhrskala (1 = Geld reicht) darüber: der Mangel liegt an Straßen und Stau, nicht am Geld
    importWait: 60, // s, so lange knapp, bis sie einen Güterbahnhof baut
    stationMax: 2, // höchstens so viele Güterbahnhöfe
    stationMoney: 100, // Geld, das nach dem Bau über der Reserve (CITY.ai.reserve) bleibt (die Armee geht vor)
    stationBm: 200, // Baumaterial, das im Lager der Hauptstadt nach dem Bau bleibt
    railMax: 40, // längste Gleiskette (Zellen) bis zum Kartenrand
    stationNear: 1, // Gewicht der Entfernung zum nächsten Werk gegen die Gleislänge bei der Wahl des Platzes (je Zelle; Paket „Industriepark“ 1, vorher 3)
    // Lagerhalle (Paket „Lagerhalle 3“, Logik js/ai/city/warehouse.js): ab hallFrom s (null = nie) baut sie eine Lagerhalle in Reichweite
    // (CITY.warehouse.feed.reach) ihrer zur Zone nächsten vorderen FOB, deren Lager bei einer Sorte unter hallLow liegt und die noch keine
    // Halle in Reichweite hat; Geld hallMoney über Preis und Reserve, Baumaterial hallBm über dem Preis; höchstens hallTries Plätze je Versuch
    hallFrom: { easy: null, normal: 360, hard: 300 },
    hallLow: 1000,
    hallMoney: 100,
    hallBm: 300,
    hallTries: 6,
    hallConnect: 80, // so viele neue Straßenzellen legt sie höchstens bis zur Lagerhalle (die FOB-Viertel liegen weit vom Straßennetz; sonst connectMax)
    hallRetry: 60, // s bis zum nächsten Versuch nach einem Fehlschlag (kein Platz, kein Weg)
    // Ausbildung an der Lagerhalle (Paket „Ausbildung an der Lagerhalle“, aiHallTrainer in js/ai/city/warehouse.js): ab hallTrainFrom s
    // (null = nie) baut sie neben jede angeschlossene Lagerhalle ohne Ausbildungsgebäude im Umkreis von hallTrainNear Zellen eine Kaserne
    // (hallTrainer), höchstens hallTrainReach Zellen von der Halle; Geld und Baumaterial wie bei der Halle (hallMoney, hallBm) über dem Preis
    hallTrainFrom: { easy: null, normal: 600, hard: 480 },
    hallTrainer: 'barracks',
    hallTrainNear: 12,
    hallTrainReach: 8,
    stationRetry: 120, // s: eine Stelle, an der der Bau scheiterte, und eine Suche ohne Platz werden so lange nicht wiederholt
    stationWait: 20, // s: Platz gefunden, aber Geld oder Baumaterial reichen noch nicht für Park, Zufahrt und Gleis: so lange keine neue Suche
    // Industriepark (Paket „Industriepark“, Logik aiStation in js/ai/city/station.js, parkSite in js/ai/city/park.js): statt eines einzelnen Bahnhofs legt die KI einen
    // Park an: Güterbahnhof (3 × 3) mit Straße an drei Seiten, vier 2 × 2-Werksplätze daneben (grenzen an den Bahnhof, Direktlieferung
    // ohne Straße, und an die Parkstraße, über die das Produkt zum Lager fährt), Zufahrt zum Netz des Lagers und Gleis zum Kartenrand.
    // Die Werksplätze hält sie frei; neue Werke kommen zuerst dorthin, erst dann anderswo hin.
    parkLink: 12, // längste bezahlte Zufahrt (Zellen) vom Straßennetz des Lagers bis zur Straße des Parks
    parkLinkCost: 2, // Gewicht je Zelle Zufahrt gegen die Gleislänge (Zellen) bei der Wahl des Platzes
    // Spuren (Paket „Straßennetz der KI“, Logik aiLanes in js/ai/city/roads.js): die KI legt neben dauerhaft überlastete Straßenzellen eine
    // zweite (dritte, vierte) Straße; Straßen nebeneinander zählen als Spuren (CITY.transport.maxLanes). Straßen kosten nur Baumaterial.
    laneLoad: 1.0, // Last ÷ Kapazität einer Straßenzelle, ab der sie als überlastet gilt
    laneKeep: 0.6, // Last ÷ Kapazität, ab der die freien Zellen neben der Straße für eine Spur frei bleiben (kein Gebäude dorthin)
    laneTurns: 2, // so viele Ausbautakte in Folge überlastet, bevor die KI verbreitert
    laneStep: 2, // höchstens so viele neue Spurzellen je Ausbautakt (0 = die KI baut keine Spuren)
    laneTries: 12, // so viele überlastete Zellen prüft sie je Takt (die am stärksten überlasteten zuerst)
    laneBm: 300, // Baumaterial im Lager der Hauptstadt, ab dem sie Spuren baut (Gebäude und Anschlüsse gehen vor)
    laneRetry: 60, // s: eine überlastete Zelle ohne Platz für eine Spur so lange nicht erneut prüfen
    // Wachstum vom Netz (Paket „Straßennetz der KI“): an der Hauptstadt legt die KI Straßen ihres Musters nur, wo sie an das Netz des
    // Lagers anschließen, und Gebäude nur an diesem Netz (keine Straßen-Inseln, keine Werke ohne Weg zum Lager)
    netRoads: true,
    roadLink: 12, // eine Musterstraße ohne Anschluss baut sie nur mit einer Zufahrt vom Netz aus höchstens so vielen neuen Zellen (im selben Takt)
    stationBusy: 0.9, // Anteil des Durchsatzes (CITY.import.station je Stufe), ab dem ein Bahnhof als ausgelastet gilt (dann darf ein zweiter kommen)
    // Bagger bei blockiertem Stadtwachstum (Paket „KI-Pioniertechnik und Straßenkrieg“, grow.js + build.js)
    excavMinFree: 4, // weniger als so viele freie Bauzellen um die Hauptstadt zählen als Platzmangel
    excavFails: 3, // so viele Ausbautakte in Folge ohne genug freie Bauzellen, bevor räumbare Hindernisse (Bäume/leere Häuser) für den Bagger vorgemerkt werden
    excavBatch: 4, // höchstens so viele räumbare blockierende Zellen nahe der Hauptstadt merkt sich die Stadt-KI für den Bagger
    raidRoadEvery: 3, // jeder so vielte Stadt-Überfall auf Schwer beschießt eine hochwertige gegnerische Versorgungsstraße (shellRoad), wenn keine dringenden Kampfziele nah sind
  },
};
