// Militärgebäude: Typen, Höhen, Farben und Varianten (Paket „Gebäude ohne Maler“). Gemeinsam für die Ansicht 3D (render3d/mil3d.js)
// und den gemalten Rückfall ohne WebGL (milbuild.js), damit ein neues Gebäude nur hier eine Zeile und in mil3d.js seine Geometrie
// braucht (Rezept docs/rezepte/neues-gebaeude.md). Kein Malen hier.
// Liest nur b = { type, cx, cy, w, built, progress, hp, maxHp, roof, main, leaf, axis }.

/**
 * Je Typ: height = Höhe des Hauptkörpers (Lebensbalken, Rauch, Antippen; iso.js buildingHeight), tall = höchster Punkt mit Reserve
 * (Bildrahmen, Umriss-Test), site = Höhe des fertigen Rohbaus auf der Baustelle. Ein Typ, der hier steht, läuft über mil3d.js
 * (3D) und milbuild.js (Rückfall; ohne eigenen Maler ein Platzhalter-Kasten in Teamfarbe).
 */
export const MIL_SPEC = {
  fob: { height: 40, tall: 50, site: 14 },
  wall: { height: 22, tall: 28, site: 20 },
  gate: { height: 24, tall: 40, site: 20 },
  mortar: { height: 20, tall: 22, site: 6 },
  aa: { height: 26, tall: 30, site: 8 },
  phalanx: { height: 27, tall: 28, site: 10 },
  tower: { height: 70, tall: 74, site: 50 }, // Gefechtsturm (Festung)
  drill: { height: 66, tall: 72, site: 12 },
};
export const MIL_TYPES = new Set(Object.keys(MIL_SPEC));

// Farben (gemalt und 3D gleich)
export const SAND = '#c4b088'; // Sandsäcke
export const HESCO = '#c4b892'; // Drahtkörbe mit Sand (Vlies khaki)
export const FILL = '#ab9a74'; // Sand oben in den Körben
export const OLIVE = '#5f6b3e';
export const CANVAS = '#6b7350'; // Zeltplane
export const DIRT = '#9b9480';
export const GRAVEL = '#a8a294';
export const PAD = '#b3b0a6'; // Betonplatte
export const CONC = '#b9bab2'; // Beton der Mauern
export const GUN = '#2c302b';
export const RED = '#c0392b';
export const STEEL = '#3f4852';
export const STEEL_HI = '#6c7883';
export const STEEL_DK = '#2b3138';
export const WARN = '#e3b422';

// Maße von Mauer und Tor
export const WALL_H = 22;
export const PIL_H = 31; // Betonpfeiler (höher als die Mauer)
export const LEAF_TOP = 24; // Oberkante des Torflügels
export const LEAF_A0 = -8.6; // Flügel und Träger beginnen am Pfeiler (a = −16 … −8,6) und reichen bis zur Torfuge (a = 16)

/** Höhe des fertigen Rohbaus je Typ auf der Baustelle (Weltpixel). */
export const SITE_H = Object.fromEntries(Object.entries(MIL_SPEC).map(([k, s]) => [k, s.site]));
/** Höchster Punkt über der Gebäudemitte (Weltpixel, mit Reserve); unbekannt 40. */
export const TALL = Object.fromEntries(Object.entries(MIL_SPEC).map(([k, s]) => [k, s.tall]));
/** Höchster Punkt einer Baustelle. */
export const SITE_TALL = (b) => (b.w >= 3 ? 56 : (SITE_H[b.type] ?? 30) + 8);
/** Höhe des Hauptkörpers (iso.js buildingHeight); undefined, wenn kein Militärgebäude. */
export const milHeight = (type) => MIL_SPEC[type]?.height;

/** Teile eines Mauerstücks: [u0, u1, v0, v1, Pfeiler?]. Gerade Stücke sind eine durchgehende Wand, Ecken, Enden und Abzweige
 *  bekommen einen Pfeiler, von dem die Arme zu den Nachbarn gehen (Maske: 1 = +u, 2 = +v, 4 = −u, 8 = −v; Reihenfolge von hinten). */
export function wallParts(m) {
  const t = 2.6;
  const p = 3.6;
  if (m === 0) return [[-12, 12, -t, t, false]]; // einzelnes Stück
  if (m === 5) return [[-16, 16, -t, t, false]];
  if (m === 10) return [[-t, t, -16, 16, false]];
  const parts = [];
  if (m & 8) parts.push([-t, t, -16, -p, false]);
  if (m & 4) parts.push([-16, -p, -t, t, false]);
  parts.push([-p, p, -p, p, true]);
  if (m & 1) parts.push([p, 16, -t, t, false]);
  if (m & 2) parts.push([-t, t, p, 16, false]);
  return parts;
}

// ---------- Varianten ----------

const ROT = [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0]]; // wie camera.js
let walls = new Set(); // "cx,cy" aller Mauern und Tore, vom Renderer je Bild gesetzt
let leafGates = new Set(); // "cx,cy" der Torhälften (leaf gesetzt), für die Frage, ob die andere Hälfte steht

/** Mauern und Tore merken (je Bild, für die Verbindungen zu den Nachbarn). */
export function setMilWalls(list) {
  walls = new Set();
  leafGates = new Set();
  for (const b of list) {
    if (!b.alive || (b.type !== 'wall' && b.type !== 'gate')) continue;
    walls.add(`${b.cx},${b.cy}`);
    if (b.type === 'gate' && b.leaf !== undefined && b.built) leafGates.add(`${b.cx},${b.cy}`);
  }
}

/** Nachbarn in örtlicher Richtung (nach Drehung der Ansicht): 1 = +u, 2 = +v, 4 = −u, 8 = −v. */
function wallMask(b, rot) {
  const [ra, rb, rc, rd] = ROT[rot] ?? ROT[0];
  let m = 0;
  for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    if (!walls.has(`${b.cx + dx},${b.cy + dy}`)) continue;
    const lu = ra * dx + rb * dy;
    const lv = rc * dx + rd * dy;
    m |= lu > 0 ? 1 : lv > 0 ? 2 : lu < 0 ? 4 : 8;
  }
  return m;
}

/** Baustufe 0 … 8. */
export const siteStep = (b) => Math.max(0, Math.min(8, Math.floor((b.progress || 0) * 8)));

/**
 * Was das Bild bestimmt: Variante je Typ (Mauer: Nachbarn, Tor: Richtung, Turm: Dachaufbau, Baustelle: Stufe `s0` … `s8`).
 * rot = Drehung der gemalten Ansicht (0 … 3); die Ansicht 3D nimmt 0 (Weltrichtung).
 */
export function milVariantAt(b, rot) {
  if (!b.built) return `s${siteStep(b)}`;
  if (b.type === 'wall') return wallMask(b, rot);
  if (b.type === 'gate' && b.leaf !== undefined) {
    // Torhälfte: Partner in örtlicher Richtung (nach Drehung der Ansicht); fehlt er, wird sie wie ein altes Einzeltor gezeigt
    const k = b.leaf === 0 ? 1 : -1;
    const dx = b.axis === 'y' ? 0 : k;
    const dy = b.axis === 'y' ? k : 0;
    if (leafGates.has(`${b.cx + dx},${b.cy + dy}`)) {
      const [ra, rb, rc, rd] = ROT[rot] ?? ROT[0];
      const lu = ra * dx + rb * dy;
      const lv = rc * dx + rd * dy;
      return lu ? `L${lu > 0 ? 'u+' : 'u-'}` : `L${lv > 0 ? 'v+' : 'v-'}`;
    }
  }
  if (b.type === 'gate') {
    const m = wallMask(b, rot);
    return m & 5 || !(m & 10) ? 'u' : 'v';
  }
  if (b.type === 'tower') return b.roof ?? '-';
  return '';
}

/** Variante ohne Drehung der Ansicht (Mauer: Nachbarn in Weltrichtung 1 = +x, 2 = +y, 4 = −x, 8 = −y). */
export const milVariant = (b) => milVariantAt(b, 0);
/** Beschädigt (unter halber Gesundheit: Ruß bzw. dunkler)? 1 oder 0. */
export const milDamaged = (b) => (b.built && b.hp < b.maxHp * 0.5 ? 1 : 0);
/** Zuständig für b (Militärgebäude außer der Hauptstadt)? */
export const isMilBuilding = (b) => MIL_TYPES.has(b.type) && !(b.main && b.type === 'fob');
