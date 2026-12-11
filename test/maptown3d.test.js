// Kartenstadt 3D (js/render3d/maptown3d.js): jedes Gebäude der Karte (Seeds 3 und 7, feste Karte mit Bahnhof, Fabrikhalle, Masten) wird
// gültige Geometrie (keine NaN, Normalen der Länge 1, Umlaufsinn passt), sparsam (Dreiecke je Variante begrenzt), im Umriss wie das
// gemalte Bild (Grundriss im Maß des Gebäudes, höchster Punkt gegen die Bildhöhe in maptown.js/landmarks.js ±3 px), und die Hochspannungs-
// leitung (Wires3D) folgt den Masten mit Durchhang. Läuft in Node ohne DOM (three-Kern genügt). Fotos gemalt/3D: node tools/smoke-3d.mjs --only baukasten --what kartenstadt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap } from '../js/game/map.js';
import { FIXED_MAPS } from '../js/data/maps/index.js';
import { setMapTown, mapPylons, q8, platteTop, PLATTE_FLOORS, HOUSE_TOP, HOUSE_TALL, houseTall, mapInfo } from '../js/render/maptown.js';
import { HOUSE_STYLES, CITY_HOUSE_MAP } from '../js/game/mapdata.js';
import { TOWN_H } from '../js/render/iso.js';
import { PYLON_TALL, PLANT_TALL } from '../js/render/landmarks.js';
import { hasMapTown3d, mapTownGeometry, mapTownKey, mapTownScale, mapTownYaw, mapTownColor, Wires3D, MAP_KINDS } from '../js/render3d/maptown3d.js';
import { KIT_MATS } from '../js/render3d/kit3d.js';
import { flat, trisOf } from './geohelp.js';

// Bildhöhen der gemalten Bilder (maptown.js HOUSE_TALL, TALL; Wachturm 115 · k, Zug 36)
const TALL = { alt: 52, klinker: 53, fach: 46, neu: 46, farm: 48, hall: 44, factory: 122, wall: 22, station: 60, platform: 34, plant: PLANT_TALL, tower: 115, train: 36, pylon: PYLON_TALL,
  platte5: platteTop(PLATTE_FLOORS.platte5), platte10: platteTop(PLATTE_FLOORS.platte10), ...HOUSE_TOP };
// mall: Einkaufszentren ab 4 × 4 Zellen (MALL_AREA, 256 × 256 px) decken 16 bis 32 Häuser ab
const MALL_AREA = 256 * 256;
const MAX_TRIS = { house: 3200, mall: 6000, hall: 2000, factory: 2600, wall: 1200, train: 700, station: 3200, platform: 600, plant: 3600, tower: 1800, pylon: 1800 };

const maps = [
  ['Seed 3', generateMap(3)],
  ['Seed 7', generateMap(7)],
  ['feste Karte', FIXED_MAPS[0].map],
];

/** Prüft Attribute; Normalen Länge 1, Umlaufsinn gegen die Ecknormale. */
function check(name, g) {
  g = flat(g); // Dreiecke einzeln prüfen (Index aufgelöst)
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  assert.ok(pos.count > 0 && pos.count % 3 === 0, `${name}: keine Dreiecke`);
  for (const a of ['position', 'normal', 'color', 'aUv', 'aInfo']) {
    const at = g.getAttribute(a);
    assert.equal(at.count, pos.count, `${name}: ${a} fehlt`);
    for (const v of at.array) assert.ok(Number.isFinite(v), `${name}: ${a} NaN`);
  }
  for (let i = 0; i < nor.count; i++) {
    const l = Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i));
    assert.ok(Math.abs(l - 1) < 1e-3, `${name}: Normale Länge ${l}`);
  }
  const info = g.getAttribute('aInfo');
  for (let i = 0; i < info.count; i++) {
    assert.ok(info.getX(i) >= 0 && info.getX(i) <= KIT_MATS.length, `${name}: Material ${info.getX(i)}`);
    assert.ok([0, 1, 2, 3, 4, 5].includes(info.getZ(i)), `${name}: Schnee ${info.getZ(i)}`); // 5 = Innenboden (Zerstörung)
  }
  let flipped = 0;
  for (let t = 0; t < pos.count; t += 3) {
    const p = [0, 1, 2].map((k) => [pos.getX(t + k), pos.getY(t + k), pos.getZ(t + k)]);
    const e1 = p[1].map((v, i) => v - p[0][i]);
    const e2 = p[2].map((v, i) => v - p[0][i]);
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (Math.hypot(...n) < 1e-6) continue;
    if (n[0] * nor.getX(t) + n[1] * nor.getY(t) + n[2] * nor.getZ(t) <= 0) flipped++;
  }
  assert.equal(flipped, 0, `${name}: ${flipped} Dreiecke falsch herum`);
}

/** Gebäude je Schlüssel (eines je Variante) aus allen Karten. */
function variants() {
  const out = new Map();
  for (const [mapName, map] of maps) {
    setMapTown(map);
    for (const b of map.town.buildings) {
      const key = mapTownKey(b);
      if (!out.has(key)) out.set(key, { b, map, mapName });
    }
  }
  return out;
}

test('Kartenstadt 3D: alle Arten der Karten haben eine Geometrie (nichts bleibt gemalt)', () => {
  const kinds = new Set();
  for (const [, map] of maps) for (const b of map.town.buildings) {
    kinds.add(b.kind);
    assert.ok(hasMapTown3d(b), `${b.kind} ohne 3D`);
  }
  for (const k of ['house', 'hall', 'factory', 'wall', 'train', 'tower', 'station', 'platform', 'plant', 'pylon']) assert.ok(kinds.has(k), `${k} fehlt in den Prüfkarten`);
  for (const k of kinds) assert.ok(MAP_KINDS.has(k), `${k} nicht in MAP_KINDS`);
});

test('Kartenstadt 3D: jede Variante ist gültige Geometrie, begrenzt in Dreiecken, Umriss wie gemalt', () => {
  const all = variants();
  assert.ok(all.size > 40, `nur ${all.size} Varianten`);
  for (const [key, { b, map }] of all) {
    setMapTown(map);
    const g = mapTownGeometry(b);
    check(key, g);
    const tris = trisOf(g);
    const kind = b.kind;
    const maxTris = kind === 'house' && b.w * b.h >= MALL_AREA ? MAX_TRIS.mall : MAX_TRIS[kind];
    assert.ok(tris <= maxTris, `${key}: ${tris} Dreiecke (Grenze ${maxTris})`);
    // Maße nach Streckung der Instanz (Häuser) im Maß des gemalten Bilds
    const sc = mapTownScale(b) ?? [1, 1];
    const bb = g.boundingBox;
    const ext = [Math.max(-bb.min.x, bb.max.x) * sc[0], Math.max(-bb.min.y, bb.max.y) * sc[1]];
    const z = bb.max.z;
    let style = kind;
    if (kind === 'house') style = key.split('|')[1];
    // zeitgenössische Stadt-Stile (CITY_HOUSE_STYLES, Schlüssel mcity|… und mplot|…): Dachhöhe aus mapdata.js
    const tall = kind === 'house' && CITY_HOUSE_MAP[mapInfo(b).style] ? houseTall(b) : TALL[style];
    assert.ok(z <= tall + 3, `${key}: höchster Punkt ${z.toFixed(1)} über Bildhöhe ${tall}`);
    assert.ok(z >= tall * 0.55, `${key}: höchster Punkt ${z.toFixed(1)} weit unter Bildhöhe ${tall}`);
    if (kind === 'house') {
      const A = Math.max(q8(b.w), q8(b.h));
      const B = Math.min(q8(b.w), q8(b.h));
      assert.ok(ext[0] <= A / 2 + 3 && ext[1] <= B / 2 + 5, `${key}: Grundriss ${ext.map((v) => v.toFixed(1))} gegen ${A} × ${B}`);
      // Stadt-Stile stehen wie in der Spielerstadt auf ihrem Grundstück mit Hof und Rand: nur die Obergrenze gilt
      if (!CITY_HOUSE_MAP[mapInfo(b).style]) assert.ok(ext[0] >= A / 2 - 8 && ext[1] >= B / 2 - 10, `${key}: Grundriss zu klein ${ext.map((v) => v.toFixed(1))} gegen ${A} × ${B}`);
    } else if (['hall', 'factory', 'wall', 'station', 'platform', 'plant'].includes(kind)) {
      const A = Math.max(b.w, b.h);
      const B = Math.min(b.w, b.h);
      assert.ok(ext[0] <= A / 2 + 3 && ext[1] <= B / 2 + (kind === 'station' ? 8 : 3), `${key}: Grundriss ${ext.map((v) => v.toFixed(1))} gegen ${A} × ${B}`);
      assert.ok(ext[0] >= A / 2 - 6, `${key}: Grundriss zu kurz ${ext[0].toFixed(1)} gegen ${A}`);
    }
  }
});

test('Kartenstadt 3D: klassische Häuser teilen ≤ 15 Geometrien über Instanzfarbe, grobe Fernform spart Dreiecke', () => {
  const [, map] = maps[0];
  setMapTown(map);
  const houses = map.town.buildings.filter((b) => b.kind === 'house');
  // Klassische Kartenhäuser: wenige geteilte Geometrien, Vielfalt über die Instanzfarbe
  const classic = houses.filter((b) => !CITY_HOUSE_MAP[mapInfo(b).style]);
  const keys = new Set(classic.map(mapTownKey));
  assert.ok(keys.size <= 15, `${keys.size} Hausgeometrien (erwartet ≤ 15: 8, Plattenbau mit/ohne Wandbild, Hochhaus, Mietshaus, Villa, Reihe, Holz)`);
  assert.ok(classic.length > keys.size * 10, 'zu wenig geteilt');
  // Zeitgenössische Stadt-Stile (Paket „Konfliktzone & Karteneditor“) bringen je Stil und Variante eine eigene Geometrie:
  // Daniel hat die volle Vielfalt gewählt (Paket „Main grün“), Seed 3 hat 79 Hausgeometrien; die Grenze fängt weiteres Wachstum ab
  const all = new Set(houses.map(mapTownKey));
  assert.ok(all.size <= 90, `${all.size} Hausgeometrien mit Stadt-Stilen (Grenze 90)`);
  const cols = new Set(houses.map(mapTownColor));
  assert.ok(cols.size >= 8, `nur ${cols.size} Hausfarben`);
  let fine = 0;
  let coarse = 0;
  for (const b of houses) {
    const [sx, sy] = mapTownScale(b);
    // Stadt-Stile: Modell-Nennmaß bw × bh (1 × 1: 64 px) auf dem Hausgrundstück der Karte (bis 96 px), also bis 1,5 gestreckt
    const hi = CITY_HOUSE_MAP[mapInfo(b).style] ? 1.55 : 1.2;
    assert.ok(sx > 0.7 && sx < hi && sy > 0.7 && sy < hi, `Streckung ${sx} ${sy}`);
    assert.equal(mapTownYaw(b), b.w >= b.h ? 0 : -Math.PI / 2);
    fine += trisOf(mapTownGeometry(b, false));
    const gc = mapTownGeometry(b, true);
    coarse += trisOf(gc);
  }
  assert.ok(coarse < fine * 0.55, `grob ${coarse} gegen fein ${fine}`);
  // Gültigkeit der groben Geometrie je Hausvariante
  const seen = new Set();
  for (const b of houses) {
    const k = mapTownKey(b);
    if (seen.has(k)) continue;
    seen.add(k);
    check(`${k}|c`, mapTownGeometry(b, true));
  }
});

test('Kartenstadt 3D: Leitung (Wires3D) folgt den Masten, ohne NaN, mit Durchhang', () => {
  const map = FIXED_MAPS[0].map;
  setMapTown(map);
  const net = mapPylons(map);
  assert.ok(net.size >= 10, 'keine Masten');
  const w = new Wires3D();
  const fields = w.update(net, (x, y) => 5 + x * 0.01, () => true);
  assert.ok(fields >= 9, `${fields} Felder`);
  const n = w.mesh.geometry.drawRange.count;
  assert.ok(n > 0 && n % 2 === 0);
  let zmin = Infinity;
  let zmax = -Infinity;
  for (let i = 0; i < n * 3; i++) assert.ok(Number.isFinite(w.pos[i]), 'NaN in der Leitung');
  for (let i = 2; i < n * 3; i += 3) {
    zmin = Math.min(zmin, w.pos[i]);
    zmax = Math.max(zmax, w.pos[i]);
  }
  assert.ok(zmax - zmin > 100, 'Seile hängen nicht am Mast');
  // Nur der belegte Bereich wird hochgeladen
  assert.deepEqual(w.attr.updateRanges, [{ start: 0, count: n * 3 }]);
  const v1 = w.attr.version;
  // Unverändert (auch wenn mesh.visible wie in objects3d zuvor geleert wurde): keine Hochladung, sichtbar bleibt an
  w.mesh.visible = false;
  assert.equal(w.update(net, (x, y) => 5 + x * 0.01, () => true), fields);
  assert.equal(w.attr.version, v1, 'unnötige Hochladung bei unveränderten Masten');
  assert.equal(w.mesh.visible, true, 'Leitung trotz unverändertem Puffer unsichtbar');
  // Geänderte Geländehöhe lädt neu hoch
  assert.equal(w.update(net, (x, y) => 15 + x * 0.01, () => true), fields);
  assert.equal(w.attr.version, v1 + 1, 'keine Hochladung bei geänderter Höhe');
  // Explizite Reliefversion lädt bei Änderung neu hoch, sonst nicht
  assert.equal(w.update(net, (x, y) => 15 + x * 0.01, () => true, 1), fields);
  const v2 = w.attr.version;
  assert.equal(w.update(net, (x, y) => 15 + x * 0.01, () => true, 1), fields);
  assert.equal(w.attr.version, v2);
  assert.equal(w.update(net, (x, y) => 15 + x * 0.01, () => true, 2), fields);
  assert.equal(w.attr.version, v2 + 1);
  // Keine Masten im Bild: unsichtbar, keine Hochladung
  const v3 = w.attr.version;
  assert.equal(w.update(net, () => 0, () => false), 0);
  assert.equal(w.mesh.visible, false);
  assert.equal(w.attr.version, v3);
});

test('Kartenstadt: Plattenbau mit 5 und 10 Geschossen, Dachhöhe je Haus (Fahne, Rauch, Klick) über houseTall', () => {
  const [, map] = maps[1];
  setMapTown(map);
  const tall = {};
  for (const b of map.town.buildings) {
    if (b.kind !== 'house') continue;
    const st = mapInfo(b).style;
    tall[st] = houseTall({ src: b, type: 'house' });
  }
  assert.ok(tall.platte5 && tall.platte10, 'Seed 7 hat beide Plattenbauten');
  assert.equal(tall.alt, HOUSE_TOP.alt * HOUSE_TALL, 'andere Häuser: Höhe je Stil, um HOUSE_TALL höher');
  assert.ok(tall.platte5 > TOWN_H.house && tall.platte10 > tall.platte5 * 1.6, `Höhen ${tall.platte5} / ${tall.platte10}`);
  assert.equal(houseTall({ type: 'hall', src: { kind: 'hall' } }), TOWN_H.hall, 'Hallen und Fabriken wie bisher');
});

test('Kartenstadt: jeder Haustyp des Editors (b.style) hat eine eigene Geometrie und eine Dachhöhe', () => {
  const [, map] = maps[0];
  setMapTown(map);
  const keys = new Set();
  for (const style of HOUSE_STYLES) {
    const b = { x: 777, y: 999, w: 90, h: 70, kind: 'house', style };
    assert.equal(mapInfo(b).style, style, 'gewählter Typ statt Zufall');
    keys.add(mapTownKey(b));
    const g = mapTownGeometry(b);
    check(style, g);
    const tall = houseTall(b);
    assert.ok(g.boundingBox.max.z <= tall + 3 && g.boundingBox.max.z >= tall * 0.55, `${style}: Höhe ${g.boundingBox.max.z.toFixed(1)} gegen ${tall}`);
  }
  assert.equal(keys.size, HOUSE_STYLES.length);
});
