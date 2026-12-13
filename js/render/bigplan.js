// Plan der Großbauten und des Fliegerhorsts (Paket „Rest nach 3D“): Boden und Körper je Art und Stufe in Weltkoordinaten, Maße und
// Farben. Gemeinsam für die Ansicht 3D (render3d/bigbuild3d.js, airbase3d.js) und den gemalten Rückfall ohne WebGL (bigbuild.js,
// airbase.js); hier wird nicht gemalt. Ein neuer Großbau braucht nur einen Plan aus vorhandenen Teilarten ('box', 'cyl', 'flag', 'veh',
// 'unit', 'tree' …); eine neue Teilart nur ihre Geometrie in render3d (Rezept docs/rezepte/neue-stadtzellenart.md), der Rückfall malt
// unbekannte Teilarten als Platzhalter. Nur Daten, keine Spielregeln.
import { CITY } from '../data/city.js';
import { UNITS } from '../data/units.js';
import { SHOWROOM } from './unitpaint.js';
import { shade } from './sprites.js';

const TAU = Math.PI * 2;

// ---------- Fliegerhorst: Farben und Maße ----------

const CONCW = '#d9d5ca'; // helle Betonwand (Tower)
const CONC = '#aba89e'; // Beton der Stellflächen
const JOINT = 'rgba(60,58,50,0.2)';
const SHELL = '#aeaa9e'; // Shelter
const HEAD = '#bcb8ac'; // Stirnwand des Shelters
const EARTH = '#7d6c4f';
const GRASS = '#6a854b';
const GRASS2 = '#637d46';
const LAWN = '#6e874e';
const LAWN_SNOW = '#d8e0e6'; // Winter-Rasen (ART §3: zwingend Schnee wie Gelände)
const SAND_SNOW = '#ccd4dc'; // Winter-Sand/Kies (ART §3)
const OLIVE = '#5f6b3e';
const YEL = '#e3c43a';
const WHITE = '#f2f0e6';
const RED = '#c0392b';
const TANKC = '#b3b896'; // Kerosintanks: helles Graugrün
const GRAVEL = '#9a978b';

// Überdachung (Stufe 2, Stahldach auf Stützen wie seit v5.39): Stützen bei x = ±CX in den Reihen CY, Windschutz bis SH hoch, Traufe
// auf CE, First CR über x = 0, Dach von y = RN bis RS und x = ±RW. Deckkraft des Dachs SEE2, der Shelter-Röhre SEE3.
const CAN = { CX: 54, CY: [-54, -4, 46], CE: 26.5, CR: 32, RN: -61, RS: 53, RW: 61, SH: 13 };
const ROOF = '#98a2a8'; // verzinktes Wellblech
const COL = '#6f777c'; // Stahl der Stützen und Binder
const PANEL = '#86918c'; // Windschutz
const SEE2 = 0.56;
const SEE3 = 0.64;

// Shelter (Stufe 3, nach dem Vorbild der Hardened Aircraft Shelter wie seit v5.39): Betonröhre längs y, halbe Breite W, Scheitel H,
// von y = N (Tor, Norden: die Nase des Jets zeigt dorthin) bis S (Rückwand, Süden); Stirnwand D dick und B größer als die Röhre;
// Toröffnung halbe Breite WO, Höhe HO; Torflügel DW breit; Erdanschüttung: Krone auf Höhe E bis x = ±C, Böschung bis x = ±F.
const HS = { W: 46, H: 32, N: -50, S: 46, D: 4, B: 3, WO: 32, HO: 24, DW: 26, E: 15, C: 47, F: 62 };
// Tarnflecken (Lage längs, Winkel im Querschnitt, Ausdehnung, Farbe)
const CAMO = [
  [-34, 1.5, 13, 0.32, 0],
  [2, 2.2, 16, 0.4, 1],
  [30, 1.3, 12, 0.3, 2],
  [-12, 1.05, 10, 0.2, 2],
  [22, 2.7, 13, 0.28, 0],
  [-38, 2.6, 10, 0.3, 1],
  [-16, 1.95, 9, 0.25, 0],
  [37, 2.3, 8, 0.25, 1],
];
const CAMO_COL = ['rgba(84,100,60,0.62)', 'rgba(150,132,96,0.55)', 'rgba(62,64,58,0.5)'];

// ---------- Fliegerhorst: Boden (bigbuild.js bzw. die Bodenschicht zeichnen ihn) ----------

/**
 * Boden eines Bausteins als Liste { t: 'rect' | 'line' | 'poly', …, c, w?, fine?, grass? } (örtlich, Zeichenfolge; gleiche Farben
 * hintereinander zeichnet bigbuild.js in einem Pfad). fine = nur bei genug Zoom, grass = im Winter Schnee.
 */
function airbaseGround(k, lv, half) {
  const g = [];
  const h = half - 3;
  const rect = (x0, y0, x1, y1, c, o = {}) => g.push({ t: 'rect', x0, y0, x1, y1, c, ...o });
  const line = (x0, y0, x1, y1, c, w, o = {}) => g.push({ t: 'line', x0, y0, x1, y1, c, w, ...o });
  const blob = (x, y, rx, ry, c) => {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const t = (i / 10) * TAU;
      pts.push([x + rx * Math.cos(t) * (1 + 0.18 * Math.sin(3 * t)), y + ry * Math.sin(t)]);
    }
    g.push({ t: 'poly', pts, c, fine: true });
  };
  const joints = (x0, y0, x1, y1, step = 32) => {
    for (let x = Math.ceil((x0 + 1) / step) * step; x < x1 - 1; x += step) line(x, y0, x, y1, JOINT, 0.7, { fine: true });
    for (let y = Math.ceil((y0 + 1) / step) * step; y < y1 - 1; y += step) line(x0, y, x1, y, JOINT, 0.7, { fine: true });
  };
  if (k === 'stand') {
    // Beton mit Fugen; Stufe 1 und 2 Führungslinie von Süden bis zur Haltemarke (Stufe 2 im Schatten des Dachs), Stufe 3 Linie vom
    // Tor im Norden in den Shelter, Torschienen, dunkler Innenraum und Warnschraffur hinter der Abgasöffnung
    rect(-h, -h, h, h, CONC);
    joints(-h, -h, h, h);
    const SLOT = CITY.air.standSlot * CITY.cell; // Abstand je Platz von der Mitte (zwei F-16 je Stellplatz)
    blob(2, 8, 7, 4, 'rgba(30,30,28,0.16)'); // Ölflecken unter dem Jet
    blob(-4, 18, 4, 2.5, 'rgba(30,30,28,0.12)');
    if (lv < 3) {
      for (const [a, b, c2, d] of [[-h + 5, -h + 5, h - 5, -h + 5], [h - 5, -h + 5, h - 5, h - 4], [-h + 5, -h + 5, -h + 5, h - 4]]) line(a, b, c2, d, WHITE, 1.3);
      // je Platz (zwei F-16 nebeneinander, CITY.air.standSlot = 0,4 Zellen von der Mitte): Führungslinie und Haltemarke
      for (const x of [-SLOT, SLOT]) {
        line(x, h - 1, x, -24, YEL, 2.2); // Führungslinie bis zur Haltemarke
        line(x - 9, -27, x + 9, -27, YEL, 2.6);
      }
      for (const x of [-SLOT, SLOT]) line(x, -6, x, 10, YEL, 1.2, { fine: true }); // Fahrwerksmarken je Platz
      for (const [x, y] of [[-5, 22], [5, 22], [-17, -4], [17, -4]]) rect(x - 1.4, y - 1, x + 1.4, y + 1, '#565a5e', { fine: true }); // Verzurrpunkte
      if (lv === 2) rect(-57, -55, 63, 60, 'rgba(0,0,0,0.13)'); // Schatten des Dachs
    } else {
      const { W, N, S, D } = HS;
      rect(-W + 1, N, W - 1, S, 'rgba(18,18,16,0.3)'); // Innenraum
      for (const x of [-SLOT, SLOT]) {
        line(x, -h + 1, x, 30, YEL, 2.2); // Führungslinie vom Tor, je Platz
        line(x - 8, 30, x + 8, 30, YEL, 2.6);
      }
      for (const y of [N - D - 1.2, N - D - 2.8]) line(-h + 1, y, h - 1, y, '#4f5357', 0.9); // Torschienen
      for (let x = -14; x < 14; x += 4) line(x, S + D + 13, x + 3, S + D + 6, 'rgba(227,196,58,0.7)', 1.4, { fine: true }); // Warnschraffur
    }
  } else if (k === 'atc') {
    rect(-h, -h, h, h, LAWN, { grass: LAWN_SNOW });
    rect(-52, -50, 10, 16, '#bdb9ae'); // Platz um den Tower
    joints(-52, -50, 10, 16, 16);
    rect(-6, 16, 2, 34, '#c9c4b4'); // Weg zum Parkplatz
    rect(2, 32, 61, 60, '#5d5f5a'); // Parkplatz
    for (const x of [8, 20, 32, 44, 56]) line(x, 34, x, 46, WHITE, 1, { fine: true });
    line(4, 47, 60, 47, WHITE, 1, { fine: true });
    if (lv >= 2) rect(18, -34, 56, 4, GRAVEL); // Radarplatz
    if (lv >= 3) rect(-58, 26, -22, 60, GRAVEL); // Platz der Kuppel
  } else if (k === 'ktank') {
    rect(-h, -h, h, h, GRAVEL);
    rect(-57, -61, 57, 19, '#8f8e86'); // Boden der Auffangwanne
    joints(-57, -61, 57, 19, 19);
    rect(-50, 24, 56, 61, '#6a6c67'); // Ladestraße
    for (const x of [-46, -2]) line(x, 58, x, 50, YEL, 1.2, { fine: true });
    line(-48, 42, 54, 42, 'rgba(240,238,228,0.35)', 0.8, { fine: true });
  } else if (k === 'mdepot') {
    rect(-h, -h, h, h, GRASS2, { grass: LAWN_SNOW });
    rect(-58, 2, 58, 30, GRAVEL); // Vorplatz
    rect(-10, 30, 10, h, '#5d5f5a'); // Zufahrt zum Tor
    line(0, 34, 0, h - 2, 'rgba(240,238,228,0.5)', 0.9, { fine: true });
    for (const x of [-48, -40, -32]) rect(x, 18, x + 6, 24, 'rgba(60,56,46,0.25)', { fine: true }); // Abstellflächen
  }
  return g;
}

// ---------- Fliegerhorst: Teile ----------

/** Ausdehnung je Teil um den Ankerpunkt [x0, x1, y0, y1, Höhe] (Welt = Ansicht bei Drehung 0). */
const EXT = {
  gpu: [-8, 8, -5, 5, 8],
  ext: [-3, 3, -3, 3, 8],
  cone: [-2, 2, -2, 2, 5],
  flood: [-4, 4, -3, 3, 40],
  canopy: [-62, 62, -62, 56, 36],
  has: [-62, 62, -62, 60, 40],
  tower: [-26, 26, -26, 30, 98],
  sock: [-3, 14, -3, 6, 16],
  lot: [-27, 27, -11, 11, 11],
  radar: [-18, 18, -18, 18, 46],
  radome: [-15, 15, -15, 15, 40],
  kfarm: [-58, 58, -62, 62, 34],
  depot: [-62, 62, -62, 62, 34],
};
/** Teile, die in der Welt fest liegen (je Drehung eigenes Bild): Überdachung und Shelter (Tor nach Norden). */
const FIXED = new Set(['canopy', 'has']);

/**
 * Körper eines Bausteins: [{ t: 'ab', id, x, y, fw, fh (Grundriss), h (Höhe), lv }] (örtlich). Überdachung und Shelter liegen als
 * ein Teil über dem abgestellten Jet (over mit Grundriss x0 … y1 wie seit v5.39: Iso nach der vordersten Ecke einsortiert, 2D nach
 * den Einheiten); ihr Dach und ihre Röhre sind halb durchsichtig gemalt.
 */
export function airbaseBodies(k, lv) {
  const out = [];
  const part = (id, x, y, o = {}) => {
    const [x0, x1, y0, y1, h] = EXT[id];
    out.push({ t: 'ab', id, x, y, fw: x1 - x0, fh: y1 - y0, h, lv, ...o });
  };
  if (k === 'stand') {
    const over = (id) => {
      const [x0, x1, y0, y1] = EXT[id];
      part(id, 0, 0, { over: true, x0, y0, x1, y1 });
    };
    if (lv >= 3) {
      over('has');
      part('gpu', -28, 30); // im Shelter, durch die Röhre zu sehen
      part('ext', 38, 34);
    } else if (lv === 2) {
      over('canopy');
      part('gpu', 32, 40);
      part('ext', -34, 42);
    } else {
      part('flood', 52, -52);
      part('gpu', 42, 32);
      part('ext', -44, 34);
      for (const [x, y] of [[-28, 56], [28, 56], [-54, -30], [54, -30]]) part('cone', x, y);
    }
  } else if (k === 'atc') {
    part('tower', -22, -20);
    part('sock', 46, -50);
    part('lot', 32, 40);
    if (lv >= 2) part('radar', 37, -15);
    if (lv >= 3) part('radome', -40, 43);
  } else if (k === 'ktank') part('kfarm', 0, 0);
  else if (k === 'mdepot') part('depot', 0, 0);
  return out;
}

/**
 * Maße, Farben und Deckkraft für die 3D-Ansicht (render3d/airbase3d.js): dieselben Zahlen wie das gemalte Bild, damit beide gleich aussehen.
 * EXT = Ausdehnung je Teil, CAN = Überdachung, HS = Shelter, CAMO/CAMO_COL = Tarnflecken, SEE2/SEE3 = Deckkraft von Dach und Röhre.
 */
export const AB_DIM = {
  EXT, CAN, HS, CAMO, CAMO_COL, SEE2, SEE3, FIXED,
  CONCW, SHELL, HEAD, EARTH, GRASS, GRASS2, LAWN, OLIVE, YEL, WHITE, RED, TANKC, GRAVEL, ROOF, COL, PANEL,
};

// ---------- Großbauten ----------

/** Ausstellungsstück (seit v5.40): echtes Einheitenmodell in Ausstellungslackierung, als Scheineinheit für unitpaint.js. */
export const showUnit = (p) => ({ id: 0, type: p.unit, team: SHOWROOM, x: p.x, y: p.y, angle: p.angle, def: UNITS[p.unit], weapons: [], parked: true });

/** Großbauten, die hier gezeichnet werden (die Universität hat ihr eigenes Bild, university.js). */
export const BIG_KINDS = new Set(['barracks', 'factory', 'stand', 'atc', 'ktank', 'mdepot', 'station', 'depot']); // seit v5.35 auch der Fliegerhorst (2 × 2), seit Paket „Import“ der Güterbahnhof (3 × 3)

/** Bausteine des Fliegerhorsts (seit v5.42 gemalt, airbase.js). */
const AIRBASE = new Set(['stand', 'atc', 'ktank', 'mdepot']);
/** Reparaturplätze der Werkstatt an der Fabrikhalle (Paket „Werkstatt“): Anzahl, linke Kante, Breite je Platz aus CITY.care.workshop. */
const FACTORY_BAYS = CITY.care.workshop;
/** Fahrzeuge auf Höfen (seit v5.11): Länge, Breite, Höhe der Wanne (Weltpixel). */
const VEH = { tank: { l: 32, w: 17, h: 7 }, apc: { l: 28, w: 15, h: 10 }, truck: { l: 30, w: 13, h: 15 }, jeep: { l: 19, w: 11, h: 9 } };

// ---- Anlagen: Boden und Körper je Art und Stufe (lokal, Mitte 0/0) ----

/**
 * Anschluss eines Gleises am Güterbahnhof als Bit: Seite side (0 N, 1 E, 2 S, 3 W) und Zelle off (−1, 0, 1) entlang dieser Seite,
 * von der Ecke aus gezählt wie die Zellen der Seite (Mitte = 0). Die Bits liefert citylayer.js (stationLinks).
 */
export const stationBit = (side, off) => 1 << (side * 3 + off + 1);

/** Boden einer Anlage: [{ t: 'rect', x0, y0, x1, y1, c } | { t: 'line', x0, y0, x1, y1, c, w } | { t: 'disc', x, y, r, c }]. open = Gleisanschlüsse (stationBit) des Güterbahnhofs. */
function groundOf(k, lv, half, open = 0) {
  const g = [];
  const rect = (x0, y0, x1, y1, c, o = {}) => g.push({ t: 'rect', x0, y0, x1, y1, c, ...o });
  const line = (x0, y0, x1, y1, c, w) => g.push({ t: 'line', x0, y0, x1, y1, c, w });
  if (k === 'barracks') {
    // Kaserne (seit v5.11): Rasen (ART §3: im Winter zwingend Schnee), Exerzierplatz mit Fahne, Wege, Fahrzeugplatz vor dem Schuppen, Zufahrt mit Wache von Süden
    rect(-half + 3, -half + 3, half - 3, half - 3, LAWN, { grass: LAWN_SNOW });
    rect(-84, -84, 64, -62, '#b9b49a'); // Gehweg vor der Unterkunft Nord
    rect(-84, -84, -62, 44, '#b9b49a'); // Gehweg vor der Unterkunft West
    rect(-60, -62, 62, 42, '#66685f'); // Exerzierplatz
    line(-54, -56, 56, -56, '#e2dfd2', 1.6);
    line(56, -56, 56, 36, '#e2dfd2', 1.6);
    line(56, 36, -54, 36, '#e2dfd2', 1.6);
    line(-54, 36, -54, -56, '#e2dfd2', 1.6);
    for (let x = -40; x <= 40; x += 16) line(x, 22, x + 8, 22, '#e2dfd2', 1.6); // Antrittslinie
    rect(-8, -18, 8, -2, '#b9b49a'); // Sockel des Fahnenmasts
    rect(36, 42, 62, half - 3, '#5d5f5a'); // Zufahrt
    for (let y = 52; y < half - 8; y += 18) line(49, y, 49, y + 8, '#e2dfd2', 1.4);
    rect(-42, 56, 36, 124, '#7b7c76'); // Fahrzeugplatz
    for (let x = -36; x <= 30; x += 22) line(x, 62, x, 82, '#e3d46a', 1.4);
    if (lv >= 2) {
      rect(68, 46, 122, 86, '#c9b27a', { snow: SAND_SNOW }); // Hindernisbahn (Sand, im Winter verschneit)
      for (let x = 76; x <= 114; x += 9.5) line(x, 50, x, 82, '#6b4f33', 2.2); // Hürden und Balken
      line(70, 66, 120, 66, '#8a6a45', 1.2);
    }
    const f = half - 6;
    for (const [x0, y0, x1, y1] of [[-f, -f, f, -f], [f, -f, f, f], [f, f, 66, f], [32, f, -f, f], [-f, f, -f, -f]]) line(x0, y0, x1, y1, '#4a4a42', 2.5); // Zaun (Lücke an der Zufahrt)
  } else if (k === 'factory') {
    // Fabrikhalle (seit v5.11, seit v5.33 als 5 × 5-Großbau, ±160): Betonhof, Fahrzeughof mit Stellplätzen zur Straße, Rasen vor der Verwaltung
    rect(-half + 3, -half + 3, half - 3, half - 3, '#a9a69c');
    // Werkstatt (Paket „Werkstatt“): Reparaturplätze zur Straße, je Platz zwei Fahrschienen, gelbe Trennlinien, Warnstreifen an der Einfahrt
    rect(-150, 96, 150, 152, '#7f7d76'); // Werkstattboden
    const B = FACTORY_BAYS;
    for (let n = 0; n <= B.n; n++) line(B.x0 + B.w * n, 100, B.x0 + B.w * n, 150, '#e3d46a', 1.8); // Trennlinien der Plätze
    for (let n = 0; n < B.n; n++) {
      const x = B.x0 + B.w * (n + 0.5);
      rect(x - 24, 146, x + 24, 151, '#d9b73a'); // Warnstreifen an der Einfahrt: gelber Grund, schwarze Schrägen
      for (let k = -5; k <= 4; k += 2) line(x + k * 4.4, 151, x + k * 4.4 + 4, 146, '#2b2b2b', 2);
      const [ox, oy] = [x + (n % 2 ? 6 : -5), 118 + (n % 3) * 6];
      g.push({ t: 'poly', pts: Array.from({ length: 8 }, (_, i) => [ox + Math.cos(i * 0.785) * 6, oy + Math.sin(i * 0.785) * 4]), c: '#64625c' }); // Ölfleck
    }
    line(-half + 8, 90, half - 8, 90, '#e3d46a', 2.4);
    rect(66, -30, 152, -8, LAWN, { grass: LAWN_SNOW }); // Rasen vor der Verwaltung (im Winter Schnee)
    rect(102, -34, 114, -8, '#c9c4b4'); // Weg zum Eingang
    rect(-148, -26, 52, -8, '#9b988f'); // Vorplatz der Montagehalle
    for (let x = -126; x <= 30; x += 52) line(x, -24, x, -10, '#e3d46a', 1.4);
    if (lv >= 2) rect(96, 26, 152, 84, '#96938a'); // Containerlager
  } else if (k === 'depot') { // Lager (früher Lagerhalle, Paket „Ein Lagertyp“)
    // Lagerhalle (Paket „Lagerhalle“, 2 × 2, ±64): Betonhof, Ladezone mit gelben Linien vor den Toren, Palettenplatz
    rect(-half + 3, -half + 3, half - 3, half - 3, '#a7a49b');
    rect(-58, 24, 58, 58, '#8f8c84'); // Ladezone vor der Rampe
    for (const x of [-38, -10, 18, 46]) line(x, 28, x, 56, '#e3d46a', 1.4);
    line(-58, 24, 58, 24, '#e3d46a', 2);
    if (lv >= 2) rect(34, -58, 58, -20, '#96938a'); // Containerplatz
  } else if (k === 'station') {
    return stationGround(lv, half, open);
  } else if (AIRBASE.has(k)) {
    return airbaseGround(k, lv, half); // seit v5.42: Beton mit Fugen, Führungslinie, Parkplatz … (airbase.js)
  }
  return g;
}

// ---- Güterbahnhof (Paket „Import“, 3 × 3): Hauptgleis quer durch, Prellbock an geschlossener Seite, Ladegleis mit Waggons ----

const BED = '#6a655e'; // Schotterbett
const BED_SNOW = '#dcdfe2';
const SLEEP = '#8d8a82'; // Schwellen
const SLEEP_SNOW = '#cfd3d6';
const RAIL = '#3e4043'; // Schienen (wie ways.js im Sommer)
const BUFFER = '#b5483c'; // Prellbock
const PLAT = '#b8b3a7'; // Bahnsteig
const PLAT_SNOW = '#e4e7ea';
const YELLOW = '#d9b73a';

/**
 * Boden des Güterbahnhofs: Betonhof, Hauptgleis quer durch (Prellbock an einer Seite ohne Anschluss in der Mitte), Stichgleise an
 * Nord und Süd an den Zellen mit Anschluss, Anschlüsse an Ost und West auf anderer Höhe über einen Arm und eine Verbindung zum
 * Hauptgleis, Ladegleis mit Schwellen im Süden, Bahnsteig mit gelben Kanten, Laderampe. links = Anschlüsse (stationBit), h = halbe Kante.
 */
function stationGround(lv, h, links) {
  const g = [];
  const rect = (x0, y0, x1, y1, c, snow) => g.push({ t: 'rect', x0, y0, x1, y1, c, snow });
  const line = (x0, y0, x1, y1, c, w, snow) => g.push({ t: 'line', x0, y0, x1, y1, c, w, snow });
  const on = (side, off) => (links & stationBit(side, off)) !== 0;
  const CELL = 64; // Zellbreite: Anschlüsse liegen auf den Zellmitten −1, 0, 1
  const B = h - 3; // Rand der Fläche
  rect(-B, -B, B, B, '#a9a69c', '#e2e5e8'); // Betonhof
  // Hauptgleis quer durch
  rect(-B, -20, B, 20, BED, BED_SNOW);
  for (let x = -B + 6; x < B - 4; x += 12) line(x, -18, x, 18, SLEEP, 2.2, SLEEP_SNOW);
  line(-B, -11.2, B, -11.2, RAIL, 2.3);
  line(-B, 11.2, B, 11.2, RAIL, 2.3);
  if (!on(3, 0)) rect(-B, -20, -B + 6, 20, BUFFER); // Prellbock West, wenn in der Mitte kein Gleis anschließt
  if (!on(1, 0)) rect(B - 6, -20, B, 20, BUFFER); // Prellbock Ost
  // Stichgleise Nord und Süd: senkrecht zum Hauptgleis, an der Zelle, an der das Gleis anschließt
  const vStub = (x, y0, y1) => {
    rect(x - 20, Math.min(y0, y1), x + 20, Math.max(y0, y1), BED, BED_SNOW);
    for (let y = Math.min(y0, y1) + 6; y < Math.max(y0, y1) - 4; y += 12) line(x - 18, y, x + 18, y, SLEEP, 2.2, SLEEP_SNOW);
    for (const xx of [x - 11.2, x + 11.2]) line(xx, y0, xx, y1, RAIL, 2.3);
  };
  // Anschluss West/Ost auf anderer Höhe: Arm von der Kante bis zu einer Verbindung, die zum Hauptgleis führt
  const hArm = (side, off) => {
    const y = off * CELL;
    const xc = side === 3 ? -60 : 60; // Verbindung zum Hauptgleis
    const xe = side === 3 ? -h : h; // Kante
    const a = Math.min(xe, xc);
    const b = Math.max(xe, xc);
    rect(a, y - 20, b, y + 20, BED, BED_SNOW);
    for (let x = a + 6; x < b - 4; x += 12) line(x, y - 18, x, y + 18, SLEEP, 2.2, SLEEP_SNOW);
    for (const yy of [y - 11.2, y + 11.2]) line(a, yy, b, yy, RAIL, 2.3);
    rect(xc - 20, Math.min(y, 0), xc + 20, Math.max(y, 0), BED, BED_SNOW);
    for (const xx of [xc - 11.2, xc + 11.2]) line(xx, Math.min(y, 0), xx, Math.max(y, 0), RAIL, 2.3);
  };
  for (const o of [-1, 0, 1]) {
    if (on(0, o)) vStub(o * CELL, -h, -11.2);
    if (on(2, o)) vStub(o * CELL, h, 11.2);
    if (o && on(3, o)) hArm(3, o);
    if (o && on(1, o)) hArm(1, o);
  }
  // Ladegleis (Süden): Bett, Schwellen und zwei Schienen, Waggons stehen darauf
  rect(-B, 46, B, 70, BED, BED_SNOW);
  for (let x = -B + 6; x < B - 4; x += 12) line(x, 48, x, 68, SLEEP, 2.2, SLEEP_SNOW);
  line(-B, 52, B, 52, RAIL, 2.3);
  line(-B, 64, B, 64, RAIL, 2.3);
  // Bahnsteig zwischen Hauptgleis und Ladegleis, mit gelben Kanten
  rect(-64, 24, -24, 36, PLAT, PLAT_SNOW);
  line(-64, 24.8, -24, 24.8, YELLOW, 1.4);
  line(-64, 35.2, -24, 35.2, YELLOW, 1.4);
  // Laderampe im Südosten
  rect(40, 74, B - 8, B - 6, '#8c8a82', '#d6dadd');
  for (let x = 44; x < B - 12; x += 9) line(x, 76, x, B - 12, YELLOW, 1.4);
  return g;
}

/** Körper des Güterbahnhofs: Lagerhalle (Satteldach, Teamstreifen), Waggons auf dem Ladegleis, Stufe 2 Sheddachhalle, Vordach, Container; Stufe 3 Portalkran und Stellwerk. */
function stationBodies(lv) {
  const b = [];
  const box = (x0, y0, x1, y1, h, c, roof, base = 0, deco = null) => b.push({ t: 'box', x0, y0, x1, y1, h, base, c, roof, ...deco });
  const cyl = (x, y, r, h, c) => b.push({ t: 'cyl', x, y, r, r1: r, h, base: 0, c, band: null });
  // Lagerhalle quer, Tore zum Ladegleis im Süden
  box(-88, -90, -28, -40, 24, '#c9c4b4', '#8a8f92', 0, { gable: 10, gates: { e: [2], n: 2, w: 18, h: 14 }, win: [[12, 17]], wg: 12, ww: 8, stripe: true });
  // Waggons (ab Stufe 1 zwei, ab Stufe 2 drei) auf dem Ladegleis
  const wagons = [[-84, -56, '#8a6d4a', '#6c5536'], [-50, -22, '#6f7b86', '#525c66'], [28, 56, '#9c4b3a', '#7a3a2d']];
  for (const [x0, x1, c, roof] of wagons.slice(0, lv >= 2 ? 3 : 2)) box(x0, 50, x1, 66, 9, c, roof, 0, { mat: 'paint', roofMat: 'metal' });
  // Mit Stufe 2: Sheddachhalle im Nordosten, Vordach über dem Bahnsteig, Container auf der Rampe
  if (lv >= 2) {
    box(26, -90, 88, -58, 22, '#bcc1bd', '#7d858b', 0, { saw: { n: 5, rh: 10 }, gates: { e: [2], n: 1, w: 22, h: 14 } });
    box(-64, 24, -24, 36, 2, '#55585b', '#6d7174', 16);
    for (const [x, y] of [[-61, 26], [-27, 26], [-61, 34], [-27, 34]]) cyl(x, y, 1.6, 16, '#6d7174');
    box(44, 76, 62, 88, 8, '#b5523b', '#a0442f', 0, { mat: 'paint', roofMat: 'metal' }); // Container
    box(66, 76, 84, 88, 8, '#3c6e9e', '#2f5a82', 0, { mat: 'paint', roofMat: 'metal' });
    box(44, 76, 62, 88, 8, '#5f7f4f', '#4d6a40', 8, { mat: 'paint', roofMat: 'metal' }); // zweite Lage Container
  }
  // Mit Stufe 3: Portalkran über der Rampe, Stellwerk am Bahnsteig, dritte Lage Container
  if (lv >= 3) {
    box(36, 78, 40, 82, 36, '#d9a21b', '#e8b52c');
    box(84, 78, 88, 82, 36, '#d9a21b', '#e8b52c');
    box(36, 79, 88, 81, 4, '#d9a21b', '#e8b52c', 36);
    box(60, 79, 64, 81, 2, '#55585b', '#6d7174', 30);
    box(-86, -36, -72, -24, 20, '#e4e0d4', '#7b7f82', 0, { win: [[6, 12]], wg: 6, ww: 4 }); // Stellwerk über dem Gleis, nicht auf dem Prellbock
    box(66, 76, 84, 88, 8, '#3c6e9e', '#2f5a82', 8, { mat: 'paint', roofMat: 'metal' }); // dritte Lage Container
  }
  b.push({ t: 'flag', x: -92, y: -92, h: 46 }); // Teamfarbe am Eingang (Fahne)
  return b;
}

/**
 * Körper einer Anlage: [{ t: 'box', x0, y0, x1, y1, h, base, c, roof, …Schmuck } | { t: 'cyl', x, y, r, r1, h, base, c, band }
 * | { t: 'flag', x, y, h } | { t: 'veh', v, x, y, ax, h } | { t: 'tree', x, y, r }]. Schmuck eines Quaders (seit v5.11, gezeichnet in
 * isobuild.js): gable = Firsthöhe des Satteldachs, saw = { n, rh } Sheddach, win = Fensterreihen [[h0, h1]] mit Abstand wg und Breite ww,
 * gates = { e: Wände, n, w, h } Rolltore, door = Wände mit Tür, stripe = Band in Teamfarbe, ribs = Wellblech-Rippen.
 * Wände: 0 Norden (y0), 1 Osten (x1), 2 Süden (y1), 3 Westen (x0).
 */
function bodiesOf(k, lv) {
  const b = [];
  if (k === 'station') return stationBodies(lv);
  const box = (x0, y0, x1, y1, h, c, roof, base = 0, deco = null) => b.push({ t: 'box', x0, y0, x1, y1, h, base, c, roof, ...deco });
  const cyl = (x, y, r, h, c, o = {}) => b.push({ t: 'cyl', x, y, r, r1: o.r1 ?? r, h, base: o.base ?? 0, c, band: o.band ?? null });
  const show = (unit, x, y, angle) => UNITS[unit] && b.push({ t: 'unit', unit, x, y, angle, h: 10 }); // Ausstellungsstück (seit v5.40)
  if (k === 'barracks') {
    // Kaserne (seit v5.11): zwei Unterkünfte mit Ziegeldach, Fahrzeugschuppen mit Toren, Wache mit Schranke, Fahrzeuge, Bäume;
    // Stufe 2: Stabsgebäude und Schützenpanzer; Stufe 3: Wachtürme in den Ecken und ein Panzer auf dem Exerzierplatz.
    const W = '#ddd2b0';
    const TILE = '#a65040';
    const rows2 = [[5, 10], [15, 20]];
    box(-118, -96, -82, 44, 24, W, TILE, 0, { gable: 11, win: rows2, wg: 13, ww: 5, door: [1] }); // Unterkunft West
    box(-62, -118, 76, -86, 24, W, TILE, 0, { gable: 11, win: rows2, wg: 13, ww: 5, door: [2] }); // Unterkunft Nord
    box(-104, 60, -44, 110, 18, '#7b8058', '#5d6450', 0, { gates: { e: [1], n: 2, w: 17, h: 13 }, ribs: true }); // Fahrzeugschuppen
    box(70, 92, 96, 114, 13, W, '#56603a', 0, { win: [[5, 10]], wg: 10, ww: 6, door: [3] }); // Wache
    box(64, 89, 68, 117, 2, '#55585b', '#55585b', 13); // Vordach der Wache
    box(34, 103.5, 66, 106.5, 2.5, '#e8e4d4', '#d23a3a', 7); // Schranke
    box(63, 102, 67, 108, 9, '#d23a3a', '#e8e4d4'); // Pfosten der Schranke
    b.push({ t: 'flag', x: 0, y: -10, h: 64 });
    show('truck', -20, 92, Math.PI / 2); // Ausstellungsstücke statt der Kastenfahrzeuge (seit v5.40)
    // Soldaten der Kaserne angetreten an der Antrittslinie, je Art einer
    CITY.produces.barracks.forEach((u, n, all) => show(u, (n - (all.length - 1) / 2) * 18, 30, -Math.PI / 2));
    for (const [x, y] of [[96, -100], [114, -74], [-62, 52], [-28, 46]]) b.push({ t: 'tree', x, y, r: 9 });
    if (lv >= 2) {
      box(82, -56, 120, 32, 30, '#e4dcc4', '#8a4434', 0, { gable: 10, win: [[5, 11], [15, 21], [23, 28]], wg: 12, ww: 5, door: [3] }); // Stabsgebäude
      show('ifv', 14, 94, Math.PI / 2);
    }
    if (lv >= 3) {
      for (const [x, y] of [[-116, -116], [116, -116], [116, 116], [-116, 116]]) {
        box(x - 5, y - 5, x + 5, y + 5, 34, '#6b5a44', '#6b5a44'); // Wachturm: Gerüst
        box(x - 9, y - 9, x + 9, y + 9, 9, '#7b8058', '#56603a', 34, { win: [[3, 7]], wg: 8, ww: 6 }); // Kanzel
      }
      show('tank', -32, -30, 0);
    }
  } else if (k === 'factory') {
    // Fabrikhalle (seit v5.11; seit v5.33 kompakt für 5 × 5 Zellen, ±160): Montagehalle mit Sheddach und Toren, Verwaltung mit
    // Fensterbändern und Streifen in Teamfarbe, Schornstein, Tanklager, fertige Fahrzeuge auf dem Hof; Stufe 2: Lackiererei, zweite
    // Halle, Containerlager; Stufe 3: dritte Halle, zweiter Schornstein, Portalkran über den Containern, mehr Fahrzeuge.
    const HALL = '#bcc1bd';
    box(-148, -148, 52, -30, 38, HALL, '#8e959a', 0, { saw: { n: 6, rh: 12 }, gates: { e: [2], n: 3, w: 34, h: 26 }, win: [[29, 34]], wg: 18, ww: 12, ribs: true }); // Montagehalle
    box(66, -78, 150, -34, 30, '#e4e0d4', '#7b7f82', 0, { win: [[5, 10], [14, 19], [22, 27]], wg: 9, ww: 6, stripe: true, door: [2] }); // Verwaltung
    box(98, -34, 118, -24, 1.5, '#55585b', '#6d7174', 11); // Vordach am Eingang
    for (const [x, y] of [[84, -62], [134, -50]]) box(x - 5, y - 4, x + 5, y + 4, 4, '#9a9fa3', '#b9bec1', 30); // Klimageräte
    cyl(34, -14, 8, 86, '#9a948a', { r1: 6, band: '#c0392b' }); // Schornstein
    cyl(78, 10, 11, 22, '#dfe3e6'); // Tanklager
    cyl(106, 10, 11, 22, '#dfe3e6');
    b.push({ t: 'tree', x: 140, y: -14, r: 8 });
    // Werkstatt (Paket „Werkstatt“, statt der Ausstellungsstücke seit v5.40): offene Stahlhalle über den Reparaturplätzen,
    // je Platz zwei Fahrschienen; Kranbahn mit Laufkatze und Haken, Rückwand mit Werkzeugschränken, Fässer und Reifen
    const B = FACTORY_BAYS;
    const STEEL = '#5d6a73';
    const CRANE = '#d9a21b';
    const xs = Array.from({ length: B.n + 1 }, (_, n) => B.x0 + B.w * n);
    box(B.x0, 92, B.x0 + B.w * B.n, 97, 16, '#a3a7a6', '#8a8f92', 0, { ribs: true }); // Rückwand
    const H = 28; // Höhe der Kranbahn
    for (const x of xs) for (const y of [96, 148]) box(x - 2, y - 2, x + 2, y + 2, H, STEEL, STEEL); // Stützen
    for (const y of [96, 148]) box(B.x0 - 2, y - 2.5, B.x0 + B.w * B.n + 2, y + 2.5, 4, CRANE, '#e8b52c', H); // Kranbahn
    for (const x of xs) box(x - 1.5, 96, x + 1.5, 148, 3, STEEL, '#6d7a83', H + 1); // Querträger
    box(B.x0 - 2, 92, B.x0 + B.w * B.n + 2, 112, 2, '#8e959a', '#8e959a', H + 4, { mat: 'metal' }); // Vordach über den Werkbänken
    const cx = B.x0 + B.w * 1.5;
    box(cx - 4, 112, cx + 4, 150, 4, CRANE, '#e8b52c', H + 4); // Kranbrücke über dem zweiten Platz
    box(cx - 6, 122, cx + 6, 134, 4, '#55585b', '#6d7174', H); // Laufkatze
    box(cx - 0.6, 127.4, cx + 0.6, 128.6, 12, '#2e3134', '#2e3134', H - 12); // Seil
    box(cx - 2, 126, cx + 2, 130, 3, CRANE, CRANE, H - 15); // Haken
    for (let n = 0; n < B.n; n++) {
      const x = B.x0 + B.w * (n + 0.5);
      for (const d of [-8, 5]) box(x + d, 104, x + d + 3, 144, 2.2, '#8d9296', '#b4b9bc'); // Fahrschienen der Hebebühne
      box(x - 14, 97, x - 4, 102, 12, n % 2 ? '#b5483c' : '#3c6e9e', '#6d7174'); // Werkzeugschrank
      box(x + 6, 97, x + 16, 101, 7, '#7b6a52', '#9a8a70'); // Werkbank
    }
    for (const [x, y] of [[-144, 104], [-144, 112], [144, 104]]) cyl(x, y, 3.5, 8, '#3c6e9e'); // Ölfässer
    for (const z of [0, 2.6, 5.2]) cyl(144, 114, 5, 2.4, '#26282a', { base: z }); // Reifenstapel
    if (lv >= 2) {
      box(66, -150, 150, -92, 28, '#c9c6bc', '#8a8f92', 0, { gates: { e: [2], n: 1, w: 30, h: 20 }, win: [[21, 25]], wg: 14, ww: 9 }); // Lackiererei
      for (const x of [86, 108, 130]) box(x - 6, -130, x + 6, -118, 6, '#8d9296', '#6d7276', 28); // Abluft
      box(-148, -6, -56, 70, 28, HALL, '#7d858b', 0, { gable: 12, gates: { e: [2], n: 2, w: 26, h: 20 }, win: [[22, 26]], wg: 16, ww: 10, ribs: true }); // zweite Halle
      const CT = ['#b5523b', '#3c6e9e', '#c9a13a', '#5f7f4f'];
      [[104, 32, 0], [104, 48, 0], [104, 64, 0], [104, 32, 12], [104, 48, 12]].forEach(([x, y, z], n) => box(x, y, x + 40, y + 13, 12, CT[n % 4], shade(CT[n % 4], 0.1), z, { mat: 'paint', roofMat: 'metal' })); // Container
    }
    if (lv >= 3) {
      box(-44, -6, 52, 70, 26, HALL, '#7d858b', 0, { gable: 11, gates: { e: [2], n: 2, w: 24, h: 18 }, ribs: true }); // dritte Halle
      cyl(58, -14, 7, 76, '#9a948a', { r1: 5, band: '#c0392b' });
      for (const [x, y] of [[98, 28], [98, 82], [150, 28], [150, 82]]) box(x - 3, y - 3, x + 3, y + 3, 40, '#d9a21b', '#d9a21b'); // Portalkran: Stützen
      for (const x of [98, 150]) box(x - 3, 25, x + 3, 85, 4, '#d9a21b', '#e8b52c', 40); // Kranbahn
      box(95, 52, 153, 59, 5, '#d9a21b', '#e8b52c', 44); // Brücke
      box(118, 50, 130, 61, 4, '#55585b', '#6d7174', 49); // Laufkatze
    }
  } else if (k === 'depot') { // Lager (früher Lagerhalle, Paket „Ein Lagertyp“)
    // Lagerhalle (Paket „Lagerhalle“): lange Halle mit Satteldach und Toren zur Ladezone, Rampe, Paletten; Stufe 2 Container,
    // Stufe 3 zweite Halle
    const WALL = '#c8c2b2';
    box(-56, -50, 30, 18, 22, WALL, '#7d8287', 0, { gable: 9, gates: { e: [2], n: 3, w: 16, h: 14 }, ribs: true }); // Halle
    box(-56, 18, 30, 24, 4, '#9a978f', '#b4b0a6'); // Laderampe
    const PAL = '#b8925a';
    for (const [x, y] of [[38, -8], [48, -8], [38, 4], [48, 4], [38, 16]]) box(x - 4, y - 4, x + 4, y + 4, 6, PAL, '#c9a46a'); // Paletten
    show('truck', 0, 42, -Math.PI / 2);
    if (lv >= 2) {
      const CT = ['#b5523b', '#3c6e9e', '#5f7f4f'];
      [[36, -56, 0], [36, -42, 0], [36, -56, 11]].forEach(([x, y, z], n) => box(x, y, x + 20, y + 11, 11, CT[n % 3], shade(CT[n % 3], 0.1), z, { mat: 'paint', roofMat: 'metal' })); // Container
    }
    if (lv >= 3) box(-56, -62, 26, -52, 14, WALL, '#6f7479', 0, { ribs: true }); // Anbau
  } else if (AIRBASE.has(k)) {
    return airbaseBodies(k, lv); // seit v5.42: gemalte Überdachung, Shelter, Tower, Tanks, Bunker (airbase.js)
  }
  return b;
}

const plans = new Map(); // Anlagen je Art, Stufe und Lage (seit v5.22; der Fliegerhorst hat viele Teile, nicht jedes Bild neu bauen)

/**
 * Größe, Stufe und Mitte → Anlage { ground, bodies } in Weltkoordinaten (Mitte cx, cy). open = Seiten mit Gleis (nur Güterbahnhof:
 * Bits N 1, E 2, S 4, W 8). Nicht verändern (Zwischenspeicher).
 */
export function bigPlan(k, lv, cx, cy, size, open = 0) {
  const key = `${k}|${lv}|${cx}|${cy}|${size}|${open}`;
  const hit = plans.get(key);
  if (hit) return hit;
  const half = size / 2;
  const mv = (o) => {
    const p = { ...o };
    for (const key of ['x', 'x0', 'x1']) if (key in p) p[key] += cx;
    for (const key of ['y', 'y0', 'y1']) if (key in p) p[key] += cy;
    if (p.pts) p.pts = p.pts.map(([x, y]) => [x + cx, y + cy]);
    return p;
  };
  const bodies = bodiesOf(k, Math.max(1, lv)).map(mv);
  if (k === 'barracks' || k === 'factory') for (const p of bodies) p.fine = true; // seit v5.11: weichere Wände und Schmuck (isobuild.js)
  const plan = { ground: groundOf(k, Math.max(1, lv), half, open).map(mv), bodies };
  if (plans.size > 48) plans.clear();
  plans.set(key, plan);
  return plan;
}

/** Höchster Punkt einer Anlage (Weltpixel): Schild darüber. */
export function bigTop(k, lv) {
  return Math.max(30, ...bodiesOf(k, Math.max(1, lv)).map((p) => (p.base ?? 0) + (p.h ?? 0) + (p.gable ?? p.saw?.rh ?? 0)));
}

/** Halbe Ausdehnung eines Fahrzeugs in x und y. */
function vehHalf(p) {
  const d = VEH[p.v];
  return p.ax === 'x' ? [d.l / 2, d.w / 2] : [d.w / 2, d.l / 2];
}

/** Mittelpunkt und Fußabdruck eines Körpers (für Tiefenordnung und Geländehöhe im Renderer). */
export function partFoot(p) {
  if (p.t === 'ab') return { x: p.x, y: p.y, w: p.fw, h: p.fh };
  if (p.t === 'veh') {
    const [hx, hy] = vehHalf(p);
    return { x: p.x, y: p.y, w: hx * 2, h: hy * 2 };
  }
  if (p.t === 'box') return { x: (p.x0 + p.x1) / 2, y: (p.y0 + p.y1) / 2, w: p.x1 - p.x0, h: p.y1 - p.y0 };
  if (p.t === 'unit') return { x: p.x, y: p.y, w: 24, h: 24 };
  const r = p.r ?? 4;
  return { x: p.x, y: p.y, w: r * 2, h: r * 2 };
}
