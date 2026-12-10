// Feste Karten (Paket „Feste Karten“): Karten, die mit dem Spiel kommen und im Startmenü unter „Feste Karten“ stehen.
// Jede Karte ist eine eigene Datei in diesem Ordner im Kartenformat von js/game/mapdata.js (normalizeMap); neue Karte: Datei
// anlegen (Editor „Als feste Karte exportieren“ oder ein Skript unter tools/maps/), hier eintragen, in sw.js unter ASSETS.
import eastEuropeRailway from './east-europe-railway.js';
import village from './village.js';
import officeCity from './office-city.js';

/** id: Schlüssel im Menü und in Spielständen („fest:…“); name, info: Anzeige im Startmenü; map: Kartendaten. */
export const FIXED_MAPS = [
  {
    id: 'fest:east-europe-railway',
    name: 'East Europe Railway',
    info: 'Bahnlinie mit Brücke über den Fluss, Fabrikgelände, Hochspannungsleitung. 7 Flaggen, bis zu 4 Spieler, Baugebiete an den Kartenseiten.',
    map: eastEuropeRailway,
  },
  {
    id: 'fest:village',
    name: 'Village',
    info: 'Nachbau des Hunsrück-Dorfs Horn (Rheinland-Pfalz): Dorfplatz in der Zonenmitte, Kirche mit Bruchsteinmauer, Horner Burg, Feuerlöschteich, Hänge mit Feldern und Wäldern. 7 Flaggen, bis zu 4 Spieler, Baugebiete an den Kartenseiten.',
    map: village,
  },
  {
    id: 'fest:office-city',
    name: 'Office City',
    info: 'Großstadt im Straßenraster: Wolkenkratzer im Kern, Bürogebäude, Parkhäuser und Wohnblocks nach außen, Zentralplatz, Bankenviertel, Altstadt, Stadtpark und zwei Bahnhöfe. 7 Flaggen, bis zu 4 Spieler, Baugebiete an den Kartenseiten.',
    map: officeCity,
  },
];
