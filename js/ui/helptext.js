// Hilfe (F1) und Tastenliste (Review E-05, seit v5.63): Zahlen und Tasten kommen aus den Daten (BALANCE, CITY, UNITS, BUILDINGS,
// RESEARCH), nicht von Hand. Kein DOM: test/commands.test.js lädt die Liste in Node. Angezeigt von showHelp in js/ui/menu/help.js.
import { BALANCE } from '../data/balance.js';
import { CITY } from '../data/city.js';
import { KIND_NAME } from '../data/citykinds.js';
import { UNITS } from '../data/units.js';
import { BUILDINGS } from '../data/buildings.js';
import { RESEARCH } from '../data/research.js';
import { canBuild } from '../game/construction.js';
import { PROPS } from '../data/props.js';

const GAR = BALANCE.garrison;
const GK = GAR.kinds;
const WX = BALANCE.weather;
const FOB = BALANCE.fob;
const AIR = CITY.air;
const CARE = CITY.care.by;
const TR = CITY.transport;
const pct = (f) => Math.round(f * 100); // Anteil → Prozent
const de = (v) => v.toLocaleString('de-DE'); // Zahl mit Komma (1,5)
const CQ = BALANCE.conquest;
const LOCK_MIN = Math.round(CQ.lockGrace / 60); // Minuten ohne Flagge, bis die Sperre fällt
const less = (f) => Math.round((1 - f) * 100); // Faktor → Abzug in Prozent
const sz = (kind) => `${CITY.size[kind]} × ${CITY.size[kind]}`; // Großbau-Kante → „4 × 4“
const RES_SHORT = { money: 'Geld', bm: 'BM', steel: 'Stahl' };
const upCost = (lvl) => Object.entries(AIR.upgrade[lvl]).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${RES_SHORT[k]}`).join(' + ');
const BUILD_MENU = Object.keys(BUILDINGS).filter((k) => BUILDINGS[k].hotkey && BUILDINGS[k].buildable !== false);
const keyList = (keys) => keys.map((k) => `${BUILDINGS[k].hotkey} ${BUILDINGS[k].name}`).join(', ');
// Ausbildung je Stadtgebäude (Reihenfolge wie die Befehlskarte, CITY.produces); der Kommandeur ist einmalig
const unitList = (keys) => keys.map((k) => `${UNITS[k].hotkey} ${UNITS[k].name}${UNITS[k].hero ? ' (einmalig)' : ''}`).join(' · ');
const TRAIN_LIST = ['barracks', 'factory', 'heliport'].map((k) => `${KIND_NAME[k]}: ${unitList(CITY.produces[k])}`).join('; ');

export const KEYS = [
  ['Linksklick / Tippen', 'Auswählen · Shift = hinzufügen · Doppelklick = alle dieses Typs im Bild · mit gewählten Einheiten: Boden = Gehen, Gegner = Angriff'],
  ['Simulationsfehler', 'Die Partie wird angehalten und nicht gespeichert oder gewertet. Im Fehlerdialog Diagnosebericht sichern, einen gültigen Stand laden oder neu starten.'],
  ['Gewertete Partien', 'Der Browser meldet Kassenendstand und Ergebnis. Der Server kontrolliert den Start-Token und begrenzt die Änderung der Konto-Kasse. Die Partie rechnet er nicht nach.'],
  ['Ziehen (Maus)', 'Rahmenauswahl (nur Einheiten)'],
  ['Rechtsklick', `Bewegen (Shift = Wegpunkt anhängen, bis ${BALANCE.move.maxQueue}) · auf Gegner = angreifen · Gebäude gewählt = Sammelpunkt · halten und ziehen = Karte schieben · Eroberung: Ziele in fremden gesperrten Vierteln werden abgelehnt`],
  ['G', 'Kaserne oder Fabrikhalle gewählt: Sammelpunkt setzen (Knopf, auch per Touch), dann Stelle antippen bzw. anklicken; neue Bodeneinheiten fahren dorthin'],
  ['Touch', 'Ein Finger ziehen = Karte schieben · zwei Finger = Zoomen und Schieben · Knopf „Auswahl“ rechts, dann ein Finger ziehen = Rahmen um viele Einheiten'],
  ['Q', 'Pionier gewählt: Mine legen (dann Stelle anklicken; getarnt, bei gegnerischen Fahrzeugen, Infanterie löst nicht aus) · Taste F im Kasernenmenü = Pionier ausbilden'],
  ['C-130 gewählt', `Befehlskarte „Fallschirm absetzen“ (ohne Taste): Zielpunkt anklicken, das Flugzeug fliegt hin und setzt die Passagiere im Umkreis ${UNITS.c130.dropRadius} px ab; ` +
    `sie hängen ${de(UNITS.c130.chuteTime)} s am Fallschirm (schießen nicht)`],
  ['I', 'Soldaten gewählt: Einsteigen (dann LKW, Baufahrzeug, Schützenpanzer, Hubschrauber oder ein Haus der Stadt antippen) · O = Absetzen bzw. Raus aus dem Haus'],
  ['Kisten', `Versorgungskisten (gelbe Quadrate auf der Minimap) liegen abseits der Zone: Soldaten gewählt, Rechtsklick oder Tippen auf die Kiste – der nächste holt sie, ` +
    `die übrigen begleiten ihn. Der Träger geht langsamer, schießt nicht und bringt sie zur nächsten eigenen FOB · jede eingelagerte Kiste +${BALANCE.crates.income} Geld/s · ` +
    `K = ablegen · fällt der Träger oder die FOB, liegt die Kiste wieder am Boden`],
  ['Häuserkampf', `Soldaten gewählt: Rechtsklick oder Tippen auf ein Haus der Stadt besetzt es (Wohnhaus ${GK.house.cap}, Halle und Bahnhof ${GK.hall.cap}, ` +
    `Fabrik ${GK.factory.cap} Plätze). Drinnen geschützt, ein Stockwerk höher, Reichweite ab der Hauswand · Klick aufs eigene Haus wählt die Besatzung · ` +
    `O oder ein Marschbefehl = Raus · Handwaffen kratzen nur, Kanonen, RPG, Granaten und Mörser bringen das Haus zum Einsturz (Besatzung verletzt); ` +
    `Splitter treffen die Besatzung schon vorher · Einschüsse, Ruß und Löcher zeigen, wie weit ein Haus zerschossen ist · X = Stürmen (Soldaten laufen an ein gegnerisches Haus, kämpfen an der Wand und ziehen ein) · Besatzer bauen das Haus aus: ` +
    `Z Sandsäcke, N MG-Nest, W Stacheldraht · Ein besetztes Haus zählt in der Konfliktzone zusätzlich zu den Besatzern wie ${GAR.zoneWeight} Soldaten (in der Hot Zone ${GAR.zoneWeight * 2}) · ` +
    `Besatzer sehen ${pct(GAR.sightMul - 1)} % weiter · Infanterie an einer Ruine (bis ${GAR.ruinCover.r} px vom Rand) nimmt nur ${pct(GAR.ruinCover.mul)} % Schaden · Besatzer schießen nur zur Straßenseite des Hauses (Fenster zur Straße, ` +
    `Seiten ohne Straße in der Nähe sind blind)`],
  ['Zäune und Mauern', 'Halten Infanterie und Radfahrzeuge auf; Kettenfahrzeuge (Panzer, Schützenpanzer …) walzen Zäune und Bruchsteinmauern nieder, Betonmauern nicht · ' +
    'Infanterie dahinter nimmt weniger Schaden, wenn die Mauer zwischen ihr und dem Schützen liegt (Mörser und Luftangriffe ausgenommen) · Betonmauern verdecken die Sicht · ' +
    'Hohe Mauern (Betonmauer, Hesco, Mauer und Tor aus dem Baumenü) halten Direktfeuer ganz auf: nur Mörser, Artillerie, Raketenwerfer und Luftfahrzeuge schießen darüber, ' +
    'Kampfpanzer und Panzerabwehr schießen sie auf (Mauerstück etwa 20 Schuss, Tor etwa 10), Gewehre kratzen sie kaum · ' +
    'Beschuss und Granaten zerstören sie, Mauern hinterlassen Trümmer · offene Tore lassen alle durch · Militär: Jersey-Sperren und Panzersperren halten nur Fahrzeuge auf, ' +
    'Sandsäcke und Hesco geben viel Deckung, unter Tarnnetzen sind Einheiten getarnt, Munitionskisten, Treibstofftanks und Fässer explodieren unter Beschuss · Container stehen bis drei Lagen hoch und verdecken die Sicht, unter einem Portalkran und einer Rohrbrücke fährt man durch, Rohrleitungen halten nur Fahrzeuge auf, Tanks, Kugeltanks und Druckbehälter der Raffinerie explodieren mit großem Radius · Hecken verdecken die Sicht, im Krater liegt Infanterie in Deckung nach allen Seiten'],
  ['Rechtsklick auf FOB', 'LKW: leer laden, beladen entladen · Baufahrzeug: an Baustelle helfen, beschädigtes Gebäude reparieren'],
  ['Rechtsklick auf Fabrikhalle', `Fahrzeuge fahren auf die ${CITY.care.workshop.n} Reparaturplätze der Werkstatt (Südseite) und werden dort × ${String(CITY.care.workshop.mul).replace('.', ',')} so schnell repariert; ohne freien Platz warten sie davor`],
  ['Rechtsklick auf Werk', 'LKW holen die Ware aus dem Ausgangslager des Werks (BM-Werk, Munitionswerk, Raffinerie), bis es leer ist oder der LKW voll · ' +
    'Solange ein LKW dorthin unterwegs ist, legt das Werk die Hälfte seines Ausstoßes ins Ausgangslager (bis 400)'],
  ['A + Klick', 'Angriffsbewegung · auf eine Brücke: beschießen, bis sie einstürzt · auf Zaun, Mauer, Container, Fässer …: gezielt beschießen'],
  ['Fluss', `Falls im Startmenü an: auf Zufallskarten trennt je ein Fluss die Startecken von Blau und Rot von der Zone (mit 3 oder 4 Spielern in der Eroberung nur diese beiden) · ` +
    `drei Brücken und zwei Furten führen hinüber (in der Furt halbes Tempo) · Brücken greift nur an, wer es befiehlt (A + Klick); eingestürzt sperren sie, ` +
    `bis ein Baufahrzeug sie wieder aufbaut (Rechtsklick oder Tippen auf die Trümmer, ${BALANCE.river.rebuildCost} Geld, ${BALANCE.river.rebuild} s)`],
  ['Feste Karten', `Startmenü, Karte „Feste Karten“: Karten, die mit dem Spiel kommen, z. B. East Europe Railway (7 Flaggen, bis zu 4 Spieler, Bahn mit Brücke, Fabrik) oder Office City (Großstadt mit Wolkenkratzern, Straßenkampf im Raster). ` +
    `Eigene Flaggen haben ein rundes Gebiet um den Mast; Baugebiete können an den Kartenseiten liegen statt in den Ecken (Grenzen gestrichelt)`],
  ['Teamfarben und Zeichen', `Jedes Team hat Farbe und Form: Blau ▲ Dreieck, Rot ◆ Raute, Grün ■ Quadrat, Gelb ● Kreis. Weit herausgezoomt erscheint die Einheit als dieses Zeichen mit dunklem Rand, ` +
    `aus der Nähe tragen Fahrzeuge es als Dachzeichen und Soldaten Helmband und Schulterstücke in Teamfarbe; so bleiben die Teams auch bei Rot-Grün-Schwäche unterscheidbar. ` +
    `Fahrzeuge tragen sonst gedämpfte Tarnfarben und sind unten staubig`],
  ['Eroberung', `Falls im Startmenü gewählt (Standard): 16 Flaggen A bis P in der Konfliktzone (feste Karten: eigene Flaggen). Wer im Gebiet einer Flagge die meisten Einheiten hat, nimmt sie ein; ` +
    `je Phase ${CQ.capTime} s bei einer Einheit Vorsprung, mit mehr Vorsprung schneller (höchstens ${CQ.capMaxMul}-fach) · jede Flagge bringt ${de(CQ.flagIncome)} Geld/s · ` +
    `Tickets nach Wahl im Startmenü (${CQ.ticketChoices.join(', ')}; Standard ${CQ.ticketDefault}): wer weniger Flaggen hält als der Führende, ` +
    `verliert alle ${CQ.tickEvery} s ${CQ.behindLoss} Ticket${CQ.behindLoss === 1 ? '' : 's'}, ohne Flagge ${CQ.noFlagLoss} mehr · der Abzug und sein Grund stehen bei deinen Tickets · ` +
    `Flaggenbuchstaben anklicken, antippen oder per Tastatur aktivieren, um zum Mast zu springen · im Gelände zeigt ○ neutral, ■ gehalten und × umkämpft · ` +
    `Kommandeur gefallen: −${BALANCE.commander.deathPoints} Tickets · ohne Tickets scheidet man aus, ` +
    `der letzte mit Tickets gewinnt · Fremde Viertel sind gesperrt: Befehle dorthin werden abgelehnt, und niemand schießt dort hinein · ` +
    `hält ein Team ${LOCK_MIN} min lang keine Flagge, während ein anderes eine hält, ist sein Viertel für den Rest der Partie offen · Kaserne und Fabrikhalle: ` +
    `im Infofeld „Neue Einheiten erscheinen“ am Gebäude (Standard) oder an einer eigenen Flagge · kein kostenloser Nachschub, Truppen kosten Geld · ` +
    `Einheitenlimit ${CQ.slotCap[2]} Plätze je Team`],
  ['S', 'Stopp'],
  ['X / O (Scharfschütze)', `Scharfschütze gewählt: X hinlegen/aufstehen (liegend sieht ihn der Gegner nur aus ${BALANCE.stealth.proneDetect} px oder mit einem Scharfschützen; ein Marschbefehl lässt ihn aufstehen) · O Beobachten (schießt nicht, verrät sich nie) oder Feuer frei · sein Tarnanzug passt sich Umgebung und Jahreszeit an`],
  ['F', 'Formation wechseln: Locker, Linie, Keil, Kolonne (Panzer vorn, Gruppe marschiert geschlossen)'],
  ['Wetter', `Falls im Startmenü an: Regen und Schnee −${less(WX.sight.rain)} % Sicht · Schneefall bremst Fahrzeuge um ${less(WX.vehicle)} %, ` +
    `Winterboden um ${less(WX.winter)} % · das Wetter wechselt alle paar Minuten (Anzeige oben, antippen erklärt es) · bei schlechter Sicht lohnt ein Späher · ` +
    `Weihnachten: Winter mit geschmückten Tannen, Park-Weihnachtsbaum, Schneemännern, Geschenken und Weihnachtsmusik`],
  ['J', 'Nächstes Baufahrzeug wählen und Kamera darauf (auch Knopf „Bauer“ rechts oben); wiederholt = reihum durch alle'],
  ['V', 'Nächsten untätigen LKW (ohne Auftrag) wählen und Kamera darauf (auch Knopf „LKW“ rechts oben, mit Zahl); wiederholt = reihum'],
  ['B', `Baumenü: Baufahrzeug alles (${keyList(BUILD_MENU)}) · Soldaten nur ${keyList(BUILD_MENU.filter((k) => canBuild({ builder: 'fort' }, k)))} · FOBs baut das FOB-Fahrzeug`],
  ['Feldstellung', `Baumenü (B): ${Object.entries(PROPS.field.kinds).map(([k, f]) => `${f.hotkey} ${PROPS.kinds[k].name} (${f.bm} BM, ${f.time} s${f.who === 'all' ? ', nur Baufahrzeug' : ''})`).join(' · ')} · ` +
    'überall auf der Karte, Baumaterial erst bei Fertigstellung (eigene Ladung, sonst FOB-Lager oder LKW in der Nähe) · Kacheln: ein Klick je Feld, Shift = mehrfach · ' +
    'Infanterie in der Sandsack-Stellung hat Deckung nach allen Seiten · eigene Kettenfahrzeuge walzen eigene Feldstellungen nicht nieder'],
  ['D', `FOB-Fahrzeug gewählt: Aufbauen – wird an seiner Stelle sofort zur fertigen FOB mit ${pct(FOB.startStock)} % Lager je Sorte (${FOB.startStock * BALANCE.logistics.storeCap} ` +
    `Baumaterial, Munition, Treibstoff) · höchstens ${FOB.max} FOBs, Bauradien dürfen sich nicht überlappen`],
  ['Festung', `FOB gewählt: I = zur Festung ausbauen (Mauerring mit vier Toren (je 2 Felder breit), zwei Gefechtstürme an den Ecken zum Gegner) · Soldaten gewählt: ` +
    `Rechtsklick oder Tippen auf einen fertigen Turm besetzt ihn (${BUILDINGS.tower.cap} Plätze, geschützt, mehr Reichweite) · Turm gewählt: T Mörser, Z Flak, ` +
    `N SAM aufs Dach (Wärmesuchraketen, feuert nur mit Besatzung, Munition aus dem FOB-Lager), O Besatzung raus`],
  ['Bauen', 'Gebäude brauchen einen Bauer daneben: Baufahrzeug oder Soldaten (nur Mauer/Tor, aus getragenem Baumaterial, im Bauradius einer FOB); ' +
    'ein Tor ist 2 Felder breit und kostet doppelt, seine Richtung folgt den Nachbarmauern'],
  ['Hauptstadt', `Ausbildung in Kaserne, Fabrikhalle und Heliport der Stadt (Geld, Fahrzeuge auch Stahl, je Einheit Einwohner; bezahlt erst beim Start, fehlt etwas, zeigt das Gebäude „Warten auf …“; Warteschlange ${BALANCE.queueMax}; ` +
    `Kaserne und Heliport bilden ${CITY.trainSlots[1]} / ${CITY.trainSlots[2]} / ${CITY.trainSlots[3]} gleichzeitig aus, Stufe 2 ab ${CITY.trainerPop[2]} und Stufe 3 ab ${CITY.trainerPop[3]} Einwohnern; ` +
    `die Fabrikhalle baut ${CITY.factoryLines[1]} / ${CITY.factoryLines[2]} / ${CITY.factoryLines[3]} Fahrzeuge gleichzeitig, Ausbau per Knopf (I) für ${CITY.factoryUpgrade[2].money} Geld + ${CITY.factoryUpgrade[2].bm} BM bzw. ` +
    `${CITY.factoryUpgrade[3].money} + ${CITY.factoryUpgrade[3].bm}): ${TRAIN_LIST} · Nachschub: ` +
    `klassisch stellt die Hauptstadt alle ${BALANCE.reinforce.interval} s kostenlos einen Schützen bereit, solange weniger als ${BALANCE.reinforce.soldierMin} Soldaten leben; ` +
    `in der Eroberung gibt es keinen kostenlosen Nachschub`],
  ['U', `Forschungsbaum (falls im Startmenü an), auch über den Knopf „🔬 Forschung“ rechts oben oder U bei gewählter Hauptstadt · Die Forschung verbessert Einheiten und schaltet Spezialeinheiten, schwere Fahrzeuge und Flugzeuge erst frei ` +
    `(🔒 in der Befehlskarte, Antippen öffnet den Baum an der Forschung; ohne Forschung ist alles frei) · ${RESEARCH.tiers} Stufen (Spalten) und ${Object.keys(RESEARCH.lanes).length} Stränge (Zeilen: ${Object.values(RESEARCH.lanes).map((l) => l.name).join(', ')}) · ` +
    `Jeder Strang beginnt mit der Freischaltung seiner Einheit (★), dann folgen Verbesserungen, dann die nächste Einheit, z. B. Kampfpanzer A1 → A2 ` +
    `(${UNITS.tank2.hp} statt ${UNITS.tank.hp} HP, Tank ${UNITS.tank2.fuelMax} statt ${UNITS.tank.fuelMax} s; ersetzt den A1 in der Fabrikhalle, gleiche Taste) oder F-16 und Su-27 → F-22 · Eine Stufe öffnet sich, ` +
    `wenn auf der Stufe davor ${RESEARCH.perTier} Forschungen fertig sind; jede Forschung braucht ihren Vorgänger im Strang · Die Hauptstadt forscht eins zugleich, ` +
    `bis zu ${RESEARCH.queueMax} weitere warten (bezahlt beim Einreihen, ✕ in der Warteschlange erstattet) · Mit Stadt: ohne Universität ruht die Forschung, ` +
    `Rechenzentren beschleunigen sie · Antippen zeigt Wirkung, Preis und Voraussetzung, „Erforschen“ bzw. „Einreihen“ startet · Esc schließt`],
  ['N / Z', 'Fahrzeuge gewählt, Nebelwerfer erforscht: N legt eine Nebelwand (eigene Einheiten darin nehmen halb so viel Schaden) · Baufahrzeug, Minen erforscht: ' +
    'Z legt eine Mine (trifft Bodeneinheiten des Gegners)'],
  ['L / U / T', 'LKW gewählt: Laden (eigenes Lager oder fertige FOB anklicken) · Entladen (FOB anklicken) · Pendeln (Start: FOB oder Werk mit Ausgangslager, dann Ziel-FOB)'],
  ['O (U-2)', 'Stellplatz gewählt: O bildet eine U-2 aus (Höhenaufklärer, belegt den ganzen Stellplatz allein). ' +
    `In der Luft sieht sie ${UNITS.u2.airSight} px weit (am Boden normal) und ist nur von der F-22 angreifbar; Flak, SAM, F-16 und Gebäude treffen sie nicht · Befehl Ziel auf der Karte: ` +
    'sie kreist dort, bis der Treibstoff knapp wird, dann Heimflug'],
  ['S (Su-27)', 'Stellplatz gewählt: S bildet eine Su-27 aus (Kampfflugzeug wie die F-16, etwas schneller und mit größerer Reichweite, ' +
    'belegt einen der zwei Plätze am Stellplatz) · Start, Landung und Waffen wie bei der F-16 (Luft-Luft-Lenkraketen gegen Hubschrauber und Flugzeuge, ' +
    'Luft-Boden-Raketen gegen Panzer, Fahrzeuge und Gebäude)'],
  ['Flares', `Wärmesuchraketen (F-16, F-22, Su-27, SAM-Startrampe, MANPADS, SAM auf dem Turm) fliegen sichtbar und verfolgen ihr Ziel · jedes Flugzeug hat ${UNITS.f16.flares} Flares ` +
    `und wirft sie selbst gegen anfliegende Wärmesuchraketen; ein Täuschkörper lenkt die Rakete mit ${Math.round(BALANCE.airFire.heat.decoy * 100)} % Chance ab · am Stellplatz aufgefüllt`],
  ['L (F-16)', 'Flugzeug gewählt: Landen, dann einen eigenen Stellplatz anklicken (oder Rechtsklick darauf) · Start und Landung wie ein Flugzeug: ' +
    'Rollen über Straßen und Rollfeld zur Bahn, Startlauf, Anflug, Landung, Ausrollen, Rollen zum Stellplatz · Soldaten treffen keine Flugzeuge, Panzer-MGs kaum, ' +
    'Kampfhubschrauber mittel, Flak und SAM gut'],
  ['Q (Alarmrotte)', `Jets mit Luft-Luft-Waffe (F-16, F-22, Su-27) gewählt: Alarmbereitschaft an/aus (neue Jets: an) · ` +
    `startbereit am Stellplatz starten sie nach ${AIR.scramble.react} s von selbst, sobald ein sichtbares feindliches Luftfahrzeug ` +
    `${AIR.scramble.radius} px um einen Tower fliegt (ohne Tower ${AIR.scramble.radiusNoAtc} px um die Stellplätze) · je Ziel ein Jet, höchstens ` +
    `${AIR.scramble.maxJets}, Meldung „Alarmstart“ mit Ton und Ring auf der Minimap · Ziel abgeschossen oder außer Sicht: Landung · ` +
    `danach ${AIR.scramble.cooldown} s Sperrzeit je Jet · ein eigener Befehl beendet den Alarmflug`],
  ['E', `Einheiten mit Granaten oder Raketen gewählt (Panzer, Schützenpanzer, Panzerabwehr, Kampfhubschrauber, Haubitze): Beschuss: Straße beschießen, ` +
    `dann eine Straßenzelle anklicken (Shift: mehrere) · nach ${CITY.roadWar.hp} Trefferpunkten wird sie zu Schutt und unterbricht alle Wege darüber (Lieferungen, Pendler, ` +
    `Versorgung der Ausbildung) · Brücken, Bahn und Rollfeld nicht · von selbst schießt niemand auf Straßen`],
  ['R (Baufahrzeug)', `Baufahrzeug gewählt: Schutt räumen, dann eine Zelle mit Schutt anklicken (Shift: mehrere) · ` +
    `in ${CITY.roadWar.clearTime} s ist die Straße wieder da (eigene Straßen und Stadtstraßen der Karte)`],
  ['C (Brückenleger)', `Brückenleger gewählt: Brücke legen, dann eine Flusszelle am Ufer anklicken · nach ${UNITS.bridgelayer.layTime} s befahrbar, ` +
    `eine Brücke je Fahrzeug (neue ersetzt die alte) · ausgebildet in Fabrikhalle (${UNITS.bridgelayer.hotkey})`],
  ['G (Bomber)', `B-2 gewählt: Bombenteppich, dann Punkt anklicken · der Bomber startet, fliegt Anflüge über den Punkt und wirft dort alle ${UNITS.b2.weapons[0].rounds} Bomben ab (sie fallen ${UNITS.b2.weapons[0].fall} s aus der Flughöhe, Flächenschaden ${UNITS.b2.weapons[0].splash} px), dann landet er wieder; C löscht das Ziel`],
  ['G (Bagger)', `Bagger gewählt: Baggern, dann eine Zelle anklicken (Shift: mehrere) · räumt Zonenstraßen der Karte (nicht Brücken) für beide Seiten, Bäume, ` +
    `leere Häuser und eigene Stadtgebäude (je ${BALANCE.excavator.digTime} s) · räumt Schutt zerstörter Straßen (die Straße ist wieder da) und reißt gegnerische Straßen ab · ` +
    `gegnerische Gebäude per Rechtsklick langsam mit der Schaufel zerstören · ausgebildet in Fabrikhalle oder Hauptstadt (${UNITS.excavator.hotkey})`],
  ['Q / W / E / R', 'LKW gewählt: Q Gemischt (alle Sorten; nochmal drücken für Munition + Treibstoff) · W/E/R schalten Baumaterial, Munition, Treibstoff einzeln an oder ab'],
  ['Entf', `Gebäude abreißen (${pct(BALANCE.demolishRefund)} % des Baumaterials zurück)`],
  ['Lager', 'Großbau 2 × 2 der Stadt, kostet nur Geld; je eines im Radius des Rathauses und jeder vorderen FOB. Das Hauptlager (am Rathaus, steht zum Start im ' +
    'Startviertel) hält Baumaterial, Munition, Treibstoff, Stahl und Kerosin, die Werke füllen es über die Straße; die Hauptstadt (Rathaus) hält keinen Vorrat. ' +
    'Zerstört ist sein Vorrat verloren, das nächste Lager wird Hauptlager · Vordere FOBs haben ein eigenes Lager, das LKW füllen · Gebäude bezahlt die FOB in Reichweite · LKW versorgen Einheiten in der Nähe aus ihrer Ladung'],
  ['Munition', 'Jeder Schuss verbraucht Munition · ohne Vorrat feuern Einheiten nicht (FOB-MG kostet nichts)'],
  ['Treibstoff', `Fahrzeuge verbrauchen Treibstoff nur beim Fahren · ohne Vorrat nur ${pct(BALANCE.fuelSlowMul)} % Tempo`],
  ['Esc', 'Abbrechen · Auswahl aufheben'],
  ['Strg + 0–9', 'Gruppe speichern · 0–9 wählt · zweimal drücken = Kamera hin · Shift + Ziffer wählt dazu · Strg + Shift + Ziffer fügt die Auswahl hinzu'],
  ['Verbandsleiste', 'Chips links: Gruppen und Verbände · Klick wählt, Rechtsklick bzw. Halten = Menü, Touch: ＋ speichert die Auswahl · „Verband führen“ macht eine Gruppe ' +
    'dauerhaft (Name, Sollstärke, Formation, Status: bereit ✓, im Gefecht ⚔, geschwächt ▼, füllt auf ↻; gilt für Spielstand und Replay) · F bei gewähltem Verband = seine Formation'],
  ['Automatik', 'Geführte Verbände: Auffüllen, Reparatur und LKW-Nachschub in der Verbandskarte. ⚙ in der Leiste: alles anhalten, Schalter für alle Verbände, Jet-Bereitschaft, Forschung und Stadtprioritäten. Einzelbefehle haben Vorrang.'],
  ['M / ⤢', 'Lagekarte öffnen oder schließen · auch weiter herauszoomen · Chip oder Bündel wählen, Rechtsklick oder Tippen befiehlt · Esc zurück · Debug-Geld mit Umschalt+M'],
  ['Pfeile / Rand', 'Kamera bewegen · Mausrad = Zoom · rechte Taste ziehen'],
  ['Leertaste', 'Kamera auf Auswahl oder letzte Meldung · H = Hauptstadt'],
  ['+ / −', 'Spielgeschwindigkeit'],
  [', / .', 'Ansicht drehen: gedrückt halten = stufenlos, die Knöpfe ⟲ ⟳ oben drehen um 90°, zwei Finger drehen mit'],
  ['Umschalt + Mausrad', 'Blick neigen, von 30° (flach) bis 60° (steiler von oben)'],
  ['Mittlere oder Alt + rechte Taste ziehen', 'links/rechts dreht die Ansicht, hoch/runter neigt sie (wie zwei Finger)'],
  ['P', 'Pause · im Pausenmenü legt „Speichern unter …“ eine Kopie der Partie als neuen Stand mit eigenem Namen an; die Partie spielt darin weiter · ' +
    '„Replay speichern“ (auch auf dem Endbildschirm) lädt die Partie bis jetzt als Datei (.flreplay) herunter; ansehen im Startmenü mit „Replay ansehen …“ (nur gleiche Spielversion): ' +
    'Pause, Tempo und Blick je Team oder alles sichtbar, keine Befehle'],
  ['Y', `Baumodus der Stadt an/aus: Werkzeug rechts wählen (gruppiert: Grundlagen, Wohnen & Gewerbe, Ressourcen, Einheiten, Stadt, Fliegerhorst), ` +
    `auf der Karte ein Rechteck ziehen (mit der Maus zeigt die Vorschau unter dem Zeiger schon vorher, wo gebaut würde, rot = hier nicht) (wo nichts im Weg steht; mit Baugebiet im Startmenü (Standard an) nur im eigenen Gebiet (in der Eroberung immer nur im eigenen Viertel, ` +
    `auch ohne Baugebiet), dort mit dünner Linie in Teamfarbe markiert: um die Hauptstadt, um FOBs (${CITY.build.fobClaim} Felder) und um fertige Gebäude; Kaserne und Fabrikhalle brauchen nur ein Feld im Gebiet; ` +
    `nur auf erkundetem Gelände, nicht näher als ${CITY.build.enemyR} px an sichtbaren Feinden oder gegnerischen Gebäuden, nicht in der Konfliktzone; Gebäude nur an einer Straße, ` +
    `die mit dem Lager der Hauptstadt verbunden ist (Großbau: eine Randzelle genügt; Gleise, Bahn und Rollfeld zählen dafür nicht, Waren fahren nur auf Straßen; Stellplatz: ` +
    `an der Bahn, Tower steht frei, Heliport: an einer Straße oder einem Rollfeld mit Bahn), also erst Straßen ziehen; Straßen dürfen auch außerhalb liegen; ` +
    `dunkle Zellen sind gesperrt; belegte Zellen werden nicht überbaut, erst räumen; Räumen entfernt eigene Stadtzellen überall, fällt Bäume und Wald und reißt leere Häuser, Hallen und Fabriken der Karte ` +
    `aber nur im erlaubten Baugebiet bzw. eigenen Viertel ab (nicht in der Konfliktzone, im Nebel, bei Feinden oder in fremden Vierteln; in der Konfliktzone räumt der Bagger)); zwei Finger schieben weiter; das Spiel läuft weiter · ` +
    `Ausgebildete Einheiten brauchen freie Einwohner (Soldat ${CITY.crew.default}, Panzer ${CITY.crew.tank}, Hubschrauber ${CITY.crew.gunship}) · ` +
    `Bewohner in der Konfliktzone fliehen bei Beschuss · Werke verarbeiten eingeführte Rohwaren (siehe „Einfuhr (Stadt)“), Fahrzeuge kosten Stahl · Eigenes Stadtgebäude antippen: ` +
    `Infos und Aktionen (Markt: Handel, T; Abreißen, Entf) · Mit fertigem Markt öffnet Tippen auf die Geldanzeige oben das Marktmenü · ` +
    `Gegnerische Stadtgebäude per Rechtsklick angreifen, Ruinen wachsen nach ${CITY.ruinTime} s neu · Kraftwerk (${sz('power')} Zellen): ` +
    `Strom für Werke und Forschung (oben Angebot/Verbrauch) · Die Straßen der Konfliktzone und die Brücken sind Stadtstraßen für beide Teams: ` +
    `dort gebaute Häuser und Läden haben Straßenanschluss, eigene Straßen schließen an · Werke (BM, Munition, Raffinerie, Stahl, Kerosin) sind Großbauten über ${sz('bm')} Zellen · ` +
    `Megawerk: vier fertige, unbeschädigte Stufe-${CITY.mega.level}-Werke derselben Art im lückenlosen ${CITY.mega.size} × ${CITY.mega.size}-Quadrat verschmelzen zu einem Großwerk mit ${CITY.mega.mul}-facher Leistung (bei ${CITY.mega.works}-fachem Personal und Strom; Rohwarenbedarf wächst mit) · ` +
    `Universität (Großbau ${sz('uni')} Zellen): ohne sie ruht jede Forschung · Rechenzentrum: ` +
    `jede Stufe jedes Rechenzentrums forscht ${pct(CITY.research.dcSpeed)} % schneller (höchstens ${CITY.research.maxSpeed}-fach) · Zufriedenheit (Gewerbe, Sicherheit, ` +
    `Strom) steigert Erträge · Truppen bilden mit Stadt nur Kaserne (${sz('barracks')}, Soldaten), Fabrikhalle (${sz('factory')}, alle Fahrzeuge), ` +
    `Heliport (Hubschrauber) und Stellplätze des Fliegerhorsts (F-16 mit ${UNITS.f16.hotkey}, F-22 mit ${UNITS.f22.hotkey}, Su-27 mit ${UNITS.su27.hotkey}, ` +
    `A-10 mit ${UNITS.a10.hotkey}, B-2 mit ${UNITS.b2.hotkey} (belegt einen ganzen Stellplatz), C-130 mit ${UNITS.c130.hotkey}; ${CITY.air.standJets} Flugzeuge je Stellplatz, F-16, F-22, Su-27, A-10 und C-130 teilen sich die Plätze) aus, ` +
    `bezahlt direkt aus der Stadt; sie bilden nur mit einem Straßenweg zum Lager der Hauptstadt aus (Stellplatz und Heliport auch über einen Kerosintank oder ein Munitionslager ` +
    `mit Straße im Umkreis), bis ${CITY.supply.free} Felder Weg voll schnell, weiter weg langsamer (nie unter ${pct(CITY.supply.min)} %), Stau bremst zusätzlich, ohne Weg steht die Ausbildung (rotes X); ` +
    `das Startviertel hat Kaserne und Fabrikhalle · ✈ Fliegerhorst (Kerosintank, Munitionslager oder Tower gewählt: ihr Umkreis als Kreis, der Tower rahmt die Bahnen grün, ` +
    `die er lotst; Stellplatz oder Heliport gewählt: Umkreis, in dem Tank und Lager stehen müssen; ` +
    `im Baumodus mit einem Fliegerhorst-Werkzeug alle Umkreise blass und der des gerade gezogenen Baus): Bahn (wie Straße ziehen; ` +
    `ein gerader Streifen ${AIR.runwayWidth} Zellen breit und mindestens ${AIR.runwayMin} lang ist die Bahn, weitere Bahnzellen sind Rollfeld), Rollfeld (Beton zum Rollen, ` +
    `verbindet Stellplätze mit der Bahn, keine Straße nötig), Stellplätze ${sz('stand')} nur mit Verbindung zur Startbahn (eine Zelle daneben Bahn oder Rollfeld, ` +
    `Rollfeld bis zur Bahn; Pflicht, auch ohne Baugebiet; keine Straße nötig, wächst nur mit dieser Verbindung; gebaut offen; Stellplatz wählen, „Ausbauen“ (U): ` +
    `Stufe 2 Überdachung ${upCost(2)}, Stufe 3 Stahlbeton-Shelter ${upCost(3)}; abgestellte Jets nehmen weniger Schaden und stehen sichtbar unter dem Dach), Tower (steht frei, ` +
    `ohne Straße; lotst die Bahnen in seinem Umkreis, dort ist sie schneller wieder frei; sieht als Radar ${AIR.atcSight} px weit), ` +
    `Kerosintank und Munitionslager (brauchen eine Straße zum Lager und füllen sich über sie, Jets im Umkreis von ${AIR.supplyRadius} Zellen tanken und laden daraus) · F-16: ` +
    `zwei Wärmesuchraketen (nur Hubschrauber und Flugzeuge) und zwei Luft-Boden-Raketen (Panzer, Fahrzeuge, Gebäude), feuern unabhängig, ${UNITS.f16.fuelMax} s Treibstoff, ` +
    `fliegt leer oder bei knappem Treibstoff selbst zurück; F-22: sechs Wärmesuchraketen, keine Luft-Boden-Raketen (greift keine Boden- und Gebäudeziele an), ` +
    `${UNITS.f22.fuelMax} s Treibstoff, lädt wie die F-16 am Munitionslager nach; Su-27 (S): wie die F-16 mit schnellerem Flug und größerer Reichweite (${UNITS.su27.fuelMax} s ` +
    `Treibstoff); Befehl = Start, Rechtsklick auf einen eigenen Stellplatz = landen, Stellplatz oder Tower gewählt: W wählt die Staffel · ` +
    `Diese drei pflegen auch ihre Einheiten im Umkreis von ${CARE.barracks.radius} Feldern (Kaserne heilt Soldaten, Fabrikhalle und Heliport reparieren gegen Stahl); ` +
    `das ✚ Krankenhaus heilt Soldaten im Umkreis von ${CARE.hospital.radius} Feldern schneller · Schilder über den Gebäuden: großes Symbol = Funktionsgebäude (⚖ Markt, Werke, ` +
    `🚉 Güterbahnhof, ⚔ Kaserne, 🔧 Fabrikhalle, 🚁 Heliport, ✚ Krankenhaus …), grünes Haus = Wohnen (privat), blaues Bürohaus = Gewerbe (kommerziell) · ` +
    `Benachbarte Wohn- oder Gewerbezellen derselben Stufe können zu größeren Gebäuden zusammenwachsen (z. B. 2 × 2 Supermarkt/Bürokomplex/Park-Villa/Wohnanlage oder 4 × 8 Einkaufszentrum); wird ein solches Gebäude zerstört, stürzen alle seine Felder gleichzeitig ein`],
  ['Straßen (Stadt)', `Alles fährt über Straßen: Rohwaren von der Einfuhr (Kartenrand oder Güterbahnhof) zum nächsten Werk, Produkte (BM, Stahl, Treibstoff, Kerosin, ` +
    `Munition) zum Lager der Hauptstadt · Grenzt ein Güterbahnhof direkt an ein Werk, kommen die Rohwaren ohne Straße an · ` +
    `Ohne Weg geht die Ware verloren (Hinweis im Gebäude und in der Wirtschaftsanzeige) · Straßen tragen ${TR.cap} Waren je s, Stadtstraßen der Karte ${TR.mapCap} je s; ` +
    `Straßen direkt nebeneinander bilden eine mehrspurige Straße (2 nebeneinander = 2 Spuren je Richtung = doppelte Kapazität, bis ${TR.maxLanes}) · ` +
    `Im Baumodus färben sich die Straßen nach Auslastung: grün unter 60 %, gelb unter 100 %, rot ab 100 % (Stau: Waren kommen langsamer) · ` +
    `Pendler (Arbeiter) fahren über die Straße zur nächsten Wohnung, bei Stau kommen sie zu spät · Ein großes rotes X am Schild: Lieferweg oder Pendlerweg fehlt · ` +
    `Gewerbe und Markt brauchen Baumaterial aus dem Lager über die Straße, sonst laufen Steuern und Zufriedenheit schlechter · Kerosin-Raffinerie (2 × 2, Öl → Kerosin, ` +
    `Vorrat im Stadtlager); Flugzeuge tanken Kerosin am Kerosintank des Fliegerhorsts (der füllt sich über die Straße), ` +
    `Hubschrauber gelandet auf ihrem Heliport ebenfalls aus Kerosintank und Munitionslager in der Nähe · Heliport: ein Hubschrauber je Heliport, ` +
    `startet und landet dort senkrecht (Landen L, dann Heliport anklicken; Heliport gewählt: W wählt den Hubschrauber); ` +
    `nach jedem Start und jeder Landung ist der Luftraum ${AIR.heli.sep} s gesperrt, mit Tower ${AIR.heli.sepAtc} s; ` +
    `bei knappem Treibstoff oder leeren Waffen fliegt er selbst heim · gebaut an einer Straße oder einem Rollfeld mit Bahn; ` +
    `ausgebildet über eine Straße zum Lager oder einen Kerosintank bzw. ein Munitionslager mit Straße im Umkreis`],
  ['Außenlager', `Jedes Lager außer dem Hauptlager (im gesamten Stadtgebiet frei baubar sowie je eines im Radius jeder vorderen FOB, ersetzt die frühere Lagerhalle): füllt sich über die ` +
    `Straße aus dem Hauptlager mit Baumaterial, Munition und Treibstoff (bis ${BALANCE.logistics.capitalCap} je Sorte; im Hauptlager bleiben ${CITY.warehouse.keep}); ` +
    `LKW laden dort (Laden und Lager anklicken oder Rechtsklick) · Einheiten im Umkreis von ${CITY.warehouse.radius} px füllen nach. Das Lager füllt auch vordere FOBs bis ${CITY.warehouse.feed.reach} px selbst auf (nahe zuerst) · ` +
    `Kaserne, Fabrikhalle und Heliport in seiner Nähe werden über es versorgt (kürzerer Weg als zum Hauptlager) · zerstört ist sein Vorrat verloren`],
  ['Straße zum Lager', `Stadtgebäude ohne Straße zum Lager (Werk, Kaserne, Kerosintank …): Knopf „Straße zum Lager“ in seiner Befehlskarte legt ` +
    `den kürzesten freien Weg (höchstens ${CITY.playerConnect} Zellen) und bezahlt ihn wie Straßen; Länge und Kosten zeigt der Tipp`],
  ['Einfuhr (Stadt)', `Rohwaren kommen von außerhalb der Karte: Rohmaterial (${de(CITY.import.price.raw)} Geld je Einheit, fürs BM-Werk), Eisen (${de(CITY.import.price.ore)}, ` +
    `fürs Stahlwerk und Munitionswerk), Öl (${de(CITY.import.price.oil)}, fürs Raffinerie und Kerosin-Raffinerie), Sprengstoff (${de(CITY.import.price.expl)}, fürs Munitionswerk). ` +
    `Bezahlt wird je angekommener Einheit; Rohwaren werden nicht gelagert und nicht gehandelt · Einfuhrpunkte: ` +
    `eine eigene Straße am Kartenrand (die äußerste Zeile oder Spalte der Stadt) und ein fertiger Güterbahnhof (${sz('station')} Zellen, ` +
    `${CITY.cost.station} Geld und ${CITY.costBm.station} Baumaterial), der mit einer durchgehenden Gleiskette bis an den Kartenrand verbunden ist · ` +
    `Der Güterbahnhof führt bis ${CITY.import.station[1]} / ${CITY.import.station[2]} / ${CITY.import.station[3]} Rohwaren je s ein (Stufe 1 / 2 / 3, alle Sorten zusammen, ` +
    `mal Besetzung und Strom) · Gleis: wie eine Straße ziehen, sofort fertig, ${CITY.cost.rail} Geld und ${CITY.costBm.rail} Baumaterial je Zelle; Waren fahren nicht darauf · ` +
    `Jedes Werk holt sich seine Rohwaren beim nächsten Einfuhrpunkt auf dem kürzesten Straßenweg (bei Stau weicht es nicht aus; direkt am Güterbahnhof braucht es keine Straße); ` +
    `ohne Einfuhrpunkt erzeugt es nichts · Reicht das Geld nicht, sinkt die Einfuhr anteilig; die Kasse geht nie unter 0 · ` +
    `Der Markt bleibt für fertige Waren (Lose zu ${CITY.market.lot}; der Kaufpreis steigt mit jedem Los und fällt langsam wieder)`],
  ['📊', 'Wirtschaft: Knopf rechts oben unter „Forschung“; Reiter „Geld“: Einnahmen nach Quelle und Ausgaben nach Zweck (je s und seit Start); Reiter „Ressourcen“ zeigt oben Geld je s, Einwohner, die Front-Lager (Summe der vorderen FOBs), Arbeiter, Strom, Zufriedenheit, Steuern und Einfuhr, darunter den Fluss von der Einfuhr (Rohware je s und Geld je s) über die Werke bis zu den Lagern und dem Verbrauch; ' +
    'Linienbreite = Menge je s, rot = Engpass, gelb = Werk wartet auf Rohwaren, unten die Engpässe mit Rat · Esc schließt'],
  ['F3', 'Messanzeige an/aus: Bilder je s, Bildzeit, Simulation, Zeichenzeit je Ebene und Verzögerung der Eingaben (auch im Pausenmenü „Messanzeige“ oder mit ?perf=1 in der Adresse); hilft, ' +
    'Ruckler und träge Befehle auf dem eigenen Gerät zu finden'],
  ['F4', `Luftschlag (auch der Knopf „✈ Luftschlag“ rechts): Ziel oder Punkt anklicken; bis zu ${CITY.air.strike.maxJets} startbereite Jets mit ` +
    'Bodenwaffen (F-16, Su-27, A-10) starten, greifen an und landen danach wieder'],
  ['F2', 'Ton an/aus (auch der Lautsprecher-Knopf oben) · Lautstärke für Geräusche und Musik im Start- und Pausenmenü (P) · ' +
    'Beim Herauszoomen und am Bildrand werden Gefechte leiser und dumpfer. Bis zu acht Motoren sind gleichzeitig zu hören. ' +
    'Wind, Niederschlag, Vögel, Grillen und Stadtverkehr folgen Wetter, Licht und Kameraposition. ' +
    'Funkzeichen bei Flaggenwechseln, umkämpfter Konfliktzone und Übernahme der Hot Zone erklingen höchstens alle fünf Sekunden. ' +
    'Die Musik blendet bei Gefechten sanft über. Fahrgeräusche folgen dem Untergrund, Jet-Überflüge der Kamera · Gewehr, Bord-MG, Panzerkanone, Panzerhaubitze und Raketenwerfer haben eigene Abschuss-, Anflug- und Einschlagsklänge'],
  ['Grafik', 'im Pausenmenü (P): Bildauflösung, Schatten (Hoch: weiche Schatten mit Halbschatten nach Abstand; Mittel: feste weiche Filterung, Bänke, Ballen und Kisten nur mit gemaltem Schatten, Farne ohne), Detail (Niedrig: grobe Bäume und Büsche, weniger Regen, Schnee ' +
    'und Rauch, kein weicher Rauch, kein Staub und Nachrauch nach Einschlägen, keine Fahrspuren und Brandringe, keine Nachbearbeitung mit Dunst, HDR-Lichtern und Kantenglättung, kein Glanz auf Lack, Metall, Fensterglas und nassen Straßen, kein Gefechtslicht (Mittel: 4, Hoch: 8 Feuer und Explosionen beleuchten Boden, Fahrzeuge und Gebäude); Leuchtschein um Explosionen und Lichter und Tiefenschärfe nur auf Hoch), Tiefenschärfe (Unschärfe zum oberen und unteren Bildrand wie bei einem Miniaturmodell, nah herangezoomt kaum zu sehen; An/Aus), Bildschirmwackeln (kurzes Wackeln bei großen Einschlägen und Gebäudeeinstürzen nahe der Bildmitte; An/Aus, bei reduzierter Bewegung im System standardmäßig aus) und Bildrate (Standard höchstens 60 Bilder je Sekunde, Frei = so oft wie der Bildschirm); schwache Geräte starten mit Leistung, ohne Schatten und mit niedrigem Detail'],
  ['Minimap', 'Linksklick = Kamera, Rechtsklick = Bewegen'],
];
