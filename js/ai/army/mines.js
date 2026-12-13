// Kampf-KI: Pioniere und Minen.
import { BALANCE } from '../../data/balance.js';
import { UNITS } from '../../data/units.js';
import { mineVisible } from '../../game/mines.js';
import {
  SAPPER_ARMY, SAPPER_MAX, SAPPER_MONEY, MINE_EVERY, MINE_FROM, MINE_TO, MINE_SPREAD, MINE_ROAD, MINE_BLDG,
  MINE_TRIES, MINE_SWEEP_EVERY, MINE_SWEEP_SAFE,
} from '../../data/ai.js';
import { DEF_RANGE, dist, unitVec } from './util.js';

/** Nächster Punkt auf einer Straße oder einem Feldweg der Karte (Projektion), höchstens maxDist px entfernt; sonst null. */
export function nearestRoad(game, x, y, maxDist = MINE_ROAD) {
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

export const minesMethods = {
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
};
