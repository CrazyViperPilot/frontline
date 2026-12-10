// Kartenstadt (seit v5.23, PRD §15): Gebäude der Karte, gemalt wie die Stadtgebäude, in 2D (von oben) und isometrisch.
//   Häuser in der Stadt: Altbau auf Grundstück (Hof, Mauer, Weg, Hofbäume; Walmdach mit Gauben), Klinkerhaus mit Balkonen, Fachwerkhaus, Neubau mit Flachdach,
//   Plattenbau wie in Łódź (5 oder 10 Geschosse, Bild in render3d/maptown3d.js; Höhe je Haus: houseTall), Mietshaus, Villa, Reihenhäuser;
//   Stil fest gewählt im Karteneditor (b.style, Liste HOUSE_STYLES in game/mapdata.js) oder nach Lage und Zufall der Stelle
//   Gehöft (Haus mit Äckern daneben): Wohnhaus, Scheune und Silo; einzelne Häuser auf dem Land: Fachwerk-, Klinker- oder Holzhaus
//   Halle: Lagerhalle aus Wellblech mit Rolltoren, Rampen, Oberlichtern und Büro; Fabrik: Shedhalle, Bürobau, Schornstein, Silos, Hof
//   Mauern ums Fabrikgelände, der stehende Zug (Lok, Containerwagen, Kesselwagen), Bahnhof und Bahnsteig (Karteneditor)
//   Parks: Rasen, Rundweg, Wege, Blumenbeet oder Brunnen, Hecke (Boden); Bänke und Bäume bleiben eigene Körper
// Wie bei den anderen gemalten Bauten wird jede Variante einmal je Maßstab über spritecache.js gemalt und danach nur kopiert.
// Iso: für jede Drehung dasselbe Bild, bei ungerader Drehung mit getauschten Seiten (der Grundriss passt immer). Häuser nehmen das
// nächstkleinere Maß im 8-px-Raster (weniger Bilder), Hallen, Fabriken, Mauern und Zug ihr genaues Maß.
// Örtliche Koordinaten: Weltpixel ab der Mitte des Grundrisses; a = Längsachse, b = Querachse (iso u oder v, siehe frameOf).
// Nur Zeichnen: liest die Gebäude der Karte ({x, y, w, h, kind, part, angle}), die Felder (Gehöft) und die Gleise (Parks).
import { BALANCE } from '../data/balance.js';
import { sprite, blit, spriteDpr } from './spritecache.js';
import { parkDeco } from './terrain.js';
import { circle, rectF, polyF } from './isokit.js';
import { hashXY } from './color.js';
import { pylonNet } from './landmarks.js';
import { TOWN_H } from './iso.js';
import { HOUSE_STYLES, CITY_HOUSE_MAP } from '../game/mapdata.js';

const TOWN_RES1 = ['bauhaus', 'stadthaus', 'siedlung', 'sozialbau', 'stadtvilla_mod', 'gruenderzeit', 'platte_hoch', 'klinkerturm', 'terrassenhaus'];
const TOWN_COM1 = ['baeckerei', 'praxis', 'bistro', 'buero', 'hotel_klein', 'loft', 'terrassenturm', 'glasturm', 'finanzturm'];
const RURAL_MOD = ['bauhaus', 'stadthaus', 'siedlung', 'baeckerei', 'bistro'];

// ---------- Farben ----------

const PLASTER = ['#efe6d2', '#e9d3a6', '#e8cbbd', '#d5dde0', '#dfe3c6', '#f3efe6'];
const TILES = ['#a8503a', '#8d4935', '#b9613f'];
const SLATE = '#535c66';
const BRICK = ['#a4553f', '#8e4636', '#b06d50'];
const SHUTTER = ['#4f7a4f', '#3f6f9f', '#9a3b32', '#76604c'];
const TIMBER = '#4d3627';
const FACH_WALL = '#f2ede1';
const NEU_WALL = ['#ebe8e1', '#d8d1c3', '#cdd5d8'];
const NEU_ACC = ['#d0763a', '#4f86b8', '#6d9a4c'];
// Plattenbau (Paket „Plattenbau“): Großtafelbau wie in Łódź (Widzew, Retkinia). Wand: Beton grau, Beige, wärmegedämmt saniert in
// Gelb, Lachs, Grün, Blau (Instanzfarbe); Brüstungen der Loggien in einer Akzentfarbe je Variante. Höhen in Welt-Pixeln.
const PLATTE_WALL = ['#c9c5bb', '#d8ccb0', '#e6d49a', '#e2b8a0', '#bfd2ab', '#b8cad6'];
const PLATTE_ACC = ['#d9823f', '#5c8fc0', '#7aa35a'];
const PLATTE_FLOORS = { platte5: 5, platte10: 10 }; // Geschosse je Stil: Riegel ohne Aufzug, Punkthochhaus mit Aufzug
const PLATTE_FH = 10.5; // Geschosshöhe
const PLATTE_BASE = 2.4; // Sockel (Kellerfenster) unter dem Erdgeschoss
/** Oberkante eines Plattenbaus mit fl Geschossen: Sockel, Geschosse, Attika, Dachaufbau (Treppenhaus bzw. Aufzug). */
const platteTop = (fl) => PLATTE_BASE + fl * PLATTE_FH + 1.4 + (fl > 6 ? 8 : 4);
// Paket „Haustypen“: Mietshaus (Kamienica wie an der Piotrkowska), Stadtvilla, Reihenhäuser, Holzhaus. Wandfarbe je Haus über die
// Instanzfarbe (Reihenhäuser: jedes Haus der Zeile in eigener Farbe, fest im Modell). HOUSE_TOP: Oberkante je Stil (Welt-Pixel, alle
// Stile außer Plattenbau) für Fahne, Rauch und Klick aufs Dach (houseTall).
const HOUSE_TINT = {
  kamienica: ['#e9d6b0', '#d8b8a0', '#c9d3c4', '#e8e0cc', '#d7c49a', '#bfcbd3'],
  villa: ['#efe7d6', '#e8d3b0', '#d9e0e3', '#e6c9b8'],
  holz: ['#8a5a3a', '#5f7a5a', '#6f8aa3', '#a8743f'],
};
/** Höhe der Häuser der Kartenstadt gegenüber dem Modell (nur Bild, Grundfläche bleibt): 1,2 = 20 % höher, damit Häuser neben Panzern
 * nicht klein wirken. */
export const HOUSE_TALL = 1.2;
const HOUSE_TOP = { alt: 52, klinker: 53, fach: 46, neu: 46, farm: 48, kamienica: 54, villa: 41, reihe: 33, holz: 31 };
const BARN = ['#8a4b33', '#7a5a3c', '#6f3f2f'];
const HALL_WALL = ['#c9ccc8', '#d4c8a8', '#a3b2be'];
const HALL_BAND = ['#2f6aa8', '#c0442f', '#2f8a5a', '#d08a24'];
const METAL_ROOF = '#9aa1a6';
const FACT_WALL = ['#a4553f', '#a9adaf', '#c8b994'];
const FACT_ROOF = '#6b7176';
const SKY = '#a9c8d8'; // Oberlicht, Shedverglasung
const CONC = '#b9b5aa';
const YARD = '#9d9b93';
const CONTAINER = ['#2f5f9a', '#c0442f', '#2f8a5a', '#d08a24', '#6d7378', '#8a2f5f'];

// ---------- Rahmen und Hilfen ----------

/** Rahmen entlang der langen Seite: a = Längsachse, b = Querachse; iso ist a = u (long 'u') oder a = v (long 'v'). */
function frameOf(long) {
  const L = long === 'u';
  return {
    L,
    R: (a0, a1, b0, b1) => (L ? [a0, a1, b0, b1] : [b0, b1, a0, a1]),
    at: (a, b) => (L ? [a, b] : [b, a]),
    side: L ? 's' : 'e', // sichtbare Längsseite, Ebene b = b1
    end: L ? 'e' : 's', // sichtbare Stirnseite, Ebene a = a1
    axis: L ? 'u' : 'v',
    cross: L ? 'v' : 'u',
    n: (na, nb, nh) => (L ? [na, nb, nh] : [nb, na, nh]), // Normale (a, b, h) → (u, v, h)
  };
}

/** n gleich verteilte Stellen zwischen a0 + mg und a1 − mg, Abstand etwa sp. */
function spots(a0, a1, sp, mg = 5) {
  const len = a1 - a0 - 2 * mg;
  const n = Math.max(1, Math.floor(len / sp) + 1);
  if (n === 1) return [(a0 + a1) / 2];
  return Array.from({ length: n }, (_, i) => a0 + mg + (len * i) / (n - 1));
}

// ---------- Häuser ----------

// ---------- Altbau mit Grundstück (Paket „Wohnhaus“) ----------
// Das Haus steht eingerückt im Grundriss der Karte; ringsum ein Hof mit niedriger Mauer und Gittern, vorn Vorplatz, Stufen und Weg.
// Boden (Hof, Vorplatz, Weg, Schatten) malt drawHouseYard im Bodendurchgang unter den Einheiten, die Bäume sind eigene Objekte
// (houseYardTrees), Mauer und Haus stehen im Hausbild. Kräftigere Kanten und sattere Farben als die übrigen Kartenhäuser, damit
// das Haus neben den Einheiten nicht blass wirkt.

const ALT_WALL = ['#f0dcb2', '#ecc983', '#e8b9a2', '#c6d5dc', '#d5dca9', '#f2e7d2'];
const ALT_ROOF = ['#3a4250', '#8f3c2a', '#384049', '#a24a2e', '#3f4752', '#7c3628']; // dunkler Schiefer oder Ziegel
const ALT_STONE = '#8f897c'; // Sockel, Mauer
const ALT_QUOIN = '#f4efe4'; // Eckquader
 // Kantenlinien wie bei den Einheiten
const ALT_H = 34; // Traufhöhe
const ALT_RH = 13; // Dachhöhe
const YARD_M = 0; // Hofmauer auf dem gerundeten Grundriss (q8): liegt immer innerhalb der Sperrfläche b.w × b.h

/** Plan eines Altbaus im Rahmen f: Hof (y…), Hauskörper (h…), Tür dA, Gauben, Fenster-Variante wv (fest je Gebäude). */
function altPlan(o) {
  const { a0, a1, b0, b1 } = o;
  const p = {
    ya0: a0 - YARD_M, ya1: a1 + YARD_M, yb0: b0 - YARD_M, yb1: b1 + YARD_M,
    ha0: a0 + 3, ha1: a1 - 7, hb0: b0 + 3, hb1: b1 - 10,
  };
  p.side = spots(p.ha0, p.ha1, 9.5, 6);
  p.end = spots(p.hb0, p.hb1, 9.5, 6);
  p.mid = Math.floor(p.side.length / 2);
  p.dA = p.side[p.mid];
  const near = (t) => p.side.reduce((m, s, i) => (i !== p.mid && Math.abs(s - t) < Math.abs(p.side[m] - t) ? i : m), p.mid === 0 ? 1 : 0);
  const L = p.ha1 - p.ha0;
  p.dormers = [...new Set([near(p.ha0 + L * 0.28), near(p.ha0 + L * 0.72)])].map((i) => p.side[i]);
  p.wv = (o.seed >>> 3) % 8;
  return p;
}

/** Boden des Altbaus im Rahmen des Hausbilds (Iso, örtlich): Hof, Vorplatz, Weg, Schlagschatten, Kontaktschatten. */
function altGround(c, o, season, no3dShadow = false) {
  const f = frameOf(o.long);
  const p = altPlan(o);
  const rect = (a0, a1, b0, b1, fill) => {
    const [u0, u1, v0, v1] = f.R(a0, a1, b0, b1);
    rectF(c, u0, v0, u1, v1, fill);
  };
  const winter = season === 'winter';
  const yard = winter ? '#eef1f4' : season === 'autumn' ? '#a7a467' : '#93b466';
  const pave = winter ? '#cdd2d6' : '#cbc3b1';
  rect(p.ya0, p.ya1, p.yb0, p.yb1, yard);
  // Vorplatz vor der Tür und Weg zum Tor und hinaus
  rect(p.dA - 9, p.dA + 9, p.hb1, p.hb1 + 6, pave);
  rect(p.dA - 2.6, p.dA + 2.6, p.hb1, p.yb1 + 7, winter ? '#c3c8cc' : '#d6c9a8');
  if (winter) {
    // Fußspuren im Schnee
    for (let i = 0; i < 6; i++) rect(p.dA - 1.4 + (i % 2) * 1.6, p.dA - 0.4 + (i % 2) * 1.6, p.hb1 + 6 + i * 2, p.hb1 + 6.8 + i * 2, 'rgba(120,130,140,0.35)');
  }
  if (no3dShadow) return; // Ansicht 3D mit Haus als Mesh: Schatten wirft das Mesh (render3d/maptown3d.js)
  // Schlagschatten des Hauses (Licht von links oben) und dunkler Kontaktschatten rund um den Wandfuß
  const [u0, u1, v0, v1] = f.R(p.ha0, p.ha1, p.hb0, p.hb1);
  // Schlagschatten nach links unten (+v, wie die übrigen Häuser und die Bäume): Wände, dazu der Walm als Spitze
  const L = ALT_H * 0.42;
  const tip = (ALT_H + ALT_RH) * 0.42;
  const um = (u0 + u1) / 2;
  polyF(c, [[u0 - 0.5, v0], [u1, v0], [u1, v1 + L], [Math.min(u1, um + (u1 - u0) * 0.3), v1 + tip], [Math.max(u0, um - (u1 - u0) * 0.3), v1 + tip], [u0 - 0.5, v1 + L]], 'rgba(18,24,34,0.26)');
  rectF(c, u0 - 1.4, v0 - 1.4, u1 + 1.4, v1 + 1.4, 'rgba(20,16,12,0.35)');
  rectF(c, u0 - 0.6, v0 - 0.6, u1 + 0.6, v1 + 0.6, 'rgba(20,16,12,0.45)');
}

// ---------- Häuser von oben ----------

// ---------- Halle ----------

// ---------- Fabrik ----------

// ---------- Mauer ----------

// ---------- Zug ----------

// ---------- Bahnhof und Bahnsteig (Karteneditor) ----------

// ---------- Wachturm der Karte (seit v5.43 gemalt; bis v5.42 ein vorgerendertes Bild) ----------
// Stahlgerüst aus vier leicht geneigten Beinen auf Betonfüßen mit Kreuzstreben in zwei Feldern, Plattform mit Gitterrost und
// Geländer, Kanzel mit Fensterband, grün umrandetes Flachdach mit Gerätehaus, Radar, zwei Antennen (rotes Licht) und
// Suchscheinwerfer; außen eine Stahltreppe mit Podest auf der Seite, die von der Kartenmitte weg zeigt. Iso: je Drehung ein Bild,
// Treppe und Dachaufbauten liegen fest in der Welt (wie in 2D). Grundfläche 80 × 80 (MAPGEN.town.towerSize), sonst skaliert.

const TW = { R0: 33, R1: 27.5, DK: 54, DT: 56.6, D: 38.5, C: 30.5, CH: 79, RO: 34, RT: 83.5, SI: 38.9, SO: 42.3, S0: -32, S1: 20, LD: 8 };
// Beine unten/oben, Plattform unten/oben und halbe Breite, Kanzel, Dach; Treppe außen von SI bis SO, steigt von S0 bis S1, Podest LD
const TW_LEG = '#4f585d';
const TW_DECK = '#5b6266';
const TW_GRATE = '#7a8186';
const TW_WALL = '#8b9284';
const TW_RIM = '#68854f';
const TW_ROOF = '#a2a89d';
const TW_GLASS = '#2c4152';
const TW_RAIL = '#3d4448';
const TW_SIDE = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // Welt-Seite nach außen: Süd, West, Nord, Ost
const VROT = [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0]]; // wie camera.js: Ansicht (u, v) aus Welt (x, y)
// Dachaufbauten in der Welt (ab Turmmitte): Gerätehaus [x0, x1, y0, y1], Radar, Antennen [x, y, Spitze], Scheinwerfer
const TW_HUT = [-15, 6, -21, -2];
const TW_RADAR = [-4.5, -11.5];
const TW_ANT = [[-29, -29, 112], [-29, 27, 101]];
const TW_LAMP = [27, 27];

/** Seite des Turms, die von der Kartenmitte weg zeigt (dort steht die Treppe): Index in TW_SIDE. */
function towerSide(b) {
  const dx = b.x - BALANCE.map.width / 2;
  const dy = b.y - BALANCE.map.height / 2;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 3 : 1;
  return dy >= 0 ? 0 : 2;
}

// ---------- Auswahl ----------

let fieldMap = null;
let fields = [];
const infos = new WeakMap();

/** Zu Beginn jedes Bilds (Renderer): Felder der Karte merken (Gehöfte erkennt man an den Äckern daneben). */
export function setMapTown(map) {
  if (fieldMap === map) return;
  fieldMap = map;
  fields = map?.town?.fields ?? [];
}

/** Aussehen eines Gebäudes der Karte (fest je Lage): Hausart und Farben, Hallendach, Wagenfarbe. */
function infoOf(b) {
  let o = infos.get(b);
  if (o) return o;
  const seed = hashXY(b.x, b.y);
  o = { seed, c: (seed >>> 9) % 6, c2: (seed >>> 5) % 4, vault: (seed >>> 13) % 4 === 0 };
  if (b.kind === 'house' && HOUSE_STYLES.includes(b.style)) o.style = b.style; // im Karteneditor gewählt
  else if (b.kind === 'house') {
    const near = fields.some((f) => Math.abs(f.x - b.x) < f.w / 2 + b.w / 2 + 140 && Math.abs(f.y - b.y) < f.h / 2 + b.h / 2 + 140);
    const inTown = Math.hypot(b.x - BALANCE.map.width / 2, b.y - BALANCE.map.height / 2) < BALANCE.zone.r + 60;
    const r = (seed >>> 4) % 100;
    const pick = (seed >>> 11) % 997;
    if (near && !inTown) o.style = 'farm';
    else if (!inTown) o.style = r < 42 ? 'fach' : r < 74 ? 'klinker' : r < 88 ? 'holz' : RURAL_MOD[pick % RURAL_MOD.length];
    // Klassische Kartenhäuser bleiben prägend (~76 %), aufgelockert durch einzelne zeitgenössische Wohn- und Gewerbebauten (~24 %)
    else if (r < 76) {
      o.style = r < 17 ? 'alt' : r < 27 ? 'kamienica' : r < 41 ? 'klinker' : r < 46 ? 'villa' : r < 51 ? 'reihe' : r < 56 ? 'neu' : r < 65 ? 'platte5' : r < 69 ? 'platte10' : 'fach';
    } else if (r < 90) {
      o.style = TOWN_RES1[pick % TOWN_RES1.length];
    } else {
      o.style = TOWN_COM1[pick % TOWN_COM1.length];
    }
  }
  infos.set(b, o);
  return o;
}

/**
 * Höhe eines Gebäudes der Kartenstadt (Welt-Pixel) für Klick aufs Dach, Fahne und Feuerbereich besetzter Häuser, Rauch: Plattenbau nach
 * Geschossen, zeitgenössische Stadt-Stile nach CITY_HOUSE_MAP, sonst TOWN_H je Art.
 */
export function houseTall(h) {
  const b = h.src ?? h;
  if (b.kind === 'house') {
    const st = infoOf(b).style;
    if (CITY_HOUSE_MAP[st]) return CITY_HOUSE_MAP[st].tall;
    if (PLATTE_FLOORS[st]) return platteTop(PLATTE_FLOORS[st]) * HOUSE_TALL;
    if (HOUSE_TOP[st]) return HOUSE_TOP[st] * HOUSE_TALL;
  }
  return TOWN_H[h.type ?? b.kind] || 40;
}

// ---------- Schnittstelle ----------

const q8 = (n) => Math.max(40, 8 * Math.floor((n - 4) / 8));

/** 2D: Bild key in Weltkoordinaten am Ankerpunkt (x, y) (Kamera-Transformation gesetzt). */
function putTop(ctx, x, y, zoom, key, bounds, paint) {
  const e = sprite(key, zoom * spriteDpr(), bounds, (c, s) => {
    c.scale(s, s);
    paint(c);
  });
  if (e === false) return true;
  if (e) {
    blit(ctx, e, x, y, 1);
    return true;
  }
  ctx.save();
  ctx.translate(x, y);
  paint(ctx);
  ctx.restore();
  return true;
}

const nets = new WeakMap(); // Gebäudeliste der Karte → { n (Länge), net } (Strommasten und Leitungen, landmarks.js)

/** Strommasten der Karte mit Richtung und Nachfolger (pylonNet), neu berechnet, wenn sich die Liste ändert (Editor). */
export function mapPylons(map) {
  const list = map?.town?.buildings ?? [];
  let e = nets.get(list);
  if (!e || e.n !== list.length) nets.set(list, (e = { n: list.length, net: pylonNet(list) }));
  return e.net;
}

/** Örtlicher Rahmen eines Hauses der Karte in der Drehung rot: Maße W × D (8-px-Raster), Längsachse und Grundriss a0 … b1. */
function houseFrame(b, rot, info = infoOf(b)) {
  const odd = rot % 2 === 1;
  const W = q8(odd ? b.h : b.w);
  const D = q8(odd ? b.w : b.h);
  const A = Math.max(W, D);
  const B = Math.min(W, D);
  return { ...info, W, D, long: W >= D ? 'u' : 'v', a0: -A / 2, a1: A / 2, b0: -B / 2, b1: B / 2 };
}

/** Welt-Versatz (x, y) eines Punkts (u, v) im Bildrahmen der Drehung rot (Umkehrung von VROT). */
function viewToWorld(rot, u, v) {
  const [ra, rb, rc, rd] = VROT[rot & 3];
  return [ra * u + rc * v, rb * u + rd * v];
}

/**
 * Iso, Bodendurchgang (seit Paket „Wohnhaus“): Hof, Vorplatz, Weg und Schatten eines Altbaus unter den Einheiten. Weltkoordinaten
 * auf dem Iso-Boden (setIsoGround bzw. groundAt gesetzt), wie drawPark. false = kein Altbau.
 */
export function drawHouseYard(ctx, b, zoom, season, rot = 0, no3dShadow = false) {
  if (b.kind !== 'house') return false;
  const info = infoOf(b);
  if (info.style !== 'alt') return false;
  const o = houseFrame(b, rot, info);
  const s = season === 'winter' || season === 'autumn' ? season : 'summer';
  const r = Math.max(o.W, o.D) / 2 + YARD_M + 14;
  const [ra, rb, rc, rd] = VROT[rot & 3];
  const key = `mhy|${info.c}|${(info.seed >>> 3) % 8}|${o.W}|${o.D}|${rot & 3}|${s}${no3dShadow ? '|n' : ''}`;
  putTop(ctx, b.x, b.y, zoom, key, [-r, -r, r, r], (c) => {
    c.transform(ra, rb, rc, rd, 0, 0);
    altGround(c, o, s, no3dShadow);
  });
  return true;
}

/**
 * Hofmauer eines Altbaus in der Drehung rot (für Sandsäcke und Fahne, stronghold.js: außen vor der Mauer, Lücke am Tor): Mitte
 * (cu, cv) im Bildrahmen ab der Grundrissmitte, Maße W × D entlang u und v; null für andere Häuser.
 */

const yardTrees = new WeakMap(); // Gebäude → [Bäume je Drehung]

export function houseYardTrees(b, rot = 0) {
  if (b.kind !== 'house') return [];
  let e = yardTrees.get(b);
  if (!e) yardTrees.set(b, (e = []));
  return (e[rot & 3] ??= yardTreesOf(b, rot & 3));
}

function yardTreesOf(b, rot) {
  if (infoOf(b).style !== 'alt') return [];
  const o = houseFrame(b, rot);
  const f = frameOf(o.long);
  const p = altPlan(o);
  // links vorn, rechts an der Stirnseite hinten, bei langen Häusern ein kleiner dritter mitten an der Stirnseite (nicht vor Eingang oder Ecke)
  const at = [[p.ha0 + 3.5, p.hb1 + 6, 11], [p.ha1 + 3.5, p.hb0 + 4, 12]];
  if (p.ha1 - p.ha0 >= 70) at.push([p.ha1 + 3.5, (p.hb0 + p.hb1) / 2 + 2, 7]);
  return at.map(([a, bb, r]) => {
    const [dx, dy] = viewToWorld(rot, ...f.at(a, bb));
    return { x: b.x + dx, y: b.y + dy, r, front: true };
  });
}

// ---------- Parks ----------

const decoCache = new WeakMap();
/** Bänke und Bäume eines Parks (terrain.js parkDeco), je Park einmal berechnet. */
function parkDecoOf(p) {
  let d = decoCache.get(p);
  if (!d) decoCache.set(p, (d = parkDeco(p)));
  return d;
}

/** Gleise, die den Park p schneiden: Band (Richtung, Abstand der Mitte) zum Aussparen. */
function railCuts(p, rails) {
  const out = [];
  for (const r of rails) {
    const len = Math.hypot(r.x2 - r.x1, r.y2 - r.y1);
    if (len < 1) continue;
    const dx = (r.x2 - r.x1) / len;
    const dy = (r.y2 - r.y1) / len;
    const t = (p.x - r.x1) * dx + (p.y - r.y1) * dy;
    if (t < -p.r || t > len + p.r) continue;
    const d = (p.x - r.x1) * -dy + (p.y - r.y1) * dx;
    if (Math.abs(d) < p.r + 24) out.push({ dx, dy, d });
  }
  return out;
}

const FLOWERS = ['#d8473f', '#f0c23a', '#9b5fc0', '#f2efe6', '#e06a9a'];

/** Park von oben, Mitte im Ursprung: Rasen mit Mähstreifen, Hecke, Rundweg, Wege, Blumenbeete, Mitte mit Brunnen oder Beet. */
function parkPaint(c, p, o) {
  const r = p.r;
  const winter = o.season === 'winter';
  const lawn = winter ? '#e3e8eb' : o.season === 'autumn' ? '#8c9b56' : '#7f9f56';
  const gravel = winter ? '#c9cdcf' : '#d9cca8';
  const edge = winter ? '#aeb4b7' : '#b4a47c';
  c.save();
  if (o.cuts.length) {
    // Gleise aussparen: Rechteck außen, Bänder innen, gerade-ungerade-Regel
    c.beginPath();
    c.rect(-r - 4, -r - 4, 2 * r + 8, 2 * r + 8);
    for (const { dx, dy, d } of o.cuts) {
      const nx = -dy;
      const ny = dx;
      const L = r + 10;
      const pts = [[-L, -d - 24], [L, -d - 24], [L, -d + 24], [-L, -d + 24]].map(([a, b]) => [a * dx + b * nx, a * dy + b * ny]);
      c.moveTo(...pts[0]);
      for (const q of pts.slice(1)) c.lineTo(...q);
      c.closePath();
    }
    c.clip('evenodd');
  }
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fillStyle = lawn;
  c.fill();
  if (!winter) {
    c.save();
    c.clip();
    c.fillStyle = 'rgba(255,255,230,0.06)';
    for (let y = -r; y < r; y += 28) c.fillRect(-r, y, 2 * r, 14);
    c.restore();
  }
  c.lineCap = 'butt';
  c.strokeStyle = winter ? '#cfd8d2' : '#4f7a3a';
  c.lineWidth = 6;
  c.beginPath();
  c.arc(0, 0, r - 3, 0, Math.PI * 2);
  c.stroke();
  const rp = r * 0.55;
  const rc = o.center ? 30 : 0;
  const way = (pts, w) => {
    for (const [col, lw] of [[edge, w + 1.6], [gravel, w]]) {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.beginPath();
      c.moveTo(...pts[0]);
      c.lineTo(...pts[1]);
      c.stroke();
    }
  };
  for (let k = 0; k < 4; k++) {
    const a = o.a0 + Math.PI / 4 + (k * Math.PI) / 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    way([[ca * (rc || rp), sa * (rc || rp)], [ca * (r + 1), sa * (r + 1)]], 9);
  }
  for (const [col, lw] of [[edge, 12.6], [gravel, 11]]) {
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.beginPath();
    c.arc(0, 0, rp, 0, Math.PI * 2);
    c.stroke();
  }
  // Blumenbeete innen am Rundweg, zwischen den Wegen
  if (!winter) {
    for (let k = 0; k < 4; k++) {
      const a = o.a0 + (k * Math.PI) / 2;
      for (let j = -3; j <= 3; j++) {
        const t = a + j * 0.075;
        const x = Math.cos(t) * (rp - 12);
        const y = Math.sin(t) * (rp - 12);
        circle(c, x, y, 2.6, '#5f8a3e');
        circle(c, x, y, 1.6, FLOWERS[(o.seed + k + j + 3) % FLOWERS.length]);
      }
    }
  }
  if (o.center === 'fountain') {
    circle(c, 0, 0, 30, winter ? '#d0d3d4' : '#d6cfbf');
    c.strokeStyle = 'rgba(0,0,0,0.08)';
    c.lineWidth = 0.6;
    for (const rr of [24, 28]) {
      c.beginPath();
      c.arc(0, 0, rr, 0, Math.PI * 2);
      c.stroke();
    }
    circle(c, 1.5, 1.5, 20, 'rgba(0,0,0,0.18)');
    circle(c, 0, 0, 20, '#c9c2b2');
    const wg = c.createRadialGradient(-5, -5, 2, 0, 0, 17);
    wg.addColorStop(0, winter ? '#dfe9ef' : '#8cc0de');
    wg.addColorStop(1, winter ? '#b9cbd6' : '#4f86ad');
    circle(c, 0, 0, 16.6, wg);
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 0.7;
    for (const rr of [9, 13]) {
      c.beginPath();
      c.arc(0, 0, rr, 0, Math.PI * 2);
      c.stroke();
    }
    circle(c, 0, 0, 5.5, '#c9c2b2');
    circle(c, 0, 0, 2.6, '#f4f8fb');
  } else if (o.center === 'bed') {
    circle(c, 1.5, 1.5, 22, 'rgba(0,0,0,0.15)');
    circle(c, 0, 0, 22, winter ? '#eef1f3' : '#6b4f36');
    if (!winter) {
      for (const [rr, n, col] of [[17.5, 22, FLOWERS[o.seed % 5]], [12.5, 16, FLOWERS[(o.seed + 1) % 5]], [7.5, 10, FLOWERS[(o.seed + 2) % 5]]]) {
        for (let k = 0; k < n; k++) {
          const t = (k / n) * Math.PI * 2;
          circle(c, Math.cos(t) * rr, Math.sin(t) * rr, 1.9, col);
        }
      }
      circle(c, 0, 0, 4, '#4f7e3a');
    }
  }
  c.restore();
}

/** Park p als Bodenbild: in 2D mit der Kamera-Transformation, iso mit der Bodentransformation (beide in Weltkoordinaten). */
export function drawPark(ctx, p, zoom, season, rails) {
  const cuts = railCuts(p, rails);
  const seed = hashXY(p.x, p.y);
  const centerFree = cuts.every((q) => Math.abs(q.d) > 46);
  const center = !centerFree ? null : seed % 3 === 0 ? 'bed' : 'fountain';
  const d = parkDecoOf(p);
  const b0 = d.benches[0];
  const a0 = b0 ? Math.atan2(b0.y - p.y, b0.x - p.x) : 0;
  const s = season === 'winter' || season === 'autumn' ? season : 'summer';
  const key = `pk|${Math.round(p.x)}|${Math.round(p.y)}|${p.r}|${s}`;
  putTop(ctx, p.x, p.y, zoom, key, [-p.r - 4, -p.r - 4, p.r + 4, p.r + 4], (c) => parkPaint(c, p, { cuts, center, a0, seed, season: s }));
}

// ---------- 2D: Kartenstadt über dem Gelände ----------

// ---------- Minimap ----------

const MINI = { house: '#a4604a', hall: '#8d949a', factory: '#6d7277', plant: '#7d6f66', tower: '#4d565a', wall: '#a29f94', train: '#b3423a', station: '#c4b28f', platform: '#a7a8a2', pylon: '#2c2f33' };

const MINI_PARK = { summer: '#6f8f4f', autumn: '#80894c', winter: '#dde3e6' };

/** Minimap: Parks und Gebäude der Karte als Flächen (je Farbe ein Pfad); Weltkoordinaten, Transformation gesetzt. */
export function drawMapTownMini(ctx, town, season = 'summer') {
  if (!town) return;
  ctx.fillStyle = MINI_PARK[season] ?? MINI_PARK.summer;
  ctx.beginPath();
  for (const p of town.parks ?? []) {
    ctx.moveTo(p.x + p.r, p.y);
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  }
  ctx.fill();
  for (const [kind, col] of Object.entries(MINI)) {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (const b of town.buildings ?? []) if (b.kind === kind) ctx.rect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
    ctx.fill();
  }
}

// ---------- Für render3d/maptown3d.js (Ansicht 3D: dieselben Maße, Farben und Aussehen als Geometrie) ----------

export {
  infoOf as mapInfo, towerSide, q8, TW, TW_SIDE, TW_HUT, TW_RADAR, TW_ANT, TW_LAMP, TW_LEG, TW_DECK, TW_GRATE, TW_WALL, TW_RIM, TW_ROOF,
  TW_GLASS, TW_RAIL, PLASTER, TILES, SLATE, BRICK, SHUTTER, TIMBER, FACH_WALL, NEU_WALL, NEU_ACC, PLATTE_WALL, PLATTE_ACC, PLATTE_FLOORS, PLATTE_FH, PLATTE_BASE, platteTop, HOUSE_TINT, HOUSE_TOP, BARN, HALL_WALL, HALL_BAND, METAL_ROOF,
  FACT_WALL, FACT_ROOF, SKY, CONC, YARD, CONTAINER, ALT_WALL, ALT_ROOF, ALT_STONE, ALT_QUOIN, ALT_H, ALT_RH, altPlan, spots,
};

/** Richtung der Traversen eines Masts (Bogenmaß, Welt, ungerundet) für die Ansicht 3D (maptown3d.js); 0 für andere Gebäude. */
export function pylonYaw(b) {
  return mapPylons(fieldMap).get(b)?.ang ?? 0;
}
