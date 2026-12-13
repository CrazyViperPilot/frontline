// Klassische Armee und gemeinsame Schnittstelle für AI.prototype. Reihenfolge der Methoden beibehalten.
import { KINDS } from '../../data/citykinds.js';
import { BALANCE } from '../../data/balance.js';
import { RESEARCH } from '../../data/research.js';
import { UNITS } from '../../data/units.js';
import { hasUnlock } from '../../game/research.js';
import { mineVisible } from '../../game/mines.js';
import { freeBays, atWorkshop } from '../../game/workshop.js';
import {
  RESERVE_FROM, WAVE_NEUTRAL, THREAT_RANGE, THREAT_DANGER, GATHER_DIST, ZONE_GATHER_DIST, RALLY_MOVE, RESERVE, DRY,
  THREAT_PER_UNIT, WAVE_ODDS, WAVE_PATIENCE, WAVE_MIN, RAID_MIN, RAID_MIN_NORMAL, RAID_SHARE, RAID_SHARE_NORMAL,
  RAID_SIZE_MIN, RAID_KEEP_MIN, RAID_EVERY, RAID_EVERY_NORMAL, RAID_GUARD_R, RAID_MAX_GUARDS, FLANK_TYPES,
  FLANK_WAVE_MIN, FLANK_MOBILE_MIN, FLANK_MAIN_MIN, FLANK_SHARE, FLANK_MIN_DIST, FLANK_OFFSET, FLANK_OFFSET_SHARE,
  FLANK_FORWARD, FLANK_REAR_PUSH, FLANK_ARTY_R, FLANK_DEF_R, FLANK_DEF_BLDGS, FLANK_MARGIN, FORM_COLUMN_DIST,
  FORM_LINE_FOES, FORM_LINE_SPREAD, FALLBACK_ODDS, FALLBACK_MIN_FOES, FALLBACK_DIST, FALLBACK_HOLD, ARTY_HV_TYPES,
  SAPPER_ARMY, SAPPER_MAX, SAPPER_MONEY, MINE_EVERY, MINE_FROM, MINE_TO, MINE_SPREAD, MINE_ROAD, MINE_BLDG,
  MINE_TRIES, MINE_SWEEP_EVERY, MINE_SWEEP_SAFE, DEFEND_NEAR, LONE_CONTACT, GATHER_HIGH_R, RETREAT_MIN,
  RETREAT_AMPLE, RETREAT_EMPTY_PEN, RETREAT_SPREAD, RETREAT_OFFSET, RAID_FAR, FALLBACK_GROUP_EXTRA, WAVE_SEEN_SHARE,
  CLUMP_DIST, CLUMP_GROUPS, CLUMP_RING, CLUMP_HIGH_R, CLUMP_MIN, RETREAT_HP_VEH, RETREAT_HP, RETREAT_INF_HP,
  RETREAT_HP_BACK, RETREAT_REPAIR_NEAR, SMOKE_VEH_TYPES, SMOKE_HIT_WINDOW, SMOKE_HP, SMOKE_CLOSE_R,
  SMOKE_HEAVY_FOES, ENG_MINE_FOB_R, ENG_MINE_ROAD_R, ENG_MINE_HOME_CLEAR, ENG_MINE_SPACE, ENG_MINE_EVERY,
  HOT_HIGH_SHARE, HOT_HOLD_SHARE, HOT_HOLD_MIN, HOT_HOLD_EVERY, HOT_INSIDE_SHARE, HOT_SCATTER_FOES,
  HOT_SCATTER_DIST,
} from '../../data/ai.js';
import { DEF_RANGE, ZONE_FOB_R, TWO_PI, dist, unitVec } from './util.js';
import { enemiesOf } from '../../game/teams.js';
import { airMethods } from './air.js';
import { artilleryMethods } from './artillery.js';
import { scoutsMethods } from './scouts.js';
import { housefightMethods } from './housefight.js';
import { microMethods } from './micro.js';

export { airReach, needA10 } from './air.js';

/** Eigene Stadt-Pflegegebäude (Fabrikhallen für Fahrzeuge, Krankenhäuser für Infanterie). */
function cityCareBuildings(g, t) {
  const factories = [];
  const hospitals = [];
  const c = g.city?.[t];
  if (!c) return { factories, hospitals };
  for (const [i, e] of c.ents) {
    if (!e.alive) continue;
    const k = KINDS[c.kind[i] - 1];
    if (k === 'factory') factories.push(e);
    else if (k === 'hospital') hospitals.push(e);
  }
  return { factories, hospitals };
}

/** Nächster Punkt auf einer Straße oder einem Feldweg der Karte (Projektion), höchstens maxDist px entfernt; sonst null. */
function nearestRoad(game, x, y, maxDist = MINE_ROAD) {
  let best = null;
  let bd = maxDist;
  for (const r of game.map.town?.roads ?? []) {
    const ex = r.x2 - r.x1;
    const ey = r.y2 - r.y1;
    const l2 = ex * ex + ey * ey || 1;
    const k = Math.max(0, Math.min(1, ((x - r.x1) * ex + (y - r.y1) * ey) / l2));
    const px = r.x1 + k * ex;
    const py = r.y1 + k * ey;
    const d = Math.hypot(x - px, y - py);
    if (d <= bd) {
      bd = d;
      best = { x: px, y: py };
    }
  }
  return best;
}

const centroid = (list) => ({
  x: list.reduce((a, u) => a + u.x, 0) / list.length,
  y: list.reduce((a, u) => a + u.y, 0) / list.length,
});

/** Sortiert Einheiten für Flanken und Überfälle: schnelle mobile Typen (FLANK_TYPES) zuerst, dann Tempo absteigend. */
function mobileSort(list) {
  return list.slice().sort((a, b) => {
    const am = FLANK_TYPES.includes(a.type) ? 0 : 1;
    const bm = FLANK_TYPES.includes(b.type) ? 0 : 1;
    return am - bm || b.def.speed - a.def.speed || a.id - b.id;
  });
}

/** Zählt bekannte gegnerische statische Verteidigungsbauten (FLANK_DEF_BLDGS) im Umkreis r um (x, y). */
function knownDefenses(ai, x, y, r) {
  const g = ai.game;
  const t = ai.team;
  let n = 0;
  for (const b of g.buildings) {
    if (!b.alive || !b.built || b.team === t || !FLANK_DEF_BLDGS.includes(b.type)) continue;
    if (dist(b.x, b.y, x, y) > r) continue;
    if (g.sees(t, b) || ai.seenFobs.has(b.id)) n++;
  }
  return n;
}

/**
 * Passierbarer seitlicher Flanken-Wegpunkt quer zur Angriffsachse (sx, sy) → (tx, ty) (Paket „KI-Manöver und Flanken“).
 * Wechselt deterministisch links/rechts über ai.rng / ai.flankSign, prüft Kartenrand/Passierbarkeit/Sperrviertel
 * und meidet bekannte gegnerische Verteidigungscluster. Liefert { x, y, v } oder null.
 */
function flankWaypoint(ai, sx, sy, tx, ty) {
  const d = dist(sx, sy, tx, ty);
  if (d < FLANK_MIN_DIST) return null;
  const g = ai.game;
  const W = BALANCE.map.width;
  const H = BALANCE.map.height;
  if (!ai.flankSign) ai.flankSign = ai.rng.next() < 0.5 ? 1 : -1;
  const first = ai.flankSign;
  const v = unitVec(tx - sx, ty - sy);
  const lat = Math.min(FLANK_OFFSET, d * FLANK_OFFSET_SHARE);
  let best = null;
  for (const sign of [first, -first]) {
    const wx = sx + v.x * (d * FLANK_FORWARD) - v.y * sign * lat;
    const wy = sy + v.y * (d * FLANK_FORWARD) + v.x * sign * lat;
    if (wx < FLANK_MARGIN || wx > W - FLANK_MARGIN || wy < FLANK_MARGIN || wy > H - FLANK_MARGIN) continue;
    if (g.conquest && g.mode.locked(g, ai.team, wx, wy)) continue;
    const p = ai.freeNear(wx, wy);
    if (p.x < FLANK_MARGIN || p.x > W - FLANK_MARGIN || p.y < FLANK_MARGIN || p.y > H - FLANK_MARGIN) continue;
    if (!g.grid.passable(g.grid.toCell(p.x), g.grid.toCell(p.y), ai.team)) continue;
    if (g.conquest && g.mode.locked(g, ai.team, p.x, p.y)) continue;
    const defs = knownDefenses(ai, p.x, p.y, FLANK_DEF_R);
    if (!best || defs < best.defs) best = { sign, p, defs };
  }
  if (!best) return null;
  ai.flankSign = -best.sign;
  return { x: best.p.x, y: best.p.y, v };
}

/** Zweiter Flanken-Wegpunkt: sichtbare gegnerische Artillerie nahe (tx, ty), sonst Einbruch in Flanke/Rücken hinter dem Ziel. */
function flankStrikePoint(ai, s, wp, tx, ty) {
  const g = ai.game;
  const W = BALANCE.map.width;
  const H = BALANCE.map.height;
  let arty = null;
  let bd = Infinity;
  for (const e of s.enemies) {
    if (e.def.air || e.house) continue;
    if (!e.def.indirect && !ARTY_HV_TYPES.includes(e.type)) continue;
    if (dist(e.x, e.y, tx, ty) > FLANK_ARTY_R) continue;
    if (g.conquest && g.mode.locked(g, ai.team, e.x, e.y)) continue;
    const d = dist(e.x, e.y, wp.x, wp.y);
    if (d < bd) {
      bd = d;
      arty = e;
    }
  }
  if (arty) return { x: arty.x, y: arty.y };
  const rx = Math.min(Math.max(tx + wp.v.x * FLANK_REAR_PUSH, FLANK_MARGIN), W - FLANK_MARGIN);
  const ry = Math.min(Math.max(ty + wp.v.y * FLANK_REAR_PUSH, FLANK_MARGIN), H - FLANK_MARGIN);
  if (g.conquest && g.mode.locked(g, ai.team, rx, ry)) return { x: tx, y: ty };
  return ai.freeNear(rx, ry);
}

/** Schickt eine Flanken-/Überfallgruppe per 2-Wegpunkt-Pfad los: Kolonne zum Seitenpunkt, dann queue:true attackMove in Linie. */
function issueFlankOrder(ai, ids, wp, goal) {
  const form1 = ids.length >= 2 ? { formation: 'column' } : {};
  const form2 = ids.length >= 2 ? { formation: 'line' } : {};
  ai.game.issue(ai.team, { type: 'attackMove', ids, x: wp.x, y: wp.y, ...form1 });
  ai.game.issue(ai.team, { type: 'attackMove', ids, x: goal.x, y: goal.y, queue: true, ...form2 });
}

/**
 * Ungedecktes Überfallziel (Paket „KI-Manöver und Flanken“):
 * 1. gemerkte gegnerische FOB (klassisch abseits der Zone, Eroberung ungesperrt),
 * 2. ungedeckte gegnerische Außen-FOB (!main),
 * 3. ungedeckter gegnerischer Stadtrand (erkundet oder außerhalb DEF_RANGE der feindlichen Hauptstadt),
 * 4. in der Eroberung eine schwach gedeckte feindliche Flagge.
 */
function raidExposed(s, x, y) {
  return s.enemies.filter((e) => !e.def.air && e.def.range > 0 && dist(e.x, e.y, x, y) <= RAID_GUARD_R).length < RAID_MAX_GUARDS;
}

/** Taugt die gegnerische FOB als Überfallziel (lebt, nicht gesperrt, klassisch abseits der Zone, schwach gedeckt)? */
function raidableFob(ai, s, b) {
  const g = ai.game;
  const z = s.zone;
  return b.alive && (!g.conquest || !g.mode.locked(g, ai.team, b.x, b.y)) && (g.conquest ? true : dist(b.x, b.y, z.x, z.y) > ZONE_FOB_R + RAID_FAR) && raidExposed(s, b.x, b.y);
}

function pickRaidTarget(ai, s, go) {
  const g = ai.game;
  const t = ai.team;
  const c = centroid(go);
  const exposed = (x, y) => raidExposed(s, x, y);
  const validFob = (b) => raidableFob(ai, s, b);
  const byDist = (a, b) => dist(a.x, a.y, c.x, c.y) - dist(b.x, b.y, c.x, c.y) || a.id - b.id;

  const seen = [...ai.seenFobs.values()].filter(validFob).sort(byDist);
  if (seen.length) return seen[0];

  const outerFobs = g.buildings.filter((b) => b.team !== t && b.type === 'fob' && b.built && !b.main && validFob(b)).sort(byDist);
  if (outerFobs.length) return outerFobs[0];

  let bestCity = null;
  let bd = Infinity;
  for (const o of enemiesOf(g, t)) {
    const city = g.city?.[o.id];
    if (!city) continue;
    if (g.conquest && !g.conquest.open[o.id]) continue;
    const hq = g.mainFob(o.id);
    for (const e of city.ents.values()) {
      if (!e.alive) continue;
      if (g.conquest && g.mode.locked(g, t, e.x, e.y)) continue;
      if (!g.isExplored(t, e.x, e.y) && (!hq || dist(e.x, e.y, hq.x, hq.y) <= DEF_RANGE)) continue;
      if (!exposed(e.x, e.y)) continue;
      const d = dist(e.x, e.y, c.x, c.y);
      if (d < bd) {
        bd = d;
        bestCity = e;
      }
    }
  }
  if (bestCity) return bestCity;

  if (g.conquest) {
    const flags = g.conquest.flags
      .filter((f) => f.owner >= 0 && f.owner !== t && !g.mode.locked(g, t, f.x, f.y))
      .filter((f) => f.counts.reduce((n, k, i) => (i === t ? n : n + k), 0) < RAID_MAX_GUARDS && exposed(f.x, f.y))
      .sort(byDist);
    if (flags.length) return { flagId: flags[0].id, x: flags[0].x, y: flags[0].y };
  }
  return null;
}

export const combatMethods = {
  ...airMethods,

  /** Sammelpunkt: an der Zonen-FOB (Richtung Basis), sonst Richtung Zone vor der Hauptstadt. */
  gatherPoint(s) {
    if (s.zoneFob && s.zoneFob.built) {
      const v = unitVec(s.ax - s.zoneFob.x, s.ay - s.zoneFob.y);
      const p = this.highGround(s.zoneFob.x + v.x * ZONE_GATHER_DIST, s.zoneFob.y + v.y * ZONE_GATHER_DIST, GATHER_HIGH_R);
      return this.freeNear(p.x, p.y);
    }
    return this.freeNear(s.ax + s.dir.x * GATHER_DIST, s.ay + s.dir.y * GATHER_DIST);
  },

  /** Gegner (sichtbar) in der Nähe eines Punktes: Malus für FOB-Ziele. */
  danger(s, x, y) {
    return s.enemies.some((e) => dist(e.x, e.y, x, y) <= THREAT_DANGER) ? 2 : 0;
  },

  // ---- Verteidigung und Rückzug ---------------------------------------------------

  /** Gegner im Bauradius einer eigenen FOB: Kampfeinheiten in der Nähe greifen dort an. */
  defend(s) {
    if (!s.enemies.length) return;
    for (const f of s.builtFobs) {
      const near = s.enemies.filter((e) => dist(e.x, e.y, f.x, f.y) <= DEF_RANGE);
      if (!near.length) continue;
      const cx = near.reduce((a, e) => a + e.x, 0) / near.length;
      const cy = near.reduce((a, e) => a + e.y, 0) / near.length;
      const ids = s.combat
        .filter((u) => !u.house && !u.def.prone && (s.alarm || !this.hpRetreat.has(u.id)) && !this.inTransport(u) && u.order.type !== 'layMine' && dist(u.x, u.y, cx, cy) <= THREAT_RANGE) // Besatzer halten ihr Haus, Pioniere legen zu Ende, Scharfschützen bleiben in Stellung
        .filter((u) => !(u.order.type === 'attackMove' && dist(u.order.x, u.order.y, cx, cy) < DEFEND_NEAR))
        .filter((u) => u.order.type !== 'attack')
        .map((u) => u.id);
      if (ids.length) this.game.issue(this.team, { type: 'attackMove', ids, x: cx, y: cy, ...(ids.length >= 2 ? { formation: 'line' } : {}) });
    }
  },

  /** Einheit mit fast leerem Munitions- oder Treibstoffvorrat (Anteil < DRY)? Liefert 'mun', 'fuel' oder null. */
  dryKind(u) {
    if (u.def.ammoMax > 0 && u.ammo < DRY * u.def.ammoMax) return 'mun';
    if (u.def.fuelMax > 0 && u.fuel < DRY * u.def.fuelMax) return 'fuel';
    return null;
  },

  /**
   * Einheiten mit fast leerem Vorrat ziehen sich zur nächsten FOB (mit Vorrat) oder zum Versorger zurück;
   * schwer beschädigte teure Fahrzeuge (RETREAT_HP_VEH < RETREAT_HP) weichen zu Bergepanzer, Fabrikhalle oder FOB aus,
   * verwundete Infanterie (< RETREAT_INF_HP) zu Sanitäter oder Krankenhaus, bis RETREAT_HP_BACK erreicht ist.
   * Nicht bei Angriff auf die Basis.
   */
  retreat(s) {
    const g = this.game;
    const t = this.team;
    // Reparierte/geheilte oder gefallene Einheiten aus dem HP-Rückzug austragen
    const byId = new Map(s.units.map((u) => [u.id, u]));
    for (const id of [...this.hpRetreat]) {
      const u = byId.get(id);
      if (!u || !u.alive || u.hp / u.maxHp >= RETREAT_HP_BACK) this.hpRetreat.delete(id);
    }
    if (s.alarm) return;

    // 1. Vorrats-Rückzug (Munition / Treibstoff)
    if (s.builtFobs.length) {
      const groups = new Map(); // Zielschlüssel -> { x, y, ids }
      const supplyTrucks = s.trucks.filter((tr) => this.roles.get(tr.id) === 'vers');
      for (const u of s.combat) {
        if (this.inTransport(u)) continue;
        const k = this.dryKind(u);
        if (!k || u.order.type === 'move' || u.order.type === 'attack') continue;
        // wird dort, wo die Einheit steht, bereits nachgefüllt?
        if (s.builtFobs.some((f) => f.store[k] > RETREAT_MIN && dist(f.x, f.y, u.x, u.y) <= DEF_RANGE)) continue;
        const lorry = s.trucks.find((tr) => tr.cargo[k] > RETREAT_MIN && dist(tr.x, tr.y, u.x, u.y) <= BALANCE.logistics.truckSupplyRange);
        if (lorry) continue;
        let best = null;
        let bd = Infinity;
        for (const f of s.builtFobs) {
          const d = dist(f.x, f.y, u.x, u.y) + (f.store[k] >= RETREAT_AMPLE ? 0 : RETREAT_EMPTY_PEN);
          if (d < bd) {
            bd = d;
            best = { key: `f${f.id}`, x: f.x, y: f.y, fob: f };
          }
        }
        for (const tr of supplyTrucks) {
          if (tr.cargo[k] < RETREAT_AMPLE) continue;
          const d = dist(tr.x, tr.y, u.x, u.y);
          if (d < bd) {
            bd = d;
            best = { key: `t${tr.id}`, x: tr.x, y: tr.y, fob: null };
          }
        }
        if (!best) continue;
        if (!groups.has(best.key)) groups.set(best.key, { ...best, ids: [] });
        groups.get(best.key).ids.push(u.id);
      }
      for (const gr of groups.values()) {
        const p = gr.fob ? this.freeNear(gr.x + (this.rng.next() - 0.5) * RETREAT_SPREAD, gr.y + RETREAT_OFFSET) : { x: gr.x, y: gr.y };
        g.issue(t, { type: 'move', ids: gr.ids, x: p.x, y: p.y, ...(gr.ids.length >= 2 ? { formation: 'column' } : {}) });
      }
    }

    // 2. HP-Rückzug: teure Fahrzeuge (Bergepanzer / Fabrikhalle / FOB) und verwundete Infanterie (Sanitäter / Krankenhaus)
    const recoveries = s.units.filter((u) => u.type === 'recovery' && !u.house);
    const medics = s.units.filter((u) => u.type === 'medic' && !u.house);
    const { factories, hospitals } = cityCareBuildings(g, t);
    const vehTargets = recoveries.length || factories.length ? [...recoveries, ...factories] : s.builtFobs;
    const infTargets = [...medics, ...hospitals];
    const pickTarget = (u, list) => {
      let best = null;
      let bd = Infinity;
      for (const trg of list) {
        const d = dist(u.x, u.y, trg.x, trg.y);
        if (d < bd) {
          bd = d;
          best = trg;
        }
      }
      return best;
    };
    const sendRepair = (u, dest) => {
      if (u.fireTarget) g.issue(t, { type: 'mortarTarget', ids: [u.id] });
      // Fabrikhalle mit Werkstatt (Paket „Werkstatt“): auf einen freien Reparaturplatz fahren, dort geht es schneller
      if (dest.type === 'city' && !u.def.air && u.def.armor !== 'inf') {
        if (atWorkshop(g, dest, u)) {
          if (u.order.type === 'attack' || u.order.type === 'attackMove') g.issue(t, { type: 'stop', ids: [u.id] });
          return;
        }
        if (freeBays(g, dest) > 0 && g.issue(t, { type: 'workshop', ids: [u.id], buildingId: dest.id }).ok) return;
      }
      const near = dist(u.x, u.y, dest.x, dest.y) <= RETREAT_REPAIR_NEAR;
      if (near) {
        if (u.order.type === 'attack' || u.order.type === 'attackMove') g.issue(t, { type: 'stop', ids: [u.id] });
        return;
      }
      if (u.order.type === 'move' && dist(u.order.x, u.order.y, dest.x, dest.y) <= RETREAT_REPAIR_NEAR) return;
      const p = this.freeNear(dest.x, dest.y);
      g.issue(t, { type: 'move', ids: [u.id], x: p.x, y: p.y });
    };

    if (vehTargets.length) {
      for (const u of [...s.combat, ...s.artillery]) {
        if (u.house || this.inTransport(u) || !RETREAT_HP_VEH.includes(u.type)) continue;
        if (u.hp / u.maxHp < RETREAT_HP) this.hpRetreat.add(u.id);
        if (!this.hpRetreat.has(u.id)) continue;
        const dest = pickTarget(u, vehTargets);
        if (dest) sendRepair(u, dest);
      }
    }
    if (infTargets.length) {
      for (const u of s.combat) {
        if (u.house || this.inTransport(u) || u.def.armor !== 'inf' || u.def.hero) continue;
        if (u.hp / u.maxHp < RETREAT_INF_HP) this.hpRetreat.add(u.id);
        if (!this.hpRetreat.has(u.id)) continue;
        const dest = pickTarget(u, infTargets);
        if (dest) sendRepair(u, dest);
      }
    }
  },

  /**
   * Gruppen-Rückzug: Steht eine Gruppe im Feuer und ist die sichtbare Gegnerschaft dort mindestens FALLBACK_ODDS-mal so viel
   * wert, zieht die ganze Gruppe geschlossen Richtung Basis ab, statt einzeln zu fallen. Danach sperrt FALLBACK_HOLD die
   * Angriffsbefehle (army), damit sie sich sammelt und Nachschub dazustößt. Nicht bei Angriff auf die Basis.
   */
  fallBack(s) {
    const g = this.game;
    if (!this.cfg.fallback || s.alarm || !s.home || g.time < this.fallbackUntil || s.enemies.length < FALLBACK_MIN_FOES) return;
    const value = (u) => UNITS[u.type].cost.money || 0;
    const foes = s.enemies.filter((e) => e.def.range > 0);
    for (const u of s.combat) {
      if (u.order.type === 'move' || u.def.air) continue;
      const near = foes.filter((e) => dist(e.x, e.y, u.x, u.y) <= THREAT_RANGE);
      if (near.length < FALLBACK_MIN_FOES) continue;
      const cx = near.reduce((a, e) => a + e.x, 0) / near.length;
      const cy = near.reduce((a, e) => a + e.y, 0) / near.length;
      const mine = s.combat.filter((m) => !m.def.air && dist(m.x, m.y, cx, cy) <= THREAT_RANGE + FALLBACK_GROUP_EXTRA);
      const foeValue = near.reduce((a, e) => a + value(e), 0);
      const myValue = mine.reduce((a, m) => a + value(m), 0);
      if (foeValue < FALLBACK_ODDS * myValue) continue;
      const v = unitVec(s.ax - cx, s.ay - cy);
      const p = this.freeNear(cx + v.x * FALLBACK_DIST, cy + v.y * FALLBACK_DIST);
      g.issue(this.team, { type: 'move', ids: mine.map((m) => m.id), x: p.x, y: p.y, ...(mine.length >= 2 ? { formation: 'column' } : {}) });
      this.fallbackUntil = g.time + FALLBACK_HOLD;
      if (this.raid) this.raid = null;
      this.popSmoke(mine);
      return;
    }
  },

  /**
   * Zündet Nebelwerfer (Forschung log5) für bereite Bodenfahrzeuge (SMOKE_VEH_TYPES) und fliegende Hubschrauber aus `units`,
   * schwerstbeschädigte zuerst; meidet überlappende eigene Nebelwolken innerhalb RESEARCH.smoke.r.
   */
  popSmoke(units) {
    const g = this.game;
    const t = this.team;
    if (this.difficulty === 'easy' || !hasUnlock(g, t, 'smoke')) return 0;
    const r = RESEARCH.smoke.r;
    const popped = [];
    const covered = (x, y) =>
      (g.smokes ?? []).some((sm) => sm.team === t && sm.until > g.time && dist(sm.x, sm.y, x, y) <= r) ||
      popped.some((p) => dist(p.x, p.y, x, y) <= r);
    const list = units
      .filter((u) => u.alive && !(u.abilityCd > 0) && (SMOKE_VEH_TYPES.includes(u.type) || (u.def.air && !u.def.jet && u.heli?.phase !== 'landed')))
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.id - b.id);
    let count = 0;
    for (const u of list) {
      if (covered(u.x, u.y)) continue;
      if (g.issue(t, { type: 'smoke', ids: [u.id] }).ok) {
        popped.push({ x: u.x, y: u.y });
        count++;
      }
    }
    return count;
  },

  /**
   * Forschungs-Fähigkeiten (Paket „KI-Fähigkeiten“, Normal und Schwer):
   * 1. Nebelwerfer (log5): Bodenfahrzeuge (SMOKE_VEH_TYPES) und fliegende Hubschrauber werfen Nebel bei aktivem Beschuss
   *    (u.lastHitTime > g.time - SMOKE_HIT_WINDOW) unter SMOKE_HP, im Rückzug (fallbackUntil) unter Beschuss oder im Nahkontakt
   *    mit schwerem gegnerischem Feuer (mindestens SMOKE_HEAVY_FOES bewaffnete Gegner innerhalb SMOKE_CLOSE_R).
   * 2. Minenleger (log7): untätige Baufahrzeuge nahe einer vorderen FOB (ENG_MINE_FOB_R) oder einer Straßenzufahrt Richtung
   *    Zone/Gegner (ENG_MINE_ROAD_R, abseits Hauptstadt/Korridor) legen Forschungs-Minen bis RESEARCH.mine.max.
   */
  useAbilities(s) {
    const g = this.game;
    const t = this.team;
    if (this.difficulty === 'easy') return;
    if (hasUnlock(g, t, 'smoke')) {
      const armedFoes = s.enemies.filter((e) => e.def.range > 0);
      const retreating = g.time < this.fallbackUntil;
      const needSmoke = s.units.filter((u) => {
        if (u.abilityCd > 0) return false;
        const okType = SMOKE_VEH_TYPES.includes(u.type) || (u.def.air && !u.def.jet && u.heli?.phase !== 'landed');
        if (!okType) return false;
        const takingFire = u.lastHitTime > g.time - SMOKE_HIT_WINDOW;
        if (takingFire && (u.hp < u.maxHp * SMOKE_HP || retreating)) return true;
        const closeFoes = armedFoes.filter((e) => dist(e.x, e.y, u.x, u.y) <= SMOKE_CLOSE_R).length;
        return closeFoes >= SMOKE_HEAVY_FOES;
      });
      if (needSmoke.length) this.popSmoke(needSmoke);
    }
    if (hasUnlock(g, t, 'mines')) {
      const maxMines = RESEARCH.mine.max;
      let active = (g.mines ?? []).filter((m) => m.team === t).length;
      if (active >= maxMines) return;
      const frontFobs = s.builtFobs.filter((f) => !f.main);
      const dropped = [];
      const tooClose = (x, y) =>
        (g.mines ?? []).some((m) => m.team === t && dist(m.x, m.y, x, y) < ENG_MINE_SPACE) ||
        dropped.some((p) => dist(p.x, p.y, x, y) < ENG_MINE_SPACE);
      for (const u of s.engineers) {
        if (active >= maxMines) break;
        if (u.order.type !== 'idle' || u.abilityCd > 0) continue;
        if (this.inCorridor(u.x, u.y)) continue;
        if (s.home && dist(u.x, u.y, s.home.x, s.home.y) < ENG_MINE_HOME_CLEAR) continue;
        if (tooClose(u.x, u.y)) continue;
        const nearFrontFob = frontFobs.some((f) => dist(u.x, u.y, f.x, f.y) <= ENG_MINE_FOB_R);
        const forward = (u.x - s.ax) * s.dir.x + (u.y - s.ay) * s.dir.y > 0;
        const nearRoad = forward && !!nearestRoad(g, u.x, u.y, ENG_MINE_ROAD_R);
        if (!nearFrontFob && !nearRoad) continue;
        if (!this.once(`engMine${u.id}`, ENG_MINE_EVERY)) continue;
        if (g.issue(t, { type: 'mine', ids: [u.id] }).ok) {
          dropped.push({ x: u.x, y: u.y });
          active++;
        }
      }
    }
  },

  ...artilleryMethods,

  // ---- Armee -----------------------------------------------------------------------

  /** Sammelpunkte setzen (Produktionsgebäude), neu nur wenn sich der Sammelpunkt deutlich verschoben hat. */
  rally(s) {
    if (!s.home) return;
    const gp = this.gatherPoint(s);
    for (const b of s.producers) {
      if (!b.built || !b.produces.length) continue;
      const prev = this.rallyAt.get(b.id);
      if (prev && dist(prev.x, prev.y, gp.x, gp.y) < RALLY_MOVE) continue;
      this.rallyAt.set(b.id, gp);
      this.game.issue(this.team, { type: 'rally', buildingId: b.id, x: gp.x, y: gp.y });
    }
  },

  ...scoutsMethods,

  /**
   * Pioniere (Paket K4, nicht auf Leicht): ab SAPPER_ARMY Kampfeinheiten bildet die KI in der Kaserne höchstens SAPPER_MAX Pioniere aus,
   * nur mit SAPPER_MONEY Geld danach. Die Hauptstadt bildet keine aus (nur Kaserne, pickProducer).
   */
  sappers(s) {
    const g = this.game;
    const t = this.team;
    if (!this.cfg.mines || this.saveForJet || this.saveForGunship || this.cityMem.airportSave || s.combat.length < SAPPER_ARMY) return;
    const have = s.units.filter((u) => u.type === 'sapper').length;
    if (have + this.queued(s, 'sapper') >= SAPPER_MAX || g.teams[t].res.money < UNITS.sapper.cost.money + SAPPER_MONEY) return;
    const b = this.pickProducer(s, 'sapper', BALANCE.queueMax - 1, false);
    if (b) this.trainNow(b, 'sapper');
  },

  /** Anzahl aktiver Pionier-Minen eines Pioniers. */
  sapperMines(u) {
    let n = 0;
    for (const m of this.game.sapperMines ?? []) if (m.owner === u.id) n++;
    return n;
  },

  /**
   * IDs der Pioniere, die nicht in Frontalwellen, Häuserbesetzung, Haussturm oder Kistensuche gehen (Paket „KI-Pioniere reparieren“):
   * Pioniere mit freien Minenplätzen (< maxMines), Pioniere beim Räumen einer Mine und mindestens ein Reserve-Pionier (niedrigste ID)
   * für Pionieraufgaben (Minenräumen, Nachlegen).
   */
  sapperHold(s) {
    if (!this.cfg.mines) return new Set();
    const g = this.game;
    const t = this.team;
    const clearR = BALANCE.sapper.clearRange;
    const hostile = (g.sapperMines ?? []).filter((m) => m.team !== t);
    const sappers = s.units.filter((u) => u.type === 'sapper' && !u.house).sort((a, b) => a.id - b.id);
    const hold = new Set();
    for (const u of sappers) {
      const clearing = hostile.some((m) => dist(u.x, u.y, m.x, m.y) <= clearR);
      if (this.sapperMines(u) < BALANCE.sapper.maxMines || clearing || hold.size === 0) hold.add(u.id);
    }
    return hold;
  },

  /**
   * Minenräumen (Paket „KI-Pioniere reparieren“): sind gegnerische Pionier-Minen sichtbar (mineVisible) und stehen keine sichtbaren
   * gegnerischen Kampfeinheiten im Umkreis MINE_SWEEP_SAFE, schickt die KI einen untätigen Pionier (!u.house) bis in clearRange px,
   * damit er sie räumt. Pioniere, die bereits in clearRange einer Mine stehen, bleiben dort stehen.
   */
  minesweep(s) {
    const g = this.game;
    const t = this.team;
    if (!this.cfg.mines || !g.sapperMines?.length) return;
    const clearR = BALANCE.sapper.clearRange;
    const hostile = g.sapperMines.filter((m) => m.team !== t && mineVisible(g, t, m));
    if (!hostile.length) return;
    const foes = s.enemies.filter((e) => !e.def.air && e.def.range > 0);
    const safe = hostile.filter((m) => !foes.some((e) => dist(e.x, e.y, m.x, m.y) <= MINE_SWEEP_SAFE));
    if (!safe.length) return;
    const allSappers = s.units.filter((u) => u.type === 'sapper' && !u.house).sort((a, b) => a.id - b.id);
    if (!allSappers.length) return;
    const claimed = new Set();
    for (const u of allSappers) {
      for (const m of safe) {
        if (dist(u.x, u.y, m.x, m.y) <= clearR || (u.order.type === 'move' && dist(u.order.x, u.order.y, m.x, m.y) <= clearR)) {
          claimed.add(m);
        }
      }
    }
    for (const u of allSappers) {
      if (u.order.type !== 'idle') continue;
      if (hostile.some((m) => dist(u.x, u.y, m.x, m.y) <= clearR)) continue; // räumt bereits
      let best = null;
      let bd = Infinity;
      for (const m of safe) {
        if (claimed.has(m)) continue;
        const d = dist(u.x, u.y, m.x, m.y);
        if (d < bd) {
          bd = d;
          best = m;
        }
      }
      if (!best || !this.once(`sweep${u.id}`, MINE_SWEEP_EVERY)) continue;
      claimed.add(best);
      const p = this.freeNear(best.x, best.y);
      g.issue(t, { type: 'move', ids: [u.id], x: p.x, y: p.y });
    }
  },

  /**
   * Minen legen (Paket K4, repariert in „KI-Pioniere reparieren“): jeder bereite, nicht einquartierte Pionier (!u.house, Befehl idle,
   * nicht beim Räumen, weniger als BALANCE.sapper.maxMines Minen) bekommt alle MINE_EVERY s einen Befehl layMine auf eine zahlbare Stelle
   * im Bauradius der vordersten versorgten FOB Richtung Zone/Gegner.
   */
  minelay(s) {
    const g = this.game;
    const t = this.team;
    if (!this.cfg.mines || !s.zone) return;
    const cost = BALANCE.sapper.mineCost;
    const fobs = s.builtFobs
      .filter((f) => g.payerFor(t, f.x, f.y, cost))
      .sort((a, b) => dist(a.x, a.y, s.zone.x, s.zone.y) - dist(b.x, b.y, s.zone.x, s.zone.y) || a.id - b.id);
    const front = fobs[0] ?? (s.home && g.payerFor(t, s.home.x, s.home.y, cost) ? s.home : null);
    if (!front) return;
    const clearR = BALANCE.sapper.clearRange;
    const hostile = (g.sapperMines ?? []).filter((m) => m.team !== t);
    const sappers = s.units
      .filter((u) => u.type === 'sapper' && !u.house && u.order.type === 'idle' && !hostile.some((m) => dist(u.x, u.y, m.x, m.y) <= clearR))
      .sort((a, b) => a.id - b.id);
    for (const u of sappers) {
      if (this.sapperMines(u) >= BALANCE.sapper.maxMines || !this.once(`mine${u.id}`, MINE_EVERY)) continue;
      const p = this.minePoint(s, front);
      if (p) g.issue(t, { type: 'layMine', ids: [u.id], x: p.x, y: p.y });
    }
  },

  /**
   * Zufallspunkt (g.rng, MINE_TRIES Versuche) im Bauradius der vordersten FOB (DEF_RANGE × MINE_FROM..MINE_TO) Richtung Zone bzw.
   * gegnerischer Start (falls die FOB selbst in der Zone steht). Straßen und Feldwege (MINE_ROAD) haben Vorrang; nur begehbare Stellen
   * abseits eigener Gebäude (MINE_BLDG) und eigener Minen, die von einem FOB-Lager bezahlt werden können (payerFor). null, wenn nichts passt.
   */
  minePoint(s, front) {
    const g = this.game;
    const z = s.zone;
    const rng = g.rng;
    const cost = BALANCE.sapper.mineCost;
    const minSpace = BALANCE.sapper.mineTrigger * 2;
    const goal = dist(front.x, front.y, z.x, z.y) > DEF_RANGE * MINE_FROM ? z : g.foeSpawn(this.team);
    const v = unitVec(goal.x - front.x, goal.y - front.y);
    const px = -v.y;
    const py = v.x;
    let fallback = null;
    for (let k = 0; k < MINE_TRIES; k++) {
      const r = (MINE_FROM + (MINE_TO - MINE_FROM) * rng.next()) * DEF_RANGE;
      const off = (rng.next() * 2 - 1) * MINE_SPREAD;
      const x = front.x + v.x * r + px * off;
      const y = front.y + v.y * r + py * off;
      const road = nearestRoad(g, x, y);
      const q = road ? this.freeNear(road.x, road.y) : this.freeNear(x, y);
      if (s.own.some((b) => dist(b.x, b.y, q.x, q.y) <= MINE_BLDG)) continue;
      if ((g.sapperMines ?? []).some((m) => m.team === this.team && dist(m.x, m.y, q.x, q.y) <= minSpace)) continue;
      if (!g.payerFor(this.team, q.x, q.y, cost)) continue;
      if (road) return q;
      fallback ??= q;
    }
    return fallback;
  },

  /** Merkt sich gesehene gegnerische FOBs (Standort bleibt bekannt, bis man ihn einsieht und dort nichts mehr steht). */
  rememberFobs() {
    const g = this.game;
    for (const [id, b] of this.seenFobs) if (!b.alive) this.seenFobs.delete(id); // zerstört (auch ungesehen)
    for (const b of g.buildings) {
      if (b.team === this.team || b.type !== 'fob') continue;
      const seen = g.isVisible(this.team, b.x, b.y);
      if (seen && b.alive) this.seenFobs.set(b.id, b);
    }
  },

  /** Laufender Überfall: gefallene Räuber austragen; ist das Ziel zerstört/eingenommen oder niemand mehr übrig, endet er (Überlebende rücken ein). */
  updateRaid(s) {
    const r = this.raid;
    if (!r) return;
    for (const id of [...r.ids]) if (!s.combat.some((u) => u.id === id)) r.ids.delete(id);
    if (!r.ids.size) {
      this.raid = null;
      return;
    }
    if (r.flagId != null) {
      const f = this.game.conquest?.flags[r.flagId];
      if (!f || f.owner === this.team) this.raid = null;
      return;
    }
    const target = this.game.getEntity(r.targetId) ?? this.game.buildings.find((b) => b.id === r.targetId);
    if (!target || !target.alive) {
      this.raid = null;
      return;
    }
    // Gemerkte FOBs gehen vor (Rang 1 in pickRaidTarget): Läuft der Überfall auf ein nachrangiges Ziel (Stadtrand, Außen-FOB) und
    // taugt inzwischen eine gemerkte FOB, endet er, damit der nächste Überfall sie angreift (sonst hängt er an einem zähen Stadtbau).
    if (!this.seenFobs.has(r.targetId) && [...this.seenFobs.values()].some((b) => raidableFob(this, s, b))) this.raid = null;
  },

  /** Kontextabhängige Formation (column / wedge / line). */
  pickFormation(s, units, tx, ty, { context = 'wave', defended = false, enemies = [] } = {}) {
    if (context === 'transit') return 'column';
    if (context === 'perimeter') return 'line';
    const c = centroid(units);
    if (!defended && !enemies.length && dist(c.x, c.y, tx, ty) >= FORM_COLUMN_DIST) return 'column';
    if (enemies.length >= FORM_LINE_FOES && knownDefenses(this, tx, ty, FLANK_DEF_R) === 0) {
      const ec = centroid(enemies);
      const spread = enemies.reduce((a, e) => a + dist(e.x, e.y, ec.x, ec.y), 0) / enemies.length;
      const hasArty = s.enemies.some((e) => e.def.indirect && dist(e.x, e.y, tx, ty) <= FLANK_ARTY_R);
      if (spread >= FORM_LINE_SPREAD || hasArty) return 'line';
    }
    return 'wedge';
  },

  /** Welle mit kontextabhängiger Formation, mechanisierter Infanterie und koordiniertem Zangenmanöver (Normal & Schwer). */
  launchWave(s, units, tx, ty, opts = {}) {
    const g = this.game;
    const t = this.team;
    const rest = this.mechanizeWave(s, units, tx, ty);
    if (!rest.length) return false;
    const form = this.pickFormation(s, rest, tx, ty, { context: 'wave', ...opts });
    if (this.cfg.scout && opts.canFlank !== false && rest.length >= FLANK_WAVE_MIN) {
      const mobile = rest.filter((u) => FLANK_TYPES.includes(u.type)).sort((a, b) => b.def.speed - a.def.speed || a.id - b.id);
      const maxFlank = Math.min(mobile.length, rest.length - FLANK_MAIN_MIN);
      const n = Math.min(maxFlank, Math.max(FLANK_MOBILE_MIN, Math.round(rest.length * FLANK_SHARE)));
      if (mobile.length >= FLANK_MOBILE_MIN && n >= FLANK_MOBILE_MIN) {
        const flankers = mobile.slice(0, n);
        const c = centroid(flankers);
        const wp = flankWaypoint(this, c.x, c.y, tx, ty);
        if (wp) {
          const flankIds = flankers.map((u) => u.id);
          const flankSet = new Set(flankIds);
          const mainIds = rest.filter((u) => !flankSet.has(u.id)).map((u) => u.id);
          g.issue(t, { type: 'attackMove', ids: mainIds, x: tx, y: ty, ...(mainIds.length >= 2 ? { formation: form } : {}) });
          issueFlankOrder(this, flankIds, wp, flankStrikePoint(this, s, wp, tx, ty));
          return true;
        }
      }
    }
    const ids = rest.map((u) => u.id);
    g.issue(t, { type: 'attackMove', ids, x: tx, y: ty, ...(ids.length >= 2 ? { formation: form } : {}) });
    return false;
  },

  /** Flanken-Überfall gegen ungedeckte gegnerische FOBs oder Stadtränder (Klassisch & Eroberung, schnelle Fahrzeuge zuerst). */
  startRaid(s, go) {
    if ((!this.cfg.raid && !this.cfg.scout) || this.raid) return go;
    const hard = !!this.cfg.raid;
    const minU = hard ? RAID_MIN : RAID_MIN_NORMAL;
    if (go.length < minU) return go;
    const target = pickRaidTarget(this, s, go);
    if (!target || !this.once('raid', hard ? RAID_EVERY : RAID_EVERY_NORMAL)) return go;
    const share = hard ? RAID_SHARE : RAID_SHARE_NORMAL;
    const n = Math.min(go.length - RAID_KEEP_MIN, Math.max(RAID_SIZE_MIN, Math.floor(go.length * share)));
    if (n < RAID_SIZE_MIN) return go;
    const raiders = mobileSort(go).slice(0, n);
    const allIds = raiders.map((u) => u.id);
    const foot = this.mechanizeWave(s, raiders, target.x, target.y);
    if (foot.length) {
      const ids = foot.map((u) => u.id);
      const c = centroid(foot);
      const wp = flankWaypoint(this, c.x, c.y, target.x, target.y);
      if (wp) issueFlankOrder(this, ids, wp, target);
      else this.game.issue(this.team, { type: 'attackMove', ids, x: target.x, y: target.y, ...(ids.length >= 2 ? { formation: 'column' } : {}) });
    }
    this.raid = target.flagId != null ? { ids: new Set(allIds), flagId: target.flagId } : { ids: new Set(allIds), targetId: target.id };
    return go.filter((u) => !this.raid.ids.has(u.id));
  },

  ...housefightMethods,

  ...microMethods,

  /** Geforderte Stärke (Geldwert) der nächsten Welle; inside = sichtbare Gegner in der Zone. */
  waveNeed(inside) {
    const g = this.game;
    const t = this.team;
    const z = g.zone;
    let need = this.cfg.attackStrength;
    if (z.owner >= 0 && z.owner !== t && z.counts[z.owner] > 0) {
      // Gegner hält die Zone: Gegenangriff schon ab 1,2× seiner Besatzung (Zonengeld ist sein Vorteil).
      // Besitz und Anzahl in der Zone sind öffentlich; die Stärke wird mit dem mittleren Einheitenwert geschätzt.
      // Welle bündeln: nie schwächer losziehen als 1,2× die Besatzung (kleine Gruppen würden nur verheizt).
      // Schätzung: sind fast alle Besatzer sichtbar (Späher), zählt ihr echter Wert, sonst Anzahl × Mittelwert.
      const seen = inside.filter((e) => e.team === z.owner);
      const seenValue = seen.reduce((sum, e) => sum + (UNITS[e.type].cost.money || 0), 0);
      const threat = seen.length >= WAVE_SEEN_SHARE * z.counts[z.owner] ? seenValue : z.counts[z.owner] * THREAT_PER_UNIT;
      need = Math.max(need, WAVE_ODDS * threat);
    }
    // Geduld: je länger keine Welle losging, desto weniger Stärke braucht die nächste (nie unter 60 %).
    need *= Math.max(WAVE_MIN, 1 - (g.time - this.lastWave) / WAVE_PATIENCE);
    return need;
  },

  /** Klassische Armee: Reserve, Angriffswellen und Verteilung in der Zone. */
  army(s) {
    const g = this.game;
    const t = this.team;
    const z = s.zone;
    const hot = !g.conquest && g.hot ? g.hot : null;
    this.rememberFobs();
    this.updateRaid(s);
    if (g.time < this.fallbackUntil) return; // Rückzug läuft: erst sammeln
    const raiding = this.raid ? this.raid.ids : null;
    const crew = this.crewHold(s); // Schützen für leere Türme bleiben zurück (Paket „Turmbesatzung“)
    const sap = this.sapperHold(s); // Pioniere im Minen-/Räumdienst bleiben aus Frontalwellen heraus
    const idle = s.combat.filter((u) => u.order.type === 'idle' && !this.dryKind(u) && !u.def.prone && (s.alarm || !this.hpRetreat.has(u.id)) && !this.inTransport(u) && !(raiding && raiding.has(u.id)) && !crew.has(u.id) && !sap.has(u.id));
    if (!idle.length) return;
    const inZone = (u) => dist(u.x, u.y, z.x, z.y) <= z.r;
    const inHot = (e) => !!hot && dist(e.x, e.y, hot.x, hot.y) <= hot.r;
    const hotSpot = hot
      ? (() => {
          const hg = this.highGround(hot.x, hot.y, hot.r * HOT_HIGH_SHARE);
          return this.freeNear(hg.x, hg.y);
        })()
      : null;
    const foeHot = !!hot && hot.owner >= 0 && hot.owner !== t;
    const ammoOk = true; // die Hauptstadt hat unendlich Munition

    // Gegner in der Zone (sichtbar): hält der Gegner die Hot Zone (oder kämpft darin), hat die Hot Zone Vorrang;
    // sonst Schwerpunkt der Gegner in der Zone, ohne sichtbare Gegner die Kuppe in der Hot Zone (Klassisch) bzw. das Zonenzentrum.
    const inside = s.enemies.filter((e) => dist(e.x, e.y, z.x, z.y) <= z.r);
    const inHotFoes = hot ? inside.filter(inHot) : [];
    let tx = hotSpot ? hotSpot.x : z.x;
    let ty = hotSpot ? hotSpot.y : z.y;
    if (foeHot) {
      if (inHotFoes.length) {
        tx = inHotFoes.reduce((a, e) => a + e.x, 0) / inHotFoes.length;
        ty = inHotFoes.reduce((a, e) => a + e.y, 0) / inHotFoes.length;
      }
      // sonst bleibt (tx, ty) auf hotSpot: Gegenstoß direkt in die vom Gegner gehaltene Hot Zone (auch im Nebel)
    } else if (inHotFoes.length) {
      tx = inHotFoes.reduce((a, e) => a + e.x, 0) / inHotFoes.length;
      ty = inHotFoes.reduce((a, e) => a + e.y, 0) / inHotFoes.length;
    } else if (inside.length) {
      tx = inside.reduce((a, e) => a + e.x, 0) / inside.length;
      ty = inside.reduce((a, e) => a + e.y, 0) / inside.length;
    }

    if (ammoOk) {
      // Nur wer noch nicht in der Zone steht, zählt zur Welle (sonst gehen Nachrücker einzeln los, weil die Zonenbesatzung mitzählt).
      const strength = idle.filter((u) => !inZone(u)).reduce((sum, u) => sum + (UNITS[u.type].cost.money || 0), 0);
      const need = this.waveNeed(inside);
      const ready = strength >= need || (z.owner === -1 && strength >= WAVE_NEUTRAL * need);
      if (ready) {
        let go = idle.filter((u) => !inZone(u));
        // Reserve: die Einheiten nahe der Hauptstadt bleiben zur Verteidigung zurück (die große Startarmee rückt trotzdem aus)
        if (s.home && go.length >= RESERVE_FROM) {
          go.sort((a, b) => dist(a.x, a.y, s.ax, s.ay) - dist(b.x, b.y, s.ax, s.ay));
          go = go.slice(Math.ceil(go.length * RESERVE));
        }
        if (go.length) {
          this.launchWave(s, go, tx, ty, { defended: (z.owner >= 0 && z.owner !== t) || foeHot || inside.length > 0, enemies: inHotFoes.length ? inHotFoes : inside });
          this.lastWave = g.time;
        }
      }
    }

    // Zählt eigene Kampfeinheiten, die bereits sicher in der Hot Zone stehen oder dorthin unterwegs sind
    const hotAssigned = () =>
      s.combat.filter(
        (u) =>
          !u.house &&
          (dist(u.x, u.y, hot.x, hot.y) <= hot.r * HOT_INSIDE_SHARE ||
            ((u.order.type === 'attackMove' || u.order.type === 'move') && dist(u.order.x, u.order.y, hot.x, hot.y) <= hot.r)),
      ).length;

    if (inside.length) {
      if (!ammoOk) return;
      // Gegner in der Zone, eigene Einheit ohne Feindkontakt: auf die Gegner zu, sonst stehen beide Seiten
      // außer Sichtweite und das Gefecht kommt nie zustande.
      let lone = idle.filter((u) => inZone(u) && !u.house && !inside.some((e) => dist(e.x, e.y, u.x, u.y) < LONE_CONTACT));
      // Sind Gegner in der Zone verstreut (außerhalb der Hot Zone) und die Hot Zone unbesetzt, hält ein Teil die Kuppe in der Hot Zone
      if (hot && !foeHot && !inHotFoes.length && lone.length >= HOT_HOLD_MIN) {
        const ec = centroid(inside);
        const spread = inside.reduce((a, e) => a + dist(e.x, e.y, ec.x, ec.y), 0) / inside.length;
        const scattered = inside.length <= HOT_SCATTER_FOES || spread >= HOT_SCATTER_DIST;
        if (scattered) {
          const want = Math.max(HOT_HOLD_MIN, Math.round(lone.length * HOT_HOLD_SHARE));
          const need = want - hotAssigned();
          if (need > 0 && this.once('hotHold', HOT_HOLD_EVERY)) {
            const pick = lone
              .filter((u) => dist(u.x, u.y, hot.x, hot.y) > hot.r * HOT_INSIDE_SHARE)
              .sort((a, b) => dist(a.x, a.y, hotSpot.x, hotSpot.y) - dist(b.x, b.y, hotSpot.x, hotSpot.y) || a.id - b.id)
              .slice(0, need);
            if (pick.length) {
              const hotIds = pick.map((u) => u.id);
              const hotSet = new Set(hotIds);
              g.issue(t, { type: 'attackMove', ids: hotIds, x: hotSpot.x, y: hotSpot.y, ...(hotIds.length >= 2 ? { formation: 'line' } : {}) });
              lone = lone.filter((u) => !hotSet.has(u.id));
            }
          }
        }
      }
      const loneIds = lone.map((u) => u.id);
      if (loneIds.length) g.issue(t, { type: 'attackMove', ids: loneIds, x: tx, y: ty, ...(loneIds.length >= 2 ? { formation: 'line' } : {}) });
      return;
    }

    // Gegner hält die Hot Zone (im Nebel ohne sichtbare Gegner in der Zone): freie Zonenverteidiger rücken sofort in die Hot Zone vor
    const garrison = idle.filter((u) => inZone(u) && !u.house);
    if (foeHot) {
      const push = garrison.filter((u) => !inHot(u)).map((u) => u.id);
      if (push.length) g.issue(t, { type: 'attackMove', ids: push, x: hotSpot.x, y: hotSpot.y, ...(push.length >= 2 ? { formation: 'line' } : {}) });
      return;
    }

    // Zone ist gegnerfrei: ein Teil der Besatzung überfällt eine gemerkte gegnerische FOB abseits der Zone (wer in einem Haus sitzt, bleibt).
    const left = this.startRaid(s, garrison);
    if (left.length < garrison.length) return;

    // Zone ist gegnerfrei (Klassisch): ein Teil der freien Zonenverteidiger hält die Kuppe in der Hot Zone (doppeltes Geld & Punkte)
    const sentToHot = new Set();
    if (hot && left.length) {
      const zoneTotal = s.combat.filter((u) => inZone(u) && !u.house).length;
      const want = Math.min(left.length + hotAssigned(), Math.max(HOT_HOLD_MIN, Math.round(zoneTotal * HOT_HOLD_SHARE)));
      const need = want - hotAssigned();
      if (need > 0 && this.once('hotHold', HOT_HOLD_EVERY)) {
        const pick = left
          .filter((u) => dist(u.x, u.y, hot.x, hot.y) > hot.r * HOT_INSIDE_SHARE)
          .sort((a, b) => dist(a.x, a.y, hotSpot.x, hotSpot.y) - dist(b.x, b.y, hotSpot.x, hotSpot.y) || a.id - b.id)
          .slice(0, need);
        if (pick.length) {
          const ids = pick.map((u) => u.id);
          g.issue(t, { type: 'attackMove', ids, x: hotSpot.x, y: hotSpot.y, ...(ids.length >= 2 ? { formation: 'line' } : {}) });
          for (const id of ids) sentToHot.add(id);
        }
      }
    }

    const clumped = idle.filter((u) => !u.house && !sentToHot.has(u.id) && !inHot(u) && dist(u.x, u.y, z.x, z.y) < CLUMP_DIST);
    if (clumped.length >= CLUMP_MIN) {
      const groups = CLUMP_GROUPS;
      const base = this.rng.next() * TWO_PI;
      for (let i = 0; i < groups; i++) {
        const ids = clumped.filter((_, k) => k % groups === i).map((u) => u.id);
        if (!ids.length) continue;
        const a = base + (i * TWO_PI) / groups;
        const p = this.highGround(z.x + Math.cos(a) * CLUMP_RING, z.y + Math.sin(a) * CLUMP_RING, CLUMP_HIGH_R); // Kuppen bevorzugt
        g.issue(t, { type: 'attackMove', ids, x: p.x, y: p.y, ...(ids.length >= 2 ? { formation: 'line' } : {}) });
      }
    }
  },
};
