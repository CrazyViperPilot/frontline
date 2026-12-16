// Größen für Worker-Übertragung (nur Messung): Stadtfelder, Raster, KI-Gedächtnis; Klonzeit der Stadtfelder
import { performance } from 'node:perf_hooks';
import { Game } from '../../../../../js/game/game.js';
import { AI } from '../../../../../js/ai/ai.js';
import { snapshotGame } from '../../../../../js/game/savegame.js';
import { encode } from '../../../../../js/core/snapshot.js';
const min = Number(process.argv[2] ?? 10);
const g = new Game({ seed: 7, conquest: true, players: 4, river: true, research: true, buildRules: true });
const ais = g.teams.map((_, t) => new AI(g, t, 'normal'));
for (let k = 0; k < min * 1200; k++) { for (const a of ais) a.update(0.05); g.update(0.05); }
const typed = (o) => Object.entries(o).filter(([, v]) => ArrayBuffer.isView(v));
const c = g.city[0];
const ct = typed(c); const cityBytes = ct.reduce((s, [, v]) => s + v.byteLength, 0);
console.log('Stadt Team 0: cols×rows', c.cols, c.rows, 'Felder', ct.length, 'Bytes', cityBytes, ct.map(([k, v]) => `${k}:${v.constructor.name}`).join(' '));
const gt = typed(g.grid); console.log('Raster: Felder', gt.length, 'Bytes', gt.reduce((s, [, v]) => s + v.byteLength, 0), 'cols×rows', g.grid.cols, g.grid.rows);
let t0 = performance.now(); for (let i = 0; i < 20; i++) structuredClone(Object.fromEntries(ct)); console.log('structuredClone Stadtfelder ms je Klon', ((performance.now() - t0) / 20).toFixed(3));
t0 = performance.now(); for (let i = 0; i < 20; i++) structuredClone(Object.fromEntries(gt)); console.log('structuredClone Raster ms je Klon', ((performance.now() - t0) / 20).toFixed(3));
t0 = performance.now(); const snap = JSON.stringify(snapshotGame(g, ais)); console.log('Spielstand Bytes', snap.length, 'ms', (performance.now() - t0).toFixed(1));
for (const a of ais) { const j = JSON.stringify(encode({ ai: a }, {}, { AI, Game }, new Map([[g, null]]))); console.log('KI', a.team, 'Gedächtnis (ohne Spiel, Entity-Verweise eingebettet) Bytes', j.length, 'memo', Object.keys(a.memo).length, 'seenFobs', a.seenFobs.size, 'transports', a.transports.size); }
console.log('Einheiten', g.units.length, 'Gebäude', g.buildings.length, 'Stadt-Entities Team0', c.ents?.size);
