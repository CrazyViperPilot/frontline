// Überfälle und Verteidigung der Stadt-KI: Angriff auf die gegnerische Stadt (aiRaid) und Schutz der eigenen (aiDefend).
// Exporte: aiRaid, aiDefend, pickEnemyRoad. Kein DOM, deterministisch.
import { CITY } from '../../data/city.js';
import { ROAD_SHELL_HQ_R, ROAD_SHELL_WORK_BONUS, ROAD_SHELL_HUB_BONUS, ROAD_SHELL_HQ_BONUS, ROAD_SHELL_SAFE_R } from '../../data/ai.js';
import { KINDS, KIND_ID, WORKS } from '../../data/citykinds.js';
import { nbrsOf } from '../../game/city/cells.js';
import { cellCenter, canShellRoads } from '../../game/roadwar.js';
import { enemiesOf } from '../../game/teams.js';
import { block, ready } from '../cooldown.js';
import { cityAiMemory } from './common.js';

const ROAD_HV_IDS = new Set(
  [...WORKS, 'barracks', 'factory', 'heliport', 'stand', 'station', 'warehouse'].map((k) => KIND_ID[k]).filter(Boolean),
);

/**
 * Hochwertige erkundete gegnerische Stadtstraße (Verbindung von Werken/Ausbildern zur gegnerischen Hauptstadt) für `shellRoad`.
 * Prüft Optionalbereich `[minR, maxR]` um `(x, y)` sowie `safeR` (keine sichtbaren bewaffneten Gegner im Umkreis).
 */
export function pickEnemyRoad(game, team, { x = 0, y = 0, minR = 0, maxR = Infinity, safeR = 0, foeTeam = null } = {}) {
  const foes = foeTeam != null ? [{ id: foeTeam }] : enemiesOf(game, team);
  const armedFoes = safeR > 0
    ? game.units.filter((e) => e.alive && e.team !== team && !e.def.air && e.def.range > 0 && game.sees(team, e))
    : null;
  let best = null;
  for (const o of foes) {
    const foe = game.city?.[o.id];
    if (!foe) continue;
    if (game.conquest && !game.conquest.open[o.id]) continue;
    const hq = game.mainFob(o.id);
    for (const i of foe.list) {
      if (foe.kind[i] !== KIND_ID.road) continue;
      const p = cellCenter(game, i);
      if (!game.isExplored(team, p.x, p.y) && !game.isVisible(team, p.x, p.y)) continue;
      if (game.conquest && game.mode.locked(game, team, p.x, p.y)) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < minR || d > maxR) continue;
      if (armedFoes && armedFoes.some((e) => Math.hypot(e.x - p.x, e.y - p.y) <= safeR)) continue;
      let roadNbrs = 0;
      let hvNbrs = 0;
      for (const j of nbrsOf(foe, i)) {
        if (foe.kind[j] === KIND_ID.road) roadNbrs++;
        else if (ROAD_HV_IDS.has(foe.kind[j])) hvNbrs++;
      }
      let score = 0;
      if (hvNbrs > 0) score += ROAD_SHELL_WORK_BONUS * hvNbrs;
      if (roadNbrs >= 2) score += ROAD_SHELL_HUB_BONUS;
      if (hq) {
        const dhq = Math.hypot(p.x - hq.x, p.y - hq.y);
        if (dhq <= ROAD_SHELL_HQ_R) score += ROAD_SHELL_HQ_BONUS * (1 - dhq / ROAD_SHELL_HQ_R);
      }
      if (score <= 0) continue;
      if (!best || score > best.score || (score === best.score && (d < best.d || (d === best.d && i < best.i)))) {
        best = { i, c: i % foe.cols, r: Math.floor(i / foe.cols), x: p.x, y: p.y, score, d };
      }
    }
  }
  return best;
}

/**
 * Angriff auf die gegnerische Stadt (von ai.js jede Sekunde): alle raidEvery s schicken bis zu raidSize untätige Fahrzeuge
 * mit Angriffsmarsch zum nächsten erkundeten gegnerischen Stadtgebäude. Auf Schwer beschießt jeder raidRoadEvery-te Überfall
 * ersatzweise eine hochwertige gegnerische Versorgungsstraße (`shellRoad`), wenn dort keine sichtbaren Kampfeinheiten stehen.
 */
export function aiRaid(game, team, difficulty, dt, mem = cityAiMemory()) {
  const c = game.city?.[team];
  const every = CITY.ai.raidEvery[difficulty] ?? 0;
  if (!c || !every) return;
  mem.raidTimer += dt;
  if (mem.raidTimer < every) return;
  mem.raidTimer = 0;
  // Ziel: die gegnerische Stadt, deren Hauptstadt der eigenen am nächsten liegt (bei Gleichstand das kleinere Team; mit zwei
  // Teams gibt es nur eine). In der Eroberung nur unter den Städten, deren Viertel-Sperre gefallen ist (sonst kommt niemand hinein).
  const main = game.mainFob(team);
  if (!main) return;
  const foe = game.city[raidFoe(game, team, main)?.id];
  if (!foe) return;
  const pool = game.units
    .filter((u) => u.alive && u.team === team && !u.def.air && u.def.armor !== 'inf' && !u.def.digger && u.weapons.length && u.order.type === 'idle' && u.def.damage?.struct > 0)
    .slice(0, CITY.ai.raidSize);
  if (!pool.length) return;
  if (difficulty === 'hard') {
    mem.raidRoadCount = (mem.raidRoadCount ?? 0) + 1;
    if (mem.raidRoadCount % CITY.ai.raidRoadEvery === 0) {
      const shellIds = pool.filter((u) => canShellRoads(u)).map((u) => u.id);
      const road = shellIds.length ? pickEnemyRoad(game, team, { x: main.x, y: main.y, safeR: ROAD_SHELL_SAFE_R, foeTeam: foe.team }) : null;
      if (road && game.issue(team, { type: 'shellRoad', ids: shellIds, c0: road.c, r0: road.r, c1: road.c, r1: road.r }).ok) return;
    }
  }
  // Ziel nach Wert: Werke, Güterbahnhof und Markt zuerst, geteilt durch die Entfernung (freie Planung seit v4.85)
  let target = null;
  let best = -Infinity;
  for (const e of foe.ents.values()) {
    if (!e.alive || !game.isExplored(team, e.x, e.y)) continue;
    const k = KINDS[foe.kind[e.cityCell] - 1];
    const v = (CITY.ai.targetValue[k] ?? 1) / (1 + Math.hypot(e.x - main.x, e.y - main.y) / CITY.ai.raidDist);
    if (v > best) {
      best = v;
      target = e;
    }
  }
  if (!target) return;
  game.issue(team, { type: 'attackMove', ids: pool.map((u) => u.id), x: target.x, y: target.y });
}

/**
 * Gegnerisches Team für einen Überfall (Beziehungen über teams.js, nie `1 - team`): unter den lebenden Gegnern mit Stadt
 * (Eroberung: nur mit offenem Viertel und Hauptstadt) das mit der nächsten Hauptstadt; ohne Hauptstadt zählt es als unendlich weit.
 */
function raidFoe(game, team, main) {
  let best = null;
  let bd = Infinity;
  for (const o of enemiesOf(game, team)) {
    if (!game.city[o.id]) continue;
    const hq = game.mainFob(o.id);
    if (game.conquest && !(game.conquest.open[o.id] && hq)) continue;
    const d = hq ? Math.hypot(hq.x - main.x, hq.y - main.y) : Infinity;
    if (!best || d < bd) {
      best = o;
      bd = d;
    }
  }
  return best;
}

/**
 * Verteidigung (von ai.js jede Denkrunde): Wird ein eigenes Stadtgebäude beschossen, schickt die KI bis zu defendSize
 * bewaffnete Bodeneinheiten aus der Nähe mit Angriffsmarsch dorthin; Werke und Güterbahnhof zuerst.
 */
export function aiDefend(game, team, mem = cityAiMemory()) {
  const c = game.city?.[team];
  if (!c) return;
  const A = CITY.ai;
  if (!ready(mem.wait, 'defend', game.time)) return;
  let spot = null;
  let best = -1;
  for (const e of c.ents.values()) {
    if (!e.alive || e.lastHitTime < game.time - A.hitRecent) continue;
    const v = A.targetValue[KINDS[c.kind[e.cityCell] - 1]] ?? 1;
    if (v > best) {
      best = v;
      spot = e;
    }
  }
  if (!spot) return;
  const near = game.units
    .filter((u) => u.alive && u.team === team && !u.def.air && !u.def.digger && u.weapons.length && !u.house && !u.crate && u.order.type !== 'attack' && Math.hypot(u.x - spot.x, u.y - spot.y) < A.defendRange)
    .sort((a, b) => Math.hypot(a.x - spot.x, a.y - spot.y) - Math.hypot(b.x - spot.x, b.y - spot.y) || a.id - b.id)
    .slice(0, A.defendSize);
  if (!near.length) return;
  block(mem.wait, 'defend', A.defendCooldown, game.time);
  game.issue(team, { type: 'attackMove', ids: near.map((u) => u.id), x: spot.x, y: spot.y });
}
