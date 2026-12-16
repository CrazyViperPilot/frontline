// Kurzes Zählskript (Paket DARSTELLUNG): spielt eine KI-gegen-KI-Partie in Node (ohne Bild) und zählt, wie oft die
// Neuaufbau-Auslöser der 3D-Bodenschicht (ways3d.js) und der statischen Stadt-Schicht (renderer3d.js) feuern.
// Keine Messung von Bildzeiten; nur Häufigkeiten und Größen. Aufruf:
//   node docs/superpowers/plans/ki-perf/darstellung-skripte/zaehlen.mjs [seed=7] [min=10] [dt=0.05]
import { performance } from 'node:perf_hooks';
import { Game } from '../../../../../js/game/game.js';
import { AI } from '../../../../../js/ai/ai.js';
import { BALANCE } from '../../../../../js/data/balance.js';
import { CITY } from '../../../../../js/data/city.js';
import { KIND_ID } from '../../../../../js/data/citykinds.js';
import { cityStreetStamp, cityRailPieces } from '../../../../../js/render/citylayer.js';

const arg = (i, d) => process.argv[2 + i] ?? d;
const seed = Number(arg(0, 7));
const minutes = Number(arg(1, 10));
const DT = Number(arg(2, 0.05));
const TILE = 512;
const NT = Math.ceil(BALANCE.map.width / TILE);
const tileKey = (tx, ty) => ty * NT + tx;
const REACH = 448;
const KNOWN_TEAM = 0;

const g = new Game({ seed, ...(process.env.OPTS ? JSON.parse(process.env.OPTS) : {}) });
const ais = g.teams.map((_, t) => new AI(g, t, 'normal'));
const known = (x, y) => g.isExplored(KNOWN_TEAM, x, y);

// Zähler
const perMin = [];
let cur = null;
const fresh = () => ({
  steps: 0,
  cells: 0,
  railCells: 0,
  roadCells: 0,
  cityRefreshes: 0,
  cityStampCells: 0, // Zellen, die cityStreetStamp je refreshCity durchläuft
  tileStampsChanged: 0, // Kacheln, deren Straßen-Kennzahl sich ändert (Neuaufbau-Auslöser)
  cityRailScans: 0, // Zellen, die cityRailPieces durchläuft (je refreshCity + je Bild angenähert)
  cityRailRebuilds: 0,
  cityRailRebuildRails: 0,
  mapRailRebuilds: 0,
  mapRailRails: 0,
  roadVerChanges: 0,
  newCityCells: 0,
  levelChanges: 0,
  siteStepChanges: 0,
  ruinChanges: 0,
  buildingCountChanges: 0,
  fogStampChanges: 0,
  maxCells: 0,
  maxRailCells: 0,
});

let prevTileVal = new Map();
let prevRailKey = null;
let prevRoadVer = g.roads?.ver ?? 0;
let prevCellSig = new Map(); // key team:i -> kind|level|part|plot|siteStep
let prevBuildings = g.buildings.length;
let prevKnownHash = 0;
let lastRefresh = -1e9;
let lastSample = -1e9;

function cellSig() {
  const m = new Map();
  let cells = 0;
  let rails = 0;
  let roads = 0;
  for (const c of g.city ?? []) {
    for (const i of c.list) {
      cells++;
      const k = c.kind[i];
      if (k === KIND_ID.rail) rails++;
      if (k === KIND_ID.road) roads++;
      const p = c.part?.[i];
      const a = p ? p - 1 : i;
      const lv = c.level[i];
      const site = !lv && c.timer[a] >= 0 ? Math.max(0, Math.min(4, Math.floor(Math.min(1, c.timer[a] / CITY.growTime) * 5))) : 7;
      m.set(`${c.team}:${i}`, `${k}|${lv}|${p ?? 0}|${c.plot?.[i] ?? 0}|${site}`);
    }
  }
  return { m, cells, rails, roads };
}

function fogHash() {
  let h = 0;
  // grobe Kennzahl der erkundeten Fläche (Stichprobe alle 64 px) – nur um Änderungen zu zählen
  const S = 128;
  for (let y = 0; y < BALANCE.map.height; y += S) for (let x = 0; x < BALANCE.map.width; x += S) h = (Math.imul(h, 31) + (known(x, y) ? 1 : 0)) | 0;
  return h;
}

/** Entspricht Ways3D.refreshCity + syncRails (ohne Bild): Straßen- und Schienen-Kennzahlen je Kachel. */
function refreshCityLike() {
  const map = new Map();
  const add = (x, y, v) => {
    const t0 = Math.max(0, Math.floor((x - REACH) / TILE));
    const t1 = Math.min(NT - 1, Math.floor((x + REACH) / TILE));
    const u0 = Math.max(0, Math.floor((y - REACH) / TILE));
    const u1 = Math.min(NT - 1, Math.floor((y + REACH) / TILE));
    for (let u = u0; u <= u1; u++)
      for (let s = t0; s <= t1; s++) {
        const key = tileKey(s, u);
        map.set(key, ((map.get(key) ?? 0) + v) | 0);
      }
  };
  const n = cityStreetStamp(g, KNOWN_TEAM, known, add);
  let changed = 0;
  for (const [k, v] of map) if (prevTileVal.get(k) !== v) changed++;
  for (const k of prevTileVal.keys()) if (!map.has(k)) changed++;
  prevTileVal = map;
  return { cells: n, changed };
}

function railLike() {
  const list = cityRailPieces(g, KNOWN_TEAM, known);
  let h = list.rails.length;
  for (const r of list.rails) h = (Math.imul(h, 31) + Math.round(r.x1 * 4) * 3 + Math.round(r.y1 * 4) * 5 + Math.round(r.x2 * 4) * 7 + Math.round(r.y2 * 4) * 11) | 0;
  return { key: String(h), rails: list.rails.length };
}

const steps = Math.round((minutes * 60) / DT);
const t0 = performance.now();
cur = fresh();
perMin.push(cur);
let curMin = 0;
for (let step = 0; step < steps; step++) {
  const minute = Math.min(minutes - 1, Math.floor(g.time / 60));
  if (minute !== curMin) {
    curMin = minute;
    cur = fresh();
    perMin.push(cur);
  }
  cur.steps++;
  for (const a of ais) a.update(DT);
  g.update(DT);

  // Straßen-/Schienenstand nur bei geänderter Sicht oder alle 0,25 s (wie refreshCity)
  if (g.time - lastRefresh >= 0.25) {
    lastRefresh = g.time;
    const cs = cellSig();
    cur.cells = cs.cells;
    cur.railCells = cs.rails;
    cur.roadCells = cs.roads;
    cur.maxCells = Math.max(cur.maxCells, cs.cells);
    cur.maxRailCells = Math.max(cur.maxRailCells, cs.rails);
    // Zelländerungen gegenüber letztem Abgleich
    for (const [k, v] of cs.m) {
      const old = prevCellSig.get(k);
      if (old === undefined) cur.newCityCells++;
      else if (old !== v) {
        const [ok, olv, op, opl, osite] = old.split('|');
        const [nk, nlv, np, npl, nsite] = v.split('|');
        if (ok !== nk) cur.levelChanges++;
        else if (olv !== nlv) {
          if (Number(nlv) > Number(olv)) cur.levelChanges++;
          else cur.ruinChanges++; // Stufe 0 + Timer < 0 = Ruine
        }
        if (osite !== nsite && ok === nk && olv === nlv) cur.siteStepChanges++;
      }
    }
    prevCellSig = cs.m;
    if ((g.roads?.ver ?? 0) !== prevRoadVer) {
      prevRoadVer = g.roads?.ver ?? 0;
      cur.roadVerChanges++;
    }
    if (g.buildings.length !== prevBuildings) {
      cur.buildingCountChanges += Math.abs(g.buildings.length - prevBuildings);
      prevBuildings = g.buildings.length;
    }
    // refreshCity: Zählung wie im Renderer (4×/s)
    cur.cityRefreshes++;
    cur.cityStampCells += cs.cells; // cityStreetStamp durchläuft alle Zellen (eigene + fremde Prüfung)
    const r = refreshCityLike();
    cur.tileStampsChanged += r.changed;
    // syncRails läuft je Bild (hier 60/s angenommen): Zellscans = 60 × Zellen / s → auf Periode hochrechnen
    cur.cityRailScans += cs.cells * 60 * 0.25;
    const rl = railLike();
    if (rl.key !== prevRailKey) {
      if (prevRailKey !== null) {
        cur.cityRailRebuilds++;
        cur.cityRailRebuildRails += rl.rails;
      }
      prevRailKey = rl.key;
    }
    const fh = fogHash();
    if (fh !== prevKnownHash) {
      if (prevKnownHash !== 0) cur.fogStampChanges++;
      prevKnownHash = fh;
    }
  }
}

const ms = performance.now() - t0;
console.log(`Seed ${seed}, ${minutes} min klassisch, dt=${DT}, Rechenzeit ${(ms / 1000).toFixed(1)} s`);
const cols = ['Min', 'Zellen', 'Gleis', 'Straße', 'neueZ', 'Stufe', 'Baust', 'Ruine', 'Bauten', 'roadVer', 'KachelNeu', 'GleisNeu', 'GleisStuecke', 'FogÄnd'];
console.log(cols.join('\t'));
for (let m = 0; m < perMin.length; m++) {
  const c = perMin[m];
  console.log(
    [
      m,
      c.cells,
      c.railCells,
      c.roadCells,
      c.newCityCells,
      c.levelChanges,
      c.siteStepChanges,
      c.ruinChanges,
      c.buildingCountChanges,
      c.roadVerChanges,
      c.tileStampsChanged,
      c.cityRailRebuilds,
      c.cityRailRebuildRails,
      c.fogStampChanges,
    ].join('\t'),
  );
}
const sum = (k) => perMin.reduce((a, c) => a + c[k], 0);
console.log('Summe/Mittel:');
console.log(`  refreshCity-Aufrufe: ${sum('cityRefreshes')} (${(sum('cityRefreshes') / minutes).toFixed(0)}/min)`);
console.log(`  cityStreetStamp Zellscans: ${sum('cityStampCells')} (${(sum('cityStampCells') / minutes).toFixed(0)}/min)`);
console.log(`  cityRailPieces Zellscans (60 fps): ${(sum('cityRailScans') / minutes).toFixed(0)}/min`);
console.log(`  Kachel-Stempeländerungen: ${sum('tileStampsChanged')} (${(sum('tileStampsChanged') / minutes).toFixed(0)}/min)`);
console.log(`  Stadt-Gleis-Neuaufbauten: ${sum('cityRailRebuilds')} (${(sum('cityRailRebuilds') / minutes).toFixed(0)}/min), Gleisstücke ${sum('cityRailRebuildRails')}`);
console.log(`  neue Stadtzellen: ${sum('newCityCells')}, Stufenwechsel: ${sum('levelChanges')}, Baustufenschritte: ${sum('siteStepChanges')}, Ruinen: ${sum('ruinChanges')}`);
console.log(`  Fog-Änderungen (128-px-Stichprobe): ${sum('fogStampChanges')} (${(sum('fogStampChanges') / minutes).toFixed(0)}/min)`);
