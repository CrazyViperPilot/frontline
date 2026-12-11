// Stadt (PRD §15), Megawerk: vier fertige, unbeschädigte Stufe-3-Werke derselben Art (WORKS) desselben Teams, die lückenlos ein
// 4 × 4-Quadrat bilden (2 × 2 Werke à 2 × 2 Zellen), verschmelzen deterministisch ohne Zufall zu einem 4 × 4-Megawerk.
// Eine Ziel-Entity am 4 × 4-Anker (bigSpan(4) = [1, 2]), alle übrigen 15 Zellen sind isPart. Fällt es, wird das ganze 4 × 4 Ruine.
// Kein DOM, deterministisch.
import { CITY } from '../../data/city.js';
import { KINDS, KIND_ID, KIND_NAME, WORKS } from '../../data/citykinds.js';
import { bigCells, bigSpan } from './cells.js';
import { syncEntity, dropEntity } from './state.js';

/** Zellenart-Nummern der Werke, die Megawerke bilden dürfen (WORKS: bm, steel, mun, fuel, kero). */
const MEGA_WORK_IDS = new Set(WORKS.map((k) => KIND_ID[k]));

/** Stellt sicher, dass das Megawerk-Feld auf Stadt c vorhanden ist (auch nach älteren Spielständen). */
export function ensureMega(c) {
  c.mega ??= new Uint8Array(c.cols * c.rows);
}

/**
 * Prüft, ob genau vier fertige, unbeschädigte, nicht im Abriss befindliche Stufe-3-Werke derselben Art `kid` lückenlos das
 * 4 × 4-Quadrat ab linker oberer Ecke (q0, r0) bilden (vier 2 × 2-Werke mit Ankern (q0,r0), (q0+2,r0), (q0,r0+2), (q0+2,r0+2)).
 */
export function canFormMega(c, q0, r0, kid) {
  const M = CITY.mega;
  if (!M || !MEGA_WORK_IDS.has(kid)) return false;
  const S = M.size;
  if (q0 < 0 || r0 < 0 || q0 + S > c.cols || r0 + S > c.rows) return false;
  const lv = M.level;
  const minFrac = M.damageEps;
  for (const [dq, dr] of [[0, 0], [2, 0], [0, 2], [2, 2]]) {
    const subA = (r0 + dr) * c.cols + (q0 + dq);
    if (c.mega?.[subA]) return false;
    const ent = c.ents.get(subA);
    if (!ent || !ent.alive || ent.demolished || ent.hp < ent.def.hp * minFrac) return false;
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        const j = (r0 + dr + dy) * c.cols + (q0 + dq + dx);
        if (c.kind[j] !== kid || c.level[j] !== lv || c.part?.[j] !== subA + 1 || c.mega?.[j]) return false;
      }
    }
  }
  return true;
}

/**
 * Vier 2 × 2-Werke im Quadrat ab (q0, r0) zu einem 4 × 4-Megawerk verschmelzen: die vier alten Entities entfernen, das gemeinsame
 * Ausgangslager übernehmen, alle 16 Zellen auf den 4 × 4-Anker legen und die neue Ziel-Entity anlegen. Liefert den neuen Anker.
 */
export function formMega(game, c, q0, r0) {
  ensureMega(c);
  const M = CITY.mega;
  const [lo] = bigSpan(M.size);
  const anchor = (r0 + lo) * c.cols + (q0 + lo);
  const subs = [[0, 0], [2, 0], [0, 2], [2, 2]].map(([dq, dr]) => (r0 + dr) * c.cols + (q0 + dq));
  let outStock = 0;
  for (const s of subs) outStock += c.out?.[s] ?? 0;
  for (const s of subs) dropEntity(game, c, s);
  for (const j of bigCells(c, anchor, M.size)) {
    c.part[j] = anchor + 1;
    c.mega[j] = 1;
    c.timer[j] = 0;
  }
  if (c.out && outStock > 0) c.out[anchor] = Math.min(M.pickupCap, outStock);
  syncEntity(game, c, anchor);
  c.ver++;
  const ent = c.ents.get(anchor);
  const kind = KINDS[c.kind[anchor] - 1];
  if (ent) game.message?.(c.team, `Megawerk (${KIND_NAME[kind]}) entstanden`, ent.x, ent.y);
  return anchor;
}

/**
 * Nach Fertigwerden oder Ausbau eines Werks: prüft alle fertigen Stufe-3-Werke der Stadt in fester Reihenfolge (c.list) und
 * verschmilzt lückenlose 4 × 4-Quadrate gleicher Art deterministisch ohne Zufall. Liefert die Zahl neu gebildeter Megawerke.
 */
export function mergeMegaWorks(game, c) {
  const M = CITY.mega;
  if (!M) return 0;
  ensureMega(c);
  let formed = 0;
  for (const i of c.list) {
    const kid = c.kind[i];
    if (!MEGA_WORK_IDS.has(kid) || c.level[i] !== M.level || c.mega[i] || c.part?.[i] !== i + 1) continue;
    const q0 = i % c.cols;
    const r0 = (i - q0) / c.cols;
    if (!canFormMega(c, q0, r0, kid)) continue;
    formMega(game, c, q0, r0);
    formed++;
  }
  return formed;
}

/**
 * Zerstörtes Megawerk am Anker `anchor` in vier 2 × 2-Ruinen zerlegen: alle 16 Zellen werden Ruine (level 0, mega 0, timer −ruinTime
 * an jedem 2 × 2-Anker), damit das ganze Quadrat als Ruine liegt und später normal ab Stufe 1 nachwachsen kann.
 */
export function splitMegaRuin(c, anchor) {
  const [lo] = bigSpan(CITY.mega.size);
  const q0 = (anchor % c.cols) - lo;
  const r0 = (anchor - (anchor % c.cols)) / c.cols - lo;
  for (const [dq, dr] of [[0, 0], [2, 0], [0, 2], [2, 2]]) {
    const subA = (r0 + dr) * c.cols + (q0 + dq);
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        const j = (r0 + dr + dy) * c.cols + (q0 + dq + dx);
        c.part[j] = subA + 1;
        if (c.mega) c.mega[j] = 0;
        c.level[j] = 0;
        c.timer[j] = 0;
      }
    }
    c.timer[subA] = -CITY.ruinTime;
  }
}
