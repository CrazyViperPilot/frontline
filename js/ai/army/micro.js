// Kampf-KI: Scharfschützen, Fokusfeuer und Kommandeur.
import { rangeMul } from '../../game/research.js';
import {
  GATHER_DIST, CMD_BEHIND, CMD_DANGER, CMD_MOVE, CMD_FRONT, CMD_FIELD_MIN, FIELD_MUL, CMD_ARRIVED, CLUSTER_R,
  SNIPER_BEHIND, SNIPER_HIGH_R, SNIPER_NEAR, SNIPER_DANGER, SNIPER_RETREAT_STEP, SNIPER_EVERY, SNIPER_FLEE_EVERY,
  FOCUS_TYPES, FOCUS_EVERY, FOCUS_RANGE, FOCUS_MAX, FOCUS_HOUSE_RANGE, FOCUS_HOUSE_MAX, FOCUS_STRUCT_DMG,
} from '../../data/ai.js';
import { dist, unitVec, mainCluster } from './util.js';

/** Größter Gebäudeschaden (damage.struct) der Waffen einer Einheit. */
function antiStructDmg(u) {
  let max = 0;
  for (const w of u.def.weapons ?? []) {
    const d = w.damage?.struct ?? 0;
    if (d > max) max = d;
  }
  return max;
}

export const microMethods = {
  /**
   * Scharfschützen-Mikro (Paket „KI-Einheiten-Mikro“): Scharfschützen bleiben hinter der Frontlinie (SNIPER_BEHIND, bevorzugt auf
   * Kuppen im Umkreis SNIPER_HIGH_R), legen sich bei guter Schussweite oder untätig in Stellung hin (Befehl sniper, prone: true)
   * und weichen bei zu nahen gegnerischen Bodeneinheiten (< SNIPER_DANGER) Richtung eigener Basis aus.
   */
  sniperMicro(s) {
    const g = this.game;
    const t = this.team;
    const snipers = s.units.filter((u) => u.def.prone && !u.house);
    if (!snipers.length) return;
    const groundFoes = s.enemies.filter((e) => !e.def.air && !e.house);
    const anchor = this.artilleryAnchor(s);
    let overwatch;
    if (anchor) {
      const back = this.artilleryBackDir(s, anchor);
      const hg = this.highGround(anchor.x + back.x * SNIPER_BEHIND, anchor.y + back.y * SNIPER_BEHIND, SNIPER_HIGH_R);
      overwatch = this.freeNear(hg.x, hg.y);
    } else {
      overwatch = this.gatherPoint(s);
    }
    for (const u of snipers) {
      if (this.dryKind(u) || (!s.alarm && this.hpRetreat.has(u.id))) continue;
      const close = groundFoes.filter((e) => dist(e.x, e.y, u.x, u.y) < SNIPER_DANGER);
      if (close.length) {
        if (this.once(`sniperFlee${u.id}`, SNIPER_FLEE_EVERY)) {
          const tx = close.reduce((a, e) => a + e.x, 0) / close.length;
          const ty = close.reduce((a, e) => a + e.y, 0) / close.length;
          const away = unitVec(u.x - tx, u.y - ty);
          const home = unitVec(s.ax - u.x, s.ay - u.y);
          const dir = unitVec(away.x + home.x * 0.5, away.y + home.y * 0.5);
          const q = this.freeNear(u.x + dir.x * SNIPER_RETREAT_STEP, u.y + dir.y * SNIPER_RETREAT_STEP);
          g.issue(t, { type: 'move', ids: [u.id], x: q.x, y: q.y });
        }
        continue;
      }
      const maxR = u.def.range * rangeMul(g, u);
      if (groundFoes.some((e) => dist(e.x, e.y, u.x, u.y) <= maxR)) {
        if (!u.prone) g.issue(t, { type: 'sniper', ids: [u.id], prone: true });
        continue;
      }
      if (dist(u.x, u.y, overwatch.x, overwatch.y) <= SNIPER_NEAR) {
        if (!u.prone && u.order.type === 'idle') g.issue(t, { type: 'sniper', ids: [u.id], prone: true });
      } else if (u.order.type === 'idle' || (u.order.type === 'move' && dist(u.order.x, u.order.y, overwatch.x, overwatch.y) > SNIPER_NEAR)) {
        if (this.once(`sniperMove${u.id}`, SNIPER_EVERY)) {
          g.issue(t, { type: 'move', ids: [u.id], x: overwatch.x, y: overwatch.y });
        }
      }
    }
  },

  /**
   * Fokusfeuer (Paket „KI-Einheiten-Mikro“, Normal & Schwer):
   * 1. Sichtbare gegnerische Hochwertziele (FOCUS_TYPES: Kommandeur, FOB-Fahrzeug, Artillerie) erhalten gezielte attack-Befehle
   *    von einer kleinen Teilgruppe (höchstens FOCUS_MAX) naher untätiger oder vorrückender Einheiten.
   * 2. Sichtbare vom Gegner besetzte Häuser werden bevorzugt von Flammenwerfern und schweren Anti-Gebäude-Einheiten
   *    (damage.struct >= FOCUS_STRUCT_DMG, höchstens FOCUS_HOUSE_MAX) gezielt bekämpft.
   */
  focusFire(s) {
    if (!this.cfg.scout || !this.once('focus', FOCUS_EVERY)) return;
    const g = this.game;
    const t = this.team;
    const raiding = this.raid ? this.raid.ids : null;
    const sap = this.sapperHold(s);
    const pool = s.combat.filter(
      (u) =>
        !u.house &&
        !u.def.air &&
        !u.def.prone &&
        !this.dryKind(u) &&
        (s.alarm || !this.hpRetreat.has(u.id)) &&
        !this.inTransport(u) &&
        !sap.has(u.id) &&
        !(raiding && raiding.has(u.id)) &&
        (u.order.type === 'idle' || u.order.type === 'attackMove'),
    );
    if (!pool.length) return;
    const assigned = new Set();

    // 1. Hochwertziele: Kommandeur, FOB-Fahrzeug, Panzerhaubitze, Raketenwerfer
    const hvts = s.enemies
      .filter((e) => !e.def.air && !e.house && FOCUS_TYPES.includes(e.type))
      .sort((a, b) => FOCUS_TYPES.indexOf(a.type) - FOCUS_TYPES.indexOf(b.type) || a.id - b.id);
    for (const e of hvts) {
      const already = s.combat.filter((u) => u.order.type === 'attack' && u.order.targetId === e.id).length;
      const need = FOCUS_MAX - already;
      if (need <= 0) continue;
      const near = pool
        .filter(
          (u) =>
            !assigned.has(u.id) &&
            u.def.weapons?.some((w) => (w.damage?.[e.def.armor] ?? 0) > 0) &&
            dist(u.x, u.y, e.x, e.y) <= Math.max(FOCUS_RANGE, u.def.range * rangeMul(g, u)),
        )
        .sort((a, b) => dist(a.x, a.y, e.x, e.y) - dist(b.x, b.y, e.x, e.y) || a.id - b.id)
        .slice(0, need);
      if (!near.length) continue;
      const ids = near.map((u) => u.id);
      if (g.issue(t, { type: 'attack', ids, targetId: e.id }).ok) {
        for (const id of ids) assigned.add(id);
      }
    }

    // 2. Vom Gegner besetzte Häuser: Flammenwerfer zuerst, dann schwere Anti-Gebäude-Einheiten (z. B. Panzer)
    const foeHouses = (g.houses ?? [])
      .filter((h) => h.alive && h.team >= 0 && h.team !== t && h.occupants.length > 0 && g.sees(t, h))
      .sort((a, b) => b.occupants.length - a.occupants.length || a.id - b.id);
    for (const h of foeHouses) {
      const already = s.combat.filter((u) => u.order.type === 'attack' && u.order.targetId === h.id).length;
      const need = FOCUS_HOUSE_MAX - already;
      if (need <= 0) continue;
      const near = pool
        .filter((u) => {
          if (assigned.has(u.id)) return false;
          if (u.type !== 'flamer' && antiStructDmg(u) < FOCUS_STRUCT_DMG) return false;
          return dist(u.x, u.y, h.x, h.y) <= Math.max(FOCUS_HOUSE_RANGE, u.def.range * rangeMul(g, u));
        })
        .sort((a, b) => {
          const af = a.type === 'flamer' ? 0 : 1;
          const bf = b.type === 'flamer' ? 0 : 1;
          return af - bf || antiStructDmg(b) - antiStructDmg(a) || dist(a.x, a.y, h.x, h.y) - dist(b.x, b.y, h.x, h.y) || a.id - b.id;
        })
        .slice(0, need);
      if (!near.length) continue;
      const ids = near.map((u) => u.id);
      if (g.issue(t, { type: 'attack', ids, targetId: h.id }).ok) {
        for (const id of ids) assigned.add(id);
      }
    }
  },

  /**
   * Kommandeur hinter der Armee: CMD_BEHIND px hinter dem Schwerpunkt der größten Kampfgruppe draußen (mainCluster, Richtung
   * Hauptstadt), damit seine Aura wirkt, er selbst aber nicht in der ersten Reihe steht. Sichtbare Gegner nahe: zurück zur
   * Hauptstadt. Ohne Armee draußen wartet er am Sammelpunkt.
   */
  guardCommander(s) {
    const c = s.commander;
    if (!c || c.house || !s.home) return;
    const g = this.game;
    let goal;
    if (s.enemies.some((e) => !e.def.air && e.def.range > 0 && dist(e.x, e.y, c.x, c.y) < CMD_DANGER)) {
      goal = this.freeNear(s.ax + s.dir.x * CMD_FRONT, s.ay + s.dir.y * CMD_FRONT);
    } else {
      const field = s.combat.filter((u) => !u.def.air && !u.house && dist(u.x, u.y, s.ax, s.ay) > GATHER_DIST * FIELD_MUL);
      if (field.length >= CMD_FIELD_MIN) {
        const cl = g.conquest ? mainCluster(field, CLUSTER_R, c) : null;
        const cx = cl ? cl.x : field.reduce((a, u) => a + u.x, 0) / field.length;
        const cy = cl ? cl.y : field.reduce((a, u) => a + u.y, 0) / field.length;
        const v = unitVec(s.ax - cx, s.ay - cy);
        goal = this.freeNear(cx + v.x * CMD_BEHIND, cy + v.y * CMD_BEHIND);
      } else {
        goal = this.gatherPoint(s);
      }
    }
    if (dist(c.x, c.y, goal.x, goal.y) < CMD_MOVE * CMD_ARRIVED) return;
    if (c.order.type === 'move' && dist(c.order.x, c.order.y, goal.x, goal.y) < CMD_MOVE) return;
    g.issue(this.team, { type: 'move', ids: [c.id], x: goal.x, y: goal.y });
  },
};
