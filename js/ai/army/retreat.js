// Kampf-KI: Rückzug, Versorgung und Forschungsfähigkeiten.
import { KINDS } from '../../data/citykinds.js';
import { BALANCE } from '../../data/balance.js';
import { RESEARCH } from '../../data/research.js';
import { UNITS } from '../../data/units.js';
import { hasUnlock } from '../../game/research.js';
import { freeBays, atWorkshop } from '../../game/workshop.js';
import {
  THREAT_RANGE, DRY, FALLBACK_ODDS, FALLBACK_MIN_FOES, FALLBACK_DIST, FALLBACK_HOLD, RETREAT_MIN, RETREAT_AMPLE,
  RETREAT_EMPTY_PEN, RETREAT_SPREAD, RETREAT_OFFSET, FALLBACK_GROUP_EXTRA, RETREAT_HP_VEH, RETREAT_HP,
  RETREAT_INF_HP, RETREAT_HP_BACK, RETREAT_REPAIR_NEAR, SMOKE_VEH_TYPES, SMOKE_HIT_WINDOW, SMOKE_HP, SMOKE_CLOSE_R,
  SMOKE_HEAVY_FOES, ENG_MINE_FOB_R, ENG_MINE_ROAD_R, ENG_MINE_HOME_CLEAR, ENG_MINE_SPACE, ENG_MINE_EVERY,
} from '../../data/ai.js';
import { DEF_RANGE, dist, unitVec } from './util.js';
import { nearestRoad } from './mines.js';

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

export const retreatMethods = {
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
};
