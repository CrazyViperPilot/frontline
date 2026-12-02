// Deckung der Armee-KI (Paket „Deckung“, erweitert in „KI-Phalanx und Feldstellungen“, PRD §10):
// 1. Untätige Infanterie im umkämpften Gebiet baut Sandsack-Stellungen (sandbag_nest) und an statischen Fronten kurze Sandsacklinien (sandbag) Richtung Feind.
// 2. Untätige Baufahrzeuge (Normal und Schwer, ohne offene Bau-/Brücken-/Schutt-Aufträge und bei BM-Überschuss der vorderen FOB) bauen
//    Hesco-/Jersey-Barrieren vor befestigten vorderen FOBs bzw. umkämpften Engpässen/Flaggen (ohne Basisausgang oder eigene Versorgungsstraßen zu sperren).
// Werte FIELD_*, COVER_*, ENG_FIELD_* und SANDBAG_LINE_* in js/data/ai.js. Methoden für AI.prototype.
import { BALANCE } from '../../data/balance.js';
import { PROPS } from '../../data/props.js';
import { KIND_ID } from '../../data/citykinds.js';
import {
  FIELD_EVERY,
  FIELD_MAX,
  FIELD_R,
  FIELD_AHEAD,
  FIELD_TRIES,
  FIELD_FAN,
  FIELD_FOE_R,
  COVER_EVERY,
  COVER_R,
  COVER_SEATS,
  COVER_SEAT_R,
  COVER_SEAT_OFF,
  ENG_FIELD_EVERY,
  ENG_FIELD_MAX,
  ENG_FIELD_LEN,
  ENG_FIELD_BM_MIN,
  ENG_FIELD_FOB_DIST,
  ENG_FIELD_CHOKE_DIST,
  ENG_FIELD_SPACE,
  ENG_FIELD_HOME_CLEAR,
  ENG_FIELD_ROAD_CLEAR,
  ENG_FIELD_SUPPLY_CLEAR,
  ENG_FIELD_ROAD_SCAN,
  SANDBAG_LINE_INF,
  SANDBAG_LINE_LEN,
  SANDBAG_LINE_MAX,
} from '../../data/ai.js';
import { cellAt, idx } from '../../game/city/cells.js';
import { lineCells } from '../../game/grid.js';
import { canFieldwork, fieldSpotWhy, teamProps } from '../../game/fieldwork.js';
import { rotAcross, rotAngle } from '../../game/props.js';
import { inSquare } from '../../game/conquest.js';
import { inZone } from '../../game/zonegeo.js';
import { DEF_RANGE, dist, unitVec } from './util.js';

const NEST = 'sandbag_nest';
const SANDBAG = 'sandbag';
const HESCO = 'hesco';
const JERSEY = 'jersey';
const TILE = BALANCE.map.tile;

/** Abstand eines Punktes (px, py) zur Strecke (ax, ay)–(bx, by). */
function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return dist(px, py, ax, ay);
  const k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return dist(px, py, ax + k * dx, ay + k * dy);
}

/** Liegt (x, y) auf oder näher als ENG_FIELD_ROAD_CLEAR an einer eigenen Stadtstraße? */
function onFriendlyRoad(game, team, x, y) {
  const c = game.city?.[team];
  if (!c) return false;
  const [q0, r0] = cellAt(c, x, y);
  const rad = Math.ceil(ENG_FIELD_ROAD_CLEAR / c.cell);
  for (let dr = -rad; dr <= rad; dr++) {
    for (let dq = -rad; dq <= rad; dq++) {
      const q = q0 + dq;
      const r = r0 + dr;
      if (q < 0 || r < 0 || q >= c.cols || r >= c.rows) continue;
      if (c.kind[idx(c, q, r)] !== KIND_ID.road) continue;
      const cx = c.x0 + (q + 0.5) * c.cell;
      const cy = c.y0 + (r + 0.5) * c.cell;
      if (dist(x, y, cx, cy) <= ENG_FIELD_ROAD_CLEAR) return true;
    }
  }
  return false;
}

/** Nächster Punkt auf einer Kartenstraße in gegnerseitiger Richtung einer FOB (bis ENG_FIELD_ROAD_SCAN px), sonst null. */
function enemyApproachRoad(game, f, dir) {
  let best = null;
  let bd = ENG_FIELD_ROAD_SCAN;
  for (const r of game.map.town?.roads ?? []) {
    const ex = r.x2 - r.x1;
    const ey = r.y2 - r.y1;
    const l2 = ex * ex + ey * ey || 1;
    const k = Math.max(0, Math.min(1, ((f.x - r.x1) * ex + (f.y - r.y1) * ey) / l2));
    const px = r.x1 + k * ex;
    const py = r.y1 + k * ey;
    const ahead = (px - f.x) * dir.x + (py - f.y) * dir.y;
    if (ahead <= 0) continue;
    const d = dist(f.x, f.y, px, py);
    if (d <= bd) {
      bd = d;
      best = { x: px, y: py };
    }
  }
  return best;
}

/**
 * Kurze Barriere-Linie der Länge `len` Kacheln um (cx, cy), quer zur Feindrichtung `aimAngle`.
 * Prüft jede Kachel mit fieldSpotWhy und forbidden(x, y); liefert { x, y, x2, y2, count } oder null.
 */
function barrierLine(game, team, kind, cx, cy, aimAngle, len, forbidden) {
  const g = game.grid;
  const px = -Math.sin(aimAngle);
  const py = Math.cos(aimAngle);
  const half = ((len - 1) / 2) * TILE;
  const c0 = g.toCell(cx - px * half);
  const r0 = g.toCell(cy - py * half);
  const c1 = g.toCell(cx + px * half);
  const r1 = g.toCell(cy + py * half);
  const cells = lineCells(c0, r0, c1, r1);
  if (cells.length < len) return null;
  const rot = Math.abs(c1 - c0) >= Math.abs(r1 - r0) ? 0 : 2;
  for (const [c, r] of cells) {
    const x = g.center(c);
    const y = g.center(r);
    if (fieldSpotWhy(game, team, { kind, x, y, rot })) return null;
    if (forbidden(x, y)) return null;
  }
  return { x: g.center(c0), y: g.center(r0), x2: g.center(c1), y2: g.center(r1), count: cells.length };
}

export const coverMethods = {
  /** Liegt (x, y) im umkämpften Gebiet (klassisch: Konfliktzone, Eroberung: Flaggenquadrat)? */
  inFight(s, x, y) {
    return this.game.conquest ? inSquare(this.game, x, y) : inZone(s.zone, x, y);
  },

  /** Einheitsvektor Richtung Feind von (x, y): nächster gesehener Gegner bis FIELD_FOE_R, sonst weg von der eigenen Hauptstadt. */
  foeDir(s, x, y) {
    let best = null;
    let bd = FIELD_FOE_R;
    for (const e of s.enemies) {
      if (e.def?.air) continue;
      const d = dist(e.x, e.y, x, y);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best ? unitVec(best.x - x, best.y - y) : unitVec(x - s.ax, y - s.ay);
  },

  /** Untätige Infanterie (nicht im Haus, keine Scharfschützen, nicht im HP-Rückzug) im umkämpften Gebiet. */
  idleInfantry(s) {
    return s.units.filter((u) => u.def.armor === 'inf' && !u.house && !u.def.hero && !u.def.prone && !this.hpRetreat.has(u.id) && !this.inTransport(u) && u.order.type === 'idle' && this.inFight(s, u.x, u.y)).sort((a, b) => a.id - b.id);
  },

  /** Sperrprüfung für Feldstellungs-Kacheln: nie in der Hauptstadt-Gasse, am Basisausgang, auf eigenen Stadtstraßen oder auf direkten FOB-Nachschubwegen. */
  blocksSupply(s, x, y) {
    if (this.inCorridor(x, y)) return true;
    if (s.home && dist(x, y, s.home.x, s.home.y) < ENG_FIELD_HOME_CLEAR) return true;
    if (onFriendlyRoad(this.game, this.team, x, y)) return true;
    if (s.home && s.builtFobs.some((o) => o !== s.home && distToSeg(x, y, s.home.x, s.home.y, o.x, o.y) < ENG_FIELD_SUPPLY_CLEAR)) return true;
    return false;
  },

  /**
   * Eingraben: höchstens alle FIELD_EVERY s ein Auftrag. Eine untätige Infanterie mit Baurecht, in deren Umkreis FIELD_R keine eigene
   * Sandsack-Stellung steht, baut eine FIELD_AHEAD px vor sich Richtung Feind (bis FIELD_TRIES Richtungen gefächert).
   * Stehen mindestens SANDBAG_LINE_INF Infanteristen an einer statischen Front, legen Schützen ergänzend kurze Sandsacklinien (sandbag) an.
   */
  digIn(s) {
    const g = this.game;
    const busy = s.units.some((u) => u.order.type === 'fieldwork');
    if (busy) return; // einer nach dem anderen: kein Baumaterial für halbe Stellungen verschwenden
    const inf = this.idleInfantry(s);
    if (!inf.length) return;
    const nests = teamProps(g, this.team, NEST).map((i) => g.map.props[i]);
    if (nests.length < FIELD_MAX) {
      const cost = PROPS.field.kinds[NEST].bm;
      for (const u of inf) {
        if (!canFieldwork(u.def, NEST) || (u.cargo?.bm ?? 0) < cost) continue;
        if (nests.some((p) => dist(p.x, p.y, u.x, u.y) <= FIELD_R)) continue;
        if (!this.once('field-dig', FIELD_EVERY)) return;
        const v = this.foeDir(s, u.x, u.y);
        const base = Math.atan2(v.y, v.x);
        for (let k = 0; k < FIELD_TRIES; k++) {
          const a = base + FIELD_FAN * (k % 2 ? (k + 1) / 2 : -k / 2);
          const x = u.x + Math.cos(a) * FIELD_AHEAD;
          const y = u.y + Math.sin(a) * FIELD_AHEAD;
          const rot = rotAcross(a); // Längsseite quer zur Feindrichtung
          if (fieldSpotWhy(g, this.team, { kind: NEST, x, y, rot })) continue;
          g.issue(this.team, { type: 'fieldwork', ids: [u.id], kind: NEST, x, y, rot });
          return;
        }
        return;
      }
    }

    // Statische Front: kurze Sandsacklinien (sandbag) durch untätige Schützen
    if (inf.length < SANDBAG_LINE_INF) return;
    const bags = teamProps(g, this.team, SANDBAG).map((i) => g.map.props[i]);
    if (bags.length + SANDBAG_LINE_LEN > SANDBAG_LINE_MAX) return;
    const lineCost = PROPS.field.kinds[SANDBAG].bm * SANDBAG_LINE_LEN;
    for (const u of inf) {
      if (u.type !== 'rifleman' || !canFieldwork(u.def, SANDBAG) || (u.cargo?.bm ?? 0) < lineCost) continue;
      if (bags.some((p) => dist(p.x, p.y, u.x, u.y) <= FIELD_R)) continue;
      if (!this.once('field-dig', FIELD_EVERY)) return;
      const v = this.foeDir(s, u.x, u.y);
      const base = Math.atan2(v.y, v.x);
      const forbidden = (x, y) => this.blocksSupply(s, x, y);
      for (let k = 0; k < FIELD_TRIES; k++) {
        const a = base + FIELD_FAN * (k % 2 ? (k + 1) / 2 : -k / 2);
        const cx = u.x + Math.cos(a) * FIELD_AHEAD;
        const cy = u.y + Math.sin(a) * FIELD_AHEAD;
        const line = barrierLine(g, this.team, SANDBAG, cx, cy, a, SANDBAG_LINE_LEN, forbidden);
        if (!line) continue;
        g.issue(this.team, { type: 'fieldwork', ids: [u.id], kind: SANDBAG, x: line.x, y: line.y, x2: line.x2, y2: line.y2 });
        return;
      }
      return;
    }
  },

  /**
   * Baufahrzeug-Feldstellungen (Paket „KI-Phalanx und Feldstellungen“, Normal und Schwer): untätige Baufahrzeuge setzen ohne offene
   * Baustellen, Brücken- oder Schutt-Aufträge und bei BM-Überschuss (ENG_FIELD_BM_MIN) einer vorderen FOB kurze Hesco- oder
   * Jersey-Barrieren quer zur Feindrichtung vor befestigten FOBs bzw. umkämpften Engpässen/Flaggen.
   */
  engineerFieldworks(s) {
    const g = this.game;
    const t = this.team;
    if (this.difficulty === 'easy' || !s.engineers.length) return;
    const idle = s.engineers.filter((u) => u.order.type === 'idle');
    if (!idle.length) return;
    if (s.engineers.some((u) => u.order.type === 'fieldwork')) return;
    // Kein Bau-, Brücken- oder Schutt-Auftrag offen
    if (s.own.some((b) => !b.built)) return;
    const foe = g.foeSpawn(t);
    if ((g.bridges ?? []).some((b) => b.broken && dist(b.x, b.y, s.ax, s.ay) < dist(b.x, b.y, foe.x, foe.y))) return;
    if (g.rubble && Object.values(g.rubble).some((r) => r.owner === t)) return;

    const existing = [...teamProps(g, t, HESCO), ...teamProps(g, t, JERSEY)].map((i) => g.map.props[i]);
    if (existing.length + ENG_FIELD_LEN > ENG_FIELD_MAX) return;
    const frontFobs = s.builtFobs
      .filter((f) => !f.main && f.store.bm >= ENG_FIELD_BM_MIN)
      .sort((a, b) => dist(a.x, a.y, s.zone.x, s.zone.y) - dist(b.x, b.y, s.zone.x, s.zone.y));
    if (!frontFobs.length) return;
    if (!this.once('eng-field', ENG_FIELD_EVERY)) return;

    const plans = [];
    for (const f of frontFobs) {
      const fDir = unitVec(foe.x - f.x, foe.y - f.y);
      const fAngle = Math.atan2(fDir.y, fDir.x);
      // 1. Umkämpfte Eroberungsflagge im Bauradius der FOB: Jersey-Sperre (Infanterie steigt darüber, Fahrzeuge geblockt)
      if (g.conquest?.flags) {
        const fl = g.conquest.flags.find((c) => (c.contested || c.owner === t) && dist(c.x, c.y, f.x, f.y) <= DEF_RANGE);
        if (fl) {
          const d = this.foeDir(s, fl.x, fl.y);
          plans.push({ f, ax: fl.x, ay: fl.y, angle: Math.atan2(d.y, d.x), distOut: ENG_FIELD_CHOKE_DIST, kind: JERSEY });
        }
      }
      // 2. Gegnerseitige Straßenzufahrt als Engpass: Jersey-Sperre
      const road = enemyApproachRoad(g, f, fDir);
      if (road) plans.push({ f, ax: road.x, ay: road.y, angle: fAngle, distOut: 0, kind: JERSEY });
      // 3. Befestigte vordere FOB (oder Zonen-FOB): Hesco-Barriere Richtung Feind
      const fortified = f === s.zoneFob || s.own.some((b) => b !== f && b.built && dist(b.x, b.y, f.x, f.y) <= DEF_RANGE);
      if (fortified) plans.push({ f, ax: f.x, ay: f.y, angle: fAngle, distOut: ENG_FIELD_FOB_DIST, kind: HESCO });
    }

    for (const plan of plans) {
      const { f, ax, ay, angle, distOut, kind } = plan;
      if (f.store.bm < PROPS.field.kinds[kind].bm * ENG_FIELD_LEN) continue;
      const forbidden = (x, y) =>
        this.blocksSupply(s, x, y) ||
        dist(x, y, f.x, f.y) > DEF_RANGE - TILE ||
        existing.some((p) => dist(p.x, p.y, x, y) < ENG_FIELD_SPACE);
      for (let k = 0; k < FIELD_TRIES; k++) {
        const a = angle + FIELD_FAN * (k % 2 ? (k + 1) / 2 : -k / 2);
        const cx = ax + Math.cos(a) * distOut;
        const cy = ay + Math.sin(a) * distOut;
        const line = barrierLine(g, t, kind, cx, cy, a, ENG_FIELD_LEN, forbidden);
        if (!line) continue;
        const eng = idle.slice().sort((u, v) => dist(u.x, u.y, cx, cy) - dist(v.x, v.y, cx, cy) || u.id - v.id)[0];
        const r = g.issue(t, { type: 'fieldwork', ids: [eng.id], kind, x: line.x, y: line.y, x2: line.x2, y2: line.y2 });
        if (r.ok) return;
      }
    }
  },

  /** In Deckung: untätige Infanterie bis COVER_R px an einer eigenen Stellung mit freiem Platz (COVER_SEATS) geht hinein. */
  takeCover(s) {
    const g = this.game;
    const nests = teamProps(g, this.team, NEST).map((i) => g.map.props[i]);
    if (!nests.length || !this.once('field-cover', COVER_EVERY)) return;
    const inf = s.units.filter((u) => u.def.armor === 'inf' && !u.house && !u.def.air);
    const seated = (p) => inf.filter((u) => dist(u.x, u.y, p.x, p.y) <= COVER_SEAT_R || (u.order.type === 'move' && dist(u.order.x, u.order.y, p.x, p.y) <= COVER_SEAT_R)).length;
    const taken = new Map(nests.map((p) => [p, seated(p)]));
    for (const u of this.idleInfantry(s)) {
      if (nests.some((p) => dist(u.x, u.y, p.x, p.y) <= COVER_SEAT_R)) continue; // sitzt schon
      let best = null;
      let bd = COVER_R;
      for (const p of nests) {
        const d = dist(u.x, u.y, p.x, p.y);
        if (d < bd && taken.get(p) < COVER_SEATS) {
          bd = d;
          best = p;
        }
      }
      if (!best) continue;
      const n = taken.get(best);
      taken.set(best, n + 1);
      // Platz links oder rechts der Mitte entlang der Längsseite
      const a = rotAngle(best.rot);
      const side = n % 2 ? 1 : -1;
      g.issue(this.team, { type: 'move', ids: [u.id], x: best.x + Math.cos(a) * COVER_SEAT_OFF * side, y: best.y + Math.sin(a) * COVER_SEAT_OFF * side });
    }
  },
};
