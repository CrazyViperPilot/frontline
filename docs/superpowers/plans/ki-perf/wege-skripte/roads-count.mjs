import { Game } from '../../../../../js/game/game.js';
import { KIND_ID } from '../../../../../js/data/citykinds.js';
const g = new Game({ seed: 7 });
const R = g.roads;
let m = 0, b = 0;
if (R) for (const k of R.kind) { if (k === 2) b++; else if (k) m++; }
let c = 0;
for (const ct of g.city) for (const i of ct.list) if (ct.kind[i] === KIND_ID.road) c++;
console.log('g.roads', !!R, R && `${R.cols}x${R.rows}`, 'Kartenstraßenzellen', m, 'Brücken', b, 'Stadtstraßenzellen', c);
