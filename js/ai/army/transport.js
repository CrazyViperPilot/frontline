// KI-Gegner, Truppentransport (Paket „KI-Truppentransport“): mechanisierte Infanterie (IFV), Hubschrauber-Luftlandung (Transporter)
// und Fallschirmjäger im Spätspiel (C-130 + paradrop) samt Sicherheits-Timeouts gegen hängende Einsteiger oder gefangene Passagiere.
// Methoden der Klasse AI (js/ai/ai.js), eingehängt über Object.assign. Befehle nur über game.issue. Kein DOM.

import { CITY } from '../../data/city.js';
import { UNITS } from '../../data/units.js';
import { canSeat } from '../../game/logistics.js';
import { standsOf, freeSpace } from '../../game/aircraft.js';
import { supplyOf } from '../../game/transport.js';
import {
  JET_QUEUE, STRIKE_AA_DMG, FLANK_MARGIN,
  MECH_INF_TYPES, MECH_MIN_DIST, MECH_BOARD_R, MECH_MIN_RIDERS, MECH_BOARD_HP,
  MECH_DISMOUNT_DIST, MECH_HOUSE_R, MECH_DISMOUNT_TRIGGER, MECH_ARRIVE_R, MECH_CONTACT_DISMOUNT, MECH_EMERGENCY_HP,
  HELI_ASSAULT_EVERY, HELI_ASSAULT_EVERY_NORMAL, HELI_ASSAULT_ARMY, HELI_ASSAULT_HP, HELI_ASSAULT_FUEL,
  HELI_ASSAULT_REACH, HELI_BOARD_R, HELI_MIN_SQUAD, HELI_MAX_SQUAD, HELI_AA_MARGIN, HELI_LZ_SAFE_R,
  HELI_MAX_GUARDS, HELI_FLANK_OFFSET, HELI_FLANK_HIGH_R, HELI_EMERGENCY_HP,
  PARA_MIN_ARMY, PARA_MIN_SQUAD, PARA_MAX_SQUAD, PARA_BOARD_R, PARA_AA_MARGIN,
  PARA_LZ_SAFE_R, PARA_FOB_FLANK, PARA_ZONE_BEHIND,
  BOARD_TIMEOUT, TRANSPORT_MAX_HOLD,
} from '../../data/ai.js';
import { dist, unitVec } from './util.js';

const supplied = (g, p) => supplyOf(g, g.city[p.team], p.cityCell).rate > 0;

/** Schwerpunkt einer Einheitengruppe. */
function centroid(units) {
  let x = 0;
  let y = 0;
  for (const u of units) {
    x += u.x;
    y += u.y;
  }
  const n = Math.max(1, units.length);
  return { x: x / n, y: y / n };
}

/** Rangfolge der aufzusitzenden Infanterie (Flammenwerfer vor PAK vor Schützen). */
const infRank = (u) => {
  const i = MECH_INF_TYPES.indexOf(u.type);
  return i >= 0 ? i : MECH_INF_TYPES.length;
};

/** Prüft, ob ein Punkt im Karteninneren, außerhalb gesperrter Eroberungsviertel und auf passierbarem Boden liegt. */
function spotOk(g, team, x, y) {
  if (x < FLANK_MARGIN || y < FLANK_MARGIN || x > g.map.width - FLANK_MARGIN || y > g.map.height - FLANK_MARGIN) return false;
  const c = g.grid.toCell(x);
  const r = g.grid.toCell(y);
  return g.grid.inBounds(c, r) && g.grid.passable(c, r, team);
}

/**
 * Kombinierte Flugabwehr-Prüfung (x, y) → liegt der Punkt in Reichweite aktuell gesehener Flugabwehr (aaCover)
 * oder gemerkter SEAD-Flugabwehr (inkl. Flak-Gebäuden und SAM-Türmen)?
 */
function aaCoveredAt(ai, s, cls, margin) {
  const live = ai.aaCover(s, { cls, min: STRIKE_AA_DMG, margin });
  const sead = [...(ai.seadTargets?.values() ?? [])];
  const g = ai.game;
  return (x, y) => {
    if (live(x, y)) return true;
    for (const rec of sead) {
      if (rec.kind === 'building') {
        const b = g.getEntity(rec.id);
        const r = Math.max(b?.def?.weapon?.range ?? 0, b?.def?.aa?.range ?? 0);
        if (r > 0 && dist(rec.x, rec.y, x, y) <= r + margin) return true;
      } else {
        const def = UNITS[rec.type];
        const r = (def?.weapons ?? []).reduce((m, w) => {
          const dmg = w.damage?.[cls] ?? w.damage?.air ?? 0;
          return dmg >= STRIKE_AA_DMG ? Math.max(m, w.range ?? 0) : m;
        }, 0);
        if (r > 0 && dist(rec.x, rec.y, x, y) <= r + margin) return true;
      }
    }
    return false;
  };
}

/** Sicherer Absitzpunkt für einen IFV vor dem Ziel (oder vor einem sichtbaren gegnerisch besetzten Haus nahe dem Ziel). */
function safeDismountSpot(ai, fromX, fromY, tx, ty) {
  const g = ai.game;
  const t = ai.team;
  let refX = tx;
  let refY = ty;
  let refD = dist(fromX, fromY, tx, ty);
  for (const h of g.houses ?? []) {
    if (!h.alive || h.team < 0 || h.team === t || !h.occupants?.length || !g.sees(t, h)) continue;
    if (dist(h.x, h.y, tx, ty) > MECH_HOUSE_R) continue;
    const d = dist(fromX, fromY, h.x, h.y);
    if (d < refD) {
      refD = d;
      refX = h.x;
      refY = h.y;
    }
  }
  const back = unitVec(fromX - refX, fromY - refY);
  return ai.freeNear(refX + back.x * MECH_DISMOUNT_DIST, refY + back.y * MECH_DISMOUNT_DIST);
}

/** Zählt, wie viele zugewiesene Einsteiger noch aktiv zum Transporter `v` unterwegs sind. */
function boardingCount(s, m, vehId) {
  let n = 0;
  for (const u of s.units) {
    if (m.riders.has(u.id) && u.order.type === 'board' && u.order.targetId === vehId) n++;
  }
  return n;
}

/** Bricht übrige Nachzügler ab, die noch im `board`-Befehl zu einem abfahrenden Transporter hängen. */
function cancelStragglers(g, team, s, m, vehId) {
  const ids = s.units
    .filter((u) => m.riders.has(u.id) && u.order.type === 'board' && u.order.targetId === vehId)
    .map((u) => u.id);
  if (ids.length) g.issue(team, { type: 'stop', ids });
}

export const transportMethods = {
  /** Ist die Einheit gerade Teil einer laufenden Transport-Mission (Aufsitzen, Transportfahrt, Absetzen oder Fallschirm)? */
  inTransport(u) {
    if (!u) return false;
    if (this.transports?.has(u.id)) return true;
    const o = u.order?.type;
    if (o === 'board' || o === 'dropoff' || o === 'paradrop') return true;
    if (u.passengers?.length > 0) return true;
    return false;
  },

  /**
   * Mechanisierte Infanterie (Normal & Schwer): Wenn eine Angriffswelle oder ein Überfall sowohl freie IFVs als auch langsame
   * Infanterie (MECH_INF_TYPES) über eine lange Strecke (>= MECH_MIN_DIST) führt, sitzen bis zu `ifv.def.seats` Soldaten auf;
   * der IFV fährt dann bis zum sicheren Absitzabstand (~400 px vor Ziel / besetztem Haus) und setzt dort ab.
   * Liefert die übrigen, nicht mechanisierten Einheiten der Gruppe zurück.
   */
  mechanizeWave(s, units, tx, ty) {
    if (!this.cfg.scout || !units.length) return units;
    const c = centroid(units);
    if (dist(c.x, c.y, tx, ty) < MECH_MIN_DIST) return units;
    const g = this.game;
    const t = this.team;
    const ifvs = units
      .filter((u) => u.type === 'ifv' && u.def.seats > 0 && u.passengers.length < u.def.seats && !this.transports.has(u.id) && u.hp / u.maxHp >= MECH_BOARD_HP)
      .sort((a, b) => a.id - b.id);
    if (!ifvs.length) return units;
    const inf = units
      .filter((u) => MECH_INF_TYPES.includes(u.type) && !u.house && !u.crate && !this.inTransport(u))
      .sort((a, b) => infRank(a) - infRank(b) || a.id - b.id);
    if (inf.length < MECH_MIN_RIDERS) return units;

    const taken = new Set();
    for (const v of ifvs) {
      const cap = v.def.seats - v.passengers.length;
      if (cap < MECH_MIN_RIDERS) continue;
      const riders = inf
        .filter((u) => !taken.has(u.id) && canSeat(v, u) && dist(u.x, u.y, v.x, v.y) <= MECH_BOARD_R)
        .sort((a, b) => infRank(a) - infRank(b) || dist(a.x, a.y, v.x, v.y) - dist(b.x, b.y, v.x, v.y) || a.id - b.id)
        .slice(0, cap);
      if (riders.length < MECH_MIN_RIDERS) continue;
      const rIds = riders.map((u) => u.id);
      if (!g.issue(t, { type: 'board', ids: rIds, heliId: v.id }).ok) continue;
      const drop = safeDismountSpot(this, v.x, v.y, tx, ty);
      this.transports.set(v.id, {
        kind: 'ifv',
        tx,
        ty,
        dropX: drop.x,
        dropY: drop.y,
        riders: new Set(rIds),
        phase: 'board',
        t0: g.time,
        transitT0: null,
      });
      taken.add(v.id);
      for (const id of rIds) taken.add(id);
    }
    return taken.size ? units.filter((u) => !taken.has(u.id)) : units;
  },

  /**
   * Verwaltung aller aktiven Truppentransporte und Sicherheits-Timeouts:
   * 1. Hängende `board`-Befehle nach BOARD_TIMEOUT (oder totem/vollem/abfahrendem Fahrzeug) abbrechen.
   * 2. Voll beladene bzw. fertig aufgesessene Transporter (IFV, Hubschrauber, C-130) auf `dropoff` bzw. `paradrop` schicken.
   * 3. Not-Absitzen bei schwerem Schaden (IFV / Hubschrauber), Feindkontakt oder Erreichen des Zielgebiets.
   * 4. Sicherheits-Timeout (TRANSPORT_MAX_HOLD) und Leerlauf-Schutz: Passagiere bleiben nie dauerhaft eingeschlossen.
   */
  manageTransports(s) {
    const g = this.game;
    const t = this.team;
    const now = g.time;
    const byId = new Map(s.units.map((u) => [u.id, u]));
    const groundFoes = s.enemies.filter((e) => !e.def.air && !e.house && e.def.range > 0);

    // 1. Sicherheits-Timeout für alle Einheiten im Befehl `board`
    const activeBoard = new Set();
    for (const u of s.units) {
      if (u.order.type !== 'board') continue;
      activeBoard.add(u.id);
      if (!this.boardSince.has(u.id)) this.boardSince.set(u.id, now);
      const veh = byId.get(u.order.targetId);
      const badVeh = !veh || !veh.alive || veh.passengers.length >= veh.def.seats || veh.order.type === 'dropoff' || veh.order.type === 'paradrop';
      if (badVeh || now - this.boardSince.get(u.id) >= BOARD_TIMEOUT) {
        g.issue(t, { type: 'stop', ids: [u.id] });
        this.boardSince.delete(u.id);
      }
    }
    for (const id of [...this.boardSince.keys()]) if (!activeBoard.has(id)) this.boardSince.delete(id);

    // 2. Laufende Missionen in this.transports pflegen
    for (const [vehId, m] of [...this.transports]) {
      const v = byId.get(vehId);
      if (!v || !v.alive) {
        this.transports.delete(vehId);
        continue;
      }
      if (m.phase === 'board') {
        const waiting = boardingCount(s, m, vehId);
        const full = v.passengers.length >= v.def.seats;
        const timedOut = now - m.t0 >= BOARD_TIMEOUT;
        const hurt = (m.kind === 'ifv' && v.hp / v.maxHp <= MECH_EMERGENCY_HP) || (m.kind === 'heli' && v.hp / v.maxHp <= HELI_EMERGENCY_HP);
        if (hurt) {
          cancelStragglers(g, t, s, m, vehId);
          if (v.passengers.length > 0) g.issue(t, { type: 'dropoff', ids: [v.id], x: v.x, y: v.y });
          this.transports.delete(vehId);
          continue;
        }
        if (full || waiting === 0 || timedOut) {
          cancelStragglers(g, t, s, m, vehId);
          if (v.passengers.length === 0) {
            this.transports.delete(vehId);
            continue;
          }
          if (m.kind === 'c130') {
            let dropX = m.dropX;
            let dropY = m.dropY;
            const covered = aaCoveredAt(this, s, 'jet', PARA_AA_MARGIN);
            if (covered(dropX, dropY)) {
              const alt = this.pickParadropTarget(s);
              if (alt) {
                dropX = alt.x;
                dropY = alt.y;
                m.tx = alt.x;
                m.ty = alt.y;
                m.dropX = alt.x;
                m.dropY = alt.y;
              }
            }
            if (g.issue(t, { type: 'paradrop', ids: [v.id], x: dropX, y: dropY }).ok) {
              m.phase = 'transit';
              m.transitT0 = now;
            } else {
              this.transports.delete(vehId);
            }
          } else {
            let dropX = m.dropX;
            let dropY = m.dropY;
            if (m.kind === 'heli') {
              const covered = aaCoveredAt(this, s, 'air', HELI_AA_MARGIN);
              if (covered(dropX, dropY)) {
                const alt = this.pickHeliDropTarget(s, v);
                if (alt) {
                  dropX = alt.x;
                  dropY = alt.y;
                  m.tx = alt.x;
                  m.ty = alt.y;
                  m.dropX = alt.x;
                  m.dropY = alt.y;
                } else {
                  dropX = v.x;
                  dropY = v.y;
                }
              }
            }
            if (g.issue(t, { type: 'dropoff', ids: [v.id], x: dropX, y: dropY }).ok) {
              m.phase = 'transit';
              m.transitT0 = now;
            } else {
              this.transports.delete(vehId);
            }
          }
        }
        continue;
      }

      // Phase 'transit': Absetzen abgeschlossen?
      if (v.passengers.length === 0) {
        this.transports.delete(vehId);
        continue;
      }

      // IFV im Transit: Not-Absitzen bei schwerem Schaden, Zielnähe oder nahem Feindkontakt
      if (m.kind === 'ifv') {
        const emergency = v.hp / v.maxHp <= MECH_EMERGENCY_HP;
        const nearGoal = dist(v.x, v.y, m.tx, m.ty) <= MECH_DISMOUNT_TRIGGER || dist(v.x, v.y, m.dropX, m.dropY) <= MECH_ARRIVE_R;
        const nearFoe = groundFoes.some((e) => dist(e.x, e.y, v.x, v.y) <= MECH_CONTACT_DISMOUNT);
        if (emergency || nearGoal || nearFoe) {
          g.issue(t, { type: 'dropoff', ids: [v.id], x: v.x, y: v.y });
          if (emergency) this.transports.delete(vehId);
        }
      } else if (m.kind === 'heli') {
        if (v.hp / v.maxHp <= HELI_EMERGENCY_HP) {
          g.issue(t, { type: 'dropoff', ids: [v.id], x: v.x, y: v.y });
          this.transports.delete(vehId);
        }
      }
    }

    // 3. Globaler Schutz gegen eingeschlossene Passagiere (auch ohne Eintrag in this.transports)
    const activeCargo = new Set();
    for (const u of s.units) {
      if (!(u.passengers?.length > 0)) continue;
      activeCargo.add(u.id);
      if (!this.cargoSince.has(u.id)) this.cargoSince.set(u.id, now);
      const m = this.transports.get(u.id);
      if (m?.phase === 'board') continue;
      const heldTooLong = now - this.cargoSince.get(u.id) >= TRANSPORT_MAX_HOLD;
      if (u.type === 'c130') {
        if (heldTooLong || (u.order.type === 'idle' && !u.paradrop)) {
          const alt = this.pickParadropTarget(s) ?? this.gatherPoint(s);
          g.issue(t, { type: 'paradrop', ids: [u.id], x: alt.x, y: alt.y });
          this.cargoSince.set(u.id, now);
        }
      } else {
        const hurt = (u.type === 'ifv' && u.hp / u.maxHp <= MECH_EMERGENCY_HP) || (u.type === 'transporter' && u.hp / u.maxHp <= HELI_EMERGENCY_HP);
        if (hurt || heldTooLong || u.order.type !== 'dropoff') {
          g.issue(t, { type: 'dropoff', ids: [u.id], x: u.x, y: u.y });
          this.transports.delete(u.id);
          this.cargoSince.set(u.id, now);
        }
      }
    }
    for (const id of [...this.cargoSince.keys()]) if (!activeCargo.has(id)) this.cargoSince.delete(id);
  },

  /**
   * Landezone für Hubschrauber-Luftlandung:
   * - Eroberung: ungedeckte (höchstens HELI_MAX_GUARDS Gegner) neutrale oder feindliche Flagge ohne AA-Abdeckung und ohne nahe Bodengegner.
   * - Klassisch: freie Flankenkuppe seitlich der Konfliktzone ohne AA-Abdeckung und ohne nahe Bodengegner.
   */
  pickHeliDropTarget(s, h) {
    const g = this.game;
    const t = this.team;
    const covered = aaCoveredAt(this, s, 'air', HELI_AA_MARGIN);
    const groundFoes = s.enemies.filter((e) => !e.def.air && !e.house && e.def.range > 0);
    const safeSpot = (x, y) => spotOk(g, t, x, y) && !covered(x, y) && !groundFoes.some((e) => dist(e.x, e.y, x, y) <= HELI_LZ_SAFE_R);
    const maxReach = h.def.fuelMax ? (h.fuel / Math.max(0.5, h.def.fuelPerSec || 1)) * h.def.speed * HELI_ASSAULT_REACH : Infinity;

    if (g.conquest) {
      const cands = [];
      for (const f of g.conquest.flags) {
        if (f.owner === t) continue;
        const foes = f.counts.reduce((n, c, i) => (i === t ? n : n + c), 0);
        if (foes > HELI_MAX_GUARDS) continue;
        const p = this.freeNear(f.x, f.y);
        const d = dist(h.x, h.y, p.x, p.y);
        if (d > maxReach || !safeSpot(p.x, p.y)) continue;
        cands.push({ x: p.x, y: p.y, neutral: f.owner < 0 ? 0 : 1, foes, d, id: f.id });
      }
      cands.sort((a, b) => a.neutral - b.neutral || a.foes - b.foes || a.d - b.d || a.id - b.id);
      return cands[0] ? { x: cands[0].x, y: cands[0].y } : null;
    }

    // Klassisch: Flankenkuppe links oder rechts der Konfliktzone
    const z = s.zone;
    const perpX = -s.dir.y;
    const perpY = s.dir.x;
    const signs = this.flankSign ? [this.flankSign, -this.flankSign] : [1, -1];
    for (const sign of signs) {
      const rawX = z.x + perpX * sign * HELI_FLANK_OFFSET;
      const rawY = z.y + perpY * sign * HELI_FLANK_OFFSET;
      const hg = this.highGround(rawX, rawY, HELI_FLANK_HIGH_R);
      const p = this.freeNear(hg.x, hg.y);
      if (dist(h.x, h.y, p.x, p.y) <= maxReach && safeSpot(p.x, p.y)) return { x: p.x, y: p.y };
    }
    return null;
  },

  /**
   * Hubschrauber-Luftlandung (Schwer & Normal): Ist ein Transporthubschrauber frei (keine dringende FOB-Versorgungsroute nötig),
   * gesund und betankt, lädt er einen kleinen Infanterietrupp nahe der Hauptstadt / dem Heliport und setzt ihn per `dropoff`
   * an einer ungedeckten Flagge oder Flankenkuppe außerhalb feindlicher Flugabwehr ab.
   */
  heliAssault(s) {
    if (!this.cfg.scout || s.alarm || s.combat.length < HELI_ASSAULT_ARMY) return;
    const g = this.game;
    const t = this.team;
    const every = this.cfg.raid ? HELI_ASSAULT_EVERY : HELI_ASSAULT_EVERY_NORMAL;
    const readyHeli = s.helis.find(
      (h) =>
        !this.transports.has(h.id) &&
        !this.routes.has(h.id) &&
        h.passengers.length === 0 &&
        (h.order.type === 'idle' || (h.order.type === 'land' && h.heli?.phase === 'landed')) &&
        (!h.heli || h.heli.phase === 'landed' || h.heli.phase === 'air') &&
        h.hp / h.maxHp >= HELI_ASSAULT_HP &&
        (!h.def.fuelMax || h.fuel / h.def.fuelMax >= HELI_ASSAULT_FUEL),
    );
    if (!readyHeli) return;
    // Keine Luftlandung, wenn eine dringende FOB-Frachtroute ansteht
    if (s.builtFobs.length > 1 && this.pendlerPlan(s, new Set(), readyHeli)) return;
    const lz = this.pickHeliDropTarget(s, readyHeli);
    if (!lz) return;

    const crew = this.crewHold(s);
    const sap = this.sapperHold(s);
    const raiding = this.raid ? this.raid.ids : null;
    const cap = Math.min(readyHeli.def.seats, HELI_MAX_SQUAD);
    const squad = s.combat
      .filter(
        (u) =>
          MECH_INF_TYPES.includes(u.type) &&
          u.order.type === 'idle' &&
          !u.house &&
          !u.crate &&
          !this.dryKind(u) &&
          !this.hpRetreat.has(u.id) &&
          !this.inTransport(u) &&
          !crew.has(u.id) &&
          !sap.has(u.id) &&
          !(raiding && raiding.has(u.id)) &&
          canSeat(readyHeli, u) &&
          (dist(u.x, u.y, readyHeli.x, readyHeli.y) <= HELI_BOARD_R || dist(u.x, u.y, s.ax, s.ay) <= HELI_BOARD_R),
      )
      .sort((a, b) => dist(a.x, a.y, readyHeli.x, readyHeli.y) - dist(b.x, b.y, readyHeli.x, readyHeli.y) || infRank(a) - infRank(b) || a.id - b.id)
      .slice(0, cap);
    if (squad.length < HELI_MIN_SQUAD) return;
    if (!this.once('heliAssault', every)) return;
    const rIds = squad.map((u) => u.id);
    if (!g.issue(t, { type: 'board', ids: rIds, heliId: readyHeli.id }).ok) return;
    this.transports.set(readyHeli.id, {
      kind: 'heli',
      tx: lz.x,
      ty: lz.y,
      dropX: lz.x,
      dropY: lz.y,
      riders: new Set(rIds),
      phase: 'board',
      t0: g.time,
      transitT0: null,
    });
  },

  /**
   * Absprungpunkt für C-130-Fallschirmjäger hinter den feindlichen Linien:
   * - Eroberung: unverteidigte fremde/neutrale Flagge ohne AA-Abdeckung (ferne Flaggen hinter den Linien bevorzugt).
   * - Klassisch: Flankenpunkt neben/hinter einer gemerkten gegnerischen FOB ohne AA-Abdeckung, ersatzweise hinter der Zone.
   */
  pickParadropTarget(s) {
    const g = this.game;
    const t = this.team;
    const covered = aaCoveredAt(this, s, 'jet', PARA_AA_MARGIN);
    const groundFoes = s.enemies.filter((e) => !e.def.air && !e.house && e.def.range > 0);
    const safeDrop = (x, y) => spotOk(g, t, x, y) && !covered(x, y) && !groundFoes.some((e) => dist(e.x, e.y, x, y) <= PARA_LZ_SAFE_R);

    if (g.conquest) {
      const cands = [];
      for (const f of g.conquest.flags) {
        if (f.owner === t) continue;
        const foes = f.counts.reduce((n, c, i) => (i === t ? n : n + c), 0);
        if (foes > 0) continue;
        const p = this.freeNear(f.x, f.y);
        if (!safeDrop(p.x, p.y)) continue;
        cands.push({ x: p.x, y: p.y, enemy: f.owner >= 0 ? 0 : 1, d: dist(s.ax, s.ay, p.x, p.y), id: f.id });
      }
      // Hinter den Linien: feindliche unverteidigte Flaggen zuerst, dann weiter entfernte
      cands.sort((a, b) => a.enemy - b.enemy || b.d - a.d || a.id - b.id);
      return cands[0] ? { x: cands[0].x, y: cands[0].y } : null;
    }

    // Klassisch: Flanke einer gemerkten gegnerischen FOB abseits gesehener Flugabwehr
    this.rememberFobs();
    const fobs = [...this.seenFobs.values()]
      .filter((b) => b.alive && !b.main)
      .sort((a, b) => dist(a.x, a.y, s.zone.x, s.zone.y) - dist(b.x, b.y, s.zone.x, s.zone.y) || a.id - b.id);
    for (const f of fobs) {
      const v = unitVec(f.x - s.ax, f.y - s.ay);
      const perp = { x: -v.y, y: v.x };
      for (const [fx, fy] of [
        [f.x + perp.x * PARA_FOB_FLANK, f.y + perp.y * PARA_FOB_FLANK],
        [f.x - perp.x * PARA_FOB_FLANK, f.y - perp.y * PARA_FOB_FLANK],
        [f.x + v.x * PARA_FOB_FLANK, f.y + v.y * PARA_FOB_FLANK],
      ]) {
        const p = this.freeNear(fx, fy);
        if (safeDrop(p.x, p.y)) return { x: p.x, y: p.y };
      }
    }

    // Ersatzweise: hinter der Konfliktzone Richtung Gegnerseite
    const z = s.zone;
    const perpX = -s.dir.y;
    const perpY = s.dir.x;
    for (const sign of [1, -1, 0]) {
      const rx = z.x + s.dir.x * z.r * PARA_ZONE_BEHIND + perpX * sign * PARA_FOB_FLANK;
      const ry = z.y + s.dir.y * z.r * PARA_ZONE_BEHIND + perpY * sign * PARA_FOB_FLANK;
      const p = this.freeNear(rx, ry);
      if (safeDrop(p.x, p.y)) return { x: p.x, y: p.y };
    }
    return null;
  },

  /**
   * Fallschirmjäger im Spätspiel (Schwer, C-130 + `paradrop`):
   * 1. Ab `CITY.ai.c130From[difficulty]` bei freiem Stellplatz und hohem Geld-/Stahlüberschuss optional 1 C-130 ausbilden.
   * 2. Startbereite abgestellte C-130 mit freier Infanterie nahe dem Fliegerhorst beladen und hinter den feindlichen Linien
   *    (ungedeckte Eroberungsflagge oder Flanke einer gegnerischen FOB, abseits gesehener Flugabwehr) per `paradrop` absetzen.
   */
  paratroops(s) {
    const g = this.game;
    const t = this.team;
    const A = CITY.ai;
    const from = A.c130From?.[this.difficulty];
    if (from == null || g.time < from) return;

    const ports = standsOf(g, t);
    const c130s = s.units.filter((u) => u.type === 'c130');
    const queued = ports.reduce((n, p) => n + p.queue.filter((e) => (e.unit ?? e) === 'c130').length, 0);
    const have = c130s.length + queued;

    // 1. Optional 1 C-130 aus hohem Geld- und Stahlüberschuss ausbilden
    if (!this.saveForJet && !this.cityMem.airportSave && !s.alarm && have < A.c130Max && s.combat.length >= PARA_MIN_ARMY && this.unitOk('c130')) {
      const money = g.teams[t].res.money;
      const metal = g.city?.[t]?.metal ?? 0;
      const needMoney = UNITS.c130.cost.money + A.c130Reserve;
      const needMetal = (CITY.metalCost.c130 ?? 0) + A.c130SteelReserve;
      if (money >= needMoney && metal >= needMetal) {
        const b = ports
          .filter((p) => p.queue.length < JET_QUEUE && freeSpace(g, p) >= (UNITS.c130.standSlots ?? 1) && supplied(g, p))
          .sort((p, q) => p.queue.length - q.queue.length || freeSpace(g, q) - freeSpace(g, p) || p.id - q.id)[0];
        if (b) g.issue(t, { type: 'train', buildingId: b.id, unit: 'c130' });
      }
    }

    // 2. Startbereite abgestellte C-130 beladen und absetzen
    if (s.alarm) return;
    const plane = c130s.find((u) => u.parked && u.jet?.ready && u.order.type === 'idle' && !this.transports.has(u.id));
    if (!plane) return;
    const lz = this.pickParadropTarget(s);
    if (!lz) return;

    if (plane.passengers.length > 0) {
      if (g.issue(t, { type: 'paradrop', ids: [plane.id], x: lz.x, y: lz.y }).ok) {
        this.transports.set(plane.id, {
          kind: 'c130',
          tx: lz.x,
          ty: lz.y,
          dropX: lz.x,
          dropY: lz.y,
          riders: new Set(),
          phase: 'transit',
          t0: g.time,
          transitT0: g.time,
        });
      }
      return;
    }

    const crew = this.crewHold(s);
    const sap = this.sapperHold(s);
    const raiding = this.raid ? this.raid.ids : null;
    const cap = Math.min(plane.def.seats, PARA_MAX_SQUAD);
    const squad = s.combat
      .filter(
        (u) =>
          MECH_INF_TYPES.includes(u.type) &&
          u.order.type === 'idle' &&
          !u.house &&
          !u.crate &&
          !this.dryKind(u) &&
          !this.hpRetreat.has(u.id) &&
          !this.inTransport(u) &&
          !crew.has(u.id) &&
          !sap.has(u.id) &&
          !(raiding && raiding.has(u.id)) &&
          canSeat(plane, u) &&
          dist(u.x, u.y, plane.x, plane.y) <= PARA_BOARD_R,
      )
      .sort((a, b) => dist(a.x, a.y, plane.x, plane.y) - dist(b.x, b.y, plane.x, plane.y) || infRank(a) - infRank(b) || a.id - b.id)
      .slice(0, cap);
    if (squad.length < PARA_MIN_SQUAD) return;
    if (!this.once('paradrop', A.c130Every)) return;
    const rIds = squad.map((u) => u.id);
    if (!g.issue(t, { type: 'board', ids: rIds, heliId: plane.id }).ok) return;
    this.transports.set(plane.id, {
      kind: 'c130',
      tx: lz.x,
      ty: lz.y,
      dropX: lz.x,
      dropY: lz.y,
      riders: new Set(rIds),
      phase: 'board',
      t0: g.time,
      transitT0: null,
    });
  },
};
