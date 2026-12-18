// Paket WEGE, Phase 1: Häufigkeit der Auslöser für das Neumalen der Wege-Kacheln (ways3d.js) und den Schienen-Neuaufbau, ohne Bild.
// KI gegen KI in Node (wie darstellung-skripte/zaehlen.mjs, dort „Vermutung“), alle 0,25 s Spielzeit (so oft rechnet refreshCity neu):
//   Kachelstempel = cityStreetStamp-Summe je Kachel (Umkreis REACH) wie ways3d.refreshCity; g.roads.ver; Schienen-Hash wie syncRails.
// Ausgabe je Spielminute: Ereignisse (0,25-s-Schritte mit ≥ 1 geänderter Kachel), geänderte Kacheln gesamt, Schienen-Neuaufbauten, roads.ver-Wechsel,
// Straßen-/Gleiszellen. Aufruf: node …/zaehlen-wege.mjs [seed=7] [min=30] [opts-json]
import { performance } from 'node:perf_hooks';
import { Game } from '../../../../../js/game/game.js';
import { AI } from '../../../../../js/ai/ai.js';
import { BALANCE } from '../../../../../js/data/balance.js';
import { cityStreetStamp, cityRailPieces } from '../../../../../js/render/citylayer.js';

const seed = Number(process.argv[2] ?? 7);
const minutes = Number(process.argv[3] ?? 30);
const opts = process.argv[4] ? JSON.parse(process.argv[4]) : {};
const DT = 0.05;
const TILE = 512;
const NT = Math.ceil(BALANCE.map.width / TILE);
const tileKey = (tx, ty) => ty * NT + tx;
const REACH = 448;

const g = new Game({ seed, ...opts });
const ais = g.teams.map((_, t) => new AI(g, t, 'normal'));
const known = (x, y) => g.isExplored(0, x, y);

const perMin = [];
let prevTile = new Map();
let prevRail = null;
let prevRoadVer = g.roads?.ver ?? 0;
let lastRefresh = -1e9;
const fresh = () => ({ events: 0, tiles: 0, maxTiles: 0, railRebuilds: 0, roadVer: 0, cells: 0, rails: 0, evTiles: [] });
let cur = fresh();
perMin.push(cur);
let curMin = 0;
const t0 = performance.now();
const steps = Math.round((minutes * 60) / DT);
for (let step = 0; step < steps; step++) {
  const minute = Math.min(minutes - 1, Math.floor(g.time / 60));
  if (minute !== curMin) {
    curMin = minute;
    cur = fresh();
    perMin.push(cur);
  }
  for (const a of ais) a.update(DT);
  g.update(DT);
  if (g.time - lastRefresh < 0.25) continue;
  lastRefresh = g.time;
  const map = new Map();
  const add = (x, y, v) => {
    const a0 = Math.max(0, Math.floor((x - REACH) / TILE));
    const a1 = Math.min(NT - 1, Math.floor((x + REACH) / TILE));
    const b0 = Math.max(0, Math.floor((y - REACH) / TILE));
    const b1 = Math.min(NT - 1, Math.floor((y + REACH) / TILE));
    for (let u = b0; u <= b1; u++) for (let s = a0; s <= a1; s++) map.set(tileKey(s, u), ((map.get(tileKey(s, u)) ?? 0) + v) | 0);
  };
  cur.cells = cityStreetStamp(g, 0, known, add);
  let changed = 0;
  for (const [k, v] of map) if (prevTile.get(k) !== v) changed++;
  for (const k of prevTile.keys()) if (!map.has(k)) changed++;
  prevTile = map;
  if ((g.roads?.ver ?? 0) !== prevRoadVer) {
    prevRoadVer = g.roads?.ver ?? 0;
    cur.roadVer++;
  }
  if (changed) {
    cur.events++;
    cur.tiles += changed;
    cur.maxTiles = Math.max(cur.maxTiles, changed);
    cur.evTiles.push(changed);
  }
  const list = cityRailPieces(g, 0, known);
  let h = list.rails.length;
  for (const r of list.rails) h = (Math.imul(h, 31) + Math.round(r.x1 * 4) * 3 + Math.round(r.y1 * 4) * 5 + Math.round(r.x2 * 4) * 7 + Math.round(r.y2 * 4) * 11) | 0;
  cur.rails = list.rails.length;
  if (prevRail !== null && h !== prevRail) cur.railRebuilds++;
  prevRail = h;
}
console.log(`Seed ${seed}, ${minutes} min, Rechenzeit ${((performance.now() - t0) / 1000).toFixed(1)} s, Optionen ${JSON.stringify(opts)}`);
console.log(['Min', 'Straßen+Gleiszellen', 'Gleisstücke', 'Ereignisse', 'Kacheln gesamt', 'max Kacheln/Ereignis', 'Gleis-Neubau', 'roads.ver'].join('\t'));
perMin.forEach((c, m) => console.log([m, c.cells, c.rails, c.events, c.tiles, c.maxTiles, c.railRebuilds, c.roadVer].join('\t')));
const sum = (a, b, k) => perMin.slice(a, b).reduce((s, c) => s + c[k], 0);
for (const [a, b] of [[0, 10], [10, 20], [20, 30]]) {
  if (a >= perMin.length) continue;
  const n = Math.min(b, perMin.length) - a;
  console.log(`Min ${a}–${b}: Ereignisse/min ${(sum(a, b, 'events') / n).toFixed(1)}, Kacheln/min ${(sum(a, b, 'tiles') / n).toFixed(1)}, Gleis-Neubauten/min ${(sum(a, b, 'railRebuilds') / n).toFixed(2)}`);
}
