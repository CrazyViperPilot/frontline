// Einheiten gemalt (seit v5.27, Daniels Wunsch „eine Gruppe nach der anderen“): Soldaten, Fahrzeuge, Hubschrauber, F-16, Su-27, F-22 und U-2
// als kleine 3D-Modelle aus Körpern (Kasten, Prismen, Zylinder, Kugeln). Ein Mini-Renderer malt sie mit dem Licht der Gebäude
// (links oben, wie `lit` in isokit.js) einmal je Variante in ein Bild (spritecache.js) und kopiert es danach nur noch.
// Iso: Wanne in 16 Richtungen, Turm getrennt in 16 Richtungen (folgt dem Ziel), Soldaten in 8 Richtungen mit Gehbewegung.
// 2D: dasselbe Modell genau von oben, Wanne und Turm frei gedreht, Schatten als Umriss. Rotoren und Nachbrenner laufen live.
// Teams: Blau graublau, Rot rotbraun, Grün olivgrün, Gelb ockergrau, dazu Teamfarbe an Weste, Wimpel und Markierungen. Nur Darstellung, keine Spielregel.
//
// Aufbau (seit dem Paket „Einheiten-Maler teilen“): Diese Datei ist der Einstieg. Sie setzt die Register MODELS und INFANTRY
// aus den Familien unter units/ zusammen, malt die Modelle (Iso, 2D, Schatten, Wracks, Rotoren, Nachbrenner) und exportiert
// alles, was andere Dateien von hier importieren. Die Modelle liegen in:
//   units/shapes.js    Farben, Grundkörper (box, prX/prY/prZ, loft, cyl, ball, on, fine), Fahrzeug-Bauteile (Ketten, Räder …)
//   units/painter.js   Mini-Renderer: paintSolids (Licht, Reihenfolge), boundsOf (Umriss)
//   units/armor.js     tank, ifv, flak, sam, gepard (Kettenfahrzeuge: Panzer, Schützenpanzer, Flugabwehr)
//   units/heavy.js     pzh, mlrs, recovery, bridgelayer (schwere Kettenfahrzeuge: Artillerie, Berge-, Brückenlegepanzer)
//   units/wheeled.js   truck, scout, jammer, fobTruck, engineer, excavator (Rad- und Baufahrzeuge)
//   units/rotor.js     littlebird, drone, fpv, gunship, transporter (Hubschrauber und Drohnen)
//   units/airparts.js  Flugzeug-Bausteine: hull, ring, slab, inset, remap
//   units/jets.js      f16, su27;  units/f22.js  f22;  units/u2.js  u2 (dazu oval, arch, U2_GLOW)
//   units/planes.js    a10, b2, c130 (große Flugzeuge)
//   units/emblem.js    addEmblem: Dachzeichen der Fahrzeuge (Form-Code des Teams, Paket MAT)
//   units/soldier.js   soldier: alle Infanterie-Arten (INFANTRY bildet Einheitentyp → o.kind ab)
// Neue Einheit: Modellfunktion in die passende Familie (bei neuer Art eine neue Datei unter units/, höchstens 20 KB, in sw.js
// und units/CLAUDE.md eintragen), exportieren, hier importieren und in MODELS bzw. INFANTRY eintragen. Rezept: docs/rezept-einheiten.md.

import { TAU, TEAM_PAINT, DISPLAY, SHOWROOM, NEUTRAL, solid, box, prX, prY, prZ, loft, cyl, ball, on, fine } from './units/shapes.js';
import { paintSolids, boundsOf } from './units/painter.js';
import { tank, ifv, flak, sam, gepard } from './units/armor.js';
import { pzh, mlrs, recovery, bridgelayer } from './units/heavy.js';
import { truck, scout, jammer, fobTruck, engineer, excavator } from './units/wheeled.js';
import { littlebird, drone, fpv, gunship, transporter } from './units/rotor.js';
import { f16, su27 } from './units/jets.js';
import { F22_MISSILES, f22 } from './units/f22.js';
import { u2 } from './units/u2.js';
import { a10, b2, c130 } from './units/planes.js';
import { soldier } from './units/soldier.js';
import { tankMesh } from './units/meshunit.js';
import { sprite, blit, spriteDpr, peek } from './spritecache.js';
import { jetAlt, jetGrounded } from '../game/aircraft.js';
import { setIsoAt } from './iso.js';
import { mix } from './color.js';
import { UNITS } from '../data/units.js';
import { camoOf } from './units/camo.js';
import { addEmblem } from './units/emblem.js';
import { BALANCE } from '../data/balance.js';

/** Übergröße der Einheitenmodelle gegenüber ihrer Grundfläche (gut erkennbar). Bis v5.379 1,35: Panzer fast so groß wie ein Haus der
 * Kartenstadt; 1,1 lässt sie erkennbar und rückt das Verhältnis zu Häusern zurecht (Haus gut zwei Panzerlängen). */
export const ISO_SCALE = 1.1;
 // Richtungen der Fahrzeuge, Hubschrauber und Jets in Iso
 // Richtungen der Soldaten in Iso

const MODELS = { tank, ifv, flak, sam, gepard, pzh, mlrs, truck, scout, fobTruck, engineer, excavator, bridgelayer, littlebird, drone, fpv, gunship, transporter, recovery, jammer, f16, f22, su27, u2, a10, b2, c130 };
// Modelle aus Dateien (Paket „Modelle aus Dateien“, units/meshunit.js) als Variante „typ@stil“ neben dem gebauten Modell. Im Spiel nur mit
// URL-Parameter ?modelle=glb (setUnitStyle, main.js); Vorschau: node tools/unitpreview.mjs tank@glb
const VARIANTS = { 'tank@glb': tankMesh };
let unitStyle = '';
/** Stil der Modelle für die ganze Sitzung (vor dem ersten Bild setzen): '' gebaut, 'glb' Modelle aus Dateien, wo vorhanden. */
export function setUnitStyle(style) {
  unitStyle = style || '';
}
const INFANTRY = { rifleman: 'rifleman', medic: 'medic', at: 'at', manpads: 'manpads', flamer: 'flamer', mortarteam: 'mortar', sniper: 'sniper', sapper: 'sapper', commander: 'commander' };
// Bildschlüssel je Team (für die Zwischenspeicher in spritecache.js): je Lackierung ein eigener Buchstabe, sodass kein Bild zwei Teams teilt
const TEAM_KEYS = ['b', 'r', 'g', 'y'];
/** Bildschlüssel: Teams 0 … 3, Ausstellungsstück 's', alles andere (neutral, Tiere, Wracks) 'n'. */
const keyOf = (team) => (team === SHOWROOM ? 's' : TEAM_KEYS[team] ?? 'n');

const paintOf = (team) => (team === SHOWROOM ? DISPLAY : TEAM_PAINT[team] ?? NEUTRAL);
const SIZE = { tank: 1.12, pzh: 1.08, recovery: 1.12, bridgelayer: 1.12, fpv: 2 }; // schwere Fahrzeuge etwas größer, damit sie sich vom Schützenpanzer abheben; fpv (Kamikazedrohne) doppelt, sonst nur ein Punkt

/** Modell um k vergrößern (Körper, Turmdrehpunkt, Grundfläche, Rotoren, Heckrotor). */
function scaleModel(m, k) {
  for (const so of [...m.S, ...(m.turret?.S ?? [])]) {
    so.faces = so.faces.map((f) => f.map((p) => p.map((v) => v * k)));
    so.c = so.c.map((v) => v * k);
  }
  if (m.turret) m.turret.x *= k;
  if (m.foot) m.foot = m.foot.map((v) => v * k);
  for (const r of m.rotors ?? []) {
    r.x *= k;
    r.y = (r.y ?? 0) * k;
    r.z *= k;
    r.r *= k;
  }
  if (m.tail) {
    m.tail.x *= k;
    m.tail.z *= k;
    m.tail.r *= k;
  }
}

/**
 * Materialfoto (materials.js) der Fahrzeuge: alle Körper in Teamfarbe (Wanne, Turm, Aufbauten, Rumpf) bekommen abgenutzten Lack
 * (Bodenfahrzeuge) bzw. leichte Patina (Luftfahrzeuge); Ketten, Glas, Lampen, Markierungen und Kleinteile bleiben glatt.
 */
function wear(m, P, air) {
  const team = new Set([P.body, P.dark, P.light, P.camo, P.air]);
  const mat = air ? 'paint' : 'armor';
  for (const S of [m.S, m.turret?.S ?? []]) for (const so of S) if (!so.fine && so.alpha === undefined && so.mat === undefined && team.has(so.col)) so.mat = mat;
}

const models = new Map(); // Schlüssel → Modell (Körper und Maße); klein, bleibt
function modelOf(type, team, o = {}) {
  type = UNITS[type]?.model ?? type; // Ausbaustufe mit dem Modell ihrer Vorgängerin (Kampfpanzer A2)
  if (unitStyle && VARIANTS[`${type}@${unitStyle}`]) type = `${type}@${unitStyle}`;
  const base = type.split('@')[0];
  const key = `${type}|${team}|${o.frame ?? ''}|${o.missiles ?? ''}|${o.gear ? 1 : 0}|${o.camo ?? ''}${o.prone ? 'p' : ''}`;
  let m = models.get(key);
  if (m) return m;
  const P = paintOf(team);
  m = INFANTRY[type] ? soldier(P, { kind: INFANTRY[type], frame: o.frame ?? 0, prone: o.prone, camo: o.camo }) : (MODELS[type] ?? VARIANTS[type])?.(P, o);
  if (!m) return null;
  if (SIZE[base]) scaleModel(m, SIZE[base]);
  if (!INFANTRY[type]) wear(m, P, UNITS[base]?.air);
  if (!INFANTRY[type] && !BALANCE.teamMark.emblemSkip.includes(base) && team !== SHOWROOM && team !== -1 && !type.includes('@')) addEmblem(m, P); // Form-Code des Teams (Shader in units3d.js)
  models.set(key, m);
  return m;
}

// ---------- Bilder ----------

/** Bild holen; fehlt es (Zeitbudget), ein vorhandenes Nachbarbild nehmen (andere Richtung), sonst false. */
function getSprite(key, scale, bounds, paint, alts) {
  const e = sprite(key, scale, bounds, paint);
  if (e !== false) return e;
  for (const k of alts) {
    const a = peek(k, scale);
    if (a) return a;
  }
  return false;
}

const sectorOf = (a, n) => ((Math.round((a / TAU) * n) % n) + n) % n;
const ROT = [
  [1, 0, 0, 1],
  [0, -1, 1, 0],
  [-1, 0, 0, -1],
  [0, 1, -1, 0],
]; // wie camera.js: gedrehte Achsen (u, v) aus Welt (x, y)
/** Blickwinkel im gedrehten Iso-Bild (Drehung der Kamera abgezogen). */
function viewAngle(cam, a) {
  const [ra, rb, rc, rd] = ROT[cam.rot | 0] ?? ROT[0];
  const c = Math.cos(a);
  const s = Math.sin(a);
  return Math.atan2(rc * c + rd * s, ra * c + rb * s);
}

function nearKeys(make, sec, n) {
  const out = [];
  for (let d = 1; d <= n / 2; d++) out.push(make((sec + d) % n), make((sec - d + n) % n));
  return out;
}

/** Zustand, der das Bild ändert: Gehbewegung, Raketen und Fahrwerk der F-16, Su-27 und F-22, Fahrwerk der U-2. */
function lookOf(u, now) {
  if (u.def?.prone) return { frame: !u.prone && (u.speedNow ?? 0) > 3 ? 1 + (Math.floor(now / 140 + u.id * 0.37) % 4) : 0, prone: !!u.prone, camo: camoOf(u) }; // Scharfschütze: Tarnung, liegend
  if (INFANTRY[u.type]) return { frame: (u.speedNow ?? 0) > 3 ? 1 + (Math.floor(now / 140 + u.id * 0.37) % 4) : 0, camo: camoOf(u) === 'winter' ? 'winter' : undefined }; // Winteruniform im Schnee (Paket MAT)
  if (u.type === 'f16' || u.type === 'su27') {
    // missiles = Luft-Luft-Raketen + 10 × Luft-Boden-Raketen (je 0 … 2), seit v5.41; die Su-27 wie die F-16 (gleiche Waffen)
    let aim = 0;
    let agm = 0;
    for (const w of u.weapons ?? []) {
      if (w.spec?.id === 'agm' || w.id === 'agm') agm += Math.min(2, w.rounds | 0);
      else aim += Math.min(2, w.rounds | 0);
    }
    return { missiles: Math.min(2, aim) + 10 * Math.min(2, agm), gear: jetGrounded(u) };
  }
  if (u.type === 'f22') {
    // Raketen innen: nur am Boden (Schächte offen) je Vorrat ein Bild, im Flug eines (Schächte zu): 8 Bilder je Team und Richtung
    if (!jetGrounded(u)) return { gear: false };
    let n = 0;
    for (const w of u.weapons ?? []) n += w.rounds | 0;
    return { missiles: Math.min(F22_MISSILES, n), gear: true };
  }
  if (u.type === 'u2' || u.type === 'a10' || u.type === 'b2' || u.type === 'c130') return { gear: jetGrounded(u) }; // keine Waffen: nur Boden (Fahrwerk, Stützräder, hängende Flügel) oder Flug
  return {};
}

// ---------- Iso ----------

/** Rotoren live: Scheibe (Unschärfe) und Blätter, im Iso-Bild als Ellipse. */

// Nachbrenner: äußere Flamme und heller Kern (halbe Breite, Anteil der Länge, Farbe). Je Düse eine Flamme: nozzle.ys = Querlagen
// der Düsen (F-16 eine in der Mitte, F-22 zwei), sy/sz = Breite/Höhe der Flamme (rechteckige Düsen der F-22 flacher), len = Anteil der
// Länge und flame = eigene Farben (U-2: schwacher Abgasschein statt Nachbrenner).
export const FLAME = [
  [1.5, 1, 'rgba(255,140,40,0.6)'],
  [0.8, 0.6, 'rgba(255,228,160,0.9)'],
];
/** Zeigt eine Einheit ihren Nachbrenner bzw. Abgasschein (wie drawUnitIso)? */
export const unitBurn = (m, u) => !!(m?.nozzle && !u.parked && (u.jet?.phase === 'roll' || jetAlt(u) > 0.05));

/**
 * Schatten in Iso: Umriss des Modells von oben, flach auf den Boden gelegt (Bodenpunkt p, auch unter fliegenden Einheiten).
 * Setzt danach den einfachen Bildschirm-Transform (dpr) zurück. false = kein Modell oder Bild (dann Ellipse).
 */
export function drawUnitShadowIso(ctx, cam, u, p, dpr, now = 0) {
  const look = lookOf(u, now);
  const m = modelOf(u.type, u.team, { ...look, frame: 0 });
  if (!m) return false;
  const tk = keyOf(u.team);
  const key = `uo|${u.type}|${tk}|${look.missiles ?? ''}|${look.gear ? 1 : 0}|sh`;
  const e = sprite(key, cam.zoom * ISO_SCALE * spriteDpr(), boundsOf(m, m.S, 0, false), (c, s) => paintSolids(c, m.S, 0, { iso: false, s, shadow: true }));
  if (!e) return false;
  const air = !!u.def?.air && !jetGrounded(u) && !u.parked;
  setIsoAt(ctx, cam, dpr, p.x, p.y, u.x, u.y, ISO_SCALE);
  ctx.translate(u.x, u.y);
  ctx.rotate(m.inf ? 0 : u.angle ?? 0);
  ctx.globalAlpha = air ? 0.2 : m.inf ? 0.26 : 0.32;
  blit(ctx, e, 0, 0, 1);
  ctx.globalAlpha = 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return true;
}

// ---------- 2D von oben ----------

// ---------- Wracks ----------

/** Wrack in Iso: verkohltes Modell (Wanne und Turm) am Boden. false = kein Modell. */

 // Art → { solids: Wanne und verschobener Turm, bnd } oder null (kein Fahrzeug)

/** Für Tests: alle Modelle bauen lassen (Körper, Maße), ohne zu malen. */
export function unitModelTypes() {
  return [...Object.keys(MODELS), ...Object.keys(INFANTRY)];
}
/** Varianten aus Dateien (typ@stil), für die Vorschau. */
export function unitModelVariants() {
  return Object.keys(VARIANTS);
}
export { modelOf as unitModel, lookOf as unitLook };

/** Malwerkzeug für andere gemalte Modelle (Tiere und Felsen in nature.js, seit v5.28): Körper, Renderer, Bildgrenzen, Richtungen. */
export const PAINT = { solid, box, cyl, ball, loft, prX, prY, prZ, on, fine, paintSolids, boundsOf, getSprite, viewAngle, nearKeys, sectorOf, mix };
export { paintOf, keyOf as teamKey };
export { SHOWROOM };
